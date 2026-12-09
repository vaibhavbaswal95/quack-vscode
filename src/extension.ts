import * as vscode from "vscode";
import Anthropic from "@anthropic-ai/sdk";
import { Explainer, ExplanationCache, ExplainerSettings, ExplainRequest, ExplainResult, MissingKeyError } from "./explainer";
import { estimateCost, formatCost, formatTokens, MODELS, shortModelName } from "./models";
import { banner, DARK, decorateSections, footer, LIGHT, Palette, sanitizeModelText } from "./theme";
import {
  findEnclosingFunction,
  guessName,
  looksLikeFunction,
  normalizeLanguage,
  SupportedLanguage,
} from "./extract";

const SECRET_KEY = "functionExplainer.apiKey";
const LANGUAGES = ["python", "javascript", "javascriptreact", "typescript", "typescriptreact"];
const FUNCTION_KINDS = new Set([vscode.SymbolKind.Function, vscode.SymbolKind.Method, vscode.SymbolKind.Constructor]);
const VARIABLE_KINDS = new Set([vscode.SymbolKind.Variable, vscode.SymbolKind.Constant, vscode.SymbolKind.Property, vscode.SymbolKind.Field]);

interface Target extends ExplainRequest {
  uri: vscode.Uri;
  range: vscode.Range;
}

let output: vscode.OutputChannel;

export function activate(context: vscode.ExtensionContext): void {
  output = vscode.window.createOutputChannel("Quack");
  const cache = new ExplanationCache(context.globalState, 500);
  const explainer = new Explainer(cache, async () => {
    const stored = await context.secrets.get(SECRET_KEY);
    if (stored) return stored;
    const fromSettings = config().get<string>("apiKey");
    return fromSettings ? fromSettings : undefined;
  });
  const provider = new ExplainHoverProvider(explainer);

  context.subscriptions.push(
    output,
    vscode.languages.registerHoverProvider(
      LANGUAGES.map((language) => ({ language })),
      provider,
    ),
    vscode.commands.registerCommand("functionExplainer.explain", () => provider.explainAtCursor()),
    vscode.commands.registerCommand("functionExplainer.refresh", (key?: string) => {
      if (typeof key === "string") cache.delete(key);
      return provider.explainAtCursor();
    }),
    vscode.commands.registerCommand("functionExplainer.setApiKey", async () => {
      const key = await vscode.window.showInputBox({
        title: "Anthropic API key",
        prompt: "Stored in VS Code's secret storage. Leave empty to remove it.",
        password: true,
        ignoreFocusOut: true,
      });
      if (key === undefined) return;
      if (key.trim()) {
        await context.secrets.store(SECRET_KEY, key.trim());
        vscode.window.showInformationMessage("Quack: API key saved.");
      } else {
        await context.secrets.delete(SECRET_KEY);
        vscode.window.showInformationMessage("Quack: API key removed.");
      }
    }),
    vscode.commands.registerCommand("functionExplainer.chooseModel", () => chooseModel(explainer)),
    vscode.commands.registerCommand("functionExplainer.clearCache", () => {
      const n = cache.size;
      cache.clear();
      vscode.window.showInformationMessage(`Quack: cleared ${n} cached explanation(s).`);
    }),
  );
}

export function deactivate(): void {}

interface ModelPick extends vscode.QuickPickItem {
  id?: string;
}

/** Quick pick of models: the known list with prices, plus any others the API key can use. */
async function chooseModel(explainer: Explainer): Promise<void> {
  const current = config().get<string>("model") || "claude-opus-5-5";
  const money = (n: number) => "$" + n;
  const known: ModelPick[] = MODELS.map((m) => ({
    id: m.id,
    label: `${m.id === current ? "$(check) " : ""}${m.label}`,
    description: `${money(m.input)} in · ${money(m.output)} out per 1M tokens`,
    detail: `${m.id}: ${m.note}`,
  }));

  const qp = vscode.window.createQuickPick<ModelPick>();
  qp.title = "Quack: Choose Model";
  qp.placeholder = "Pick the Claude model for explanations";
  qp.items = known;
  qp.busy = true;
  qp.show();

  // Add models the key can use that aren't in the built-in list (no price known).
  explainer
    .listModels()
    .then((live) => {
      const liveIds = new Set(live.map((m) => m.id));
      const extra: ModelPick[] = live
        .filter((m) => !MODELS.some((k) => k.id === m.id))
        .map((m) => ({
          id: m.id,
          label: `${m.id === current ? "$(check) " : ""}${m.displayName}`,
          description: "price unknown, cost not shown",
          detail: m.id,
        }));
      const items: ModelPick[] = known.map((k) =>
        liveIds.size && !liveIds.has(k.id!) ? { ...k, description: `${k.description} · not available to this key` } : k,
      );
      if (extra.length) items.push({ label: "Other models on your account", kind: vscode.QuickPickItemKind.Separator }, ...extra);
      qp.items = items;
    })
    .catch((err) => output.appendLine(`[models] could not list models: ${err instanceof Error ? err.message : err}`))
    .finally(() => (qp.busy = false));

  const picked = await new Promise<ModelPick | undefined>((resolve) => {
    qp.onDidAccept(() => resolve(qp.selectedItems[0]));
    qp.onDidHide(() => resolve(undefined));
  });
  qp.dispose();
  if (!picked?.id) return;
  await config().update("model", picked.id, vscode.ConfigurationTarget.Global);
  vscode.window.showInformationMessage(`Quack now uses ${picked.label.replace("$(check) ", "")}.`);
}

function config() {
  return vscode.workspace.getConfiguration("functionExplainer");
}

function settings(): ExplainerSettings {
  const c = config();
  return {
    model: c.get<string>("model") || "claude-opus-5-5",
    effort: c.get<ExplainerSettings["effort"]>("effort") || "low",
    maxTokens: c.get<number>("maxTokens") || 4000,
    asides: c.get<boolean>("asides", true),
  };
}

class ExplainHoverProvider implements vscode.HoverProvider {
  constructor(private readonly explainer: Explainer) {}

  /** Set by the "Explain function" command so the next hover shows even without a selection. */
  private forced: { uri: string; line: number } | undefined;

  async explainAtCursor(): Promise<void> {
    const editor = vscode.window.activeTextEditor;
    if (!editor || !normalizeLanguage(editor.document.languageId)) {
      vscode.window.showInformationMessage("Quack works in Python, JavaScript and TypeScript files.");
      return;
    }
    const pos = editor.selection.active;
    this.forced = { uri: editor.document.uri.toString(), line: pos.line };
    await vscode.window.withProgress(
      { location: vscode.ProgressLocation.Window, title: "Quack is reading this function…" },
      () => vscode.commands.executeCommand("editor.action.showHover") as Thenable<unknown>,
    );
  }

  async provideHover(
    doc: vscode.TextDocument,
    pos: vscode.Position,
    token: vscode.CancellationToken,
  ): Promise<vscode.Hover | undefined> {
    const language = normalizeLanguage(doc.languageId);
    if (!language || !config().get<boolean>("enabled", true)) return undefined;

    const forced = !!this.forced && this.forced.uri === doc.uri.toString() && this.forced.line === pos.line;
    this.forced = undefined;

    const target = await this.pickTarget(doc, pos, language, forced);
    if (!target || token.isCancellationRequested) return undefined;

    const maxChars = config().get<number>("maxFunctionChars", 30000);
    if (target.code.length > maxChars) {
      return new vscode.Hover(
        md(`**${esc(target.name)}** is ${target.code.length.toLocaleString()} characters long, over the ` +
          `\`functionExplainer.maxFunctionChars\` limit of ${maxChars.toLocaleString()}. Raise the limit to explain it.`),
      );
    }

    const s = settings();
    const cached = this.explainer.peek(target, s);
    try {
      const result = cached ?? (await this.explainer.explain(target, s));
      // The request keeps running after a cancelled hover, so the answer is cached for next time.
      if (token.isCancellationRequested) return undefined;
      return new vscode.Hover(this.render(target, result, s, !!cached), hoverRange(doc, pos, target));
    } catch (err) {
      if (token.isCancellationRequested) return undefined;
      return new vscode.Hover(this.renderError(err));
    }
  }

  /**
   * Decide which function the user means:
   * 1. A selection that contains a whole function: explain exactly that text.
   * 2. A selected (or, in "functionName" mode, hovered) function name: follow it
   *    to its definition, so call sites work too.
   * 3. Otherwise the function that encloses the selection.
   */
  private async pickTarget(
    doc: vscode.TextDocument,
    pos: vscode.Position,
    language: SupportedLanguage,
    forced: boolean,
  ): Promise<Target | undefined> {
    const editor = vscode.window.visibleTextEditors.find((e) => e.document === doc);
    const sel = editor?.selection;
    const inSelection = !!sel && !sel.isEmpty && sel.contains(pos);
    const mode = config().get<string>("trigger", "selection");

    if (inSelection) {
      const text = doc.getText(sel);
      if (looksLikeFunction(text, language)) {
        return { name: guessName(text, language), language, fileName: basename(doc), code: text, uri: doc.uri, range: sel };
      }
      return (await resolveByDefinition(doc, sel.start, language)) ?? findFunctionAt(doc, sel.start, language, false);
    }

    if (forced) {
      return (await resolveByDefinition(doc, pos, language)) ?? findFunctionAt(doc, pos, language, false);
    }

    if (mode === "functionName") {
      const wordRange = doc.getWordRangeAtPosition(pos);
      if (!wordRange) return undefined;
      const word = doc.getText(wordRange);
      const t = await resolveByDefinition(doc, pos, language);
      return t && t.name === word ? t : undefined;
    }
    return undefined;
  }

  private render(target: Target, result: ExplainResult, s: ExplainerSettings, cached: boolean): vscode.MarkdownString {
    const refreshArgs = encodeURIComponent(JSON.stringify([this.explainer.cacheKey(target, s)]));
    const stats = usageParts(result, s, cached);
    // The footer is an HTML block, where Markdown links aren't parsed, so use an <a> tag.
    const refresh = `<a href="command:functionExplainer.refresh?${refreshArgs}" title="Ask Claude again">Refresh</a>`;
    // Model output may be steered by the code it reads, so render it as plain Markdown text only.
    const text = sanitizeModelText(result.text);
    const m = glass()
      ? md(`${banner(target.name + "()", palette())}\n\n${decorateSections(text, palette())}\n\n${footer([...stats, refresh])}`)
      : md(
          `$(sparkle) **${esc(target.name)}**\n\n---\n\n${text}\n\n---\n\n` +
            `<p align="right"><small>Quack · ${[...stats, refresh].join(" · ")}</small></p>`,
        );
    m.isTrusted = { enabledCommands: ["functionExplainer.refresh", "functionExplainer.setApiKey"] };
    return m;
  }

  private renderError(err: unknown): vscode.MarkdownString {
    const noKey =
      err instanceof MissingKeyError ||
      // The SDK throws a plain Error before sending when it finds no credentials at all.
      (!(err instanceof Anthropic.APIError) && err instanceof Error && /auth|api.?key/i.test(err.message));
    let body: string;
    if (noKey) {
      body =
        "Quack needs an Anthropic API key. " +
        "[Set API key](command:functionExplainer.setApiKey) or set the `ANTHROPIC_API_KEY` environment variable.";
    } else if (err instanceof Anthropic.RateLimitError) {
      body = "Rate limited by the Anthropic API. Try again in a moment.";
    } else if (err instanceof Anthropic.APIError) {
      body = `Anthropic API error ${err.status ?? ""}: ${esc(err.message)}`;
    } else {
      body = `Could not explain this function: ${esc(err instanceof Error ? err.message : String(err))}`;
    }
    output.appendLine(`[error] ${err instanceof Error ? err.stack ?? err.message : String(err)}`);
    const m = glass()
      ? md(`${banner("Couldn't explain this one", palette(), "warning")}\n\n${body}`)
      : md(`$(warning) **Quack:** ${body}`);
    m.isTrusted = { enabledCommands: ["functionExplainer.setApiKey"] };
    return m;
  }
}

/** Follow the identifier at `pos` to its definition and return the function defined there. */
async function resolveByDefinition(
  doc: vscode.TextDocument,
  pos: vscode.Position,
  language: SupportedLanguage,
): Promise<Target | undefined> {
  let defs: (vscode.Location | vscode.LocationLink)[] | undefined;
  try {
    defs = await vscode.commands.executeCommand<(vscode.Location | vscode.LocationLink)[]>(
      "vscode.executeDefinitionProvider",
      doc.uri,
      pos,
    );
  } catch {
    defs = undefined;
  }
  for (const d of defs ?? []) {
    const uri = "targetUri" in d ? d.targetUri : d.uri;
    const range = "targetUri" in d ? d.targetSelectionRange ?? d.targetRange : d.range;
    let defDoc: vscode.TextDocument;
    try {
      defDoc = uri.toString() === doc.uri.toString() ? doc : await vscode.workspace.openTextDocument(uri);
    } catch {
      continue;
    }
    const defLang = normalizeLanguage(defDoc.languageId) ?? language;
    const t = await findFunctionAt(defDoc, range.start, defLang, true);
    if (t) return t;
  }
  // Already on the definition's name? Definition providers sometimes return nothing there.
  return findFunctionAt(doc, pos, language, true);
}

/**
 * Find the function at `pos`. With `nameOnly`, `pos` must be on the function's
 * name; otherwise the innermost function whose body contains `pos` is returned.
 */
async function findFunctionAt(
  doc: vscode.TextDocument,
  pos: vscode.Position,
  language: SupportedLanguage,
  nameOnly: boolean,
): Promise<Target | undefined> {
  let symbols: vscode.DocumentSymbol[] | undefined;
  try {
    const raw = await vscode.commands.executeCommand<(vscode.DocumentSymbol | vscode.SymbolInformation)[]>(
      "vscode.executeDocumentSymbolProvider",
      doc.uri,
    );
    symbols = raw?.filter((s): s is vscode.DocumentSymbol => "children" in s);
  } catch {
    symbols = undefined;
  }

  const best = symbols?.length ? deepestFunction(doc, symbols, pos, nameOnly) : undefined;
  if (best) {
    return {
      name: best.name,
      language,
      fileName: basename(doc),
      code: doc.getText(best.range),
      uri: doc.uri,
      range: best.range,
    };
  }

  // Fallback: text heuristics (used e.g. for Python without a language server).
  const lines = doc.getText().split(/\r?\n/);
  const span = findEnclosingFunction(lines, pos.line, language);
  if (!span) return undefined;
  if (nameOnly) {
    const w = doc.getWordRangeAtPosition(pos);
    if (!w || doc.getText(w) !== span.name) return undefined;
    // The name must be on the header, not a recursive call inside the body.
    const headerLine = lines.findIndex((l, i) => i >= span.startLine && new RegExp(`\\b${span.name}\\b`).test(l));
    if (pos.line !== headerLine) return undefined;
  }
  const range = new vscode.Range(span.startLine, 0, span.endLine, lines[span.endLine].length);
  return { name: span.name, language, fileName: basename(doc), code: span.text, uri: doc.uri, range };
}

function deepestFunction(
  doc: vscode.TextDocument,
  symbols: vscode.DocumentSymbol[],
  pos: vscode.Position,
  nameOnly: boolean,
): vscode.DocumentSymbol | undefined {
  let found: vscode.DocumentSymbol | undefined;
  const visit = (list: vscode.DocumentSymbol[]) => {
    for (const s of list) {
      if (!s.range.contains(pos)) continue;
      if (isFunctionSymbol(doc, s) && (!nameOnly || s.selectionRange.contains(pos))) found = s;
      visit(s.children);
    }
  };
  visit(symbols);
  return found;
}

function isFunctionSymbol(doc: vscode.TextDocument, s: vscode.DocumentSymbol): boolean {
  if (FUNCTION_KINDS.has(s.kind)) return true;
  // `const foo = () => {}` is reported as a variable; check its initializer.
  if (VARIABLE_KINDS.has(s.kind)) {
    const text = doc.getText(s.range);
    const init = text.slice(text.indexOf("=") + 1, text.indexOf("=") + 200);
    return /^\s*(async\s+)?(function\b|(\([^)]*\)|[\w$]+)\s*(:[^=]+)?=>)/.test(init);
  }
  return false;
}

function hoverRange(doc: vscode.TextDocument, pos: vscode.Position, target: Target): vscode.Range | undefined {
  const sel = vscode.window.visibleTextEditors.find((e) => e.document === doc)?.selection;
  if (sel && !sel.isEmpty && sel.contains(pos)) return sel;
  return doc.getWordRangeAtPosition(pos) ?? (target.uri.toString() === doc.uri.toString() ? target.range : undefined);
}

/**
 * Footer facts: model, local-cache status, tokens and estimated cost.
 * A local cache hit costs nothing now; it shows what the original call cost.
 */
function usageParts(result: ExplainResult, s: ExplainerSettings, cached: boolean): string[] {
  const u = result.usage;
  const parts = [html(shortModelName(u?.model ?? s.model))];
  if (cached) parts.push("cached");
  if (!u) return parts;
  const inTokens = u.inputTokens + u.cacheReadTokens + u.cacheWriteTokens;
  parts.push(`${formatTokens(inTokens)} in`, `${formatTokens(u.outputTokens)} out`);
  if (u.cacheReadTokens > 0) parts.push(`${formatTokens(u.cacheReadTokens)} from prompt cache`);
  const cost = estimateCost(u);
  if (cost !== undefined) parts.push(cached ? `saved ${formatCost(cost)}` : formatCost(cost));
  return parts;
}

function palette(): Palette {
  const kind = vscode.window.activeColorTheme.kind;
  return kind === vscode.ColorThemeKind.Light || kind === vscode.ColorThemeKind.HighContrastLight ? LIGHT : DARK;
}

function glass(): boolean {
  return config().get<string>("style", "glass") === "glass";
}

function md(s: string): vscode.MarkdownString {
  const m = new vscode.MarkdownString(s, true);
  m.supportHtml = true;
  return m;
}

/** Escape text placed inside raw HTML (Markdown backslash escapes don't apply there). */
function html(s: string): string {
  return s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
}

function esc(s: string): string {
  return s.replace(/[\\`*_{}[\]<>()#+!|]/g, "\\$&");
}

function basename(doc: vscode.TextDocument): string {
  return doc.uri.path.split("/").pop() ?? doc.fileName;
}
