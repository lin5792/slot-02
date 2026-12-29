import { useState } from 'react'
import type { AppData } from '../../hooks'
import { activeTasks, doneIds, iconOf, weekOf, type WeekDay } from '../../domain/fields'
import { saveSettings, toggleTask } from '../../db/queries'
import { parseISO } from '../../domain/time'
import { useCharacters } from './characters'
import { Ic, Mark } from './icons'

const WD = ['월', '화', '수', '목', '금', '토', '일']

export function Today({ data, goTo }: { data: AppData; goTo: (s: 'collection' | 'settings') => void }) {
  const { featured, fallbackArt, gifts, toNextGift } = useCharacters(data)
  const [leaving, setLeaving] = useState(false)
  const [clear, setClear] = useState(false)
  const [ask, setAsk] = useState<string>()
  const tasks = activeTasks(data.quests)
  const done = doneIds(data.logs, tasks, data.today)
  const week = weekOf(data.habit?.id, data.logs, data.today)
  const p = data.progress
  const day = p ? Math.max(1, Math.min(p.day, p.totalDays)) : 1
  const total = p?.totalDays ?? 66

  // 끝낸 할 일을 다시 누르면 바로 풀지 않고 한 번 묻는다
  const tap = (id: string) => (done.has(id) ? setAsk(id) : toggle(id))

  async function toggle(id: string) {
    if (!data.habit) return
    navigator.vibrate?.(8)
    const cleared = await toggleTask(id, data.habit.id, tasks, data.today)
    // 클리어 화면은 하루 한 번만 (풀었다가 다시 다 해도 또 띄우지 않는다)
    if (cleared && data.settings.clearShown !== data.today) {
      await saveSettings({ clearShown: data.today })
      setLeaving(true)
      setTimeout(() => { setClear(true); setLeaving(false) }, 520)
    }
  }

  return (
    <>
      <div className={'s-screen s-today' + (leaving ? ' leaving' : '')}>
        <div className="s-bigday" aria-hidden="true">{day}</div>
        <header className="s-hud">
          <div className="s-day">
            <span>DAY <b>{day}</b> <i>/ {total}</i></span>
            <span className="s-dayline"><span style={{ width: `${(day / total) * 100}%` }} /></span>
          </div>
          <div className="s-hud-r">
            <span className="s-chip" title="연속"><Ic n="flame" size={15} color="var(--s-flame)" width={2.1} />{p?.combo ?? 0}</span>
            <span className="s-chip" title="다음 선물까지"><Ic n="gift" size={15} color="var(--s-gift)" />{gifts > 0 ? '받기' : `${toNextGift}일`}</span>
            <button className="s-iconbtn" aria-label="모음" onClick={() => goTo('collection')}>
              <Ic n="grid" size={17} />{gifts > 0 && <span className="s-dot" />}
            </button>
            <button className="s-iconbtn" aria-label="설정" onClick={() => goTo('settings')}><Ic n="set" size={17} /></button>
          </div>
        </header>
        <img className="s-hero" src={featured?.art ?? fallbackArt} alt={featured?.name ?? ''} />
        <div className="s-tasks">
          <span className="s-glass s-count">TODAY <b>{[...done].length}/{tasks.length}</b></span>
          {tasks.map(t => {
            const on = done.has(t.id)
            return (
              <button key={t.id} className={'s-glass s-task' + (on ? ' on' : '')} aria-pressed={on} onClick={() => tap(t.id)}>
                <Ic n={iconOf(t.title)} size={19} />
                <span className="s-task-txt"><b>{t.title}</b>{on && <small>COMPLETE</small>}</span>
                <Mark on={on} />
              </button>
            )
          })}
        </div>
        <Week days={week} />
      </div>
      {clear && <Clear data={data} week={week} onClose={() => setClear(false)} />}
      {ask && (
        <div className="s-ask-bg" onClick={() => setAsk(undefined)}>
          <div className="s-ask" role="alertdialog" aria-label="완료 취소" onClick={e => e.stopPropagation()}>
            <b>{tasks.find(t => t.id === ask)?.title}</b>
            <span>완료를 취소할까요?</span>
            <div className="s-ask-btns">
              <button className="s-ask-no" onClick={() => setAsk(undefined)}>그대로</button>
              <button className="s-ask-yes" onClick={() => { const id = ask; setAsk(undefined); toggle(id) }}>완료 취소</button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}

function Week({ days }: { days: WeekDay[] }) {
  return (
    <div className="s-week" aria-label="이번 주">
      {days.map((d, i) => (
        <div key={d.date} className={'s-wd' + (d.done ? ' done' : '') + (d.isToday ? ' today' : '')}>
          <span className="s-wd-n">{parseISO(d.date).getDate()}</span>
          <span className="s-wd-l">{WD[i]}</span>
        </div>
      ))}
    </div>
  )
}

/** 할 일을 다 하면 뜨는 화면: 노란 바탕, 흰 CLEAR, 연속 기록 */
function Clear({ data, week, onClose }: { data: AppData; week: WeekDay[]; onClose: () => void }) {
  const streak = data.progress?.combo ?? 0
  const best = streak >= 2 && streak >= (data.progress?.bestCombo ?? 0)
  return (
    <div className="s-clear" role="dialog" aria-label="오늘 끝">
      <div className="s-clear-title">CLEAR</div>
      <div className="s-clear-stk">
        <div className="s-clear-num"><Ic n="flame" size={40} color="#fff" width={2.4} /><span key={streak}>{streak}</span></div>
        <b>일 연속</b>
        {best && <span className="s-clear-best">최장 기록</span>}
      </div>
      <div className="s-clear-week">
        {week.map((d, i) => (
          <div key={d.date} className={'s-cw' + (d.done ? ' done' : '')} style={{ animationDelay: `${1.6 + i * 0.12}s` }}>
            <span className="s-cw-c">{d.done && <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 12.5l4 4L18 8" fill="none" stroke="var(--s-acc)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" /></svg>}</span>
            <span>{WD[i]}</span>
          </div>
        ))}
      </div>
      <div className="s-bottom"><button className="s-btn white" onClick={onClose}>좋아요</button></div>
    </div>
  )
}
