// 분야: 처음 한 번(또는 설정에서) 하나만 고르면 그 분야의 오늘 할 일이 정해진다. 사용자는 고르기만 하고 적지 않는다.
// 할 일 내용은 초보용 프리셋(presets-exercise.ts, presets-life.ts, 근거 docs/presets.md)에서 가장 쉬운 단계를 가져왔다.
import { addDays, weekStart } from './time'
import type { DayLog, ISODate, SideQuest } from './types'

export type TaskIcon = 'tooth' | 'bubble' | 'cup' | 'walk' | 'dumbbell' | 'stretch' | 'book' | 'abc' | 'pen' | 'phone' | 'moon' | 'relax'
export type FieldId = 'basic' | 'exercise' | 'study' | 'mind' | 'sleep'

export interface FieldTask { title: string; icon: TaskIcon }
export interface Field { id: FieldId; title: string; icon: TaskIcon; tasks: FieldTask[] }

export const FIELDS: Field[] = [
  { id: 'basic', title: '기초 생활', icon: 'tooth', tasks: [
    { title: '이 닦기', icon: 'tooth' }, { title: '씻기', icon: 'bubble' }, { title: '물 한 잔', icon: 'cup' }] },
  { id: 'exercise', title: '운동', icon: 'dumbbell', tasks: [
    { title: '빠르게 걷기 10분', icon: 'walk' }, { title: '근력 5동작', icon: 'dumbbell' }, { title: '스트레칭', icon: 'stretch' }] },
  { id: 'study', title: '공부', icon: 'book', tasks: [
    { title: '책 10쪽', icon: 'book' }, { title: '영어 단어 10개', icon: 'abc' }] },
  { id: 'mind', title: '마음', icon: 'pen', tasks: [
    { title: '감사 일기 3줄', icon: 'pen' }, { title: '부모님께 연락', icon: 'phone' }] },
  { id: 'sleep', title: '잠', icon: 'moon', tasks: [
    { title: '잠들기 루틴', icon: 'moon' }, { title: '근육 이완', icon: 'relax' }] },
]

export const DEFAULT_FIELD: FieldId = 'basic'

export const fieldById = (id: string | undefined): Field | undefined => FIELDS.find(f => f.id === id)

/** 할 일 아이콘은 퀘스트 제목으로 찾는다 (퀘스트에 아이콘을 따로 저장하지 않는다) */
export function iconOf(title: string): TaskIcon {
  for (const f of FIELDS) for (const t of f.tasks) if (t.title === title) return t.icon
  return 'tooth'
}

/** 오늘 보이는 할 일: 지우지 않은 퀘스트, 만든 순서대로 */
export const activeTasks = (quests: SideQuest[]): SideQuest[] =>
  quests.filter(q => !q.archived).sort((a, b) => a.createdAt - b.createdAt)

/** 그날 끝낸 할 일 id */
export function doneIds(logs: DayLog[], tasks: SideQuest[], date: ISODate): Set<string> {
  const ids = new Set(tasks.map(t => t.id))
  return new Set(logs.filter(l => l.date === date && ids.has(l.habitId)).map(l => l.habitId))
}

/** 할 일을 하나 눌렀을 때 그날 할 일이 다 끝나는가 (하루 기록을 남길지 정한다) */
export function allDoneAfter(tasks: SideQuest[], done: Set<string>, toggled: string): boolean {
  const next = new Set(done)
  if (next.has(toggled)) next.delete(toggled)
  else next.add(toggled)
  return tasks.length > 0 && tasks.every(t => next.has(t.id))
}

export interface WeekDay { date: ISODate; done: boolean; isToday: boolean; future: boolean }

/** 이번 주(월~일) 하루 기록이 있는 날 */
export function weekOf(habitId: string | undefined, logs: DayLog[], today: ISODate): WeekDay[] {
  const mon = weekStart(today)
  const days = new Set(logs.filter(l => l.habitId === habitId).map(l => l.date))
  return Array.from({ length: 7 }, (_, i) => {
    const date = addDays(mon, i)
    return { date, done: days.has(date), isToday: date === today, future: date > today }
  })
}
