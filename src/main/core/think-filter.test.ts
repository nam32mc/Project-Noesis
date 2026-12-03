import { describe, it, expect } from 'vitest'
import { createThinkStreamFilter, stripThinking } from './think-filter'

describe('think-filter', () => {
  it('keeps normal text and math inequalities untouched', () => {
    const input = 'Nếu $a < b$ và $x < think$ thì hệ phương trình có nghiệm.'
    expect(stripThinking(input)).toBe(input)

    const filter = createThinkStreamFilter()
    expect(filter.push('Nếu $a < b$ ') + filter.push('và $x < think$') + filter.flush()).toBe(
      'Nếu $a < b$ và $x < think$'
    )
  })

  it('strips multiline <think> and <thinking> blocks', () => {
    const input = '<think>\nWait, rule 2...\nLine 2\n</think>\n\nĐây là câu trả lời [C1].'
    expect(stripThinking(input)).toBe('Đây là câu trả lời [C1].')

    const input2 = 'Đầu <THINKING>suy luận dài\nnhiều dòng</THINKING> cuối'
    expect(stripThinking(input2)).toBe('Đầu  cuối')
  })

  it('handles orphan </think> closing tags by discarding preceding trace', () => {
    const input = 'Wait, rule 2 says only use valid ids.\n</think>\nMa trận khả nghịch khi det(A) != 0.'
    expect(stripThinking(input)).toBe('Ma trận khả nghịch khi det(A) != 0.')

    const f1 = createThinkStreamFilter()
    expect(f1.push('Wait, rule 2\n</think>\nĐáp án đúng') + f1.flush()).toBe('\nĐáp án đúng')

    const f2 = createThinkStreamFilter()
    expect(f2.push('</thi') + f2.push('nk>\nĐáp án đúng') + f2.flush()).toBe('\nĐáp án đúng')
  })

  it('handles tags split across multiple stream chunks', () => {
    const filter = createThinkStreamFilter()
    const chunks = ['Kết quả: ', '<th', 'ink>suy luận ', 'nội bộ</t', 'hink>', '42']
    const out = chunks.map((c) => filter.push(c)).join('') + filter.flush()
    expect(out).toBe('Kết quả: 42')
  })

  it('strips <thinking> tags split across chunks', () => {
    const filter = createThinkStreamFilter()
    const chunks = ['<think', 'ing>hidden steps</thin', 'king>Hiển thị']
    const out = chunks.map((c) => filter.push(c)).join('') + filter.flush()
    expect(out).toBe('Hiển thị')
  })

  it('handles multiple consecutive think blocks', () => {
    const input = '<think>a</think>Phần 1 <think>b</think>Phần 2'
    expect(stripThinking(input)).toBe('Phần 1 Phần 2')

    const filter = createThinkStreamFilter()
    const out =
      filter.push('<think>a') +
      filter.push('</think>Phần 1 ') +
      filter.push('<think>b</think>Phần 2') +
      filter.flush()
    expect(out).toBe('Phần 1 Phần 2')
  })

  it('drops unclosed <think> content on abort/flush', () => {
    expect(stripThinking('Đáp án<think>đang nghĩ dở')).toBe('Đáp án')

    const filter = createThinkStreamFilter()
    const out = filter.push('Đáp án<think>đang nghĩ dở') + filter.flush()
    expect(out).toBe('Đáp án')
  })
})
