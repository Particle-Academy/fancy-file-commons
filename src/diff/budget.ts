/** One allocation/work budget, shared by every alignment in a public call. */
export const DEFAULT_MAX_LCS_CELLS = 256_000_000;

export interface LcsOptions {
  maxLcsCells?: number;
}

export class LcsBudget {
  private remaining: number;

  constructor(maxCells = DEFAULT_MAX_LCS_CELLS) {
    if (!Number.isSafeInteger(maxCells) || maxCells < 0) {
      throw new RangeError("maxLcsCells must be a non-negative safe integer");
    }
    this.remaining = maxCells;
  }

  take(cells: number): boolean {
    if (cells > this.remaining) return false;
    this.remaining -= cells;
    return true;
  }
}
