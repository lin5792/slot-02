import { beforeEach, describe, expect, it } from 'vitest'
import { db } from './db'
import { applyRoutine, getActiveHabit, getSettings, toggleTask } from './queries'
import { activeTasks, routineOf } from '../domain/fields'

const applyField = (key: string, date: string) => applyRoutine(routineOf(key)!, date)

beforeEach(async () => {
  await db.delete()
  await db.open()
})

describe('루틴 고르기 · 할 일 누르기', () => {
  it('루틴을 고르면 할 일과 습관 하나가 생기고, 바꾸면 할 일만 갈린다', async () => {
    await applyField('basic.all', '2026-12-28')
    const h = await getActiveHabit()
    expect(h?.startDate).toBe('2026-12-28')
    expect(activeTasks(await db.quests.toArray()).map(t => t.title)).toEqual(['이 닦기', '씻기', '물 한 잔'])
    expect((await getSettings()).field).toBe('basic.all')

    await applyField('study.both.15', '2026-12-29')
    expect((await getActiveHabit())?.id).toBe(h!.id)
    expect(activeTasks(await db.quests.toArray()).map(t => t.title)).toEqual(['책 5쪽', '영어 단어 10개'])
    expect(await db.quests.count()).toBe(5) // 옛 할 일은 숨김만
  })

  it('마지막 할 일을 누르면 그날 습관 기록이 남고, 하나 풀면 지워진다', async () => {
    await applyField('study.both.15', '2026-12-28')
    const h = (await getActiveHabit())!
    const tasks = activeTasks(await db.quests.toArray())
    const d = '2026-12-28'
    expect(await toggleTask(tasks[0].id, h.id, tasks, d)).toBe(false)
    expect(await db.logs.get([h.id, d])).toBeUndefined()
    expect(await toggleTask(tasks[1].id, h.id, tasks, d)).toBe(true)
    expect((await db.logs.get([h.id, d]))?.tier).toBe('basic')
    expect(await toggleTask(tasks[0].id, h.id, tasks, d)).toBe(false)
    expect(await db.logs.get([h.id, d])).toBeUndefined()
  })
})
