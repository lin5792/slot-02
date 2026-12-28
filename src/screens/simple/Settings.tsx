import { useState } from 'react'
import type { AppData } from '../../hooks'
import { fieldById } from '../../domain/fields'
import { exportAll, importAll, saveSettings } from '../../db/queries'
import { readPicked } from '../../monster/art'
import { NotifyPanel } from '../../notify/NotifyPanel'
import { Sheet, useToast } from '../../ui/common'
import { FieldPicker } from './FieldPicker'
import { Ic } from './icons'

function download(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }))
  const a = Object.assign(document.createElement('a'), { href: url, download: name })
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

/** 설정은 분야 · 알림 · 백업 · 그림만 */
export function Settings({ data, onBack }: { data: AppData; onBack: () => void }) {
  const toast = useToast()
  const [field, setField] = useState(false)
  const [sheet, setSheet] = useState<'notify' | 'backup' | null>(null)
  if (field) return <FieldPicker today={data.today} current={data.settings.field} onBack={() => setField(false)} onDone={() => { setField(false); toast('분야를 바꿨어요') }} />
  const arts = data.settings.monsterArts?.length ?? 0
  return (
    <div className="s-screen s-set">
      <header className="s-top">
        <button className="s-iconbtn" aria-label="오늘" onClick={onBack}><Ic n="back" size={18} /></button>
        <h1 className="s-title"><span>SETTINGS</span><small>설정</small></h1>
      </header>
      <div className="s-list">
        <button className="s-row" onClick={() => setField(true)}>
          <Ic n={fieldById(data.settings.field)?.icon ?? 'tooth'} /><b>분야</b><span>{fieldById(data.settings.field)?.title ?? ''}</span><Ic n="chev" size={16} color="#A3ABBD" />
        </button>
        <button className="s-row" onClick={() => setSheet('notify')}><Ic n="bell" /><b>알림</b><Ic n="chev" size={16} color="#A3ABBD" /></button>
        <button className="s-row" onClick={() => setSheet('backup')}><Ic n="save" /><b>백업</b><Ic n="chev" size={16} color="#A3ABBD" /></button>
        <label className="s-row">
          <Ic n="image" /><b>그림</b><span>{arts ? `${arts}장` : '기본'}</span><Ic n="chev" size={16} color="#A3ABBD" />
          <input type="file" accept="image/*,.zip,application/zip" multiple hidden onChange={async e => {
            const files = [...(e.target.files ?? [])]
            e.target.value = ''
            if (!files.length) return
            try {
              const picked = await readPicked(files)
              if (!picked.length) return toast('그림이 없어요')
              const all = [...new Set([...(data.settings.monsterArts ?? []), ...picked])]
              await saveSettings({ monsterArts: all })
              toast(`그림 ${all.length}장 (이 기기에만 저장)`)
            } catch { toast('그림을 못 읽었어요') }
          }} />
        </label>
      </div>

      <Sheet open={sheet === 'notify'} onClose={() => setSheet(null)} title="알림">
        <NotifyPanel habit={data.habit} blocks={data.blocks} settings={data.settings} />
      </Sheet>
      <Sheet open={sheet === 'backup'} onClose={() => setSheet(null)} title="백업">
        <p className="small muted">기록은 이 기기에만 저장돼요. 기기를 바꾸기 전에 내보내 두세요.</p>
        <div className="row">
          <button className="btn grow" onClick={async () => download(`habit-quest-${data.today}.json`, await exportAll())}>내보내기</button>
          <label className="btn grow" style={{ textAlign: 'center' }}>
            가져오기
            <input type="file" accept="application/json" hidden onChange={async e => {
              const file = e.target.files?.[0]
              e.target.value = ''
              if (!file || !confirm('지금 기록을 백업 파일 내용으로 바꿀까요?')) return
              try { await importAll(await file.text()); toast('백업을 되살렸어요'); setSheet(null) } catch (err) { toast(String((err as Error).message)) }
            }} />
          </label>
        </div>
      </Sheet>
    </div>
  )
}
