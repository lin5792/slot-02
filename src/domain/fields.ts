// 추천 루틴: 질문 2~3개(스무고개처럼 앞 답에 따라 다음 질문이 바뀐다)에 눌러서 답하면 오늘 할 일이 정해진다.
// 사용자는 고르기만 하고 적지 않는다. 운동·공부 양은 초보용 프리셋(presets-*.ts, 근거 docs/presets.md)의 첫 단계 기준.
// 답은 '목표.세부.시간' 키 하나로 settings.field 에 저장하고, 루틴은 키에서 다시 계산한다.
import { addDays, weekStart } from './time'
import type { DayLog, ISODate, SideQuest } from './types'

export type TaskIcon = 'tooth' | 'bubble' | 'cup' | 'walk' | 'run' | 'dumbbell' | 'stretch' | 'book' | 'abc' | 'pen' | 'phone'
  | 'moon' | 'relax' | 'bed' | 'shirt' | 'sun'

export interface Choice { id: string; label: string; hint?: string; icon?: TaskIcon }
export interface Question { id: string; title: string; choices: Choice[] }

const GOAL: Question = { id: 'goal', title: '뭘 바꾸고 싶어요?', choices: [
  { id: 'basic', label: '하루 기본', hint: '씻기 · 이 닦기 · 물', icon: 'tooth' },
  { id: 'exercise', label: '운동', hint: '걷기 · 근력 · 달리기', icon: 'dumbbell' },
  { id: 'study', label: '공부', hint: '책 · 영어 단어', icon: 'book' },
  { id: 'mind', label: '마음', hint: '감사 일기 · 가족 연락', icon: 'pen' },
  { id: 'sleep', label: '잠', hint: '잠들기 · 일찍 자기', icon: 'moon' },
] }

const DETAIL: Record<string, Question> = {
  basic: { id: 'detail', title: '언제가 제일 흐트러져요?', choices: [
    { id: 'morning', label: '아침', icon: 'sun' },
    { id: 'night', label: '밤', icon: 'moon' },
    { id: 'all', label: '하루 종일', icon: 'tooth' },
  ] },
  exercise: { id: 'detail', title: '어떤 몸이 되고 싶어요?', choices: [
    { id: 'weight', label: '가벼운 몸', hint: '살 빼기', icon: 'walk' },
    { id: 'strength', label: '힘 있는 몸', hint: '근력', icon: 'dumbbell' },
    { id: 'run', label: '오래 뛰는 몸', hint: '달리기', icon: 'run' },
    { id: 'posture', label: '덜 뻐근한 몸', hint: '자세 · 유연성', icon: 'stretch' },
  ] },
  study: { id: 'detail', title: '뭘 할까요?', choices: [
    { id: 'book', label: '책 읽기', icon: 'book' },
    { id: 'english', label: '영어 단어', icon: 'abc' },
    { id: 'both', label: '둘 다', icon: 'pen' },
  ] },
  mind: { id: 'detail', title: '누구를 챙길까요?', choices: [
    { id: 'self', label: '나', hint: '감사 일기', icon: 'pen' },
    { id: 'family', label: '가족', hint: '부모님께 연락', icon: 'phone' },
    { id: 'both', label: '둘 다', icon: 'relax' },
  ] },
  sleep: { id: 'detail', title: '뭐가 제일 문제예요?', choices: [
    { id: 'fall', label: '잠이 안 와요', icon: 'relax' },
    { id: 'late', label: '늦게 자요', icon: 'phone' },
    { id: 'tired', label: '자도 피곤해요', icon: 'sun' },
  ] },
}

const TIME: Question = { id: 'time', title: '하루에 얼마나 쓸 수 있어요?', choices: [
  { id: '5', label: '5분' }, { id: '15', label: '15분' }, { id: '30', label: '30분' },
] }

/** 지금까지 답(choice id 배열)을 보고 다음 질문. 다 답했으면 null */
export function nextQuestion(answers: string[]): Question | null {
  const [goal, detail] = answers
  if (!goal) return GOAL
  if (!DETAIL[goal]) return null
  if (!detail) return DETAIL[goal]
  if ((goal === 'exercise' || goal === 'study') && answers.length < 3) return TIME
  return null
}

export interface Routine { key: string; title: string; tasks: string[] }

type Min = '5' | '15' | '30'
const byTime = (t: string | undefined, five: string[], fifteen: string[], thirty: string[]) =>
  (({ '5': five, '15': fifteen, '30': thirty } as Record<Min, string[]>)[t as Min] ?? fifteen)

const BUILD: Record<string, (detail: string, time?: string) => { title: string; tasks: string[] } | undefined> = {
  basic: d => ({
    morning: { title: '아침 기본', tasks: ['물 한 잔', '이불 개기', '세수하기'] },
    night: { title: '밤 기본', tasks: ['이 닦기', '씻기', '내일 옷 챙기기'] },
    all: { title: '하루 기본', tasks: ['이 닦기', '씻기', '물 한 잔'] },
  } as Record<string, { title: string; tasks: string[] }>)[d],
  exercise: (d, t) => ({
    weight: { title: `가벼운 몸 ${t ?? 15}분`, tasks: byTime(t, ['빠르게 걷기 5분'], ['빠르게 걷기 10분', '스쿼트 10개'], ['인터벌 걷기 18분', '근력 5동작', '스트레칭']) },
    strength: { title: `힘 있는 몸 ${t ?? 15}분`, tasks: byTime(t, ['스쿼트 10개', '벽 푸시업 10개'], ['근력 5동작 2바퀴', '스트레칭'], ['근력 6동작 3바퀴', '스트레칭']) },
    run: { title: `달리기 ${t ?? 15}분`, tasks: byTime(t, ['걷다 뛰기 5분'], ['걷다 뛰기 15분', '종아리 스트레칭'], ['걷다 뛰기 25분', '종아리 스트레칭']) },
    posture: { title: `자세 펴기 ${t ?? 15}분`, tasks: byTime(t, ['목·어깨 펴기'], ['목·어깨 펴기', '허리 스트레칭'], ['목·어깨 펴기', '허리 스트레칭', '엎드려 Y 들기']) },
  } as Record<string, { title: string; tasks: string[] }>)[d],
  study: (d, t) => {
    const page = byTime(t, ['5'], ['10'], ['20'])[0], word = byTime(t, ['5'], ['10'], ['20'])[0]
    return ({
      book: { title: '책 읽기', tasks: [`책 ${page}쪽`] },
      english: { title: '영어 단어', tasks: [`영어 단어 ${word}개`, '어제 단어 복습'] },
      both: { title: '책 · 영어', tasks: byTime(t, ['책 3쪽', '영어 단어 5개'], ['책 5쪽', '영어 단어 10개'], ['책 10쪽', '영어 단어 15개']) },
    } as Record<string, { title: string; tasks: string[] }>)[d]
  },
  mind: d => ({
    self: { title: '나 챙기기', tasks: ['감사 일기 3줄'] },
    family: { title: '가족 챙기기', tasks: ['부모님께 연락'] },
    both: { title: '마음 챙기기', tasks: ['감사 일기 3줄', '부모님께 연락'] },
  } as Record<string, { title: string; tasks: string[] }>)[d],
  sleep: d => ({
    fall: { title: '잠 잘 들기', tasks: ['침대에서 폰 안 보기', '근육 이완'] },
    late: { title: '일찍 자기', tasks: ['11시 폰 내려놓기', '불 끄고 눕기'] },
    tired: { title: '개운하게 일어나기', tasks: ['같은 시간 일어나기', '아침 햇볕 5분', '오후 커피 안 마시기'] },
  } as Record<string, { title: string; tasks: string[] }>)[d],
}

/** 답 → 추천 루틴. 답이 모자라거나 모르는 값이면 undefined */
export function recommend(answers: string[]): Routine | undefined {
  if (nextQuestion(answers) !== null) return undefined
  const [goal, detail, time] = answers
  const r = BUILD[goal]?.(detail, time)
  return r && { key: answers.join('.'), ...r }
}

/** 저장된 키(settings.field)에서 루틴을 다시 만든다 */
export const routineOf = (key: string | undefined): Routine | undefined => (key ? recommend(key.split('.')) : undefined)

export const DEFAULT_ROUTINE = 'basic.all'

const ICON_RULES: [RegExp, TaskIcon][] = [
  [/이 닦/, 'tooth'], [/씻기|세수/, 'bubble'], [/물 한|커피/, 'cup'], [/걷다 뛰기|달리/, 'run'], [/걷기/, 'walk'],
  [/근력|스쿼트|푸시업/, 'dumbbell'], [/스트레칭|펴기|들기/, 'stretch'], [/책/, 'book'], [/단어/, 'abc'], [/일기/, 'pen'],
  [/연락|폰/, 'phone'], [/이완/, 'relax'], [/눕기|잠/, 'moon'], [/이불/, 'bed'], [/옷/, 'shirt'], [/햇볕|일어나/, 'sun'],
]

/** 할 일 아이콘은 제목으로 찾는다 (퀘스트에 아이콘을 따로 저장하지 않는다) */
export function iconOf(title: string): TaskIcon {
  return ICON_RULES.find(([re]) => re.test(title))?.[1] ?? 'tooth'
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
