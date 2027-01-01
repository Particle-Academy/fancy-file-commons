import { LcsBudget, type LcsOptions } from "./budget";

export type EditOp =
  | { op: "equal"; beforeIndex: number; afterIndex: number }
  | { op: "remove"; beforeIndex: number }
  | { op: "add"; afterIndex: number };

/** Exact deletion-first alignment within a whole-call work budget. */
export function diffSequences(before: string[], after: string[], options: LcsOptions = {}): EditOp[] & {coarse?: true} {
  return diffSequencesWithBudget(before, after, new LcsBudget(options.maxLcsCells));
}

/** Internal: line regions and word segments share the same budget. */
export function diffSequencesWithBudget(before: string[], after: string[], budget: LcsBudget, emitCoarseOps = true): EditOp[] & {coarse?: true} {
  const n=before.length, m=after.length;
  const ops: EditOp[] & {coarse?: true}=[];
  let start=0;
  while(start<n && start<m && before[start]===after[start]) {
    ops.push({op:"equal",beforeIndex:start,afterIndex:start});start++;
  }
  const remaining=new Set(after.slice(start));
  const shared=before.slice(start).some(line=>remaining.has(line));
  if(!shared) {
    for(let i=start;i<n;i++)ops.push({op:"remove",beforeIndex:i});
    for(let j=start;j<m;j++)ops.push({op:"add",afterIndex:j});
    return ops;
  }
  const rows=n-start, cols=m-start;
  if(!budget.take(rows*cols)) {
    ops.coarse=true;
    if(!emitCoarseOps)return ops;
    let endB=n,endA=m;
    while(endB>start&&endA>start&&before[endB-1]===after[endA-1]){endB--;endA--;}
    for(let i=start;i<endB;i++)ops.push({op:"remove",beforeIndex:i});
    for(let j=start;j<endA;j++)ops.push({op:"add",afterIndex:j});
    for(let i=endB,j=endA;i<n;i++,j++)ops.push({op:"equal",beforeIndex:i,afterIndex:j});
    return ops;
  }
  // Keep the old table's exact tie choices. In particular, do not force a
  // common suffix into the alignment while an exact answer is affordable.
  const stride=Math.ceil(cols/8),bits=new Uint8Array(rows*stride);
  let below=new Uint32Array(cols+1),row=new Uint32Array(cols+1);
  for(let r=rows-1;r>=0;r--) {
    for(let c=cols-1;c>=0;c--) {
      row[c]=before[start+r]===after[start+c]?below[c+1]+1:Math.max(below[c],row[c+1]);
      if(below[c]>=row[c+1])bits[r*stride+(c>>3)]|=1<<(c&7);
    }
    const swap=below;below=row;row=swap;
  }
  let i=start,j=start;
  while(i<n&&j<m) {
    if(before[i]===after[j])ops.push({op:"equal",beforeIndex:i++,afterIndex:j++});
    else if(bits[(i-start)*stride+((j-start)>>3)]&(1<<((j-start)&7)))ops.push({op:"remove",beforeIndex:i++});
    else ops.push({op:"add",afterIndex:j++});
  }
  while(i<n)ops.push({op:"remove",beforeIndex:i++});
  while(j<m)ops.push({op:"add",afterIndex:j++});
  return ops;
}
