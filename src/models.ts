/**
 * Models offered in settings, with list prices used for the cost estimate in
 * the popup. Prices are USD per million tokens (Anthropic API list prices,
 * checked 2026-12). Cache writes are billed at 1.25x input; cache reads as listed.
 */

export interface ModelInfo {
  id: string;
  label: string;
  input: number;
  output: number;
  cacheRead: number;
  /** Supports `output_config.effort`. */
  effort: boolean;
  /** Supports server-side refusal fallbacks (`fallbacks: "default"`). */
  fallbacks: boolean;
  note: string;
}

export const MODELS: ModelInfo[] = [
  { id: "claude-opus-5-5", label: "Claude Opus 5.5", input: 4, output: 20, cacheRead: 0.2, effort: true, fallbacks: true, note: "Default. Most capable Opus, best explanations." },
  { id: "claude-sonnet-5-5", label: "Claude Sonnet 5.5", input: 2, output: 10, cacheRead: 0.1, effort: true, fallbacks: true, note: "Fast and strong. About half the cost of Opus 5.5." },
  { id: "claude-haiku-5-5", label: "Claude Haiku 5.5", input: 0.1, output: 0.5, cacheRead: 0.01, effort: true, fallbacks: false, note: "Fastest and cheapest. Good for simple functions." },
  { id: "claude-fable-5-2", label: "Claude Fable 5.2", input: 8, output: 40, cacheRead: 0.2, effort: true, fallbacks: true, note: "Anthropic's most capable model. Slower and the most expensive." },
  { id: "claude-opus-5", label: "Claude Opus 5", input: 5, output: 25, cacheRead: 0.5, effort: true, fallbacks: true, note: "Previous Opus." },
  { id: "claude-sonnet-5", label: "Claude Sonnet 5", input: 2, output: 10, cacheRead: 0.2, effort: true, fallbacks: false, note: "Previous Sonnet." },
  { id: "claude-opus-4-8", label: "Claude Opus 4.8", input: 5, output: 25, cacheRead: 0.5, effort: true, fallbacks: false, note: "Older Opus." },
  { id: "claude-haiku-4-5", label: "Claude Haiku 4.5", input: 1, output: 5, cacheRead: 0.1, effort: false, fallbacks: false, note: "Older Haiku." },
];

export function modelInfo(id: string): ModelInfo | undefined {
  return MODELS.find((m) => id === m.id || id.startsWith(m.id + "-"));
}

export interface Usage {
  /** Model that actually answered (may differ from the request after a fallback). */
  model: string;
  inputTokens: number;
  outputTokens: number;
  cacheReadTokens: number;
  cacheWriteTokens: number;
}

/** Estimated cost in USD, or undefined for a model without a known price. */
export function estimateCost(u: Usage): number | undefined {
  const m = modelInfo(u.model);
  if (!m) return undefined;
  return (
    (u.inputTokens * m.input +
      u.cacheWriteTokens * m.input * 1.25 +
      u.cacheReadTokens * m.cacheRead +
      u.outputTokens * m.output) /
    1_000_000
  );
}

export function formatCost(usd: number): string {
  if (usd === 0) return "$0";
  if (usd < 0.0001) return "<$0.0001";
  if (usd < 0.01) return "$" + usd.toFixed(4);
  return "$" + usd.toFixed(3);
}

export function formatTokens(n: number): string {
  return n >= 10_000 ? (n / 1000).toFixed(1) + "k" : n.toLocaleString("en-US");
}

export function shortModelName(id: string): string {
  return modelInfo(id)?.label.replace(/^Claude /, "") ?? id;
}
