import { useState } from 'react'
import type { AppData } from '../../hooks'
import { addMonster, saveSettings } from '../../db/queries'
import { drawCharacter, useCharacters, type Character } from './characters'
import { Ic } from './icons'

/** 모음: 가운데 크게 한 캐릭터, 아래 작은 칸. 선물이 있으면 [새 캐릭터] */
export function Collection({ data, onBack }: { data: AppData; onBack: () => void }) {
  const { g, list, featured, fallbackArt, gifts } = useCharacters(data)
  const [fresh, setFresh] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const freshChar = list.find(c => c.m.id === fresh)

  async function open() {
    if (!g || gifts <= 0 || busy) return
    setBusy(true)
    try {
      const d = drawCharacter(g)
      const m = await addMonster(d.ind, d.shiny, data.today)
      setFresh(m.id)
    } finally { setBusy(false) }
  }

  if (freshChar) return <NewCharacter c={freshChar} onOk={async () => { await saveSettings({ featured: freshChar.m.id }); setFresh(null) }} />

  return (
    <div className="s-screen s-coll">
      <header className="s-top">
        <button className="s-iconbtn" aria-label="오늘" onClick={onBack}><Ic n="back" size={18} /></button>
        <h1 className="s-title"><span>COLLECTION</span><small>모음</small></h1>
        <span className="s-chip">{list.length}<i>&nbsp;/ {g?.INDS.length ?? '-'}</i></span>
      </header>
      <img className="s-coll-hero" src={featured?.art ?? fallbackArt} alt={featured?.name ?? ''} />
      <div className="s-coll-name">
        {featured ? <>
          <span className="s-no">No.{String(featured.no).padStart(2, '0')}</span>
          <h2>{featured.name}{featured.m.shiny && ' ✦'}</h2>
          <span className="s-sub"><b>{featured.days}</b>일 함께</span>
        </> : <span className="s-sub">첫 캐릭터를 받아 보세요</span>}
      </div>
      <div className="s-thumbs">
        {list.slice().reverse().map((c: Character) => (
          <button key={c.m.id} className={'s-thumb' + (c.m.id === featured?.m.id ? ' on' : '')} aria-label={c.name}
            onClick={() => saveSettings({ featured: c.m.id })}><img src={c.art} alt="" /></button>
        ))}
        <span className="s-thumb empty" aria-hidden="true" />
      </div>
      <div className="s-bottom">
        <button className="s-btn" disabled={gifts <= 0 || busy} onClick={open}>
          새 캐릭터{gifts > 0 && <span className="s-badge">{gifts}</span>}
        </button>
      </div>
    </div>
  )
}

function NewCharacter({ c, onOk }: { c: Character; onOk: () => void }) {
  return (
    <div className="s-screen s-new">
      <div className="s-new-tag">NEW</div>
      <img className="s-new-art" src={c.art} alt={c.name} />
      <div className="s-coll-name">
        <span className="s-no">No.{String(c.no).padStart(2, '0')}</span>
        <h2>{c.name}{c.m.shiny && ' ✦'}</h2>
      </div>
      <div className="s-bottom"><button className="s-btn" onClick={onOk}>좋아요</button></div>
    </div>
  )
}
