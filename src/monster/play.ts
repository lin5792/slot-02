// 별 찍기 규칙 (설계 monster-starmap-design.md 3~6절, 4-1절). 저장은 Monster.stars / ext, 나머지는 여기서 계산한다.
import { condText, meets, type Counters } from '../domain/monster'
import type { ISODate, Monster } from '../domain/types'
import { COST, RANK, extCost, type Graph, type Star } from './graph'

export interface Alloc {
  ii: number
  set: Set<number>
  xl: Map<number, number>
}

export function indexOfInd(g: Graph, name: string): number {
  return g.INDS.findIndex(i => i.name === name)
}

/** 저장된 key → 별. 정본이 바뀌어 사라진 key는 버린다 */
export function allocOf(g: Graph, m: Monster): Alloc {
  const ii = indexOfInd(g, m.ind)
  const set = new Set<number>([g.INDS[ii].start])
  m.stars.forEach(k => { const id = g.byKey.get(k); if (id !== undefined) set.add(id) })
  const xl = new Map<number, number>()
  Object.entries(m.ext).forEach(([k, l]) => { const id = g.byKey.get(k); if (id !== undefined && set.has(id)) xl.set(id, l) })
  return { ii, set, xl }
}

export function toSaved(g: Graph, a: Alloc): Pick<Monster, 'stars' | 'ext'> {
  return {
    stars: [...a.set].map(i => g.N[i].key),
    ext: Object.fromEntries([...a.xl].map(([i, l]) => [g.N[i].key, l])),
  }
}

/** 별 값. 다른 개체의 시작 별은 1점, 내 시작 별은 0점 */
export function costOf(g: Graph, id: number, ii: number): number {
  const o = g.N[id]
  if (o.k === 'f' && o.cost === 0) return id === g.INDS[ii].start ? 0 : COST[1]
  return o.cost
}

export function spentOf(g: Graph, a: Alloc): number {
  let s = 0
  a.set.forEach(i => { s += costOf(g, i, a.ii) })
  a.xl.forEach((l, i) => { for (let k = 1; k <= l; k++) s += extCost(g.N[i], k) })
  return s
}

const isOwnForm = (o: Star, ii: number) => (o.k === 'f' && o.ind === ii) || o.k === 'x'

/** 단계: 자기 계통 별(장식 포함)과 혼혈 별 중 가장 높은 것 */
export function stageOf(g: Graph, set: Set<number>, ii: number): number {
  let s = 1
  set.forEach(i => {
    const o = g.N[i]
    if ((o.ind === ii && (o.k === 'f' || o.k === 'm')) || o.k === 'x') s = Math.max(s, o.st)
  })
  return s
}

/** 지금 몸: 가장 높은 자기 모습 별 (같으면 나중에 찍은 것) */
export function bodyOf(g: Graph, a: Alloc): Star {
  let best = g.N[g.INDS[a.ii].start]
  a.set.forEach(i => { const o = g.N[i]; if (isOwnForm(o, a.ii) && o.st >= best.st) best = o })
  return best
}

/** 혈: 지나온 다른 개체의 종족 수 */
export function bloodOf(g: Graph, a: Alloc): number {
  const races = new Set<number>()
  a.set.forEach(i => { const o = g.N[i]; if ((o.k === 'f' || o.k === 'm') && o.ind !== a.ii && o.race !== undefined) races.add(o.race) })
  return races.size
}

export const decosOf = (g: Graph, id: number) => g.N.filter(w => w.k === 'm' && w.own === id).map(w => w.id)

const passable = (o: Star, ctr: Counters) => (o.k !== 'f' && o.k !== 'x') || meets(o.c, ctr)

/** 찍힌 별들에서 target까지 가장 싼 길. 조건을 못 채운 모습 별은 지나가지 않는다 */
export function route(g: Graph, a: Alloc, target: number, ctr: Counters): { cost: number; add: number[] } | null {
  const dist = new Map<number, number>(), prev = new Map<number, number>()
  const H: [number, number][] = []
  const push = (d: number, v: number) => {
    H.push([d, v])
    let i = H.length - 1
    while (i > 0) { const p = (i - 1) >> 1; if (H[p][0] <= H[i][0]) break; [H[p], H[i]] = [H[i], H[p]]; i = p }
  }
  const pop = () => {
    const t = H[0], l = H.pop()!
    if (H.length) {
      H[0] = l
      let i = 0
      for (;;) {
        const x = 2 * i + 1, y = x + 1
        let m = i
        if (x < H.length && H[x][0] < H[m][0]) m = x
        if (y < H.length && H[y][0] < H[m][0]) m = y
        if (m === i) break
        ;[H[m], H[i]] = [H[i], H[m]]; i = m
      }
    }
    return t
  }
  a.set.forEach(s => { dist.set(s, 0); push(0, s) })
  while (H.length) {
    const [d, u] = pop()
    if (d > dist.get(u)!) continue
    if (u === target) break
    for (const [v] of g.ADJ[u]) {
      if (!passable(g.N[v], ctr)) continue
      const nd = d + costOf(g, v, a.ii)
      if (nd < (dist.get(v) ?? Infinity)) { dist.set(v, nd); prev.set(v, u); push(nd, v) }
    }
  }
  if (!dist.has(target)) return null
  const add: number[] = []
  let u = target
  while (!a.set.has(u)) { add.push(u); u = prev.get(u)! }
  return { cost: dist.get(target)!, add: add.reverse() }
}

export type Check = { ok: true; cost: number; add: number[] } | { ok: false; why: string }

/** 별 찍기: 길이 있고, 조건·단계·신화 하나·점수를 모두 채워야 한다 */
export function checkTake(g: Graph, a: Alloc, target: number, ctr: Counters, wallet: number): Check {
  const o = g.N[target]
  if (a.set.has(target)) return { ok: false, why: '이미 찍음' }
  if (!passable(o, ctr)) return { ok: false, why: `조건: ${condText(o.c)}` }
  const rt = route(g, a, target, ctr)
  if (!rt) return { ok: false, why: '이어진 길이 없음' }
  const t = new Set([...a.set, ...rt.add])
  const myth = [...t].filter(i => isOwnForm(g.N[i], a.ii) && g.N[i].st === 13)
  if (myth.length > 1) return { ok: false, why: '신화 별은 하나만' }
  for (const i of rt.add) {
    const req = g.N[i].req
    if (req) {
      const t2 = new Set(t)
      t2.delete(i)
      if (stageOf(g, t2, a.ii) < req) return { ok: false, why: `${g.N[i].nm}: ${req}단계부터` }
    }
  }
  if (rt.cost > wallet) return { ok: false, why: `${rt.cost}점 필요 (남은 점수 ${wallet})` }
  return { ok: true, cost: rt.cost, add: rt.add }
}

/** 極: 찍힌 자기 모습 별에 한 단계씩. Ⅰ은 장식 별 2개, Ⅲ은 극한 조건 */
export function checkExt(g: Graph, a: Alloc, id: number, ctr: Counters, wallet: number): { ok: true; cost: number; level: number } | { ok: false; why: string } {
  const o = g.N[id]
  if (!a.set.has(id) || !isOwnForm(o, a.ii) || !g.ext[o.nm!]) return { ok: false, why: '찍힌 내 모습 별만' }
  const level = (a.xl.get(id) ?? 0) + 1
  if (level > 3) return { ok: false, why: '極Ⅲ까지' }
  if (o.k === 'f' && !decosOf(g, id).every(d => a.set.has(d))) return { ok: false, why: '장식 별 2개 먼저' }
  if (level === 3 && !meets(g.ext[o.nm!][1], ctr)) return { ok: false, why: `조건: ${condText(g.ext[o.nm!][1])}` }
  const cost = extCost(o, level)
  if (cost > wallet) return { ok: false, why: `${cost}점 필요 (남은 점수 ${wallet})` }
  return { ok: true, cost, level }
}

function connected(g: Graph, a: Alloc, set: Set<number>): boolean {
  const s = g.INDS[a.ii].start
  const seen = new Set([s]), st = [s]
  while (st.length) {
    const u = st.pop()!
    for (const [v] of g.ADJ[u]) if (set.has(v) && !seen.has(v)) { seen.add(v); st.push(v) }
  }
  return seen.size === set.size
}

/** 빼기: 끝에 달린 별만, 하루 1번. 점수는 돌려받는다(찍은 값이 계산에서 빠지므로) */
export function checkRemove(g: Graph, a: Alloc, id: number, today: ISODate, removedOn?: ISODate): { ok: true } | { ok: false; why: string } {
  if (!a.set.has(id)) return { ok: false, why: '찍힌 별이 아님' }
  if (id === g.INDS[a.ii].start) return { ok: false, why: '시작 별은 못 뺌' }
  if (removedOn === today) return { ok: false, why: '빼기는 하루 1번' }
  const t = new Set(a.set)
  t.delete(id)
  if (!connected(g, a, t)) return { ok: false, why: '끝에 달린 별부터' }
  return { ok: true }
}

/** 별을 뺀 뒤: 몸·장식이 빠진 極은 지운다 */
export function removeStar(g: Graph, a: Alloc, id: number): Alloc {
  const set = new Set(a.set)
  set.delete(id)
  const xl = new Map([...a.xl].filter(([i]) => set.has(i) && (g.N[i].k !== 'f' || decosOf(g, i).every(d => set.has(d)))))
  return { ii: a.ii, set, xl }
}

export const RANK_ROMAN = ['', 'Ⅰ', 'Ⅱ', 'Ⅲ']
export { RANK }
