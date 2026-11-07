// Áp dụng thứ hạng do LLM trả về lên danh sách ứng viên (plan W10-T1).
// ranking: chỉ số 1-based từ LLM. Mọi giá trị lỗi (trùng, ngoài phạm vi) bị bỏ;
// phần tử thiếu giữ thứ tự cũ, xếp cuối.
export function applyRanking(n: number, ranking: number[]): number[] {
  const seen = new Set<number>()
  const order: number[] = []
  for (const r of ranking) {
    const i = r - 1
    if (Number.isInteger(i) && i >= 0 && i < n && !seen.has(i)) {
      seen.add(i)
      order.push(i)
    }
  }
  for (let i = 0; i < n; i++) {
    if (!seen.has(i)) order.push(i)
  }
  return order // chỉ số 0-based theo thứ hạng mới
}
