/**
 * Language-agnostic helpers that find the function surrounding a line of code.
 *
 * These are a fallback for when VS Code's symbol providers can't tell us where a
 * function starts and ends (for example Python files without the Python
 * extension installed). They work on plain text so they can be unit tested
 * without VS Code.
 */

export interface FunctionSpan {
  /** Function name, or "(anonymous)" when none could be found. */
  name: string;
  /** First line of the function (0-based, inclusive), decorators included. */
  startLine: number;
  /** Last line of the function (0-based, inclusive). */
  endLine: number;
  /** The function source, startLine..endLine joined with "\n". */
  text: string;
}

export type SupportedLanguage = "python" | "javascript" | "typescript";

export function normalizeLanguage(languageId: string): SupportedLanguage | undefined {
  switch (languageId) {
    case "python":
      return "python";
    case "javascript":
    case "javascriptreact":
      return "javascript";
    case "typescript":
    case "typescriptreact":
      return "typescript";
    default:
      return undefined;
  }
}

export function findEnclosingFunction(
  lines: string[],
  line: number,
  language: SupportedLanguage,
): FunctionSpan | undefined {
  return language === "python" ? findPythonFunction(lines, line) : findJsFunction(lines, line);
}

// ---------------------------------------------------------------------------
// Python: indentation based
// ---------------------------------------------------------------------------

const PY_DEF = /^(\s*)(?:async\s+)?def\s+([A-Za-z_]\w*)\s*\(/;

function indentOf(s: string): number {
  const m = /^[ \t]*/.exec(s);
  return m ? m[0].replace(/\t/g, "    ").length : 0;
}

function isBlank(s: string): boolean {
  return s.trim() === "" || /^\s*#/.test(s);
}

export function findPythonFunction(lines: string[], line: number): FunctionSpan | undefined {
  // Walk upwards looking for the innermost `def` whose body contains `line`.
  for (let i = Math.min(line, lines.length - 1); i >= 0; i--) {
    const m = PY_DEF.exec(lines[i]);
    if (!m) continue;
    const defIndent = indentOf(lines[i]);
    const end = pythonBlockEnd(lines, i, defIndent);
    if (line >= i && line <= end) {
      let start = i;
      // Include decorators directly above.
      while (start > 0 && /^\s*@/.test(lines[start - 1]) && indentOf(lines[start - 1]) === defIndent) {
        start--;
      }
      return { name: m[2], startLine: start, endLine: end, text: lines.slice(start, end + 1).join("\n") };
    }
  }
  return undefined;
}

function pythonBlockEnd(lines: string[], defLine: number, defIndent: number): number {
  // Skip past the signature, which may span several lines, up to the line ending in ':'.
  let i = defLine;
  let depth = 0;
  for (; i < lines.length; i++) {
    for (const ch of lines[i]) {
      if (ch === "(" || ch === "[" || ch === "{") depth++;
      else if (ch === ")" || ch === "]" || ch === "}") depth--;
    }
    if (depth <= 0 && /:\s*(#.*)?$/.test(lines[i])) break;
  }
  let last = i;
  for (let j = i + 1; j < lines.length; j++) {
    if (isBlank(lines[j])) continue;
    if (indentOf(lines[j]) <= defIndent) break;
    last = j;
  }
  return last;
}

// ---------------------------------------------------------------------------
// JavaScript / TypeScript: header regex + brace matching
// ---------------------------------------------------------------------------

const JS_HEADERS: RegExp[] = [
  // function foo(  /  async function* foo(  /  export default function foo(
  /\bfunction\s*\*?\s*([A-Za-z_$][\w$]*)\s*(?:<[^>]*>)?\s*\(/,
  // const foo = (...) =>   /  const foo = async x =>  /  foo: (...) =>
  /\b([A-Za-z_$][\w$]*)\s*(?::[^=]+)?[=:]\s*(?:async\s+)?(?:<[^>]*>\s*)?(?:\([^)]*\)|[A-Za-z_$][\w$]*)\s*(?::\s*[^=]+)?=>/,
  // const foo = function (
  /\b([A-Za-z_$][\w$]*)\s*[=:]\s*(?:async\s+)?function\b/,
  // const foo = (   (arrow whose params continue on following lines)
  /\b(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*(?::[^=]+)?=\s*(?:async\s*)?\($/,
  // class methods:  foo(...) {   /  async foo(  /  public static foo<T>(  /  get foo(
  /^\s*(?:(?:public|private|protected|static|async|override|readonly|abstract|get|set)\s+)*\*?\s*([A-Za-z_$][\w$]*)\s*(?:<[^>]*>)?\s*\([^;]*$/,
];

const JS_NOT_FUNCTIONS = new Set(["if", "for", "while", "switch", "catch", "with", "return", "function", "super", "new", "typeof"]);

function matchJsHeader(text: string): string | undefined {
  for (const re of JS_HEADERS) {
    const m = re.exec(text);
    if (m && !JS_NOT_FUNCTIONS.has(m[1])) return m[1];
  }
  return undefined;
}

/**
 * Starting at (line, col), find the end of the function body: either a matching
 * `{ ... }` block, or for an arrow function with an expression body, the end of
 * the statement. Strings, template literals and comments are skipped.
 */
function jsBodyEnd(lines: string[], startLine: number): number | undefined {
  let depthParen = 0;
  let depthBrace = 0;
  let sawBodyBrace = false;
  let sawArrow = false;
  let inStr: string | null = null;
  let inBlockComment = false;

  for (let i = startLine; i < lines.length; i++) {
    const s = lines[i];
    for (let c = 0; c < s.length; c++) {
      const ch = s[c];
      const next = s[c + 1];
      if (inBlockComment) {
        if (ch === "*" && next === "/") { inBlockComment = false; c++; }
        continue;
      }
      if (inStr) {
        if (ch === "\\") { c++; continue; }
        if (ch === inStr) inStr = null;
        continue;
      }
      if (ch === "/" && next === "/") break;
      if (ch === "/" && next === "*") { inBlockComment = true; c++; continue; }
      if (ch === '"' || ch === "'" || ch === "`") { inStr = ch; continue; }
      if (ch === "(") depthParen++;
      else if (ch === ")") depthParen--;
      else if (ch === "=" && next === ">" && depthParen === 0 && depthBrace === 0) sawArrow = true;
      else if (ch === "{") {
        if (depthParen === 0 && depthBrace === 0) sawBodyBrace = true;
        depthBrace++;
      } else if (ch === "}") {
        depthBrace--;
        if (sawBodyBrace && depthBrace === 0 && depthParen === 0) return i;
      } else if (ch === ";" && sawArrow && !sawBodyBrace && depthParen === 0 && depthBrace === 0) {
        return i;
      }
    }
    // Arrow with an expression body that ends at end of line without ';'.
    if (sawArrow && !sawBodyBrace && depthParen === 0 && depthBrace === 0 && !/=>\s*$/.test(s)) {
      const after = s.slice(s.indexOf("=>") + 2).trim();
      if (i > startLine || after.length > 0) return i;
    }
  }
  return undefined;
}

export function findJsFunction(lines: string[], line: number): FunctionSpan | undefined {
  for (let i = Math.min(line, lines.length - 1); i >= 0; i--) {
    const name = matchJsHeader(lines[i]);
    if (!name) continue;
    const end = jsBodyEnd(lines, i);
    if (end === undefined || line > end) continue;
    let start = i;
    // Include decorators and JSDoc directly above.
    while (start > 0 && /^\s*(@[\w$.]+|\*|\/\*\*|\*\/)/.test(lines[start - 1])) start--;
    return { name, startLine: start, endLine: end, text: lines.slice(start, end + 1).join("\n") };
  }
  return undefined;
}

/** Best-effort function name from a selected chunk of code. */
export function guessName(text: string, language: SupportedLanguage): string {
  const first = text.split("\n").find((l) => l.trim() !== "" && !/^\s*[@#*/]/.test(l)) ?? "";
  if (language === "python") {
    return PY_DEF.exec(first)?.[2] ?? "(selection)";
  }
  return matchJsHeader(first) ?? "(selection)";
}

/** True when the selected text looks like it contains a whole function definition. */
export function looksLikeFunction(text: string, language: SupportedLanguage): boolean {
  if (!text.includes("\n")) return false;
  const lines = text.split("\n");
  return language === "python"
    ? lines.some((l) => PY_DEF.test(l))
    : lines.some((l) => matchJsHeader(l) !== undefined);
}
