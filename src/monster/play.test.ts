import { describe, expect, it } from 'vitest'
import type { Counters } from '../domain/monster'
import type { Monster } from '../domain/types'
import data from './data.json'
import { buildGraph, type MonsterData } from './graph'
import { allocOf, bodyOf, checkExt, checkRemove, checkTake, decosOf, removeStar, spentOf, stageOf, toSaved, type Alloc } from './play'

const g = buildGraph(data as unknown as MonsterData)
const none: Counters = { 최고: 0, 아침: 0, 밤: 0, 연속: 0, 복귀: 0, 갱신: 0, 메모: 0 }
const lots: Counters = { 최고: 999, 아침: 999, 밤: 999, 연속: 999, 복귀: 999, 갱신: 999, 메모: 999 }
const mon = (ind: string, o: Partial<Monster> = {}): Monster => ({ id: 'm', ind, shiny: false, hatchedOn: '2026-12-01', stars: [], ext: {}, createdAt: 0, ...o })
const take = (a: Alloc, id: number, ctr = lots, wallet = 9999): Alloc => {
  const c = checkTake(g, a, id, ctr, wallet)
  if (!c.ok) throw new Error(c.why)
  return { ...a, set: new Set([...a.set, ...c.add]) }
}

describe('graph', () => {
  it('정본 그대로: 16종족, 81개체, 혼혈 186, key는 겹치지 않는다', () => {
    expect(g.RACES).toHaveLength(16)
    expect(g.INDS).toHaveLength(81)
    expect(g.N.filter(o => o.k === 'x')).toHaveLength(186)
    expect(g.byKey.size).toBe(g.N.length)
  })
  it('같은 데이터면 같은 그래프', () => {
    const g2 = buildGraph(data as unknown as MonsterData)
    expect(g2.N.length).toBe(g.N.length)
    expect(g2.N[1234].key).toBe(g.N[1234].key)
  })
})

describe('별 찍기', () => {
  const ind = g.INDS[0]
  const start = g.N[ind.start]
  const deco1 = start.id + 1, deco2 = start.id + 2
  const basic4 = start.kids.map(i => g.N[i]).find(o => !o.c || o.c === '기본')!
  const cond4 = start.kids.map(i => g.N[i]).find(o => o.c && o.c !== '기본')

  it('시작은 시작 별 하나, 0점', () => {
    const a = allocOf(g, mon(ind.name))
    expect([...a.set]).toEqual([ind.start])
    expect(spentOf(g, a)).toBe(0)
    expect(bodyOf(g, a).id).toBe(ind.start)
  })
  it('장식 2개를 지나 4단계: 1+1+3점, 단계 4', () => {
    const a = take(allocOf(g, mon(ind.name)), basic4.id, none)
    expect(spentOf(g, a)).toBe(5)
    expect(stageOf(g, a.set, a.ii)).toBe(4)
    expect(bodyOf(g, a).id).toBe(basic4.id)
    expect(a.set.has(deco1) && a.set.has(deco2)).toBe(true)
  })
  it('점수가 모자라면 못 찍는다', () => {
    const c = checkTake(g, allocOf(g, mon(ind.name)), basic4.id, none, 4)
    expect(c.ok).toBe(false)
  })
  it('조건 붙은 별은 조건을 채워야', () => {
    if (!cond4) return
    expect(checkTake(g, allocOf(g, mon(ind.name)), cond4.id, none, 99).ok).toBe(false)
    expect(checkTake(g, allocOf(g, mon(ind.name)), cond4.id, lots, 99).ok).toBe(true)
  })
  it('혼혈 별은 단계 조건(4단계 혼혈은 3단계부터)', () => {
    const x4 = g.N.find(o => o.k === 'x' && o.st === 4 && o.pair![0] === ind.race)!
    const c = checkTake(g, allocOf(g, mon(ind.name)), x4.id, lots, 9999)
    // 가는 길에 장식 별을 지나 3단계가 되면 찍을 수 있다
    if (c.ok) expect(stageOf(g, new Set([...allocOf(g, mon(ind.name)).set, ...c.add.slice(0, -1)]), 0)).toBeGreaterThanOrEqual(3)
  })
  it('신화 별은 하나만', () => {
    const myths = ind.ids.filter(i => g.N[i].k === 'f' && g.N[i].st === 13)
    if (myths.length < 2) return
    let a = take(allocOf(g, mon(ind.name)), myths[0])
    expect(checkTake(g, a, myths[1], lots, 9999)).toMatchObject({ ok: false, why: '신화 별은 하나만' })
    a = removeStar(g, a, myths[0])
    expect(a.set.has(myths[0])).toBe(false)
  })
  it('빼기는 끝에 달린 별만, 하루 1번, 점수는 돌려받음', () => {
    const a = take(allocOf(g, mon(ind.name)), basic4.id, none)
    expect(checkRemove(g, a, deco1, '2026-12-02').ok).toBe(false)
    expect(checkRemove(g, a, basic4.id, '2026-12-02').ok).toBe(true)
    expect(checkRemove(g, a, basic4.id, '2026-12-02', '2026-12-02').ok).toBe(false)
    expect(spentOf(g, removeStar(g, a, basic4.id))).toBe(2)
  })
  it('極: 장식 2개 뒤에, 등급값×깊이, Ⅲ은 극한 조건', () => {
    let a = take(allocOf(g, mon(ind.name)), basic4.id, none)
    expect(checkExt(g, a, basic4.id, none, 99)).toMatchObject({ ok: false, why: '장식 별 2개 먼저' })
    a = take(a, decosOf(g, basic4.id)[1], none)
    expect(checkExt(g, a, basic4.id, none, 99)).toMatchObject({ ok: true, cost: 3, level: 1 })
    a = { ...a, xl: new Map([[basic4.id, 2]]) }
    expect(checkExt(g, a, basic4.id, none, 99).ok).toBe(false)
    expect(checkExt(g, a, basic4.id, lots, 99)).toMatchObject({ ok: true, cost: 9, level: 3 })
  })
  it('저장은 key로, 되읽으면 같다', () => {
    const a = take(allocOf(g, mon(ind.name)), basic4.id, none)
    const back = allocOf(g, mon(ind.name, toSaved(g, a)))
    expect([...back.set].sort()).toEqual([...a.set].sort())
  })
})
