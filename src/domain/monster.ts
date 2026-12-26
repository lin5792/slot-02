// 몬스터 점수·조건 카운트. 골드·XP처럼 하루 기록에서 매번 계산한다 (설계: habit-quest-art/monster-starmap-design.md 5·6절).
import { recordBreaks } from './skills'
import { addDays } from './time'
import type { DayLog, ISODate, SkillAttempt } from './types'

/** 7일 연속마다 +1 */
export const STREAK_BONUS_EVERY = 7
/** 첫 알 하나 + 기록한 날 7일마다 알 하나 */
export const EGG_EVERY_DAYS = 7
/** 알 깨기 확률 (화면에 그대로 보여준다) */
export const HATCH_RATES = { 보통: 0.6, 희귀: 0.3, '아주 희귀': 0.1 } as const
export const SHINY_RATE = 0.02

export type CondKind = '최고' | '아침' | '밤' | '연속' | '복귀' | '갱신' | '메모'
export type Counters = Record<CondKind, number>
export const COND_LABEL: Record<CondKind | '기본', [string, string]> = {
  최고: ['최고 단계', '번'], 아침: ['아침 7시 전', '번'], 밤: ['밤 10시 이후', '번'], 연속: ['연속', '일'],
  복귀: ['쉬고 바로 다시', '번'], 갱신: ['내 기록 갱신', '번'], 메모: ['메모', '번'], 기본: ['조건 없음', ''],
}

/** 기록한 날 (모든 습관 합, 오늘까지) */
export function recordedDays(logs: DayLog[], today: ISODate): ISODate[] {
  return [...new Set(logs.filter(l => l.date <= today).map(l => l.date))].sort()
}

/** 내 기록을 갱신한 날: 습관별 시간이 이전 최고보다 길거나, 시험 기록이 이전보다 좋다 */
export function recordDays(logs: DayLog[], attempts: SkillAttempt[]): Set<ISODate> {
  const out = new Set<ISODate>()
  const best = new Map<string, number>()
  for (const l of [...logs].sort((a, b) => a.date.localeCompare(b.date))) {
    if (l.minutes == null) continue
    const prev = best.get(l.habitId)
    if (prev !== undefined && l.minutes > prev) out.add(l.date)
    best.set(l.habitId, Math.max(prev ?? -Infinity, l.minutes))
  }
  recordBreaks(attempts).forEach(a => out.add(a.date))
  return out
}

export interface MonsterPoints {
  earned: number
  days: number
  streakBonus: number
  records: number
  eggs: number
}

/** 기록한 날 1점, 연속 7일마다 +1, 내 기록 갱신한 날 +1 */
export function monsterPoints(logs: DayLog[], attempts: SkillAttempt[], today: ISODate): MonsterPoints {
  const days = recordedDays(logs, today)
  let streakBonus = 0, run = 0
  days.forEach((d, i) => {
    run = i > 0 && addDays(days[i - 1], 1) === d ? run + 1 : 1
    if (run % STREAK_BONUS_EVERY === 0) streakBonus++
  })
  const records = [...recordDays(logs, attempts)].filter(d => d <= today).length
  return {
    earned: days.length + streakBonus + records, days: days.length, streakBonus, records,
    eggs: 1 + Math.floor(days.length / EGG_EVERY_DAYS),
  }
}

const hourOf = (t: number) => new Date(t).getHours()

/** 조건 카운트: 알에서 깬 날부터 오늘까지. 같은 날 여러 번은 한 번으로 센다 */
export function counters(logs: DayLog[], attempts: SkillAttempt[], since: ISODate, today: ISODate): Counters {
  const all = recordedDays(logs, today)
  const inRange = logs.filter(l => l.date >= since && l.date <= today)
  const daysWhere = (p: (l: DayLog) => boolean) => new Set(inRange.filter(p).map(l => l.date)).size
  let longest = 0, run = 0, comebacks = 0
  all.forEach((d, i) => {
    const cont = i > 0 && addDays(all[i - 1], 1) === d
    if (d < since) return
    run = cont && all[i - 1] >= since ? run + 1 : 1
    longest = Math.max(longest, run)
    if (i > 0 && !cont) comebacks++
  })
  return {
    최고: daysWhere(l => l.tier === 'best'),
    아침: daysWhere(l => { const h = hourOf(l.loggedAt); return h >= 4 && h < 7 }),
    밤: daysWhere(l => { const h = hourOf(l.loggedAt); return h >= 22 || h < 4 }),
    연속: longest,
    복귀: comebacks,
    갱신: [...recordDays(logs, attempts)].filter(d => d >= since && d <= today).length,
    메모: daysWhere(l => !!l.memo?.trim()),
  }
}

/** "최고 3" 같은 조건을 채웠나. 빈 값·"기본"은 늘 통과 */
export function parseCond(c: string | undefined): { kind: CondKind | '기본'; need: number } {
  const [k, v] = (c || '기본').split(' ')
  return k in COND_LABEL ? { kind: k as CondKind | '기본', need: Number(v) || 0 } : { kind: '기본', need: 0 }
}
export function meets(c: string | undefined, ctr: Counters): boolean {
  const { kind, need } = parseCond(c)
  return kind === '기본' || ctr[kind] >= need
}
export function condText(c: string | undefined): string {
  const { kind, need } = parseCond(c)
  const [label, unit] = COND_LABEL[kind]
  return kind === '기본' ? label : `${label} ${need}${unit}`
}
