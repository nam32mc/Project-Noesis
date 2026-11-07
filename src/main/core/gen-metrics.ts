// Metric sinh câu trả lời kiểu RAGAS (plan W10-T3). THUẦN. Vector vào đã L2-normalize
// (cosine = dot).

export const ratio = (flags: boolean[]): number =>
  flags.length ? flags.filter(Boolean).length / flags.length : 0

// Average precision@K
export function contextPrecision(rel: boolean[]): number {
  let hit = 0
  let sum = 0
  rel.forEach((r, i) => {
    if (r) {
      hit++
      sum += hit / (i + 1)
    }
  })
  return hit === 0 ? 0 : sum / hit
}

function dot(a: Float32Array, b: Float32Array): number {
  let s = 0
  for (let i = 0; i < a.length; i++) s += a[i] * b[i]
  return s
}

export const meanCosine = (qv: Float32Array, vs: Float32Array[]): number =>
  vs.length ? vs.reduce((s, v) => s + dot(qv, v), 0) / vs.length : 0
