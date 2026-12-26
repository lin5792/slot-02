import { describe, expect, it } from 'vitest'
import { condText, counters, meets, monsterPoints } from './monster'
import { addDays } from './time'
import type { DayLog } from './types'

const START = '2026-12-01'
const at = (date: string, hour: number) => new Date(`${date}T${String(hour).padStart(2, '0')}:00:00`).getTime()
const log = (i: number, o: Partial<DayLog> = {}): DayLog =>
  ({ habitId: 'h', date: addDays(START, i), tier: 'basic', loggedAt: at(addDays(START, i), 12), ...o })

describe('monsterPoints', () => {
  it('기록한 날 1점, 7일 연속마다 +1, 알은 첫 알 + 7일마다', () => {
    const logs = Array.from({ length: 14 }, (_, i) => log(i))
    const p = monsterPoints(logs, [], addDays(START, 13))
    expect(p).toMatchObject({ days: 14, streakBonus: 2, records: 0, earned: 16, eggs: 3 })
  })
  it('같은 날 여러 습관은 하루로, 미래 날짜는 안 셈', () => {
    const logs = [log(0), log(0, { habitId: 'g' }), log(5)]
    expect(monsterPoints(logs, [], addDays(START, 1)).days).toBe(1)
  })
  it('끊기면 연속 보너스는 처음부터', () => {
    const logs = [...Array.from({ length: 6 }, (_, i) => log(i)), ...Array.from({ length: 6 }, (_, i) => log(i + 7))]
    expect(monsterPoints(logs, [], addDays(START, 20)).streakBonus).toBe(0)
  })
  it('습관 시간이 이전 최고보다 길면 갱신 +1', () => {
    const logs = [log(0, { minutes: 10 }), log(1, { minutes: 10 }), log(2, { minutes: 12 })]
    expect(monsterPoints(logs, [], addDays(START, 2))).toMatchObject({ records: 1, earned: 4 })
  })
})

describe('counters', () => {
  it('알에서 깬 날부터만 센다', () => {
    const logs = [log(0, { tier: 'best' }), log(1, { tier: 'best' }), log(2, { tier: 'best', memo: '좋았다' })]
    const c = counters(logs, [], addDays(START, 1), addDays(START, 2))
    expect(c.최고).toBe(2)
    expect(c.메모).toBe(1)
    expect(c.연속).toBe(2)
  })
  it('아침 7시 전, 밤 10시 이후, 쉬고 바로 다시', () => {
    const logs = [log(0, { loggedAt: at(START, 6) }), log(1, { loggedAt: at(addDays(START, 1), 23) }), log(3)]
    const c = counters(logs, [], START, addDays(START, 3))
    expect(c).toMatchObject({ 아침: 1, 밤: 1, 복귀: 1, 연속: 2 })
  })
  it('조건 읽기', () => {
    const c = counters([log(0, { tier: 'best' })], [], START, START)
    expect(meets('최고 1', c)).toBe(true)
    expect(meets('최고 2', c)).toBe(false)
    expect(meets('기본', c)).toBe(true)
    expect(meets('', c)).toBe(true)
    expect(condText('연속 14')).toBe('연속 14일')
  })
})
