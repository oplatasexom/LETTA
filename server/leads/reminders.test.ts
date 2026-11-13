import { describe, expect, it } from 'vitest'
import { formatWorkHours, parseWorkHours, reminderDue, withinHours } from './reminders'

const DAY_HOURS = { from: 9 * 60, to: 21 * 60 }
const at = (iso: string) => Date.parse(iso)
const iso = (time: number) => new Date(time).toISOString()

describe('часы напоминаний', () => {
  it('разбирает «9-21» и «9:30-18:00», отбрасывает бессмыслицу', () => {
    expect(parseWorkHours('9-21')).toEqual(DAY_HOURS)
    expect(parseWorkHours(' 09:30 – 18:00 ')).toEqual({ from: 570, to: 1080 })
    expect(parseWorkHours('0-24')).toEqual({ from: 0, to: 1440 })

    for (const wrong of ['21-9', '9-9', '9:60-18', '9-25', 'с 9 до 21', '9', '']) {
      expect(parseWorkHours(wrong), wrong).toBeUndefined()
    }
  })

  it('пишет часы по-русски', () => {
    expect(formatWorkHours(DAY_HOURS)).toBe('с 9:00 до 21:00')
    expect(formatWorkHours({ from: 570, to: 1080 })).toBe('с 9:30 до 18:00')
  })

  it('время вне часов сдвигает к ближайшему началу — по Москве', () => {
    expect(iso(withinHours(at('2026-11-13T05:59:00Z'), DAY_HOURS))).toBe('2026-11-13T06:00:00.000Z')
    expect(iso(withinHours(at('2026-11-13T12:00:00Z'), DAY_HOURS))).toBe('2026-11-13T12:00:00.000Z')
    expect(iso(withinHours(at('2026-11-13T18:00:00Z'), DAY_HOURS))).toBe('2026-11-14T06:00:00.000Z')
    expect(iso(withinHours(at('2026-11-13T22:30:00Z'), DAY_HOURS))).toBe('2026-11-14T06:00:00.000Z')
    expect(iso(withinHours(at('2026-11-13T22:30:00Z')))).toBe('2026-11-13T22:30:00.000Z')
  })

  it('30 минут считаются только в часы напоминаний', () => {
    const settings = { afterMinutes: 30, hours: DAY_HOURS }
    const due = (sentAt: string) => iso(reminderDue(at(sentAt), settings))

    // 10:00 МСК → 10:30
    expect(due('2026-11-13T07:00:00Z')).toBe('2026-11-13T07:30:00.000Z')
    // 20:45 МСК: 15 минут вечером и 15 утром → 9:15
    expect(due('2026-11-13T17:45:00Z')).toBe('2026-11-14T06:15:00.000Z')
    // 23:10 МСК и 3:00 МСК → 9:30
    expect(due('2026-11-13T20:10:00Z')).toBe('2026-11-14T06:30:00.000Z')
    expect(due('2026-11-13T00:00:00Z')).toBe('2026-11-13T06:30:00.000Z')
    // ровно к закрытию — в 21:00
    expect(due('2026-11-13T17:30:00Z')).toBe('2026-11-13T18:00:00.000Z')

    expect(iso(reminderDue(at('2026-11-13T20:10:00Z'), { afterMinutes: 30 }))).toBe('2026-11-13T20:40:00.000Z')
    expect(iso(reminderDue(at('2026-11-13T07:00:00Z'), { afterMinutes: 24 * 60, hours: DAY_HOURS }))).toBe('2026-11-15T07:00:00.000Z')
  })
})
