import { describe, expect, it } from 'vitest'
import { excerpt } from './text'

describe('excerpt', () => {
  it('короткий текст возвращает как есть, схлопывая пробелы', () => {
    expect(excerpt('  Комод   LETTA\nCity  ')).toBe('Комод LETTA City')
  })

  it('режет по границе слова и не оставляет знак препинания перед многоточием', () => {
    const result = excerpt('Письменный стол — мебель собственного производства, собирается отвёрткой', 40)
    expect(result).toBe('Письменный стол — мебель собственного…')
    expect(result.length).toBeLessThanOrEqual(41)
  })

  it('не теряет текст, если пробелов нет', () => {
    expect(excerpt('а'.repeat(20), 10)).toBe(`${'а'.repeat(10)}…`)
  })
})
