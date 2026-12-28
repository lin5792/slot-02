import { useState } from 'react'
import { DEFAULT_FIELD, FIELDS, fieldById, type FieldId } from '../../domain/fields'
import { applyField } from '../../db/queries'
import { Ic, Mark } from './icons'

/** 분야 고르기: 하나 누르고 시작. 기본값(기초 생활)이 골라져 있어 바로 시작해도 된다 */
export function FieldPicker({ today, current, onDone, onBack }: { today: string; current?: string; onDone: () => void; onBack?: () => void }) {
  const [pick, setPick] = useState<FieldId>((fieldById(current)?.id) ?? DEFAULT_FIELD)
  const [busy, setBusy] = useState(false)
  return (
    <div className="s-screen s-field">
      <header className="s-top">
        {onBack && <button className="s-iconbtn" aria-label="뒤로" onClick={onBack}><Ic n="back" size={18} /></button>}
        <h1 className="s-title"><span>FIELD</span><small>분야</small></h1>
      </header>
      <div className="s-field-list" role="radiogroup" aria-label="분야">
        {FIELDS.map(f => (
          <button key={f.id} role="radio" aria-checked={pick === f.id} className={'s-field-row' + (pick === f.id ? ' on' : '')} onClick={() => setPick(f.id)}>
            <span className="s-field-ic"><Ic n={f.icon} size={22} /></span>
            <span className="s-field-txt"><b>{f.title}</b><small>{f.tasks.map(t => t.title).join(' · ')}</small></span>
            <Mark on={pick === f.id} size={26} />
          </button>
        ))}
      </div>
      <div className="s-bottom">
        <button className="s-btn" disabled={busy} onClick={async () => {
          setBusy(true)
          try { if (pick !== current) await applyField(pick, today); onDone() } finally { setBusy(false) }
        }}>{current ? '바꾸기' : '시작'}</button>
      </div>
    </div>
  )
}
