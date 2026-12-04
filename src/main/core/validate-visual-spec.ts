import { compile } from 'mathjs'
import type { VisualSpec } from '@shared/visual-spec'

export function validateVisualSpecMath(spec: VisualSpec): { ok: boolean; error?: string } {
  if (spec.kind !== 'calculus_2d') {
    return { ok: true }
  }

  try {
    const fn = compile(spec.expr)
    const [xMin, xMax] = spec.xRange[0] < spec.xRange[1] ? spec.xRange : [-5, 5]
    let validCount = 0
    for (let i = 0; i <= 6; i++) {
      const x = xMin + ((xMax - xMin) * i) / 6
      try {
        const y = fn.evaluate({ x })
        if (typeof y === 'number' && Number.isFinite(y)) validCount++
      } catch {
        // bỏ qua điểm bất định đơn lẻ (vd 1/x tại x=0)
      }
    }
    if (validCount < 2) {
      return { ok: false, error: `Biểu thức "${spec.expr}" không trả về giá trị hữu hạn trên [${xMin}, ${xMax}]` }
    }
    if (spec.compareExpr) {
      compile(spec.compareExpr)
    }
    return { ok: true }
  } catch (err) {
    return {
      ok: false,
      error: `Lỗi cú pháp Math.js ở "${spec.expr}": ${err instanceof Error ? err.message : String(err)}`
    }
  }
}
