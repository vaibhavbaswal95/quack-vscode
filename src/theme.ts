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
${duck(5, 6, 29, "hdr")}
<text x="40" y="15" font-family="Segoe UI, -apple-system, BlinkMacSystemFont, Ubuntu, sans-serif" font-size="8.5" font-weight="600" letter-spacing="1.8" fill="${p.eyebrow}">${variant === "warning" ? "QUACK HIT A SNAG" : "QUACK EXPLAINS"}</text>
<text x="40" y="31" font-size="13.5" font-weight="600" fill="${p.title}" font-family="${mono ? "Cascadia Code, SF Mono, Menlo, Consolas, monospace" : "Segoe UI, -apple-system, BlinkMacSystemFont, Ubuntu, sans-serif"}">${xml(truncate(title, 46))}</text>
<rect x="0" y="${h - 1}" width="${w}" height="1" fill="url(#hair)"/>
</svg>`;
  const uri = "data:image/svg+xml;base64," + Buffer.from(svg, "utf8").toString("base64");
  return `<img src="${uri}" width="${w}" height="${h}" alt="Quack: ${xml(title)}">`;
}

/**
 * Quack's face: a round yellow duck looking at you through nerd glasses,
 * drawn in a 64x64 box and placed at (x, y) scaled to `size`.
 * `id` keeps gradient ids unique when several are on one page.
 */
export function duck(x: number, y: number, size: number, id = "q"): string {
  const k = size / 64;
  return `<g transform="translate(${x} ${y}) scale(${k})">
  <defs>
    <radialGradient id="${id}Head" cx="0.36" cy="0.3" r="0.78">
      <stop offset="0" stop-color="#FFE98A"/>
      <stop offset="0.7" stop-color="#FFCB3D"/>
      <stop offset="1" stop-color="#F2A91E"/>
    </radialGradient>
    <linearGradient id="${id}Lens" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#FFFFFF" stop-opacity="0.55"/>
      <stop offset="1" stop-color="#FFFFFF" stop-opacity="0.12"/>
    </linearGradient>
  </defs>
  <path d="M29 4.5c2.6-4 8.4-3.8 9.6.2-3.2-1.3-6.1-.6-7.9 1.6z" fill="#F2A91E"/>
  <circle cx="32" cy="34" r="28" fill="url(#${id}Head)"/>
  <ellipse cx="24" cy="18" rx="9" ry="5" fill="#FFFFFF" opacity="0.28" transform="rotate(-22 24 18)"/>
  <ellipse cx="11.5" cy="43" rx="4.2" ry="2.4" fill="#FB923C" opacity="0.5"/>
  <ellipse cx="52.5" cy="43" rx="4.2" ry="2.4" fill="#FB923C" opacity="0.5"/>
  <path d="M20 45.5c3.5-3 20.5-3 24 0-1 4.6-6.2 7.5-12 7.5S21 50.1 20 45.5z" fill="#F97316"/>
  <path d="M21.5 46.2c5.6 2.4 15.4 2.4 21 0" stroke="#C2410C" stroke-width="1.4" fill="none" stroke-linecap="round"/>
  <g stroke="#1F2937" stroke-width="2.8" fill="url(#${id}Lens)">
    <circle cx="21.5" cy="32" r="8.6"/>
    <circle cx="42.5" cy="32" r="8.6"/>
  </g>
  <path d="M29.6 31.2q2.4-2.4 4.8 0" stroke="#1F2937" stroke-width="2.6" fill="none" stroke-linecap="round"/>
  <path d="M12.9 30.5l-3.6-1.4M51.1 30.5l3.6-1.4" stroke="#1F2937" stroke-width="2.6" stroke-linecap="round"/>
  <circle cx="22.6" cy="33" r="3.3" fill="#1F2937"/>
  <circle cx="43.6" cy="33" r="3.3" fill="#1F2937"/>
  <circle cx="23.8" cy="31.7" r="1.1" fill="#FFFFFF"/>
  <circle cx="44.8" cy="31.7" r="1.1" fill="#FFFFFF"/>
</g>`;
}

/** Marketplace icon: Quack between code brackets on a dark tile. */
export function duckIconSvg(px = 128): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${px}" height="${px}" viewBox="0 0 128 128">
<defs>
  <linearGradient id="tile" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#22243A"/><stop offset="1" stop-color="#0F1017"/></linearGradient>
  <linearGradient id="br" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#A5B4FC"/><stop offset="1" stop-color="#22D3EE"/></linearGradient>
  <radialGradient id="halo" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#818CF8" stop-opacity="0.35"/><stop offset="1" stop-color="#818CF8" stop-opacity="0"/></radialGradient>
  <linearGradient id="rim" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFFFFF" stop-opacity="0.22"/><stop offset="1" stop-color="#FFFFFF" stop-opacity="0.04"/></linearGradient>
</defs>
<rect width="128" height="128" rx="28" fill="url(#tile)"/>
<circle cx="64" cy="66" r="50" fill="url(#halo)"/>
<g fill="none" stroke="url(#br)" stroke-width="8" stroke-linecap="round" stroke-linejoin="round">
  <path d="M27 40 L11 64 L27 88"/>
  <path d="M101 40 L117 64 L101 88"/>
</g>
${duck(31, 29, 66, "icon")}
<rect x="1" y="1" width="126" height="126" rx="27" fill="none" stroke="url(#rim)" stroke-width="2"/>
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

/**
 * Make model output safe to render in a trusted hover.
 *
 * The code being explained is untrusted and could try to steer the model
 * (prompt injection). The popup only needs text, inline code, bold and lists,
 * so this strips anything that could load or link elsewhere:
 *  - images, which could load remote URLs,
 *  - links, which keep only their text (no command: or http links),
 *  - raw HTML, which is escaped and shown as text.
 */
export function sanitizeModelText(md: string): string {
  return md
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/^\s*\[[^\]]+\]:\s*\S+.*$/gm, "")
    .replace(/<(?=[a-zA-Z\/!?])/g, "&lt;")
    .replace(/\b(?:command|https?|file|vscode|data):\/?\/?[^\s)`]*/gi, (m) => "`" + m + "`");
}
