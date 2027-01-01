import { LcsBudget, type LcsOptions } from "./budget";

/**
 * Line-level diff via Longest Common Subsequence (Hunt–McIlroy style).
 *
 * Pure, zero-dependency. Produces an ordered op list over two line arrays.
 * LCS gives a minimal, deterministic alignment within the configured budget.
 * Larger comparisons keep a reversible coarse alignment instead. Adjacent
 * delete+insert runs become `replace` blocks at a higher layer.
 */

export type EditOp =
  | { op: "equal"; beforeIndex: number; afterIndex: number }
  | { op: "remove"; beforeIndex: number }
  | { op: "add"; afterIndex: number };

/**
 * Compute the LCS-based edit script between two token arrays.
 *
 * The answer is the one the textbook table gives: walking both sides from the
 * start, take an equal pair when there is one, else remove when that keeps the
 * longest common subsequence, else add. Only the cost differs. The table is
 * built for the lines that need it, and keeps one bit per cell:
 *
 * - the equal lines at the start and at the end are left out, so two equal
 *   texts need no table and one edited line needs a tiny one;
 * - so are the lines that are on one side only, so two texts with nothing in
 *   common need none either.
 *
 * What is left is (changed lines that also occur on the other side) squared:
 * 12,500 of them on each side take 20 MB.
 */
export function diffSequences(before: string[], after: string[], options: LcsOptions = {}): EditOp[] & { coarse?: true } {
  return diffSequencesWithBudget(before, after, new LcsBudget(options.maxLcsCells));
}

/** Internal entry point: callers share this budget with their word regions. */
export function diffSequencesWithBudget(before: string[], after: string[], budget: LcsBudget, emitCoarseOps = true): EditOp[] & { coarse?: true } {
  const n = before.length;
  const m = after.length;

  let start = 0;
  while (start < n && start < m && before[start] === after[start]) start++;
  // The changed middle is before[start..endB) and after[start..endA).
  let endB = n;
  let endA = m;
  while (endB > start && endA > start && before[endB - 1] === after[endA - 1]) {
    endB--;
    endA--;
  }

  const ops: EditOp[] & { coarse?: true } = [];
  for (let k = 0; k < start; k++) ops.push({ op: "equal", beforeIndex: k, afterIndex: k });

  const keepsLength = removalTable(before, after, start, endB, endA, budget);
  if (keepsLength === null) {
    ops.coarse = true;
    if (!emitCoarseOps) return ops;
    // Keep the common ends; the complete changed middle remains reversible.
    for (let i = start; i < endB; i++) ops.push({ op: "remove", beforeIndex: i });
    for (let j = start; j < endA; j++) ops.push({ op: "add", afterIndex: j });
    for (let i = endB, j = endA; i < n; i++, j++) ops.push({ op: "equal", beforeIndex: i, afterIndex: j });
    return ops;
  }
  let i = start;
  let j = start;
  while (i < n && j < m) {
    if (before[i] === after[j]) {
      ops.push({ op: "equal", beforeIndex: i++, afterIndex: j++ });
      continue;
    }
    // Past the middle on either side, the shorter rest is the end of the
    // longer one, so the longer one gives way.
    const remove = i < endB && j < endA ? keepsLength(i, j) : n - i >= m - j;
    if (remove) ops.push({ op: "remove", beforeIndex: i++ });
    else ops.push({ op: "add", afterIndex: j++ });
  }
  while (i < n) ops.push({ op: "remove", beforeIndex: i++ });
  while (j < m) ops.push({ op: "add", afterIndex: j++ });

  return ops;
}

/**
 * Whether the longest common subsequence of `before[i..]` and `after[j..]` is
 * as long without `before[i]`, for the middle of two token arrays.
 */
function removalTable(
  before: string[],
  after: string[],
  start: number,
  endB: number,
  endA: number,
  budget: LcsBudget,
): ((i: number, j: number) => boolean) | null {
  if (start === endB || start === endA) return () => true; // no middle: never asked

  const inAfter = new Set<string>();
  for (let j = start; j < endA; j++) inAfter.add(after[j]);
  // A number per shared token: comparing those is cheaper than comparing text.
  const ids = new Map<string, number>();
  const rowOf = new Int32Array(endB - start).fill(-1);
  const rowIds: number[] = [];
  for (let i = start; i < endB; i++) {
    const text = before[i];
    if (!inAfter.has(text)) continue;
    let id = ids.get(text);
    if (id === undefined) ids.set(text, (id = ids.size));
    rowOf[i - start] = rowIds.length;
    rowIds.push(id);
  }
  // A token only `after` has does not change the length, so it reads the
  // column of the next shared one.
  const colOf = new Int32Array(endA - start);
  const colIds: number[] = [];
  for (let j = start; j < endA; j++) {
    colOf[j - start] = colIds.length;
    const id = ids.get(after[j]);
    if (id !== undefined) colIds.push(id);
  }

  const rows = rowIds.length;
  const cols = colIds.length;
  const colId = Int32Array.from(colIds);
  // Check before allocating directions or entering the quadratic loop.
  if (!budget.take(rows * cols)) return null;
  const stride = Math.ceil(cols / 8);
  const bits = new Uint8Array(rows * stride);
  // Lengths for the row below and this one; the column past the end stays 0.
  let below = new Uint32Array(cols + 1);
  let row = new Uint32Array(cols + 1);
  for (let r = rows - 1; r >= 0; r--) {
    const id = rowIds[r];
    const base = r * stride;
    for (let c = cols - 1; c >= 0; c--) {
      const length =
        id === colId[c] ? below[c + 1] + 1 : below[c] >= row[c + 1] ? below[c] : row[c + 1];
      row[c] = length;
      if (length === below[c]) bits[base + (c >> 3)] |= 1 << (c & 7);
    }
    const swap = below;
    below = row;
    row = swap;
  }

  return (i, j) => {
    const r = rowOf[i - start];
    if (r < 0) return true; // only `before` has it
    const c = colOf[j - start];
    return c === cols || (bits[r * stride + (c >> 3)] & (1 << (c & 7))) !== 0;
  };
}
