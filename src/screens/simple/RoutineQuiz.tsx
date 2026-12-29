import { useState } from 'react'
import { iconOf, nextQuestion, recommend } from '../../domain/fields'
import { applyRoutine } from '../../db/queries'
import { Ic } from './icons'

/**
 * 추천 루틴 고르기: 질문 하나씩, 누르면 바로 다음으로(앞 답에 따라 질문이 바뀐다). 끝나면 추천 루틴과 [시작].
 * 처음 켤 때, 그리고 설정에서 '루틴'을 다시 고를 때 쓴다.
 */
export function RoutineQuiz({ today, current, onDone, onBack }: { today: string; current?: string; onDone: () => void; onBack?: () => void }) {
  const [answers, setAnswers] = useState<string[]>([])
  const [busy, setBusy] = useState(false)
  const q = nextQuestion(answers)
  const routine = q ? undefined : recommend(answers)
  const step = answers.length
  const back = () => (step ? setAnswers(answers.slice(0, -1)) : onBack?.())

  return (
    <div className="s-screen s-quiz">
      <header className="s-top">
        {(step > 0 || onBack) && <button className="s-iconbtn" aria-label="뒤로" onClick={back}><Ic n="back" size={18} /></button>}
      </header>
      {q ? (
        <div className="s-quiz-body" key={step}>
          <h1 className="s-quiz-q">{q.title}</h1>
          <div className="s-field-list">
            {q.choices.map(c => (
              <button key={c.id} className="s-field-row" onClick={() => setAnswers([...answers, c.id])}>
                {c.icon && <span className="s-field-ic"><Ic n={c.icon} size={22} /></span>}
                <span className="s-field-txt"><b>{c.label}</b>{c.hint && <small>{c.hint}</small>}</span>
                <Ic n="chev" size={18} color="#A3ABBD" />
              </button>
            ))}
          </div>
        </div>
      ) : routine && (
        <div className="s-quiz-body" key="result">
          <span className="s-quiz-label">추천 루틴</span>
          <h1 className="s-quiz-q">{routine.title}</h1>
          <div className="s-quiz-tasks">
            {routine.tasks.map((t, i) => (
              <div key={t} className="s-quiz-task" style={{ animationDelay: `${0.12 + i * 0.08}s` }}>
                <span className="s-field-ic"><Ic n={iconOf(t)} size={20} /></span><b>{t}</b>
              </div>
            ))}
          </div>
          <p className="s-quiz-note">매일 · 66일</p>
        </div>
      )}
      {routine && (
        <div className="s-bottom">
          <button className="s-btn" disabled={busy} onClick={async () => {
            setBusy(true)
            try { if (routine.key !== current) await applyRoutine(routine, today); onDone() } finally { setBusy(false) }
          }}>{current ? '이걸로 바꾸기' : '시작'}</button>
        </div>
      )}
    </div>
  )
}

