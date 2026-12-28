import { db } from './db'
import { drawCard, REDRAWS_PER_DAY } from '../domain/deck'
import { allDoneAfter, doneIds, fieldById, type FieldId } from '../domain/fields'
import { SRBAI_PASS_MEAN } from '../domain/rules'
import { fromMin, toMin } from '../domain/time'
import type {
  Afterglow, Monster, Block, CalendarEvent, DayLog, DayType, Habit, ISODate, Measurement, Reward, Settings,
  SideQuest, SkillAttempt, SrbaiCheck, Tier, WeeklyReview,
} from '../domain/types'

export const uid = () => crypto.randomUUID()

export const DEFAULT_SETTINGS: Settings = { key: 'main', bedtime: '23:30', redraws: {}, drawn: {} }

export async function getSettings(): Promise<Settings> {
  return (await db.settings.get('main')) ?? DEFAULT_SETTINGS
}

export async function saveSettings(patch: Partial<Omit<Settings, 'key'>>) {
  const cur = await getSettings()
  await db.settings.put({ ...cur, ...patch, key: 'main' })
}

export const backstopFor = (bedtime: string) => fromMin(toMin(bedtime) - 60)

// ---- 습관 ----

export async function getActiveHabit(): Promise<Habit | undefined> {
  return db.habits.where('status').equals('active').first()
}

/** 한 번에 하나만 승격한다. 이미 활성 습관이 있으면 draft로 저장된다. */
export async function createHabit(h: Omit<Habit, 'id' | 'createdAt' | 'status' | 'extensions'>): Promise<Habit> {
  return db.transaction('rw', db.habits, async () => {
    const active = await getActiveHabit()
    const habit: Habit = {
      ...h, id: uid(), createdAt: Date.now(), extensions: 0,
      status: active ? 'draft' : 'active',
      startDate: active ? null : h.startDate,
    }
    await db.habits.add(habit)
    return habit
  })
}

export async function updateHabit(id: string, patch: Partial<Habit>) {
  await db.habits.update(id, patch)
}

export async function promoteHabit(id: string, startDate: ISODate) {
  await db.transaction('rw', db.habits, async () => {
    if (await getActiveHabit()) throw new Error('이미 승격 중인 습관이 있다')
    await db.habits.update(id, { status: 'active', startDate, extensions: 0 })
  })
}

// ---- 기록 ----

export async function getLog(habitId: string, date: ISODate): Promise<DayLog | undefined> {
  return db.logs.get([habitId, date])
}

export async function logTier(habitId: string, date: ISODate, tier: Tier, extra: Partial<DayLog> = {}) {
  const prev = await getLog(habitId, date)
  await db.logs.put({ ...prev, ...extra, habitId, date, tier, loggedAt: Date.now() })
}

export async function clearLog(habitId: string, date: ISODate) {
  await db.logs.delete([habitId, date])
}

// ---- 카드 ----

/** 오늘 카드. 한 번 뽑으면 그날은 고정된다 */
export async function todayCardId(habitId: string, level: number, date: ISODate): Promise<string> {
  const s = await getSettings()
  if (s.drawn[date]) return s.drawn[date]
  const id = drawCard(level, habitId, date, 0).id
  await saveSettings({ drawn: { ...s.drawn, [date]: id } })
  return id
}

export async function redrawCard(habitId: string, level: number, date: ISODate): Promise<boolean> {
  const s = await getSettings()
  const used = s.redraws[date] ?? 0
  if (used >= REDRAWS_PER_DAY) return false
  const id = drawCard(level, habitId, date, used + 1, s.drawn[date]).id
  await saveSettings({ drawn: { ...s.drawn, [date]: id }, redraws: { ...s.redraws, [date]: used + 1 } })
  return true
}

// ---- 블록 · 이벤트 ----

export const listBlocks = () => db.blocks.toArray()

export async function saveBlock(b: Omit<Block, 'id' | 'createdAt'> & { id?: string }) {
  await db.blocks.put({ ...b, id: b.id ?? uid(), createdAt: Date.now() } as Block)
}

export const deleteBlock = (id: string) => db.blocks.delete(id)

export async function saveEvent(e: Omit<CalendarEvent, 'id' | 'createdAt'> & { id?: string }) {
  await db.events.put({ ...e, id: e.id ?? uid(), createdAt: Date.now() } as CalendarEvent)
}

export const deleteEvent = (id: string) => db.events.delete(id)

/** 캘린더 가져오기. externalId(ICS UID)가 같으면 덮어쓴다. 반환값은 새로 추가된 개수 */
export async function upsertEventsFromIcs(events: CalendarEvent[]): Promise<number> {
  return db.transaction('rw', db.events, async () => {
    let added = 0
    for (const ev of events) {
      const existing = ev.externalId ? await db.events.where('externalId').equals(ev.externalId).first() : undefined
      if (existing) await db.events.put({ ...ev, id: existing.id, createdAt: existing.createdAt })
      else { await db.events.put({ ...ev, id: ev.id || uid(), source: 'ics' }); added++ }
    }
    return added
  })
}

// ---- 측정 · 리뷰 · 점검 ----

export async function saveMeasurement(m: Omit<Measurement, 'id'>) {
  await db.measurements.put({ ...m, id: `${m.habitId}|${m.chapter}|${m.kind}` })
}

export async function saveReview(r: Omit<WeeklyReview, 'id' | 'createdAt'>) {
  await db.reviews.put({ ...r, id: `${r.habitId}|${r.weekStart}`, createdAt: Date.now() })
}

/** 66일째 점검. 통과하면 정착(settled), 아니면 22일 연장 챕터를 붙인다 */
export async function submitSrbai(habit: Habit, date: ISODate, answers: SrbaiCheck['answers']): Promise<SrbaiCheck> {
  const mean = answers.reduce((a, b) => a + b, 0) / answers.length
  const check: SrbaiCheck = { id: uid(), habitId: habit.id, date, answers, mean, passed: mean >= SRBAI_PASS_MEAN }
  await db.transaction('rw', db.srbai, db.habits, db.blocks, async () => {
    await db.srbai.add(check)
    if (check.passed) await db.habits.update(habit.id, { status: 'settled' })
    else await db.habits.update(habit.id, { extensions: habit.extensions + 1 })
  })
  return check
}

// ---- 평일/휴일 · 한 판 더 ----

/** 오늘만 평일/휴일을 바꾼다. 요일 기본값과 같으면 지운다 */
export async function setDayOverride(date: ISODate, type: DayType | null) {
  const s = await getSettings()
  const next = { ...s.dayOverride }
  if (type) next[date] = type
  else delete next[date]
  await saveSettings({ dayOverride: next })
}

/** 클리어 뒤 고른 것. 하루 한 번만 정한다 */
export async function setAfterglow(date: ISODate, choice: Afterglow): Promise<boolean> {
  const s = await getSettings()
  if (s.afterglow?.[date]) return false
  await saveSettings({ afterglow: { ...s.afterglow, [date]: choice } })
  return true
}

// ---- 사이드 퀘스트 (기록은 logs에 tier='basic'으로) ----

export async function saveQuest(q: Omit<SideQuest, 'id' | 'createdAt'> & { id?: string; createdAt?: number }) {
  await db.quests.put({ ...q, id: q.id ?? uid(), createdAt: q.createdAt ?? Date.now() })
}

/** 지난 기록의 골드를 지키려고 지우지 않고 숨긴다 */
export const archiveQuest = (id: string) => db.quests.update(id, { archived: true })

export async function toggleQuestDone(questId: string, date: ISODate) {
  if (await getLog(questId, date)) await clearLog(questId, date)
  else await logTier(questId, date, 'basic')
}

// ---- 분야와 오늘 할 일 ----

/**
 * 분야를 고르면 그 분야 할 일을 퀘스트로 만든다. 예전 퀘스트는 지난 기록을 지키려고 숨기기만 한다.
 * 진행 중인 습관이 없으면 66일 습관을 하나 만들어 오늘 시작한다 (할 일을 다 한 날이 그 습관의 하루 기록).
 */
export async function applyField(fieldId: FieldId, date: ISODate) {
  const field = fieldById(fieldId)
  if (!field) throw new Error('없는 분야')
  const settings = await getSettings()
  await db.transaction('rw', [db.quests, db.habits, db.settings], async () => {
    const quests = await db.quests.toArray()
    for (const q of quests) if (!q.archived) await db.quests.update(q.id, { archived: true })
    const now = Date.now()
    await db.quests.bulkAdd(field.tasks.map((t, i) => ({
      id: uid(), title: t.title, minutes: 0, gold: 0, on: 'both' as const, createdAt: now + i,
    })))
    const active = await db.habits.where('status').equals('active').first()
    if (active) await db.habits.update(active.id, { title: field.title })
    else {
      await db.habits.add({
        id: uid(), title: field.title, createdAt: now, extensions: 0, status: 'active', startDate: date,
        tiers: { min: '오늘 할 일', basic: '오늘 할 일', best: '오늘 할 일' },
        intention: { anchorEvent: '', place: '', action: field.title }, ifThen: [],
        backstopTime: backstopFor(settings.bedtime),
      })
    }
    await db.settings.put({ ...settings, field: fieldId })
  })
}

/**
 * 할 일 하나를 누른다(다시 누르면 취소). 그날 할 일이 다 끝나면 습관의 하루 기록을 남기고, 하나라도 풀리면 지운다.
 * 반환값: 이번 누름으로 그날 할 일이 다 끝났는가 (클리어 화면을 띄울지).
 */
export async function toggleTask(taskId: string, habitId: string, tasks: SideQuest[], date: ISODate): Promise<boolean> {
  const logs = await db.logs.where('date').equals(date).toArray()
  const done = doneIds(logs, tasks, date)
  const cleared = allDoneAfter(tasks, done, taskId)
  const wasCleared = tasks.length > 0 && tasks.every(t => done.has(t.id))
  await db.transaction('rw', db.logs, async () => {
    if (done.has(taskId)) await db.logs.delete([taskId, date])
    else await db.logs.put({ habitId: taskId, date, tier: 'basic', loggedAt: Date.now() })
    if (cleared && !wasCleared) await db.logs.put({ habitId, date, tier: 'basic', loggedAt: Date.now() })
    if (!cleared && wasCleared) await db.logs.delete([habitId, date])
  })
  return cleared && !wasCleared
}

// ---- 내 상점 ----

export async function saveReward(r: Omit<Reward, 'id' | 'createdAt'> & { id?: string; createdAt?: number }) {
  await db.rewards.put({ ...r, id: r.id ?? uid(), createdAt: r.createdAt ?? Date.now() })
}

export const deleteReward = (id: string) => db.rewards.delete(id)

/** 잔액이 모자라면 false. 잔액은 기록에서 계산한 값을 받는다 */
export async function buyReward(reward: Reward, balance: number, date: ISODate): Promise<boolean> {
  if (balance < reward.price) return false
  await db.purchases.add({ id: uid(), rewardId: reward.id, title: reward.title, price: reward.price, date, createdAt: Date.now() })
  return true
}

export const markTicketUsed = (purchaseId: string) => db.purchases.update(purchaseId, { used: true })

// ---- 승급 시험 ----

export async function saveSkillAttempt(skillId: string, date: ISODate, value: number): Promise<SkillAttempt> {
  const a: SkillAttempt = { id: uid(), skillId, date, value, createdAt: Date.now() }
  await db.skillTests.add(a)
  return a
}

// ---- 몬스터 ----

export async function addMonster(ind: string, shiny: boolean, date: ISODate): Promise<Monster> {
  const m: Monster = { id: uid(), ind, shiny, hatchedOn: date, stars: [], ext: {}, createdAt: Date.now() }
  await db.monsters.add(m)
  return m
}

export const updateMonster = (id: string, patch: Partial<Omit<Monster, 'id'>>) => db.monsters.update(id, patch)

// ---- 백업 (로컬 전용 앱이라 내보내기·가져오기가 유일한 백업) ----

const TABLES = [
  'habits', 'blocks', 'events', 'logs', 'measurements', 'reviews', 'srbai', 'settings',
  'quests', 'rewards', 'purchases', 'skillTests', 'monsters',
] as const

export async function exportAll(): Promise<string> {
  const out: Record<string, unknown[]> = {}
  for (const t of TABLES) out[t] = await db.table(t).toArray()
  return JSON.stringify({ app: 'habit-quest', version: 1, exportedAt: new Date().toISOString(), data: out }, null, 2)
}

export async function importAll(json: string) {
  const parsed = JSON.parse(json)
  if (parsed?.app !== 'habit-quest') throw new Error('habit-quest 백업 파일이 아니다')
  await db.transaction('rw', TABLES.map(t => db.table(t)), async () => {
    for (const t of TABLES) {
      await db.table(t).clear()
      await db.table(t).bulkPut(parsed.data[t] ?? [])
    }
  })
}
