import assert from "node:assert/strict";
import test from "node:test";
import { computeDiff, diffLineSegments, diffSequences, mergeLines, parseUnifiedDiff } from "../src/index";

const before = "prefix\na\nb\na\nb\nsuffix";
const after = "prefix\nb\na\nb\na\nsuffix";

test("over-budget alignment keeps the common ends and marks a coarse result", () => {
  const result = computeDiff(before, after, { maxLcsCells: 0 });
  assert.equal(result.coarse, true);
  assert.deepEqual(result.hunks.map(h => h.type), ["equal", "replace", "equal"]);
  assert.deepEqual(result.hunks[1].lines.filter(l => l.side === "before").map(l => l.text), ["a", "b", "a", "b"]);
  assert.deepEqual(result.hunks[1].lines.filter(l => l.side === "after").map(l => l.text), ["b", "a", "b", "a"]);
  assert.equal(result.hunks[1].segments, undefined);
});

test("coarse diffs still accept and reject to the exact original documents", () => {
  const result = computeDiff(before, after, { maxLcsCells: 0 });
  const accepted = Object.fromEntries(result.hunks.map(h => [h.id, "accepted"]));
  const rejected = Object.fromEntries(result.hunks.map(h => [h.id, "rejected"]));
  assert.deepEqual(mergeLines(result, accepted), after.split("\n"));
  assert.deepEqual(mergeLines(result, rejected), before.split("\n"));
});

test("a word budget fallback marks the entire line changed", () => {
  const result = diffLineSegments("same a b end", "same b a end", 0, undefined, { maxLcsCells: 0 });
  assert.equal(result.coarse, true);
  assert.deepEqual(result.before, [{ op: "remove", text: "same a b end" }]);
  assert.deepEqual(result.after, [{ op: "add", text: "same b a end" }]);
});

test("all word pairs in a diff share one call budget", () => {
  const result = computeDiff(["a b c", "d e f"], ["c b a", "f e d"], { maxLcsCells: 25 });
  assert.equal(result.coarse, true);
  const pairs = result.hunks.flatMap(h => h.segments ?? []);
  assert.equal(pairs[0].coarse, undefined);
  assert.equal(pairs[1].coarse, true);
});

test("unified hunks and files share one budget too", () => {
  const patch = "--- a/one\n+++ b/one\n@@ -1 +1 @@\n-a b c\n+c b a\n--- a/two\n+++ b/two\n@@ -1 +1 @@\n-d e f\n+f e d\n";
  const result = parseUnifiedDiff(patch, { maxLcsCells: 25 });
  assert.equal(result[0].coarse, undefined);
  assert.equal(result[1].coarse, true);
});

test("cheap exact cases do not claim coarseness or consume a table budget", () => {
  assert.equal(computeDiff("a\nb", "a\nb", { maxLcsCells: 0 }).coarse, undefined);
  assert.equal(computeDiff("a", "z", { maxLcsCells: 0 }).coarse, undefined);
  assert.equal(diffSequences(["a", "b"], ["b", "a"], { maxLcsCells: 0 }).coarse, true);
});

test("an app can choose a stricter budget but invalid settings are refused", () => {
  for (const maxLcsCells of [-1, 0.5, NaN, Infinity, Number.MAX_SAFE_INTEGER + 1]) {
    assert.throws(() => computeDiff("a", "b", { maxLcsCells }), RangeError);
    assert.throws(() => parseUnifiedDiff("", { maxLcsCells }), RangeError);
  }
});
