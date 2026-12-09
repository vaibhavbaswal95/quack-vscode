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
  /** Small caps "QUACK EXPLAINS". */
  eyebrow: string;
  /** Function name. */
  title: string;
  /** Section label colour in the body. */
  label: string;
  /** Side-effects label colour. */
  caution: string;
  /** "Quack's take" label colour. */
  aside: string;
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
  aside: "#FCD34D",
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
  aside: "#A16207",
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
</defs>
<rect x="0" y="0" width="${w}" height="${h - 1}" rx="6" fill="url(#pane)"/>
${duck(4, 6, 28)}
<text x="40" y="15" font-family="Segoe UI, -apple-system, BlinkMacSystemFont, Ubuntu, sans-serif" font-size="8.5" font-weight="600" letter-spacing="1.8" fill="${p.eyebrow}">${variant === "warning" ? "QUACK HIT A SNAG" : "QUACK EXPLAINS"}</text>
<text x="40" y="31" font-size="13.5" font-weight="600" fill="${p.title}" font-family="${mono ? "Cascadia Code, SF Mono, Menlo, Consolas, monospace" : "Segoe UI, -apple-system, BlinkMacSystemFont, Ubuntu, sans-serif"}">${xml(truncate(title, 46))}</text>
<rect x="0" y="${h - 1}" width="${w}" height="1" fill="url(#hair)"/>
</svg>`;
  const uri = "data:image/svg+xml;base64," + Buffer.from(svg, "utf8").toString("base64");
  return `<img src="${uri}" width="${w}" height="${h}" alt="Quack: ${xml(title)}">`;
}

/**
 * Quack's avatar: a round yellow duck head with nerd glasses, drawn in a
 * 32x32 box and placed at (x, y) scaled to `size`.
 */
export function duck(x: number, y: number, size: number): string {
  const k = size / 32;
  return `<g transform="translate(${x} ${y}) scale(${k})">
  <defs>
    <radialGradient id="duckHead" cx="0.38" cy="0.32" r="0.75">
      <stop offset="0" stop-color="#FFE47A"/>
      <stop offset="1" stop-color="#F5B82E"/>
    </radialGradient>
  </defs>
  <path d="M14 3.2c1.6-1.6 4-1.4 4.6.4-1.5-.4-2.8 0-3.6 1.1z" fill="#F5B82E"/>
  <circle cx="14" cy="17" r="12.5" fill="url(#duckHead)"/>
  <path d="M23.6 18.2c3.8-.9 7 .1 7.6 1.6.5 1.4-2.3 3.2-6.3 3.4-1.6.1-2.6-.6-2.9-1.7z" fill="#F97316"/>
  <path d="M22.4 21c2.4.7 5.2.6 7.4-.4" stroke="#C2410C" stroke-width="0.8" fill="none" stroke-linecap="round"/>
  <g fill="#FFFFFF" fill-opacity="0.35" stroke="#1F2937" stroke-width="1.5">
    <circle cx="9.6" cy="14.6" r="4"/>
    <circle cx="19.4" cy="14.6" r="4"/>
  </g>
  <path d="M13.6 14.2q1-1 1.9 0" stroke="#1F2937" stroke-width="1.4" fill="none"/>
  <circle cx="10.2" cy="15" r="1.25" fill="#1F2937"/>
  <circle cx="20" cy="15" r="1.25" fill="#1F2937"/>
  <circle cx="10.7" cy="14.5" r="0.4" fill="#FFFFFF"/>
  <circle cx="20.5" cy="14.5" r="0.4" fill="#FFFFFF"/>
  <ellipse cx="6.6" cy="20.6" rx="2" ry="1.1" fill="#FB923C" fill-opacity="0.45"/>
</g>`;
}

/** Standalone duck icon (for the extension's Marketplace icon). */
export function duckIconSvg(px = 128): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${px}" height="${px}" viewBox="0 0 ${px} ${px}">
<defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#312E81"/><stop offset="1" stop-color="#0E7490"/></linearGradient></defs>
<rect width="${px}" height="${px}" rx="${px * 0.22}" fill="url(#bg)"/>
<rect x="1" y="1" width="${px - 2}" height="${px - 2}" rx="${px * 0.22}" fill="none" stroke="#FFFFFF" stroke-opacity="0.25" stroke-width="2"/>
${duck(px * 0.14, px * 0.16, px * 0.7)}
</svg>`;
}

function label(text: string, colour: string): string {
  return `<small><span style="color:${colour};"><b>${text.toUpperCase()}</b></span></small>`;
}

const SECTIONS: [RegExp, string, "label" | "caution" | "aside"][] = [
  [/^[ \t]*\*\*The gist:?\*\*:?[ \t]*/im, "The gist", "label"],
  [/^[ \t]*\*\*You hand it:?\*\*:?[ \t]*/im, "You hand it", "label"],
  [/^[ \t]*\*\*Watch out:?\*\*:?[ \t]*/im, "Watch out", "caution"],
  [/^[ \t]*\*\*Quack's take:?\*\*:?[ \t]*/im, "Quack's take", "aside"],
  // Labels used by earlier prompt versions.
  [/^[ \t]*\*\*What it does:?\*\*:?[ \t]*/im, "What it does", "label"],
  [/^[ \t]*\*\*You give it:?\*\*:?[ \t]*/im, "You give it", "label"],
  [/^[ \t]*\*\*You get back:?\*\*:?[ \t]*/im, "You get back", "label"],
  [/^[ \t]*\*\*Heads up:?\*\*:?[ \t]*/im, "Heads up", "caution"],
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
