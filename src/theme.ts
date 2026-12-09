/**
 * Visual identity for the hover popup.
 *
 * VS Code hovers are sanitized Markdown: CSS like backdrop-filter is stripped,
 * and inline `style` may only set color, background-color, display:inline-block
 * and border-radius (colours as hex or var(--vscode-*)). So the look is built from:
 *  - a slim header drawn as an SVG data-URI image: a faint frosted pane with a
 *    gradient hairline, tuned separately for dark and light themes, and
 *  - small, quiet section labels in one accent colour.
 * Older VS Code versions that strip these styles still show readable text.
 */

export type BannerVariant = "explain" | "warning";

export interface Palette {
  /** Pane fill colour and opacity. */
  pane: string;
  paneOpacity: number;
  /** Hairline / icon gradient stops. */
  accentFrom: string;
  accentTo: string;
  /** Small caps "FUNCTION EXPLAINER". */
  eyebrow: string;
  /** Function name. */
  title: string;
  /** Section label colour in the body. */
  label: string;
  /** Side-effects label colour. */
  caution: string;
}

export const DARK: Palette = {
  pane: "#FFFFFF",
  paneOpacity: 0.045,
  accentFrom: "#818CF8",
  accentTo: "#22D3EE",
  eyebrow: "#8B93A7",
  title: "#E6E8EE",
  label: "#A5B4FC",
  caution: "#FBBF24",
};

export const LIGHT: Palette = {
  pane: "#0F172A",
  paneOpacity: 0.035,
  accentFrom: "#6366F1",
  accentTo: "#0891B2",
  eyebrow: "#6B7280",
  title: "#1F2937",
  label: "#4F46E5",
  caution: "#B45309",
};

const WARNING_ACCENT = { accentFrom: "#F59E0B", accentTo: "#EF4444" };

function xml(s: string): string {
  return s.replace(/[<>&"']/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;", "'": "&apos;" })[c]!);
}

function truncate(s: string, max: number): string {
  return s.length > max ? s.slice(0, max - 1) + "…" : s;
}

/** Slim frosted header as an <img> tag. */
export function banner(title: string, p: Palette, variant: BannerVariant = "explain"): string {
  const { accentFrom, accentTo } = variant === "warning" ? WARNING_ACCENT : p;
  const w = 420;
  const h = 40;
  const mono = variant === "explain";
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
<defs>
  <linearGradient id="hair" x1="0" y1="0" x2="1" y2="0">
    <stop offset="0" stop-color="${accentFrom}" stop-opacity="0.9"/>
    <stop offset="0.55" stop-color="${accentTo}" stop-opacity="0.55"/>
    <stop offset="1" stop-color="${accentTo}" stop-opacity="0"/>
  </linearGradient>
  <linearGradient id="pane" x1="0" y1="0" x2="1" y2="0">
    <stop offset="0" stop-color="${p.pane}" stop-opacity="${p.paneOpacity * 1.6}"/>
    <stop offset="1" stop-color="${p.pane}" stop-opacity="0"/>
  </linearGradient>
  <linearGradient id="icon" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="${accentFrom}"/>
    <stop offset="1" stop-color="${accentTo}"/>
  </linearGradient>
  <radialGradient id="glow" cx="0.5" cy="0.5" r="0.5">
    <stop offset="0" stop-color="${accentFrom}" stop-opacity="0.35"/>
    <stop offset="1" stop-color="${accentFrom}" stop-opacity="0"/>
  </radialGradient>
</defs>
<rect x="0" y="0" width="${w}" height="${h - 1}" rx="6" fill="url(#pane)"/>
<circle cx="17" cy="19" r="15" fill="url(#glow)"/>
<path d="M17 10.5 L18.9 17.1 L25.5 19 L18.9 20.9 L17 27.5 L15.1 20.9 L8.5 19 L15.1 17.1 Z" fill="url(#icon)"/>
<text x="34" y="15" font-family="Segoe UI, -apple-system, BlinkMacSystemFont, Ubuntu, sans-serif" font-size="8.5" font-weight="600" letter-spacing="1.8" fill="${p.eyebrow}">FUNCTION EXPLAINER</text>
<text x="34" y="31" font-size="13.5" font-weight="600" fill="${p.title}" font-family="${mono ? "Cascadia Code, SF Mono, Menlo, Consolas, monospace" : "Segoe UI, -apple-system, BlinkMacSystemFont, Ubuntu, sans-serif"}">${xml(truncate(title, 46))}</text>
<rect x="0" y="${h - 1}" width="${w}" height="1" fill="url(#hair)"/>
</svg>`;
  const uri = "data:image/svg+xml;base64," + Buffer.from(svg, "utf8").toString("base64");
  return `<img src="${uri}" width="${w}" height="${h}" alt="Function Explainer: ${xml(title)}">`;
}

function label(text: string, colour: string): string {
  return `<small><span style="color:${colour};"><b>${text.toUpperCase()}</b></span></small>`;
}

const SECTIONS: [RegExp, string, "label" | "caution"][] = [
  [/^[ \t]*\*\*What it does:?\*\*:?[ \t]*/im, "What it does", "label"],
  [/^[ \t]*\*\*You give it:?\*\*:?[ \t]*/im, "You give it", "label"],
  [/^[ \t]*\*\*You get back:?\*\*:?[ \t]*/im, "You get back", "label"],
  [/^[ \t]*\*\*Heads up:?\*\*:?[ \t]*/im, "Heads up", "caution"],
  // Labels used by earlier prompt versions.
  [/^[ \t]*\*\*Inputs:?\*\*:?[ \t]*/im, "Inputs", "label"],
  [/^[ \t]*\*\*Returns:?\*\*:?[ \t]*/im, "Returns", "label"],
  [/^[ \t]*\*\*Side effects:?\*\*:?[ \t]*/im, "Side effects", "caution"],
];

/**
 * Swap the model's bold section labels for small accent labels on their own
 * line, with the section's text underneath. Unknown text is left alone.
 */
export function decorateSections(markdown: string, p: Palette): string {
  let out = markdown;
  for (const [re, name, key] of SECTIONS) {
    out = out.replace(re, () => `${label(name, p[key])}  \n`);
  }
  return out;
}

/** Quiet footer line, right-aligned. Links keep VS Code's own link colour. */
export function footer(parts: string[]): string {
  return `<p align="right"><small><span style="color:var(--vscode-descriptionForeground);">${parts.join(" · ")}</span></small></p>`;
}
