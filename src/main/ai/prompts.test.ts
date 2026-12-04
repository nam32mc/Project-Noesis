import { describe, it, expect } from 'vitest'
import { buildChitchatSystem, buildSystemPrompt } from './prompts'

describe('buildSystemPrompt', () => {
  it('uses subject-agnostic component catalog and offline sandbox assets for Cloud visual mode', () => {
    const prompt = buildSystemPrompt({
      mode: 'visual',
      depth: 'detailed',
      isLocal: false
    })

    expect(prompt).not.toContain('2–4 câu tóm tắt cốt lõi')
    expect(prompt).not.toContain('Gauss-Jordan')
    expect(prompt).toContain('Trực giác & Bản chất')
    expect(prompt).toContain('Component Catalog')
    expect(prompt).toContain('noesis-spec')
    expect(prompt).toContain('noesis-lesson://assets/chart.umd.js')
    expect(prompt).toContain('noesis-lesson://assets/math.js')
    expect(prompt).toContain('noesis-lesson://assets/katex.min.js')
  })

  it('uses compact catalog-only prompt without raw HTML sandbox for Local 9B visual mode', () => {
    const prompt = buildSystemPrompt({
      mode: 'visual',
      depth: 'balanced',
      isLocal: true
    })

    expect(prompt).toContain('Component Catalog')
    expect(prompt).toContain('noesis-spec')
    expect(prompt).not.toContain('noesis-lesson://assets/chart.umd.js')
    expect(prompt).toContain('Độ sâu VỪA')
  })

  it('injects simulation upgrade instructions on follow-up when previous lesson exists', () => {
    const prompt = buildSystemPrompt({
      mode: 'visual',
      depth: 'detailed',
      isLocal: false,
      hasPreviousLesson: true
    })

    expect(prompt).toContain('=== MÔ PHỎNG TRƯỚC ĐÓ ===')
    expect(prompt).toContain('nâng cấp từ bản trước')
  })

  it('respects concise, balanced, and detailed depths for rag and socratic modes', () => {
    const ragConcise = buildSystemPrompt({ mode: 'rag', depth: 'concise', isLocal: false })
    const ragDetailed = buildSystemPrompt({ mode: 'rag', depth: 'detailed', isLocal: false })
    const socratic = buildSystemPrompt({
      mode: 'socratic',
      depth: 'detailed',
      isLocal: false,
      reveal: false
    })
    const socraticReveal = buildSystemPrompt({
      mode: 'socratic',
      depth: 'detailed',
      isLocal: false,
      reveal: true
    })

    expect(ragConcise).toContain('Độ sâu NGẮN GỌN')
    expect(ragDetailed).toContain('Độ sâu GIẢNG KỸ')
    expect(socratic).toContain('gia sư Socratic')
    expect(socratic).toContain('~180–240 từ')
    expect(socraticReveal).toContain('Độ sâu GIẢNG KỸ')
    expect(socraticReveal).not.toContain('KHÔNG đưa đáp án hoàn chỉnh ngay')
  })

  it('builds a concise chitchat system prompt forbidding HTML blocks and mentioning open files', () => {
    const prompt = buildChitchatSystem(['chuong4doan1.pdf', 'OOP.pptx'])
    expect(prompt).toContain('chuong4doan1.pdf')
    expect(prompt).toContain('OOP.pptx')
    expect(prompt).toContain('TUYỆT ĐỐI không tạo khối')
  })

  it('includes soft off-topic redirection and suppresses HTML for clearly off-topic prompts in visual & rag modes', () => {
    const visualPrompt = buildSystemPrompt({
      mode: 'visual',
      depth: 'detailed',
      isLocal: false
    })
    const ragPrompt = buildSystemPrompt({
      mode: 'rag',
      depth: 'balanced',
      isLocal: false
    })

    expect(visualPrompt).toContain('Ngoại lệ cho câu ngoài học tập')
    expect(visualPrompt).toContain('KHÔNG tạo khối')
    expect(visualPrompt).toContain('KHÔNG tự in chuỗi "=== ĐOẠN TÀI LIỆU ==="')
    expect(ragPrompt).toContain('Chống lan man ngoài học tập')
    expect(ragPrompt).toContain('TUYỆT ĐỐI KHÔNG tự viết ra chuỗi "=== ĐOẠN TÀI LIỆU ==="')
  })
})
