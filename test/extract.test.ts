import { test } from "node:test";
import assert from "node:assert/strict";
import { findEnclosingFunction, guessName, looksLikeFunction } from "../src/extract";
import { ExplanationCache, Explainer } from "../src/explainer";

const py = `import os

@cache
def load(path, mode="r",
         encoding=None):
    """Read a file."""
    if not os.path.exists(path):
        return None

    with open(path, mode) as f:
        return f.read()

class A:
    def method(self, x):
        def inner(y):
            return y * 2
        return inner(x) + self.z

    async def other(self):
        pass
`.split("\n");

test("python: top-level function with decorator and multi-line signature", () => {
  const s = findEnclosingFunction(py, 9, "python")!;
  assert.equal(s.name, "load");
  assert.equal(s.startLine, 2);
  assert.equal(s.endLine, 10);
});

test("python: innermost function wins", () => {
  assert.equal(findEnclosingFunction(py, 15, "python")!.name, "inner");
  assert.equal(findEnclosingFunction(py, 16, "python")!.name, "method");
  assert.equal(findEnclosingFunction(py, 19, "python")!.name, "other");
});

test("python: outside any function", () => {
  assert.equal(findEnclosingFunction(py, 0, "python"), undefined);
  assert.equal(findEnclosingFunction(py, 12, "python"), undefined);
});

const js = `/**
 * Adds.
 */
export function add(a: number, b: number): number {
  const s = "}{";  // braces in strings
  return a + b;
}

const double = (x) => x * 2;

const fetchUser = async (id: string) => {
  if (!id) { throw new Error("no id"); }
  return db.get(id);
};

class Svc {
  private async load<T>(key: string): Promise<T> {
    if (key) {
      return this.cache[key];
    }
    return null as T;
  }
}

const multi = (
  a,
  b,
) => {
  return a - b;
};
`.split("\n");

test("js/ts: function declaration with JSDoc and braces in strings", () => {
  const s = findEnclosingFunction(js, 5, "typescript")!;
  assert.equal(s.name, "add");
  assert.equal(s.startLine, 0);
  assert.equal(s.endLine, 6);
});

test("js/ts: expression arrow function", () => {
  const s = findEnclosingFunction(js, 8, "javascript")!;
  assert.equal(s.name, "double");
  assert.equal(s.endLine, 8);
});

test("js/ts: async arrow with block body", () => {
  const s = findEnclosingFunction(js, 11, "typescript")!;
  assert.equal(s.name, "fetchUser");
  assert.equal(s.startLine, 10);
  assert.equal(s.endLine, 13);
});

test("js/ts: class method, not the if block", () => {
  const s = findEnclosingFunction(js, 18, "typescript")!;
  assert.equal(s.name, "load");
  assert.equal(s.endLine, 21);
});

test("js/ts: arrow with params over several lines", () => {
  const s = findEnclosingFunction(js, 28, "javascript")!;
  assert.equal(s.name, "multi");
  assert.equal(s.startLine, 24);
  assert.equal(s.endLine, 29);
});

test("selection helpers", () => {
  assert.equal(guessName("def foo(a):\n    return a", "python"), "foo");
  assert.equal(guessName("function bar() {\n}", "javascript"), "bar");
  assert.equal(looksLikeFunction("foo", "python"), false);
  assert.equal(looksLikeFunction("def foo(a):\n    return a", "python"), true);
});

test("cache: LRU eviction and persistence", () => {
  const data = new Map<string, unknown>();
  const store = { get: <T>(k: string) => data.get(k) as T, update: async (k: string, v: unknown) => { data.set(k, v); } };
  const c = new ExplanationCache(store, 2);
  c.set("a", { text: "1" }); c.set("b", { text: "2" }); c.get("a"); c.set("c", { text: "3" });
  assert.equal(c.get("b"), undefined);
  assert.equal(c.get("a")?.text, "1");
  const reloaded = new ExplanationCache(store, 2);
  assert.equal(reloaded.get("c")?.text, "3");
});

test("cache key ignores whitespace-only changes but not code changes", () => {
  const e = new Explainer(new ExplanationCache(undefined), async () => undefined);
  const s = { model: "m", effort: "low" as const, maxTokens: 100, asides: true };
  const base = { name: "f", language: "python", fileName: "a.py" };
  const k1 = e.cacheKey({ ...base, code: "def f(x):\n    return x" }, s);
  const k2 = e.cacheKey({ ...base, code: "def f(x):\n\n        return x  " }, s);
  const k3 = e.cacheKey({ ...base, code: "def f(x):\n    return x + 1" }, s);
  assert.equal(k1, k2);
  assert.notEqual(k1, k3);
});
