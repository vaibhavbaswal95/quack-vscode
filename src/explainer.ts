import Anthropic from "@anthropic-ai/sdk";
import { createHash } from "crypto";
import { modelInfo, Usage } from "./models";

export interface ExplainRequest {
  name: string;
  language: string;
  fileName: string;
  code: string;
}

export interface ExplainerSettings {
  model: string;
  effort: "low" | "medium" | "high" | "xhigh" | "max";
  maxTokens: number;
  /** Allow an occasional one-line "Quack's take" aside. */
  asides: boolean;
}

export interface ExplainResult {
  text: string;
  /** Token usage of the API call that produced this text (absent for old cache entries). */
  usage?: Usage;
  /** When the explanation was generated (ms since epoch). */
  createdAt?: number;
}

/** Thrown when there are no credentials, so the UI can offer to set a key. */
export class MissingKeyError extends Error {}

/** Bump when the prompt changes so old cached explanations are not reused. */
const PROMPT_VERSION = "4";

const SYSTEM_PROMPT = `You are Quack, a friendly, slightly nerdy coworker who sits next to the developer, like the rubber duck on their desk that finally learned to talk. They just pointed at a function and asked "what does this do?". Answer the way you would out loud: warm, plain, quick, and genuinely into code. The answer appears in a small hover popup.

Reply in Markdown with exactly this shape:

**The gist:** one or two short sentences in everyday words. Say what it's for, not just how it works. Example: "Grabs the next few jobs that are ready and reserves them for this worker, so no one else picks them up."

**You hand it**
- \`name\`: what it's used for, in a short, natural phrase. Mention a default casually, like "(10 if you leave it out)".

**You get back:** one short, natural sentence about what comes back and anything worth knowing, like when it throws.

**Watch out:** one short sentence, only if the function changes something outside itself: edits its arguments, writes to a database or file, calls the network, or changes shared state. Leave this section out otherwise.

Style:
- Talk like a person, not a spec. Prefer "grabs", "checks", "hands back", "skips" over "retrieves", "validates", "returns an instance of".
- Avoid jargon such as "atomically", "idempotent", "lease", "mutates", "instantiates". If an idea matters, explain it in plain words instead ("so two workers never grab the same job").
- No type signatures like "Promise<Task[]>". Say "a list of tasks" instead. Mention async only as "eventually" or "once it's done" if it matters.
- If an options object is passed, list its fields by their own names (\`limit\`, not \`o.limit\`).
- If there are no parameters, write "Nothing" under **You hand it** and, if it matters, mention what it reads (module constants, \`this\`/\`self\` fields, globals) in the gist.
- Friendly, never cutesy: no duck puns, no "quack", no emoji, no exclamation marks.
- Keep the whole answer under 80 words. No headings, no code blocks, no suggestions.
- If something depends on code you can't see, say so in a few words, like "(defined elsewhere)".`;

const ASIDE_RULE = `

Optionally, end with one more line: **Quack's take:** a short, nerdy, friendly aside of at most 15 words, the kind a colleague mutters while reading. Only add it when there is something genuinely worth noting: a neat trick, a subtle bug risk, or a surprising behaviour. Most functions get no aside. Never pad, never praise trivial code.`;

const NO_ASIDE_RULE = `

Do not add any extra lines after these sections.`;

export class Explainer {
  private client: Anthropic | undefined;
  private clientKey: string | undefined;
  private inFlight = new Map<string, Promise<ExplainResult>>();

  constructor(
    private readonly cache: ExplanationCache,
    private readonly getApiKey: () => Promise<string | undefined>,
  ) {}

  cacheKey(req: ExplainRequest, settings: ExplainerSettings): string {
    // Whitespace-only edits shouldn't bust the cache.
    const normalized = req.code.replace(/\s+/g, " ").trim();
    return createHash("sha256")
      .update(`${PROMPT_VERSION}\u0000${settings.asides ? "aside" : "plain"}\u0000${settings.model}\u0000${req.language}\u0000${normalized}`)
      .digest("hex");
  }

  peek(req: ExplainRequest, settings: ExplainerSettings): ExplainResult | undefined {
    return this.cache.get(this.cacheKey(req, settings));
  }

  /**
   * Returns a cached explanation or asks Claude for one. Concurrent requests for
   * the same function share one API call.
   */
  async explain(req: ExplainRequest, settings: ExplainerSettings): Promise<ExplainResult> {
    const key = this.cacheKey(req, settings);
    const cached = this.cache.get(key);
    if (cached) return cached;

    const pending = this.inFlight.get(key);
    if (pending) return pending;

    const p = this.callClaude(req, settings)
      .then((result) => {
        this.cache.set(key, result);
        return result;
      })
      .finally(() => this.inFlight.delete(key));
    this.inFlight.set(key, p);
    return p;
  }

  private async getClient(): Promise<Anthropic> {
    const key = await this.getApiKey();
    if (this.client && this.clientKey === key) return this.client;
    try {
      // With no key, the SDK falls back to ANTHROPIC_API_KEY,
      // ANTHROPIC_AUTH_TOKEN, or an `ant auth login` profile.
      this.client = key ? new Anthropic({ apiKey: key }) : new Anthropic();
    } catch {
      throw new MissingKeyError("No Anthropic API key found.");
    }
    this.clientKey = key;
    return this.client;
  }

  /** List the models this key can use, newest first. */
  async listModels(): Promise<{ id: string; displayName: string }[]> {
    const client = await this.getClient();
    const out: { id: string; displayName: string }[] = [];
    for await (const m of client.models.list()) out.push({ id: m.id, displayName: m.display_name });
    return out;
  }

  private async callClaude(req: ExplainRequest, settings: ExplainerSettings): Promise<ExplainResult> {
    const client = await this.getClient();
    const userText =
      `Function \`${req.name}\` from ${req.fileName} (${req.language}):\n\n` +
      "```" + req.language + "\n" + req.code + "\n```";

    let response;
    try {
      // Only send options the chosen model accepts. Unknown models get the
      // plain request, which every current model accepts.
      const info = modelInfo(settings.model);
      response = await client.beta.messages.create({
        model: settings.model,
        max_tokens: settings.maxTokens,
        ...(info?.effort ? { output_config: { effort: settings.effort } } : {}),
        // If the model declines, the API retries on a fallback model in the same call.
        ...(info?.fallbacks ? { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" as const } : {}),
        system: SYSTEM_PROMPT + (settings.asides ? ASIDE_RULE : NO_ASIDE_RULE),
        messages: [{ role: "user", content: userText }],
      });
    } catch (err) {
      if (err instanceof Anthropic.AuthenticationError) {
        throw new MissingKeyError("The Anthropic API key was rejected.");
      }
      throw err;
    }

    if (response.stop_reason === "refusal") {
      throw new Error("Claude declined to explain this function.");
    }

    const text = response.content
      .flatMap((b) => (b.type === "text" ? [b.text] : []))
      .join("")
      .trim();
    if (!text) {
      throw new Error(
        response.stop_reason === "max_tokens"
          ? "The explanation was cut off. Try raising functionExplainer.maxTokens."
          : "Claude returned an empty explanation.",
      );
    }
    const u = response.usage;
    return {
      text,
      createdAt: Date.now(),
      usage: {
        model: response.model,
        inputTokens: u.input_tokens,
        outputTokens: u.output_tokens,
        cacheReadTokens: u.cache_read_input_tokens ?? 0,
        cacheWriteTokens: u.cache_creation_input_tokens ?? 0,
      },
    };
  }
}

export interface CacheStore {
  get<T>(key: string): T | undefined;
  update(key: string, value: unknown): PromiseLike<void>;
}

/**
 * Small LRU cache kept in memory and persisted to VS Code's globalState so
 * explanations survive a restart.
 */
export class ExplanationCache {
  private static readonly STORAGE_KEY = "functionExplainer.cache.v2";
  private map: Map<string, ExplainResult>;

  constructor(
    private readonly store: CacheStore | undefined,
    private readonly maxEntries = 500,
  ) {
    const saved = store?.get<[string, ExplainResult][]>(ExplanationCache.STORAGE_KEY) ?? [];
    this.map = new Map(saved);
    // Drop the v1 cache (plain strings, older prompt) left by earlier versions.
    if (store?.get("functionExplainer.cache.v1") !== undefined) void store.update("functionExplainer.cache.v1", undefined);
  }

  get(key: string): ExplainResult | undefined {
    const v = this.map.get(key);
    if (v !== undefined) {
      this.map.delete(key);
      this.map.set(key, v);
    }
    return v;
  }

  set(key: string, value: ExplainResult): void {
    this.map.delete(key);
    this.map.set(key, value);
    while (this.map.size > this.maxEntries) {
      const oldest = this.map.keys().next().value as string;
      this.map.delete(oldest);
    }
    void this.store?.update(ExplanationCache.STORAGE_KEY, [...this.map.entries()]);
  }

  delete(key: string): void {
    if (this.map.delete(key)) {
      void this.store?.update(ExplanationCache.STORAGE_KEY, [...this.map.entries()]);
    }
  }

  clear(): void {
    this.map.clear();
    void this.store?.update(ExplanationCache.STORAGE_KEY, []);
  }

  get size(): number {
    return this.map.size;
  }
}
