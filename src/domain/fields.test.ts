import { describe, expect, it } from 'vitest'
import { activeTasks, allDoneAfter, doneIds, iconOf, nextQuestion, recommend, routineOf, weekOf } from './fields'
import type { DayLog, SideQuest } from './types'

const q = (id: string, createdAt: number, archived = false): SideQuest => ({ id, title: id, minutes: 0, gold: 0, on: 'both', createdAt, archived })
const log = (habitId: string, date: string): DayLog => ({ habitId, date, tier: 'basic', loggedAt: 0 })

describe('추천 루틴', () => {
  it('모든 답 길에서 루틴이 나오고, 할 일은 1~3개, 아이콘이 다 맞는다', () => {
    const walk = (answers: string[]): string[][] => {
      const q = nextQuestion(answers)
      return q ? q.choices.flatMap(c => walk([...answers, c.id])) : [answers]
    }
    const paths = walk([])
    expect(paths.length).toBe(3 + 4 * 3 + 3 * 3 + 3 + 3)
    for (const p of paths) {
      const r = recommend(p)!
      expect(r.tasks.length).toBeGreaterThanOrEqual(1)
      expect(r.tasks.length).toBeLessThanOrEqual(3)
      expect(routineOf(r.key)).toEqual(r)
      for (const t of r.tasks) if (!/이 닦/.test(t)) expect(iconOf(t), t).not.toBe('tooth')
    }
  })

  it('앞 답에 따라 다음 질문이 바뀐다', () => {
    expect(nextQuestion(['basic'])?.title).toBe('언제가 제일 흐트러져요?')
    expect(nextQuestion(['basic', 'night'])).toBeNull()
    expect(nextQuestion(['exercise', 'run'])?.id).toBe('time')
    expect(recommend(['exercise', 'run', '30'])?.tasks).toEqual(['걷다 뛰기 25분', '종아리 스트레칭'])
    expect(routineOf('basic')).toBeUndefined()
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
