import { useEffect, useMemo, useState } from 'react'
import type { AppData } from '../hooks'
import { HATCH_RATES, SHINY_RATE, counters, monsterPoints } from '../domain/monster'
import type { Monster } from '../domain/types'
import { addMonster, saveSettings, updateMonster } from '../db/queries'
import { artFor as artOf, readPicked } from '../monster/art'
import { RANK, RANK_NAME, loadGraph, type Graph, type Rarity } from '../monster/graph'
import { RANK_ROMAN, allocOf, bloodOf, bodyOf, checkExt, removeStar, spentOf, stageOf, toSaved, type Alloc } from '../monster/play'
import { StarMap } from '../monster/StarMap'
import { Sheet, useToast } from '../ui/common'

const rand = () => crypto.getRandomValues(new Uint32Array(1))[0] / 4294967296

function hatch(g: Graph): { ind: string; shiny: boolean } {
  let r = rand(), rar: Rarity = '아주 희귀'
  for (const [k, p] of Object.entries(HATCH_RATES) as [Rarity, number][]) { if (r < p) { rar = k; break } r -= p }
  const pool = g.INDS.filter(i => i.rar === rar)
  return { ind: pool[Math.floor(rand() * pool.length)].name, shiny: rand() < SHINY_RATE }
}

function rankLine(g: Graph, a: Alloc) {
  const st = stageOf(g, a.set, a.ii)
  const xm = Math.max(0, ...a.xl.values())
  return `${RANK_NAME[RANK(st)]} ${st}단계 · 極${xm ? RANK_ROMAN[xm] : '-'} · ${bloodOf(g, a)}혈`
}

export function Monsters({ data }: { data: AppData }) {
  const toast = useToast()
  const [g, setG] = useState<Graph | null>(null)
  const [openId, setOpenId] = useState<string | null>(null)
  const [hatched, setHatched] = useState<Monster | null>(null)
  useEffect(() => { loadGraph().then(setG) }, [])
  const artFor = (name: string, ind: string) => artOf(name, g ? g.INDS.findIndex(i => i.name === ind) : 0, data.settings.monsterArts)

  const pts = useMemo(() => monsterPoints(data.logs, data.skillTests, data.today), [data.logs, data.skillTests, data.today])
  const allocs = useMemo(() => {
    const m = new Map<string, Alloc>()
    if (g) data.monsters.forEach(x => { if (g.INDS.some(i => i.name === x.ind)) m.set(x.id, allocOf(g, x)) })
    return m
  }, [g, data.monsters])
  const spent = g ? [...allocs.values()].reduce((s, a) => s + spentOf(g, a), 0) : 0
  const wallet = Math.max(0, pts.earned - spent)
  const eggs = Math.max(0, pts.eggs - data.monsters.length)

  if (!g) return <div className="stack"><h1>몬스터</h1><p className="muted small">별자리를 불러오는 중</p></div>

  async function onHatch() {
    if (!g || eggs <= 0) return
    const h = hatch(g)
    setHatched(await addMonster(h.ind, h.shiny, data.today))
  }

  const open = data.monsters.find(m => m.id === openId)
  if (open && allocs.has(open.id)) {
    const a = allocs.get(open.id)!
    const ctr = counters(data.logs, data.skillTests, open.hatchedOn, data.today)
    const body = bodyOf(g, a)
    const save = (next: Alloc, extra: Partial<Monster> = {}) => updateMonster(open.id, { ...toSaved(g, next), ...extra })
    return (
      <div className="stack mon-detail">
        <header className="row between">
          <button className="btn sm" onClick={() => setOpenId(null)}>← 목록</button>
          <span className="mon-pts">{wallet}점</span>
        </header>
        <div className="mon-hero">
          <img src={artFor(body.nm!, open.ind)} alt="" className={open.shiny ? 'shiny' : ''} />
          <div>
            {body.tt && <div className="mon-tt">〈{body.tt}〉</div>}
            <h1>{a.xl.get(body.id) ? '極 ' : ''}{body.nm}{open.shiny && <span className="mon-shiny"> ✦</span>}</h1>
            <div className="small muted">{rankLine(g, a)}</div>
          </div>
        </div>
        <StarMap g={g} alloc={a} ctr={ctr} wallet={wallet} today={data.today} removedOn={open.removedOn} focus={body.id}
          onTake={add => { save({ ...a, set: new Set([...a.set, ...add]) }); toast(`별 ${add.length}개 찍음`) }}
          onExt={id => {
            const c = checkExt(g, a, id, ctr, wallet)
            if (!c.ok) return toast(c.why)
            save({ ...a, xl: new Map(a.xl).set(id, c.level) })
          }}
          onRemove={id => { save(removeStar(g, a, id), { removedOn: data.today }); toast('뺀 별의 점수는 돌려받음') }}
        />
      </div>
    )
  }

  return (
    <div className="stack">
      <header className="row between">
        <h1>몬스터</h1>
        <span className="mon-pts">{wallet}점</span>
      </header>

      <section className="card stack mon-egg">
        <div className="row between">
          <b>알 {eggs}개</b>
          <button className="btn primary" disabled={eggs <= 0} onClick={onHatch}>알 깨기</button>
        </div>
        <div className="small muted">
          보통 {HATCH_RATES['보통'] * 100}% · 희귀 {HATCH_RATES['희귀'] * 100}% · 아주 희귀 {HATCH_RATES['아주 희귀'] * 100}% · 반짝이 {SHINY_RATE * 100}%
        </div>
        <div className="small muted">기록한 날 1점 · 연속 7일마다 +1 · 내 기록 갱신 +1 · 기록 7일마다 알 1개</div>
      </section>

      <section className="row between small">
        <label className="btn sm">
          그림 고르기
          <input type="file" accept="image/*,.zip,application/zip" multiple hidden onChange={async e => {
            const files = [...(e.target.files ?? [])]
            e.target.value = ''
            if (!files.length) return
            try {
              const arts = await readPicked(files)
              if (!arts.length) return toast('그림이 없다')
              const all = [...new Set([...(data.settings.monsterArts ?? []), ...arts])]
              await saveSettings({ monsterArts: all })
              toast(`그림 ${all.length - (data.settings.monsterArts?.length ?? 0)}장 추가, 모두 ${all.length}장 (이 기기에만 저장)`)
            } catch { toast('그림을 못 읽었다') }
          }} />
        </label>
        {!!data.settings.monsterArts?.length && <button className="btn sm" onClick={() => saveSettings({ monsterArts: undefined })}>기본 그림으로</button>}
      </section>

      <div className="mon-grid">
        {data.monsters.slice().sort((x, y) => y.createdAt - x.createdAt).map(m => {
          const a = allocs.get(m.id)
          if (!a) return null
          const body = bodyOf(g, a)
          return (
            <button key={m.id} className="card mon-card" onClick={() => setOpenId(m.id)}>
              <img src={artFor(body.nm!, m.ind)} alt="" className={m.shiny ? 'shiny' : ''} />
              <b>{body.nm}{m.shiny && ' ✦'}</b>
              <span className="small muted">{rankLine(g, a)}</span>
            </button>
          )
        })}
      </div>

      <Sheet open={!!hatched} onClose={() => setHatched(null)} title="알이 깼다">
        {hatched && (
          <div className="stack mon-hatch">
            <img src={artFor(hatched.ind, hatched.ind)} alt="" className={hatched.shiny ? 'shiny' : ''} />
            <h2>{hatched.ind}{hatched.shiny && ' ✦'}</h2>
            <div className="small muted">
              {g.RACES[g.INDS.find(i => i.name === hatched.ind)!.race].name} · {g.INDS.find(i => i.name === hatched.ind)!.rar}{hatched.shiny ? ' · 반짝이' : ''}
            </div>
            <button className="btn primary" onClick={() => { setOpenId(hatched.id); setHatched(null) }}>별자리 보기</button>
          </div>
        )}
      </Sheet>
    </div>
  )
}
