import { describe, expect, it } from 'vitest'
import { formatKopecks, kopecksToRubles, rublesToKopecks } from './money'

const NBSP = ' '

describe('formatKopecks', () => {
  it('форматирует как в макете', () => {
    expect(formatKopecks(1250000)).toBe(`12${NBSP}500${NBSP}₽`)
    expect(formatKopecks(657000)).toBe(`6${NBSP}570${NBSP}₽`)
    expect(formatKopecks(330000)).toBe(`3${NBSP}300${NBSP}₽`)
  })

  it('разбивает на разряды только там, где нужно', () => {
    expect(formatKopecks(90000)).toBe(`900${NBSP}₽`)
    expect(formatKopecks(100000)).toBe(`1${NBSP}000${NBSP}₽`)
    expect(formatKopecks(123456700)).toBe(`1${NBSP}234${NBSP}567${NBSP}₽`)
  })

  it('показывает копейки, только если они есть', () => {
    expect(formatKopecks(1250050)).toBe(`12${NBSP}500,50${NBSP}₽`)
    expect(formatKopecks(1250005)).toBe(`12${NBSP}500,05${NBSP}₽`)
  })

  it('использует неразрывные пробелы — цена не должна переноситься', () => {
    expect(formatKopecks(1250000)).not.toContain(' ')
  })

  it('переживает ноль и отрицательные суммы', () => {
    expect(formatKopecks(0)).toBe(`0${NBSP}₽`)
    expect(formatKopecks(-100000)).toBe(`-1${NBSP}000${NBSP}₽`)
  })
})

describe('перевод рублей и копеек', () => {
  it('читает то, что пользователь набрал в поле', () => {
    expect(rublesToKopecks('12 500')).toBe(1250000)
    expect(rublesToKopecks('12500')).toBe(1250000)
    expect(rublesToKopecks(12500)).toBe(1250000)
  })

  it('пустое поле означает «без ограничения», а не ноль', () => {
    expect(rublesToKopecks('')).toBeUndefined()
    expect(rublesToKopecks(null)).toBeUndefined()
    expect(rublesToKopecks(undefined)).toBeUndefined()
    expect(rublesToKopecks('  ₽ ')).toBeUndefined()
  })

  it('ходит туда и обратно без потерь', () => {
    expect(kopecksToRubles(rublesToKopecks('12 500')!)).toBe(12500)
  })
})
