export function rrf(lists: number[][], k: number, topN: number, weights?: number[]): number[] {
  const score = new Map<number, number>()
  lists.forEach((list, listIdx) => {
    const w = weights?.[listIdx] ?? 1
    list.forEach((id, i) => {
      score.set(id, (score.get(id) ?? 0) + w / (k + i + 1))
    })
  })
  return [...score]
    .sort((a, b) => b[1] - a[1])
    .slice(0, topN)
    .map(([id]) => id)
}
