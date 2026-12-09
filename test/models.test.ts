import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "fs";
import { estimateCost, formatCost, formatTokens, MODELS, modelInfo, shortModelName } from "../src/models";

test("cost uses input, output, cache read and cache write prices", () => {
  // Opus 5.5: $4 in, $20 out, $0.20 cache read, cache write 1.25x input.
  const c = estimateCost({ model: "claude-opus-5-5", inputTokens: 1000, outputTokens: 200, cacheReadTokens: 2000, cacheWriteTokens: 400 })!;
  const expected = (1000 * 4 + 200 * 20 + 2000 * 0.2 + 400 * 5) / 1e6;
  assert.ok(Math.abs(c - expected) < 1e-12);
});

test("unknown model has no cost; dated ids match their family", () => {
  assert.equal(estimateCost({ model: "claude-future-9", inputTokens: 1, outputTokens: 1, cacheReadTokens: 0, cacheWriteTokens: 0 }), undefined);
  assert.equal(modelInfo("claude-haiku-4-5-20251001")?.id, "claude-haiku-4-5");
  assert.equal(modelInfo("claude-opus-5")?.id, "claude-opus-5");
  assert.equal(shortModelName("claude-sonnet-5-5"), "Sonnet 5.5");
});

test("formatting", () => {
  assert.equal(formatCost(0.0084), "$0.0084");
  assert.equal(formatCost(0.0123), "$0.012");
  assert.equal(formatCost(0.00001), "<$0.0001");
  assert.equal(formatTokens(1204), "1,204");
  assert.equal(formatTokens(15300), "15.3k");
});

test("settings dropdown lists exactly the built-in models", () => {
  const pkg = JSON.parse(readFileSync("package.json", "utf8"));
  const prop = pkg.contributes.configuration.properties["functionExplainer.model"];
  assert.deepEqual(prop.enum, MODELS.map((m) => m.id));
  assert.equal(prop.enumDescriptions.length, MODELS.length);
  assert.ok(prop.enum.includes(prop.default));
});
