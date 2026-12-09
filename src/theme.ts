/**
 * Visual identity for the hover popup.
 *
 * VS Code hovers are sanitized Markdown: CSS like backdrop-filter is stripped,
 * and inline `style` may only set color, background-color, display:inline-block
 * and border-radius. So the "glass" look is built from:
 *  - a header drawn as an SVG data-URI image (blurred colour blobs behind a
 *    frosted, translucent pane with a light border), and
 *  - translucent pill labels using 8-digit hex colours (#RRGGBBAA).
 * Older VS Code versions that strip these styles still show readable text.
 */

export type BannerVariant = "explain" | "warning";

const PALETTE = {
  explain: ["#6366F1", "#A855F7", "#06B6D4"],
  warning: ["#F59E0B", "#EF4444", "#F97316"],
} as const;

function xml(s: string): string {
  return s.replace(/[<>&"']/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;", "'": "&apos;" })[c]!);
}

function truncate(s: string, max: number): string {
  return s.length > max ? s.slice(0, max - 1) + "…" : s;
}

/** Frosted-glass header as an <img> tag. */
export function banner(title: string, subtitle: string, variant: BannerVariant = "explain"): string {
  const [a, b, c] = PALETTE[variant];
  const w = 440;
  const h = 58;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
<defs>
  <filter id="blur" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="14"/></filter>
  <linearGradient id="pane" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#FFFFFF" stop-opacity="0.28"/>
    <stop offset="1" stop-color="#FFFFFF" stop-opacity="0.08"/>
  </linearGradient>
  <linearGradient id="edge" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="#FFFFFF" stop-opacity="0.75"/>
    <stop offset="0.5" stop-color="#FFFFFF" stop-opacity="0.15"/>
    <stop offset="1" stop-color="#FFFFFF" stop-opacity="0.5"/>
  </linearGradient>
  <clipPath id="r"><rect x="1" y="1" width="${w - 2}" height="${h - 2}" rx="12"/></clipPath>
</defs>
<g clip-path="url(#r)">
  <rect width="${w}" height="${h}" fill="${a}" opacity="0.82"/>
  <g filter="url(#blur)">
    <circle cx="40" cy="10" r="46" fill="${a}"/>
    <circle cx="210" cy="64" r="52" fill="${b}"/>
    <circle cx="400" cy="6" r="48" fill="${c}"/>
  </g>
  <rect width="${w}" height="${h}" fill="url(#pane)"/>
  <rect x="0" y="0" width="${w}" height="1.5" fill="#FFFFFF" opacity="0.6"/>
</g>
<rect x="1" y="1" width="${w - 2}" height="${h - 2}" rx="12" fill="none" stroke="url(#edge)" stroke-width="1.5"/>
<g font-family="Segoe UI, -apple-system, BlinkMacSystemFont, Ubuntu, sans-serif" fill="#FFFFFF">
  <circle cx="30" cy="29" r="14" fill="#FFFFFF" fill-opacity="0.22" stroke="#FFFFFF" stroke-opacity="0.6"/>
  <path d="M30 20 L32.2 26.8 L39 29 L32.2 31.2 L30 38 L27.8 31.2 L21 29 L27.8 26.8 Z" fill="#FFFFFF"/>
  <text x="54" y="25" font-size="10.5" font-weight="600" letter-spacing="1.6" fill-opacity="0.85">${xml(truncate(subtitle.toUpperCase(), 48))}</text>
  <text x="54" y="44" font-size="16" font-weight="700"${variant === "explain" ? ' font-family="Cascadia Code, SF Mono, Menlo, Consolas, monospace"' : ""}>${xml(truncate(title, 38))}</text>
</g>
</svg>`;
  const uri = "data:image/svg+xml;base64," + Buffer.from(svg, "utf8").toString("base64");
  return `<img src="${uri}" width="${w}" height="${h}" alt="Function Explainer: ${xml(title)}">`;
}

/** Translucent rounded label. Colour is 6-digit hex; alpha is added here. */
export function pill(text: string, hex: string, alpha = "D9"): string {
  return `<span style="color:#FFFFFF;background-color:${hex}${alpha};display:inline-block;border-radius:6px;">&nbsp;${text}&nbsp;</span>`;
}

const SECTIONS: [RegExp, string, string][] = [
  [/^\s*\*\*What it does:?\*\*:?/im, "What it does", "#6366F1"],
  [/^\s*\*\*Inputs:?\*\*:?/im, "Inputs", "#A855F7"],
  [/^\s*\*\*Returns:?\*\*:?/im, "Returns", "#0891B2"],
  [/^\s*\*\*Side effects:?\*\*:?/im, "Side effects", "#D97706"],
];

/** Swap the model's bold section labels for coloured pills. Unknown text is left alone. */
export function decorateSections(markdown: string): string {
  let out = markdown;
  for (const [re, label, colour] of SECTIONS) {
    out = out.replace(re, (m) => {
      const lead = /^\s*/.exec(m)?.[0] ?? "";
      return `${lead}${pill(label, colour)}&nbsp;`;
    });
  }
  return out;
}

export function brandTag(): string {
  return pill("✦ Function Explainer", "#6366F1", "99");
}
