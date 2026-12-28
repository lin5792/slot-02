import { describe, expect, it } from 'vitest'
import { FIELDS, activeTasks, allDoneAfter, doneIds, iconOf, weekOf } from './fields'
import type { DayLog, SideQuest } from './types'

const q = (id: string, createdAt: number, archived = false): SideQuest => ({ id, title: id, minutes: 0, gold: 0, on: 'both', createdAt, archived })
const log = (habitId: string, date: string): DayLog => ({ habitId, date, tier: 'basic', loggedAt: 0 })

describe('분야', () => {
  it('분야마다 할 일이 2~3개이고 제목이 겹치지 않는다', () => {
    for (const f of FIELDS) expect(f.tasks.length).toBeGreaterThanOrEqual(2)
    const titles = FIELDS.flatMap(f => f.tasks.map(t => t.title))
    expect(new Set(titles).size).toBe(titles.length)
    expect(iconOf('씻기')).toBe('bubble')
  })

  it('숨긴 퀘스트는 빼고 만든 순서대로', () => {
    expect(activeTasks([q('b', 2), q('x', 0, true), q('a', 1)]).map(t => t.id)).toEqual(['a', 'b'])
  })

  it('마지막 할 일을 누르면 다 끝나고, 다시 누르면 풀린다', () => {
    const tasks = [q('a', 0), q('b', 1), q('c', 2)]
    const done = doneIds([log('a', '2026-12-28'), log('b', '2026-12-28'), log('c', '2026-12-27')], tasks, '2026-12-28')
    expect([...done].sort()).toEqual(['a', 'b'])
    expect(allDoneAfter(tasks, done, 'c')).toBe(true)
    expect(allDoneAfter(tasks, new Set(['a', 'b', 'c']), 'b')).toBe(false)
    expect(allDoneAfter([], new Set(), 'a')).toBe(false)
  })

  it('이번 주는 월요일부터, 하루 기록이 있는 날만 채운다', () => {
    const w = weekOf('h', [log('h', '2026-12-28'), log('a', '2026-12-29')], '2026-12-29')
    expect(w.map(d => d.date)).toEqual(['2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02', '2027-01-03'])
    expect(w.map(d => d.done)).toEqual([true, false, false, false, false, false, false])
    expect(w[1].isToday).toBe(true)
    expect(w[2].future).toBe(true)
  })
})
