/** How many of each thing, by id. Whole numbers, and nothing is ever listed as 0. */
export type Counts = Record<string, number>;

export function addCounts(into: Counts, extra: Readonly<Counts>): void {
  for (const [id, count] of Object.entries(extra)) setCount(into, id, (into[id] ?? 0) + count);
}

export function subtractCounts(from: Counts, amount: Readonly<Counts>): void {
  for (const [id, count] of Object.entries(amount)) setCount(from, id, (from[id] ?? 0) - count);
}

export function hasCounts(have: Readonly<Counts>, needed: Readonly<Counts>): boolean {
  return Object.entries(needed).every(([id, count]) => (have[id] ?? 0) >= count);
}

export function isCounts(value: unknown, knownId: (id: string) => boolean): value is Counts {
  return (
    typeof value === 'object' &&
    value !== null &&
    !Array.isArray(value) &&
    Object.entries(value).every(([id, count]) => knownId(id) && Number.isSafeInteger(count) && count > 0)
  );
}

function setCount(counts: Counts, id: string, count: number): void {
  if (count === 0) delete counts[id];
  else counts[id] = count;
}
