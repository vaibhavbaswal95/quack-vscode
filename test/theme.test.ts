import { test } from "node:test";
import assert from "node:assert/strict";
import { banner, decorateSections, pill } from "../src/theme";

// Mirrors VS Code's hover sanitizer: only these inline styles survive.
const ALLOWED_STYLE = /^(color\:(#[0-9a-fA-F]+|var\(--vscode(-[a-zA-Z0-9]+)+\));)?(background-color\:(#[0-9a-fA-F]+|var\(--vscode(-[a-zA-Z0-9]+)+\));)?(display\:inline-block;)?(border-radius:[0-9]+px;)?$/;

test("pill styles pass VS Code's hover style filter", () => {
  const style = /style="([^"]+)"/.exec(pill("Inputs", "#A855F7"))![1];
  assert.match(style, ALLOWED_STYLE);
});

test("section labels become pills, other text untouched", () => {
  const out = decorateSections("**What it does:** adds.\n\n**Inputs**\n- `a`: used\n\n**Returns:** sum\n\nplain **bold**");
  assert.equal((out.match(/<span /g) ?? []).length, 3);
  assert.ok(out.includes("plain **bold**"));
  assert.ok(!out.includes("**Inputs**"));
});

test("banner is a data-URI image with escaped, truncated title", () => {
  const html = banner("<script>alert(1)</script>" + "x".repeat(60), "Function Explainer");
  assert.match(html, /^<img src="data:image\/svg\+xml;base64,[A-Za-z0-9+/=]+" width="440" height="58"/);
  const svg = Buffer.from(/base64,([^"]+)/.exec(html)![1], "base64").toString();
  assert.ok(!svg.includes("<script>"));
  assert.ok(svg.includes("…"));
  assert.ok(!/alt="[^"]*<script>/.test(html));
});
