// 진화 성좌 그래프. 정본 설계 habit-quest-art/monster-starmap-design.md, 지도 생성기 mapgen/star.js를 옮긴 것.
// 입력은 data.json(scripts/monster-data.py가 md 정본에서 만든다)뿐이고, 같은 입력이면 같은 별·좌표가 나온다.
// 저장은 별 id(배열 순번)가 아니라 key로 한다: 정본이 바뀌어 순번이 밀려도 찍은 별이 남도록.

export type Rarity = '보통' | '희귀' | '아주 희귀'
/** [단계, 이름, 외형, 조건, 자식들, 칭호, 형태] */
export type TreeNode = [number, string, string, string, TreeNode[], string, string]
/** [희귀도, ...TreeNode] */
export type IndRow = [Rarity, ...TreeNode]
/** [단계, 이름, 외형, 조건, 칭호, 형태] */
export type FusionForm = [number, string, string, string, string, string]
export interface MonsterData {
  races: [string, IndRow[]][]
  fusions: [string, string, 'n' | 'l', FusionForm[]][]
  hex: Record<string, [number, number]>
  /** 이름 → [칭호, 極Ⅲ 조건] */
  ext: Record<string, [string, string]>
}

/** f 진화 별 · m 장식 별 · b 샛길 · p 별길 · x 혼혈 별 · X 근원 */
export type Kind = 'f' | 'm' | 'b' | 'p' | 'x' | 'X'
export interface Star {
  id: number
  key: string
  k: Kind
  x: number
  y: number
  st: number
  cost: number
  a?: number
  r?: number
  nm?: string
  mo?: string
  c?: string
  tt?: string
  fm?: string
  ind?: number
  race?: number
  pf?: number
  kids: number[]
  own?: number
  ends?: [number, number]
  cross?: boolean
  pair?: [number, number]
  ty?: 'n' | 'l'
  req?: number
  via?: number[]
}
export interface Edge { a: number; b: number; d: string; cls: string }
export interface Race { ri: number; name: string; k: number; rad: number; x: number; y: number; a: number; starts: number[]; inds: IndRow[] }
export interface Individual { name: string; rar: Rarity; race: number; start: number; ids: number[] }

export interface Graph {
  N: Star[]
  E: Edge[]
  ADJ: [number, number][][]
  RACES: Race[]
  INDS: Individual[]
  byKey: Map<string, number>
  byName: Map<string, number>
  ext: MonsterData['ext']
  box: { x0: number; y0: number; x1: number; y1: number }
}

export const RANK = (st: number) => (st <= 3 ? 1 : st <= 6 ? 4 : st <= 9 ? 7 : st <= 12 ? 10 : 13)
/** 별 1개 값(등급별): 하위종 1 · 중위종 3 · 상위종 5 · 왕종 8 · 신화종 15 */
export const COST: Record<number, number> = { 1: 1, 4: 3, 7: 5, 10: 8, 13: 15 }
export const RANK_NAME: Record<number, string> = { 1: '하위종', 4: '중위종', 7: '상위종', 10: '왕종', 13: '신화종' }
const C_BRIDGE = 2, C_PATH = 2, C_CORE = 20
const SP = 64, R1 = 96, WEDGE = Math.PI * 2, G2 = 520
/** 極 깊이 l의 값 = 등급값 × l */
export const extCost = (o: Star, l: number) => COST[RANK(o.st)] * l

export const condKind = (c: string | undefined) => (c || '기본').split(' ')[0]
export const CK: Record<string, string> = { 최고: 'f', 아침: 's', 밤: 'm', 연속: 'w', 복귀: 'g', 갱신: 'z', 메모: 'o', 기본: 'n' }

const f = (v: number) => v.toFixed(1)
const P = (cx: number, cy: number, r: number, a: number): [number, number] => [cx + r * Math.cos(a), cy + r * Math.sin(a)]
const lv = (n: TreeNode): number => (n[4].length ? n[4].reduce((s, k) => s + lv(k), 0) : 1)

export function buildGraph(data: MonsterData): Graph {
  const N: Star[] = [], E: Edge[] = [], ADJ: [number, number][][] = [], RACES: Race[] = [], INDS: Individual[] = []
  const byName = new Map<string, number>()
  const addN = (o: Omit<Star, 'id' | 'kids'> & { kids?: number[] }) => {
    const id = N.length
    N.push({ ...o, id, kids: o.kids ?? [] })
    ADJ.push([])
    return id
  }
  const addE = (a: number, b: number, d: string, cls: string) => {
    E.push({ a, b, d, cls })
    ADJ[a].push([b, E.length - 1])
    ADJ[b].push([a, E.length - 1])
  }
  const line = (a: number, b: number) => `M${f(N[a].x)},${f(N[a].y)}L${f(N[b].x)},${f(N[b].y)}`
  const arcd = (cx: number, cy: number, r: number, a1: number, a2: number) => {
    const [x1, y1] = P(cx, cy, r, a1), [x2, y2] = P(cx, cy, r, a2)
    const d = a2 - a1
    return `M${f(x1)},${f(y1)}A${f(r)},${f(r)} 0 ${Math.abs(d) > Math.PI ? 1 : 0} ${d > 0 ? 1 : 0} ${f(x2)},${f(y2)}`
  }

  data.races.forEach(([name, inds], ri) => {
    const L = inds.reduce((s, i) => s + lv(i.slice(1) as TreeNode), 0) + inds.length
    const k = Math.max(34, (L * SP / WEDGE - R1) / 9)
    RACES.push({ ri, name, k, rad: R1 + 14 * k + 60, x: 0, y: 0, a: 0, starts: [], inds })
  })
  const RBY = new Map(RACES.map(r => [r.name, r]))
  const race = (name: string) => {
    const r = RBY.get(name)
    if (!r) throw new Error(`종족 없음: ${name}`)
    return r
  }

  // 벌집 배치: 이웃 종족이 맞닿는다
  {
    let D = 0
    data.fusions.forEach(([a, b, t]) => { if (t === 'n') D = Math.max(D, race(a).rad + race(b).rad) })
    D += G2
    RACES.forEach((r, i) => {
      const [q, w] = data.hex[r.name]
      r.x = D * (q + w / 2); r.y = D * Math.sqrt(3) / 2 * w; r.a = Math.PI / 2 + i * 0.7
    })
    const cx = RACES.reduce((s, r) => s + r.x, 0) / RACES.length, cy = RACES.reduce((s, r) => s + r.y, 0) / RACES.length
    RACES.forEach(r => { r.x -= cx; r.y -= cy })
  }

  // 종족 구역: 개체마다 방사형 트리, 진화 별 뒤에 장식 별 2개
  RACES.forEach(rc => {
    const a0 = rc.a + Math.PI
    const Lt = rc.inds.reduce((s, i) => s + lv(i.slice(1) as TreeNode), 0) + rc.inds.length
    let slot = 0.5
    const rr = (st: number) => R1 + (st - 1) * rc.k
    const ang = new Map<TreeNode, number>()
    const pre = (n: TreeNode) => {
      if (!n[4].length) { ang.set(n, a0 + WEDGE * (slot++) / Lt); return }
      n[4].forEach(pre)
      const as = n[4].map(k => ang.get(k)!)
      ang.set(n, (as[0] + as[as.length - 1]) / 2)
    }
    rc.inds.forEach(i => {
      const root = i.slice(1) as TreeNode
      pre(root); slot += 1
      const ii = INDS.length
      const ind: Individual = { name: i[2], rar: i[0], race: rc.ri, start: -1, ids: [] }
      INDS.push(ind)
      const forms: number[] = []
      const make = (n: TreeNode, pm: number, pf: number): number => {
        const [st, nm, mo, c, kids, tt, fm] = n
        const a = ang.get(n)!
        const r = rr(st)
        const [x, y] = P(rc.x, rc.y, r, a)
        const id = addN({ key: `f:${nm}`, k: 'f', x, y, a, r, st, cost: pm < 0 ? 0 : COST[st], nm, mo, c, tt, fm, ind: ii, race: rc.ri, pf })
        byName.set(nm, id); ind.ids.push(id); forms.push(id)
        if (pf >= 0) N[pf].kids.push(id)
        if (pm >= 0) {
          const p = N[pm]
          const rm = N[pf].r! + 2.5 * rc.k
          const [x1, y1] = P(rc.x, rc.y, rm, p.a!), [x2, y2] = P(rc.x, rc.y, rm, a)
          const d = `M${f(p.x)},${f(p.y)}L${f(x1)},${f(y1)}` +
            (Math.abs(a - p.a!) > 1e-6 ? `A${f(rm)},${f(rm)} 0 0 ${a > p.a! ? 1 : 0} ${f(x2)},${f(y2)}` : '') + `L${f(x)},${f(y)}`
          addE(pm, id, d, 't-' + CK[condKind(c)])
        }
        let prev = id
        for (const s of [1, 2]) {
          const [mx, my] = P(rc.x, rc.y, r + s * rc.k, a)
          const m = addN({ key: `m:${nm}:${s}`, k: 'm', x: mx, y: my, a, r: r + s * rc.k, st: st + s, cost: COST[st], own: id, ind: ii, race: rc.ri })
          ind.ids.push(m); addE(prev, m, line(prev, m), 'tk'); prev = m
        }
        kids.forEach(kn => make(kn, prev, id))
        return id
      }
      ind.start = make(root, -1, -1)
      rc.starts.push(ind.start)
      // 샛길: 같은 단계, 부모가 다른 옆 갈래끼리
      for (const L of [4, 7, 10, 13]) {
        const fs = forms.filter(id => N[id].st === L).sort((a, b) => N[a].a! - N[b].a!)
        for (let j = 0; j + 1 < fs.length; j++) {
          const A = N[fs[j]], B = N[fs[j + 1]]
          if (A.pf === B.pf) continue
          if (B.a! - A.a! > 5.5 * WEDGE / Lt) continue
          const am = (A.a! + B.a!) / 2
          const [bx, by] = P(rc.x, rc.y, A.r!, am)
          const b = addN({ key: `b:${A.key}|${B.key}`, k: 'b', x: bx, y: by, a: am, r: A.r, st: L, cost: C_BRIDGE, ind: ii, race: rc.ri, ends: [A.id, B.id] })
          ind.ids.push(b)
          addE(A.id, b, arcd(rc.x, rc.y, A.r!, A.a!, am), 'br'); addE(b, B.id, arcd(rc.x, rc.y, A.r!, am, B.a!), 'br')
        }
      }
    })
  })

  // 종족 고리: 같은 종족 시작 별끼리 이어짐
  RACES.forEach(rc => {
    const ss = rc.starts.slice().sort((a, b) => N[a].a! - N[b].a!)
    ss.forEach((id, j) => {
      const nx = ss[(j + 1) % ss.length]
      let a2 = N[nx].a!
      if (j === ss.length - 1) a2 += 2 * Math.PI
      addE(id, nx, arcd(rc.x, rc.y, R1, N[id].a!, a2), 'rg')
    })
  })

  // 혼혈: 종족 경계
  const path = (a: number, b: number, n: number, cls = 'sp') => {
    let prev = a
    const A = N[a], B = N[b]
    for (let j = 1; j <= n; j++) {
      const t = j / (n + 1)
      const p = addN({ key: `p:${A.key}>${B.key}:${j}`, k: 'p', x: A.x + (B.x - A.x) * t, y: A.y + (B.y - A.y) * t, st: 0, cost: C_PATH, nm: '별길' })
      addE(prev, p, line(prev, p), cls); prev = p
    }
    addE(prev, b, line(prev, b), cls)
  }
  const nearIn = (ri: number, x: number, y: number, skip?: Set<number>, mx = 99) => {
    let b = -1, bd = 1e18
    N.forEach(o => {
      if (o.race !== ri || (o.k !== 'f' && o.k !== 'm') || o.cost === 0 || o.st > mx || skip?.has(o.id)) return
      const d = (o.x - x) ** 2 + (o.y - y) ** 2
      if (d < bd) { bd = d; b = o.id }
    })
    return b
  }
  const FUS: number[] = []
  const VIA = new Set<number>()
  data.fusions.forEach(([an, bn, ty, fs]) => {
    const A = race(an), B = race(bn)
    const dx = B.x - A.x, dy = B.y - A.y, d = Math.hypot(dx, dy), ux = dx / d, uy = dy / d, vx = -uy, vy = ux
    const used = new Set<number>()
    const mk = (fm: FusionForm, pu: number, pv: number, M: [number, number]) => {
      const [st, nm, mo, c, tt, form] = fm
      const id = addN({ key: `x:${nm}`, k: 'x', x: M[0] + ux * pu + vx * pv, y: M[1] + uy * pu + vy * pv, st, cost: COST[st], nm, mo, c, tt, fm: form, pair: [A.ri, B.ri], ty, req: st - 1 })
      byName.set(nm, id); FUS.push(id)
      return id
    }
    const link = (ri: number, id: number, n = 1) => {
      const o = N[id]
      const s = nearIn(ri, o.x, o.y, used, o.st)
      used.add(s); path(s, id, n)
    }
    if (ty === 'l') {
      let mx = (A.x + B.x) / 2, my = (A.y + B.y) / 2
      for (let it = 0; it < 400; it++) {
        let moved = 0
        for (const C of RACES) {
          const dx2 = mx - C.x, dy2 = my - C.y, dd = Math.hypot(dx2, dy2) || 1, m = C.rad + 260
          if (dd < m) { mx += dx2 / dd * (m - dd) * 0.5 + vx * 20; my += dy2 / dd * (m - dd) * 0.5 + vy * 20; moved = 1 }
        }
        for (const i of FUS) {
          const o = N[i]
          const dx2 = mx - o.x, dy2 = my - o.y, dd = Math.hypot(dx2, dy2) || 1, m = o.ty === 'l' ? 420 : 300
          if (dd < m) { mx += dx2 / dd * (m - dd) * 0.6 + vx * 15; my += dy2 / dd * (m - dd) * 0.6 + vy * 15; moved = 1 }
        }
        if (!moved) break
      }
      const [st, nm, mo, c, tt, form] = fs[0]
      const id = addN({ key: `x:${nm}`, k: 'x', x: mx, y: my, st, cost: COST[st], nm, mo, c, tt, fm: form, pair: [A.ri, B.ri], ty, req: 12, via: [] })
      byName.set(nm, id); FUS.push(id)
      // 먼 다리는 여행길: 지나는 종족의 7단계 이하 별을 거쳐 간다
      for (const R of [A, B]) {
        const s = nearIn(R.ri, mx, my)
        const sx = N[s].x, sy = N[s].y, qx = mx - sx, qy = my - sy, LL = qx * qx + qy * qy
        const cr: [number, number, number, number][] = []
        RACES.forEach((C, ci) => {
          if (ci === A.ri || ci === B.ri) return
          const t = Math.max(0, Math.min(1, ((C.x - sx) * qx + (C.y - sy) * qy) / LL))
          const px = sx + qx * t, py = sy + qy * t
          if (Math.hypot(C.x - px, C.y - py) < C.rad * 0.9) cr.push([t, ci, px, py])
        })
        cr.sort((u, v) => u[0] - v[0])
        let prev = s
        for (const [, ci, px, py] of cr) {
          const v = nearIn(ci, px, py, VIA, 7)
          VIA.add(v); N[id].via!.push(ci)
          path(prev, v, Math.max(1, Math.round(Math.hypot(N[v].x - N[prev].x, N[v].y - N[prev].y) / 550)), 'sp far')
          prev = v
        }
        path(prev, id, Math.max(1, Math.round(Math.hypot(N[prev].x - mx, N[prev].y - my) / 550)), 'sp far')
      }
      return
    }
    const M: [number, number] = [A.x + ux * (A.rad + (d - A.rad - B.rad) / 2), A.y + uy * (A.rad + (d - A.rad - B.rad) / 2)]
    if (ty === 'n') {
      const f4 = mk(fs[0], 0, -250, M), a7 = mk(fs[1], -90, -80, M), b7 = mk(fs[2], 90, -80, M), t10 = mk(fs[3], 0, 90, M), t13 = mk(fs[4], 0, 260, M)
      for (const [p, q] of [[f4, a7], [f4, b7], [a7, t10], [b7, t10], [t10, t13]]) addE(p, q, line(p, q), 'xe')
      link(A.ri, f4); link(A.ri, a7); link(B.ri, f4); link(B.ri, b7)
      for (const sg of [-1, 1]) {
        const px = M[0] + vx * sg * (A.rad * 0.55), py = M[1] + vy * sg * (A.rad * 0.55)
        const a = nearIn(A.ri, px, py, used), b = nearIn(B.ri, px, py, used)
        used.add(a); used.add(b)
        const br = addN({ key: `b:${N[a].key}|${N[b].key}`, k: 'b', x: (N[a].x + N[b].x) / 2, y: (N[a].y + N[b].y) / 2, st: Math.max(N[a].st, N[b].st), cost: C_BRIDGE, ends: [a, b], cross: true })
        addE(a, br, line(a, br), 'br xb'); addE(br, b, line(br, b), 'br xb')
      }
    } else {
      const s7 = mk(fs[0], 0, -170, M), t10 = mk(fs[1], 0, 0, M), t13 = mk(fs[2], 0, 170, M)
      addE(s7, t10, line(s7, t10), 'xe'); addE(t10, t13, line(t10, t13), 'xe')
      link(A.ri, s7); link(B.ri, s7)
    }
  })
  const core = addN({ key: 'X:근원', k: 'X', x: 0, y: 0, st: 0, cost: C_CORE, nm: '〈근원〉 각인', mo: '모든 종족의 빛이 겹친 무지개 후광. 어떤 모습 위에든 얹힘', req: 13 })
  FUS.filter(i => N[i].st === 10 && N[i].ty !== 'l')
    .sort((a, b) => Math.hypot(N[a].x, N[a].y) - Math.hypot(N[b].x, N[b].y))
    .slice(0, 4).forEach(i => path(i, core, 2))

  const byKey = new Map<string, number>()
  N.forEach(o => byKey.set(o.key, o.id))
  const box = {
    x0: Math.min(...RACES.map(r => r.x - r.rad)), x1: Math.max(...RACES.map(r => r.x + r.rad)),
    y0: Math.min(...RACES.map(r => r.y - r.rad)), y1: Math.max(...RACES.map(r => r.y + r.rad)),
  }
  return { N, E, ADJ, RACES, INDS, byKey, byName, ext: data.ext, box }
}

let cached: Promise<Graph> | null = null
/** 데이터(약 240KB)는 몬스터 화면을 열 때만 불러온다 */
export function loadGraph(): Promise<Graph> {
  cached ??= import('./data.json').then(m => buildGraph(m.default as unknown as MonsterData))
  return cached
}
