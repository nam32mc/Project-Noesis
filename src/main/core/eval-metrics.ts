// Metric retrieval cho eval harness (plan W10-T2). THUẦN — không import electron/db.

export function firstHitRank(isGold: boolean[]): number | null {
  const i = isGold.indexOf(true)
  return i < 0 ? null : i + 1
}

export function hitAtK(ranks: (number | null)[], k: number): number {
  return ranks.length ? ranks.filter((r) => r !== null && r <= k).length / ranks.length : 0
}

export function mrr(ranks: (number | null)[]): number {
  return ranks.length
    ? ranks.reduce<number>((s, r) => s + (r ? 1 / r : 0), 0) / ranks.length
    : 0
}
