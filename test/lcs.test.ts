import { test } from "node:test";
import assert from "node:assert/strict";
import { diffSequences, type EditOp } from "../src/diff/lcs";

/** The textbook table: every cell, for every pair. The reference for the answer. */
function reference(before: string[], after: string[]): EditOp[] {
  const n = before.length;
  const m = after.length;
  const dp = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--)
    for (let j = m - 1; j >= 0; j--)
      dp[i][j] = before[i] === after[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
  const ops: EditOp[] = [];
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (before[i] === after[j]) ops.push({ op: "equal", beforeIndex: i++, afterIndex: j++ });
    else if (dp[i + 1][j] >= dp[i][j + 1]) ops.push({ op: "remove", beforeIndex: i++ });
    else ops.push({ op: "add", afterIndex: j++ });
  }
  while (i < n) ops.push({ op: "remove", beforeIndex: i++ });
  while (j < m) ops.push({ op: "add", afterIndex: j++ });
  return ops;
}

test("diffSequences gives the textbook answer for every pair of short texts", () => {
  const texts: string[][] = [[]];
  for (let from = 0, size = 0; size < 5; size++) {
    const to = texts.length;
    for (; from < to; from++) for (const c of ["a", "b", "c"]) texts.push([...texts[from], c]);
  }
  let wrong = 0;
  for (const a of texts) for (const b of texts) if (JSON.stringify(diffSequences(a, b)) !== JSON.stringify(reference(a, b))) wrong++;
  assert.equal(texts.length, 364);
  assert.equal(wrong, 0);
});

test("diffSequences gives the textbook answer for longer texts, from alike to unrelated", () => {
  let seed = 7;
  const random = (n: number) => (seed = (seed * 1103515245 + 12345) % 2147483648) % n;
  for (let round = 0; round < 600; round++) {
    const words = [2, 5, 30, 400][round % 4];
    const a = Array.from({ length: random(60) }, () => `w${random(words)}`);
    const b = round % 2 ? Array.from({ length: random(60) }, () => `w${random(words)}`) : a.slice();
    for (let k = random(6); k > 0; k--) b.splice(random(b.length + 1), random(3), `w${random(words)}`);
    assert.deepEqual(diffSequences(a, b), reference(a, b));
  }
});

// A full table for these is ten billion cells: it runs out of memory.
const big = Array.from({ length: 100_000 }, (_, i) => (i % 3 ? `line ${i}` : ""));

test("diffSequences compares two equal large texts", () => {
  const ops = diffSequences(big, big.slice());
  assert.equal(ops.length, big.length);
  assert.ok(ops.every((o) => o.op === "equal"));
});

test("diffSequences compares a large text with one edited line", () => {
  const edited = big.slice();
  edited[50_000] = "edited";
  assert.deepEqual(diffSequences(big, edited).filter((o) => o.op !== "equal"), [
    { op: "remove", beforeIndex: 50_000 },
    { op: "add", afterIndex: 50_000 },
  ]);
});

test("diffSequences compares two large texts with nothing in common", () => {
  const ops = diffSequences(big.map((_, i) => `a${i}`), big.map((_, i) => `b${i}`));
  assert.equal(ops.length, big.length * 2);
});
