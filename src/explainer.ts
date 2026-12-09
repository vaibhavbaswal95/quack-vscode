import Anthropic from "@anthropic-ai/sdk";
import { createHash } from "crypto";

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
}

/** Thrown when there are no credentials, so the UI can offer to set a key. */
export class MissingKeyError extends Error {}

/** Bump when the prompt changes so old cached explanations are not reused. */
const PROMPT_VERSION = "2";

const SYSTEM_PROMPT = `You explain code to a developer who is reading it in their editor. They selected a function and want to know, at a glance, what it does with its inputs. The answer appears in a small hover popup, so brevity matters more than completeness.

Reply in Markdown with exactly this shape:

**What it does:** one short sentence, at most 15 words.

**Inputs**
- \`name\`: what happens to it, in at most 12 words.

**Returns:** one short sentence, at most 20 words. Name the shape, not every field.

**Side effects:** one short sentence. Only include this section if the function mutates its arguments, writes to shared state, does I/O, or calls the network.

Rules:
- List each parameter once. If there are no parameters, list the implicit inputs the function actually reads (such as \`this\`/\`self\` fields, module constants, globals or closures) instead, or write "None" if there are none. Never write "None" and then list items.
- Keep the whole answer under 70 words.
- Plain words. No headings, no code blocks, no restating the code, no suggestions.
- If something depends on code you cannot see, say so in a few words rather than guessing.`;

export class Explainer {
  private client: Anthropic | undefined;
  private clientKey: string | undefined;
  private inFlight = new Map<string, Promise<string>>();

  constructor(
    private readonly cache: ExplanationCache,
    private readonly getApiKey: () => Promise<string | undefined>,
  ) {}

  cacheKey(req: ExplainRequest, settings: ExplainerSettings): string {
    // Whitespace-only edits shouldn't bust the cache.
    const normalized = req.code.replace(/\s+/g, " ").trim();
    return createHash("sha256")
      .update(`${PROMPT_VERSION}\u0000${settings.model}\u0000${req.language}\u0000${normalized}`)
      .digest("hex");
  }

  peek(req: ExplainRequest, settings: ExplainerSettings): string | undefined {
    return this.cache.get(this.cacheKey(req, settings));
  }

  /**
   * Returns a cached explanation or asks Claude for one. Concurrent requests for
   * the same function share one API call.
   */
  async explain(req: ExplainRequest, settings: ExplainerSettings): Promise<string> {
    const key = this.cacheKey(req, settings);
    const cached = this.cache.get(key);
    if (cached) return cached;

    const pending = this.inFlight.get(key);
    if (pending) return pending;

    const p = this.callClaude(req, settings)
      .then((text) => {
        this.cache.set(key, text);
        return text;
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

  private async callClaude(req: ExplainRequest, settings: ExplainerSettings): Promise<string> {
    const client = await this.getClient();
    const userText =
      `Function \`${req.name}\` from ${req.fileName} (${req.language}):\n\n` +
      "```" + req.language + "\n" + req.code + "\n```";

    let response;
    try {
      response = await client.beta.messages.create({
        model: settings.model,
        max_tokens: settings.maxTokens,
        output_config: { effort: settings.effort },
        // If the model declines, the API retries on a fallback model in the same call.
        betas: ["server-side-fallback-2026-07-01"],
        fallbacks: "default",
        system: SYSTEM_PROMPT,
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
    return text;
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
  private static readonly STORAGE_KEY = "functionExplainer.cache.v1";
  private map: Map<string, string>;

  constructor(
    private readonly store: CacheStore | undefined,
    private readonly maxEntries = 500,
  ) {
    const saved = store?.get<[string, string][]>(ExplanationCache.STORAGE_KEY) ?? [];
    this.map = new Map(saved);
  }

  get(key: string): string | undefined {
    const v = this.map.get(key);
    if (v !== undefined) {
      this.map.delete(key);
      this.map.set(key, v);
    }
    return v;
  }

  set(key: string, value: string): void {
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
