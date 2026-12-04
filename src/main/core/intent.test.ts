import { describe, it, expect } from 'vitest'
import { classifyQuickIntent, normalizeVietnamese, shouldGenerateVisual } from './intent'

describe('normalizeVietnamese', () => {
  it('lowercases, trims, converts đ to d, and strips diacritics', () => {
    expect(normalizeVietnamese('  Đạo Hàm & Chào Bạn!  ')).toBe('dao ham & chao ban!')
  })
})

describe('classifyQuickIntent', () => {
  const sampleFiles = ['chuong4doan1.pdf', 'DoAn1_TranSonNam.pdf', 'OOP.pptx']

  it.each([
    'hi',
    'Hello',
    'hello!',
    'hey',
    'yo',
    'alo',
    'chào',
    'chao',
    'xin chào',
    'xin chao!',
    'chào bạn',
    'chao ban',
    'chào Noesis',
    'hello noesis',
    'cảm ơn',
    'cam on',
    'cảm ơn bạn',
    'cam on nhe',
    'cảm ơn nhiều!',
    'thanks',
    'thank you',
    'tks',
    'bye',
    'tạm biệt',
    'tam biet',
    'hẹn gặp lại',
    'ok',
    'oke',
    'hiểu rồi',
    'đã hiểu',
    'bạn là ai',
    'bạn tên gì?',
    'bạn làm được gì?'
  ])('classifies pure social message "%s" as chitchat', (input) => {
    expect(classifyQuickIntent(input, undefined, sampleFiles)).toBe('chitchat')
  })

  it('keeps "ok" / "có" as full when the last assistant message ended with a question', () => {
    const aiQuestion = 'Bạn có muốn mình vẽ mô phỏng lực hồi chuyển gyro không?'
    expect(classifyQuickIntent('ok', aiQuestion, sampleFiles)).toBe('full')
    expect(classifyQuickIntent('oke', aiQuestion, sampleFiles)).toBe('full')
    expect(classifyQuickIntent('có', aiQuestion, sampleFiles)).toBe('full')
    expect(classifyQuickIntent('được', aiQuestion, sampleFiles)).toBe('full')
    expect(classifyQuickIntent('tiếp đi', aiQuestion, sampleFiles)).toBe('full')
    expect(classifyQuickIntent('yes', aiQuestion, sampleFiles)).toBe('full')
  })

  it('detects question even when followed by a lesson markdown link', () => {
    const aiWithLink =
      'Mình đã giải thích cơ bản rồi. Bạn có muốn mình thêm thanh trượt lực gyro vào hình không?\n\n[Mô phỏng SE(3)](lesson:abc-123)'
    expect(classifyQuickIntent('ok bạn', aiWithLink, sampleFiles)).toBe('full')
  })

  it('still returns chitchat for "ok" when last assistant message did NOT end with a question', () => {
    const aiStatement =
      'Ma trận quán tính luôn xác định dương.\n\n[Tính Chất Ma Trận](lesson:xyz-1)'
    expect(classifyQuickIntent('ok', aiStatement, sampleFiles)).toBe('chitchat')
  })

  it.each([
    'chào, giải thích chương 4',
    'hello, tóm tắt file chuong4doan1.pdf',
    'lực gyro là gì',
    'phần mô phỏng chưa rõ lắm',
    'dạy tôi về đạo hàm',
    'tại sao M(θ) xác định dương?',
    'x^2 + 2x + 1 = 0',
    'SE(3)',
    'chuong4doan1',
    'OOP.pptx',
    'hôm nay ăn gì',
    'viết giúp mình một đoạn code python sắp xếp mảng nhé'
  ])('routes "%s" to full pipeline (never swallows study, file, math, or off-topic)', (input) => {
    expect(classifyQuickIntent(input, undefined, sampleFiles)).toBe('full')
  })

  it('routes messages longer than 40 characters to full', () => {
    expect(
      classifyQuickIntent(
        'xin chào bạn nhé hôm nay chúng ta cùng học bài mới nha',
        undefined,
        sampleFiles
      )
    ).toBe('full')
  })
})

describe('shouldGenerateVisual', () => {
  it.each([
    'Liệt kê các định lý quan trọng',
    'Tóm tắt các khái niệm chính',
    'Tổng hợp nội dung chương 4',
    'Kể tên các tính chất của ma trận quán tính'
  ])('returns false for pure text/overview query "%s"', (q) => {
    expect(shouldGenerateVisual(q)).toBe(false)
  })

  it.each([
    'Dạy tôi về đạo hàm',
    'Lực gyro trong SE(3) để làm gì?',
    'Liệt kê và vẽ sơ đồ các định lý quan trọng',
    'Tóm tắt kèm mô phỏng trực quan cho chương 4',
    'Vẽ đồ thị hàm y = x^2 - 2x'
  ])('returns true for visual-worthy or explicit-visual query "%s"', (q) => {
    expect(shouldGenerateVisual(q)).toBe(true)
  })
})
