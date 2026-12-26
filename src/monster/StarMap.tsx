// 진화 성좌 지도 (mapgen/star.js의 그리기·카메라를 옮김). 별을 누르면 정보와 찍기·極·빼기.
import { useEffect, useMemo, useRef, useState } from 'react'
import { condText, type Counters } from '../domain/monster'
import type { ISODate } from '../domain/types'
import { CK, RANK, RANK_NAME, condKind, type Graph, type Star } from './graph'
import { RANK_ROMAN, checkExt, checkRemove, checkTake, route, type Alloc } from './play'

const RKC: Record<number, string> = { 1: 'r1', 4: 'r2', 7: 'r3', 10: 'r4', 13: 'r5' }
const NRAD: Record<number, number> = { 1: 10, 4: 12, 7: 14, 10: 17, 13: 20 }
const HUB = 40, R1 = 96
const f = (v: number) => v.toFixed(1)
const esc = (s: string) => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!))
const circ = (x: number, y: number, r: number) => `M${f(x - r)},${f(y)}a${f(r)},${f(r)} 0 1,0 ${f(2 * r)},0a${f(r)},${f(r)} 0 1,0 ${f(-2 * r)},0`
const RAD = (o: Star) =>
  o.k === 'f' || o.k === 'x' ? NRAD[RANK(o.st)] + (o.k === 'x' ? 2 : 0) : o.k === 'm' ? 4.6 : o.k === 'b' ? 5 : o.k === 'p' ? 6 : o.k === 'X' ? 36 : 5

/** 바탕 지도 SVG (그래프마다 한 번) */
const baseCache = new WeakMap<Graph, { svg: string; W: { cx: number; cy: number; wx: number; wy: number } }>()
function baseOf(g: Graph) {
  const hit = baseCache.get(g)
  if (hit) return hit
  const { N, E, INDS, RACES, box } = g
  const groups: Record<string, string> = {}
  const add = (cls: string, d: string) => { groups[cls] = (groups[cls] ?? '') + d }
  E.forEach(e => add('e ' + e.cls, e.d))
  N.forEach(o => {
    const r = RAD(o)
    const tk = 't-' + CK[condKind(o.c)]
    if (o.k === 'f') {
      add('n f ' + RKC[RANK(o.st)] + (o.cost === 0 && INDS[o.ind!].rar !== '보통' ? ' rare' : ''), circ(o.x, o.y, r))
      add('n cd ' + tk, circ(o.x, o.y, o.st >= 10 ? 5.5 : 4))
      if (o.st === 13) add('halo', circ(o.x, o.y, r + 13))
    } else if (o.k === 'x') {
      add('fxr', circ(o.x, o.y, r + 7)); add('n f x ' + RKC[RANK(o.st)], circ(o.x, o.y, r)); add('n cd ' + tk, circ(o.x, o.y, o.st >= 10 ? 5.5 : 4))
      if (o.st === 13) add('halo fx', circ(o.x, o.y, r + 15))
    } else if (o.k === 'X') {
      add('halo big', circ(o.x, o.y, r + 26)); add('n X', circ(o.x, o.y, r))
    } else add('n ' + o.k, circ(o.x, o.y, r))
  })
  let seed = 7
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const LX = box.x0 - 400, WX = box.x1 - LX + 500, WY = box.y1 - box.y0 + 600, CX = (LX + box.x1 + 500) / 2, CY = (box.y0 + box.y1) / 2
  let stars = ''
  for (let i = 0; i < 900; i++) stars += circ(CX + (rnd() - 0.5) * WX * 1.3, CY + (rnd() - 0.5) * WY * 1.3, rnd() < 0.92 ? 2.5 + rnd() * 3.5 : 6 + rnd() * 4)
  let h = `<path class="sk-stars" d="${stars}"/>`
  h += RACES.map(r => `<circle class="sk-ringd" cx="${f(r.x)}" cy="${f(r.y)}" r="${R1}"/><circle class="sk-hub" style="stroke:hsl(${(r.ri * 137) % 360} 70% 70%)" cx="${f(r.x)}" cy="${f(r.y)}" r="${HUB}"/>`).join('')
  const order = (k: string) => (k.startsWith('e ') ? 0 : k.startsWith('halo') || k === 'fxr' ? 1 : 2)
  h += Object.keys(groups).sort((a, b) => order(a) - order(b)).map(k => `<path class="${k}" d="${groups[k]}"/>`).join('')
  const res = { svg: h, W: { cx: CX, cy: CY, wx: WX, wy: WY } }
  baseCache.set(g, res)
  return res
}
const labelCache = new WeakMap<Graph, string>()
function labelsOf(g: Graph) {
  const hit = labelCache.get(g)
  if (hit) return hit
  const s = `<g class="sk-lab">` + g.N.map(o => {
    if (!['f', 'x', 'X'].includes(o.k)) return ''
    const r = RAD(o)
    const rar = o.k === 'f' && o.cost === 0 ? (g.INDS[o.ind!].rar === '희귀' ? ' ★' : g.INDS[o.ind!].rar === '아주 희귀' ? ' ★★' : '') : ''
    const cls = o.k === 'x' ? 'fx' : o.k !== 'f' ? 'sh' : o.st >= 10 ? 'hi' : ''
    return `<text x="${f(o.x)}" y="${f(o.y + r)}" dy="1.1em" class="${cls}${o.k === 'f' && o.cost === 0 ? ' sk-rt' : ''}">${esc(o.nm! + rar)}</text>` +
      (o.tt ? `<text x="${f(o.x)}" y="${f(o.y - r)}" dy="-.4em" class="tt">〈${esc(o.tt)}〉</text>` : '')
  }).join('') + '</g><g class="sk-big">' + g.RACES.map(r => `<text class="rc" x="${f(r.x)}" y="${f(r.y)}">${esc(r.name)}</text>`).join('') + '</g>'
  labelCache.set(g, s)
  return s
}

interface Props {
  g: Graph
  alloc: Alloc
  ctr: Counters
  wallet: number
  today: ISODate
  removedOn?: ISODate
  focus: number
  onTake: (add: number[]) => void
  onExt: (id: number) => void
  onRemove: (id: number) => void
}

export function StarMap({ g, alloc, ctr, wallet, today, removedOn, focus, onTake, onExt, onRemove }: Props) {
  const boxRef = useRef<HTMLDivElement>(null)
  const svgRef = useRef<SVGSVGElement>(null)
  const camRef = useRef<SVGGElement>(null)
  const labRef = useRef<SVGGElement>(null)
  const [sel, setSel] = useState(-1)
  const base = baseOf(g)
  const view = useRef({ x: 0, y: 0, z: 0.05, vw: 1, vh: 1, zmin: 0.02 })
  const anim = useRef(0)

  // 카메라
  const apply = () => {
    const V = view.current, cam = camRef.current, lab = labRef.current
    if (!cam || !lab) return
    cam.setAttribute('transform', `translate(${f(V.vw / 2 - V.x * V.z)},${f(V.vh / 2 - V.y * V.z)}) scale(${V.z.toFixed(5)})`)
    const sl = lab.querySelector<SVGGElement>('.sk-lab'), big = lab.querySelector<SVGGElement>('.sk-big')
    if (sl) {
      sl.style.display = V.z < 0.4 ? 'none' : ''
      const fs = Math.min(22, Math.max(13, 12.5 / V.z))
      sl.style.fontSize = fs + 'px'; sl.style.strokeWidth = fs * 0.28 + 'px'
      sl.classList.toggle('nt', V.z < 0.7)
    }
    if (big) { big.style.fontSize = Math.min(300, Math.max(18, 14 / V.z)) + 'px'; big.classList.toggle('fade', V.z > 0.5) }
  }
  const size = () => {
    const r = boxRef.current!.getBoundingClientRect(), V = view.current
    V.vw = r.width; V.vh = r.height; V.zmin = Math.min(r.width / base.W.wx, r.height / base.W.wy)
  }
  const clampZ = (z: number) => Math.max(view.current.zmin, Math.min(3, z))
  const fly = (x: number, y: number, z: number, ms = 480) => {
    cancelAnimationFrame(anim.current)
    const s = { ...view.current }, t0 = performance.now()
    z = clampZ(z)
    const step = (t: number) => {
      const k = Math.min(1, (t - t0) / ms), e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2
      Object.assign(view.current, { x: s.x + (x - s.x) * e, y: s.y + (y - s.y) * e, z: Math.exp(Math.log(s.z) + (Math.log(z) - Math.log(s.z)) * e) })
      apply()
      if (k < 1) anim.current = requestAnimationFrame(step)
    }
    anim.current = requestAnimationFrame(step)
  }
  const zoomAt = (sx: number, sy: number, fz: number) => {
    const V = view.current, z = clampZ(V.z * fz)
    const wx = V.x + (sx - V.vw / 2) / V.z, wy = V.y + (sy - V.vh / 2) / V.z
    V.x = wx - (sx - V.vw / 2) / z; V.y = wy - (sy - V.vh / 2) / z; V.z = z
    apply()
  }

  // 처음 열 때만 지금 몸 별로 (별을 찍어도 화면은 그대로)
  useEffect(() => {
    size()
    const o = g.N[focus]
    Object.assign(view.current, { x: o.x, y: o.y, z: clampZ(0.5) })
    apply()
    const onResize = () => { size(); apply() }
    window.addEventListener('resize', onResize)
    return () => { window.removeEventListener('resize', onResize); cancelAnimationFrame(anim.current) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [g])

  // 끌기·집기·휠
  useEffect(() => {
    const svg = svgRef.current!
    const pts = new Map<number, [number, number]>()
    let moved = 0, pinch: { d: number; z: number } | null = null
    const down = (e: PointerEvent) => {
      svg.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY])
      if (pts.size === 1) moved = 0
      cancelAnimationFrame(anim.current)
      if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), z: view.current.z } }
    }
    const move = (e: PointerEvent) => {
      const p = pts.get(e.pointerId)
      if (!p) return
      const dx = e.clientX - p[0], dy = e.clientY - p[1], V = view.current
      pts.set(e.pointerId, [e.clientX, e.clientY])
      if (pts.size === 1) { moved += Math.abs(dx) + Math.abs(dy); V.x -= dx / V.z; V.y -= dy / V.z; apply() }
      else if (pts.size === 2 && pinch) {
        moved += 99
        const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]), r = boxRef.current!.getBoundingClientRect()
        zoomAt((a[0] + b[0]) / 2 - r.left, (a[1] + b[1]) / 2 - r.top, pinch.z * d / pinch.d / V.z)
        V.x -= dx / 2 / V.z; V.y -= dy / 2 / V.z; apply()
      }
    }
    const up = (e: PointerEvent) => {
      if (!pts.has(e.pointerId)) return
      pts.delete(e.pointerId)
      if (pts.size < 2) pinch = null
      if (pts.size === 0 && moved < 8) {
        const r = boxRef.current!.getBoundingClientRect(), V = view.current
        const wx = V.x + (e.clientX - r.left - V.vw / 2) / V.z, wy = V.y + (e.clientY - r.top - V.vh / 2) / V.z
        let best = -1, bd = Infinity
        g.N.forEach(o => { const d = (o.x - wx) ** 2 + (o.y - wy) ** 2; if (d < bd) { bd = d; best = o.id } })
        setSel(Math.sqrt(bd) < Math.max(RAD(g.N[best]) + 5, 22 / V.z) ? best : -1)
      }
    }
    const cancel = (e: PointerEvent) => { pts.delete(e.pointerId); pinch = null }
    const wheel = (e: WheelEvent) => {
      e.preventDefault()
      const r = boxRef.current!.getBoundingClientRect()
      zoomAt(e.clientX - r.left, e.clientY - r.top, Math.exp(-e.deltaY * (e.deltaMode ? 0.05 : 0.0016)))
    }
    svg.addEventListener('pointerdown', down); svg.addEventListener('pointermove', move); svg.addEventListener('pointerup', up)
    svg.addEventListener('pointercancel', cancel); svg.addEventListener('wheel', wheel, { passive: false })
    return () => {
      svg.removeEventListener('pointerdown', down); svg.removeEventListener('pointermove', move); svg.removeEventListener('pointerup', up)
      svg.removeEventListener('pointercancel', cancel); svg.removeEventListener('wheel', wheel)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [g])

  // 찍힌 별·고른 별 길
  const overlay = useMemo(() => {
    const { N, E } = g
    let lit = '', litn = '', ext = '', pre = '', pren = ''
    E.forEach(e => { if (alloc.set.has(e.a) && alloc.set.has(e.b)) lit += e.d })
    alloc.set.forEach(i => { litn += circ(N[i].x, N[i].y, RAD(N[i]) + 4) })
    alloc.xl.forEach((l, i) => { for (let k = 1; k <= l; k++) ext += circ(N[i].x, N[i].y, RAD(N[i]) + 3 + k * 4.5) })
    if (sel >= 0 && !alloc.set.has(sel)) {
      const rt = route(g, alloc, sel, ctr)
      if (rt) {
        const s = new Set([...alloc.set, ...rt.add])
        E.forEach(e => { if (s.has(e.a) && s.has(e.b) && !(alloc.set.has(e.a) && alloc.set.has(e.b))) pre += e.d })
        rt.add.forEach(i => { pren += circ(N[i].x, N[i].y, RAD(N[i]) + 4) })
      }
    }
    return { lit, litn, ext, pre, pren }
  }, [g, alloc, sel, ctr])

  const o = sel >= 0 ? g.N[sel] : null
  return (
    <div className="sky-v" ref={boxRef}>
      <svg ref={svgRef} className="sk-svg" role="img" aria-label="진화 성좌 지도">
        <g ref={camRef}>
          <g dangerouslySetInnerHTML={{ __html: base.svg }} />
          <path className="sk-pre" d={overlay.pre} />
          <path className="sk-pren" d={overlay.pren} />
          <path className="sk-lit" d={overlay.lit} />
          <path className="sk-litn" d={overlay.litn} />
          <path className="sk-ext" d={overlay.ext} />
          {o && <path className="sk-sel" d={circ(o.x, o.y, RAD(o) + 7)} />}
          <g ref={labRef} dangerouslySetInnerHTML={{ __html: labelsOf(g) }} />
        </g>
      </svg>
      <div className="sk-zb">
        <button aria-label="확대" onClick={() => { size(); const V = view.current; fly(V.x, V.y, V.z * 1.8, 260) }}>+</button>
        <button aria-label="축소" onClick={() => { size(); const V = view.current; fly(V.x, V.y, V.z / 1.8, 260) }}>−</button>
        <button aria-label="내 몬스터로" onClick={() => { size(); const s = g.N[focus]; fly(s.x, s.y, 0.5) }}>◎</button>
      </div>
      {o && <Panel g={g} o={o} alloc={alloc} ctr={ctr} wallet={wallet} today={today} removedOn={removedOn}
        onClose={() => setSel(-1)} onTake={onTake} onExt={onExt} onRemove={onRemove} />}
    </div>
  )
}

function Panel({ g, o, alloc, ctr, wallet, today, removedOn, onClose, onTake, onExt, onRemove }: {
  g: Graph; o: Star; alloc: Alloc; ctr: Counters; wallet: number; today: ISODate; removedOn?: ISODate
  onClose: () => void; onTake: (add: number[]) => void; onExt: (id: number) => void; onRemove: (id: number) => void
}) {
  const taken = alloc.set.has(o.id)
  const take = taken ? null : checkTake(g, alloc, o.id, ctr, wallet)
  const ownForm = (o.k === 'f' && o.ind === alloc.ii) || o.k === 'x'
  const ext = taken && ownForm ? checkExt(g, alloc, o.id, ctr, wallet) : null
  const rem = taken ? checkRemove(g, alloc, o.id, today, removedOn) : null
  const xl = alloc.xl.get(o.id) ?? 0
  const other = (o.k === 'f' || o.k === 'm') && o.ind !== alloc.ii
  const name = o.k === 'm' ? g.N[o.own!].nm : o.k === 'b' ? '샛길' : o.nm
  const kind =
    o.k === 'f' ? `${RANK_NAME[RANK(o.st)]} · ${o.st}단계` :
    o.k === 'm' ? `${o.st}단계 장식` :
    o.k === 'x' ? `혼혈 별 · ${RANK_NAME[RANK(o.st)]} · ${o.st}단계` :
    o.k === 'b' ? (o.cross ? '경계 샛길' : '샛길') : o.k === 'p' ? '별길' : '각인'
  const e = (o.k === 'f' || o.k === 'x') ? g.ext[o.nm!] : undefined
  return (
    <div className="sk-p" role="dialog" aria-label={name}>
      <button className="sk-x" aria-label="닫기" onClick={onClose}>×</button>
      <div className={`sk-rk ${RKC[RANK(o.st)] ?? ''}`}><i />{kind}</div>
      {o.tt && <div className="sk-tt">〈{o.tt}〉</div>}
      <div className="sk-nm">{name}{xl > 0 && <span className="sk-xl"> 極{RANK_ROMAN[xl]}</span>}</div>
      <div className="sk-row">
        {other && o.race !== undefined && <span className="sk-chip bl">{g.RACES[o.race].name} 혈통</span>}
        {o.pair && <span className="sk-chip fx">{g.RACES[o.pair[0]].name} × {g.RACES[o.pair[1]].name}</span>}
        {(o.k === 'f' || o.k === 'x') && o.cost > 0 && <span className={`sk-chip t-${CK[condKind(o.c)]}`}>{condText(o.c)}</span>}
        {o.fm && <span className="sk-fm">{o.fm}</span>}
        {o.req ? <span className="sk-chip">{o.req}단계부터</span> : null}
        {o.st === 13 && ownForm && <span className="sk-fm gold">신화 별 · 하나만</span>}
      </div>
      {e && taken && ownForm && <div className="sk-ex"><b>極 {o.nm}</b> <span>〈{e[0]}〉</span> <small>極Ⅲ 조건 {condText(e[1])}</small></div>}
      <div className="sk-act">
        {take && (take.ok
          ? <button onClick={() => onTake(take.add)}>찍기 · {take.cost}점{take.add.length > 1 ? ` (별 ${take.add.length}개)` : ''}</button>
          : <span className="sk-why">{take.why}</span>)}
        {ext && (ext.ok
          ? <button onClick={() => onExt(o.id)}>極{RANK_ROMAN[ext.level]} · {ext.cost}점</button>
          : xl < 3 && <span className="sk-why">極: {ext.why}</span>)}
        {rem?.ok && <button className="alt" onClick={() => onRemove(o.id)}>빼기</button>}
      </div>
    </div>
  )
}
