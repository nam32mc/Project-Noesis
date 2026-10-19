export function l2normalize(v: number[]): Float32Array {
  const arr = new Float32Array(v)
  let sumSq = 0
  for (let i = 0; i < arr.length; i++) {
    sumSq += arr[i] * arr[i]
  }

  const norm = Math.sqrt(sumSq)
  if (norm > 0) {
    for (let i = 0; i < arr.length; i++) {
      arr[i] /= norm
    }
  }

  return arr
}

export function cosine(a: Float32Array | number[], b: Float32Array | number[]): number {
  if (a.length !== b.length || a.length === 0) return 0

  let dot = 0
  let normA = 0
  let normB = 0

  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i]
    normA += a[i] * a[i]
    normB += b[i] * b[i]
  }

  const denominator = Math.sqrt(normA) * Math.sqrt(normB)
  if (denominator === 0) return 0
  return dot / denominator
}

export function toBuffer(f: Float32Array): Buffer {
  return Buffer.from(f.buffer, f.byteOffset, f.byteLength)
}
