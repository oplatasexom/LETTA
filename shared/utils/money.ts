import type { components } from '#shared/types/api'

const NBSP = ' '

/** Разбивает целое на разряды: 12500 → «12 500». */
function groupDigits(value: number): string {
  return String(value).replace(/\B(?=(\d{3})+(?!\d))/g, NBSP)
}

export function formatKopecks(amount: number): string {
  const sign = amount < 0 ? '-' : ''
  const absolute = Math.abs(Math.round(amount))
  const rubles = Math.floor(absolute / 100)
  const kopecks = absolute % 100

  const value = kopecks === 0
    ? groupDigits(rubles)
    : `${groupDigits(rubles)},${String(kopecks).padStart(2, '0')}`

  return `${sign}${value}${NBSP}₽`
}

export function formatMoney(money: components['schemas']['Money']): string {
  return formatKopecks(money.amount)
}

/** Рубли из поля ввода → копейки контракта. Пустая строка даёт undefined. */
export function rublesToKopecks(input: string | number | null | undefined): number | undefined {
  if (input === null || input === undefined || input === '') return undefined
  const digits = String(input).replace(/[^\d]/g, '')
  if (!digits) return undefined
  return Number(digits) * 100
}

export function kopecksToRubles(amount: number): number {
  return Math.round(amount / 100)
}
