import type { FocusSession } from '../types'
import { addDays, formatDayKey, startOfDay, startOfWeek } from './format'

const MIN_FLOW = 10_000

export interface WeekBucket {
  start: Date
  end: Date
  totalMs: number
  flowAvgMs: number
  flowCount: number
  count: number
}

export function bucketWeeks(sessions: FocusSession[], weeks = 8, now = new Date()): WeekBucket[] {
  const currentWeek = startOfWeek(now)
  return Array.from({ length: weeks }, (_, index) => {
    const start = addDays(currentWeek, -(weeks - 1 - index) * 7)
    const end = addDays(start, 7)
    const inWeek = sessions.filter(
      (s) => s.endedAt >= start.getTime() && s.endedAt < end.getTime(),
    )
    const flows = inWeek.filter((s) => s.mode === 'flow' && s.durationMs >= MIN_FLOW)
    return {
      start,
      end,
      totalMs: inWeek.reduce((sum, s) => sum + s.durationMs, 0),
      flowAvgMs: flows.length
        ? flows.reduce((sum, s) => sum + s.durationMs, 0) / flows.length
        : 0,
      flowCount: flows.length,
      count: inWeek.length,
    }
  })
}

export function sessionsToday(sessions: FocusSession[], now = new Date()): FocusSession[] {
  const start = startOfDay(now).getTime()
  const end = start + 86_400_000
  return sessions.filter((s) => s.endedAt >= start && s.endedAt < end)
}

export function totalToday(sessions: FocusSession[], now = new Date()): number {
  return sessionsToday(sessions, now).reduce((sum, s) => sum + s.durationMs, 0)
}

export function weekTotal(sessions: FocusSession[], now = new Date()): number {
  const start = startOfWeek(now).getTime()
  return sessions
    .filter((s) => s.endedAt >= start)
    .reduce((sum, s) => sum + s.durationMs, 0)
}

export function flowComparison(sessions: FocusSession[], now = new Date()) {
  const [previous, current] = bucketWeeks(sessions, 2, now)
  const delta =
    previous && previous.flowAvgMs > 0
      ? Math.round(((current.flowAvgMs - previous.flowAvgMs) / previous.flowAvgMs) * 100)
      : null
  return {
    currentAvgMs: current?.flowAvgMs ?? 0,
    previousAvgMs: previous?.flowAvgMs ?? 0,
    deltaPct: delta,
    currentTotalMs: current?.totalMs ?? 0,
    previousTotalMs: previous?.totalMs ?? 0,
  }
}

export function longestFlow(sessions: FocusSession[]): number {
  return sessions
    .filter((s) => s.mode === 'flow')
    .reduce((max, s) => Math.max(max, s.durationMs), 0)
}

export function currentStreak(sessions: FocusSession[], now = new Date()): number {
  if (sessions.length === 0) return 0
  const activeDays = new Set(
    sessions.map((s) => formatDayKey(new Date(s.endedAt))),
  )
  let cursor = startOfDay(now)
  if (!activeDays.has(formatDayKey(cursor))) {
    cursor = addDays(cursor, -1)
  }
  let streak = 0
  while (activeDays.has(formatDayKey(cursor))) {
    streak += 1
    cursor = addDays(cursor, -1)
  }
  return streak
}

export interface HeatCell {
  key: string
  date: Date
  ms: number
  level: 0 | 1 | 2 | 3 | 4
  future: boolean
}

export function historyHeatmap(sessions: FocusSession[], now = new Date()): HeatCell[] {
  const byDay = new Map<string, number>()
  for (const session of sessions) {
    const key = formatDayKey(new Date(session.endedAt))
    byDay.set(key, (byDay.get(key) ?? 0) + session.durationMs)
  }
  const start = addDays(startOfWeek(now), -49)
  const today = startOfDay(now).getTime()
  return Array.from({ length: 56 }, (_, index) => {
    const date = addDays(start, index)
    const key = formatDayKey(date)
    const ms = byDay.get(key) ?? 0
    const minutes = ms / 60_000
    const level: HeatCell['level'] =
      minutes <= 0 ? 0 : minutes < 15 ? 1 : minutes < 35 ? 2 : minutes < 65 ? 3 : 4
    return { key, date, ms, level, future: date.getTime() > today }
  })
}

export function allSessionsSorted(sessions: FocusSession[]): FocusSession[] {
  return [...sessions].sort((a, b) => b.endedAt - a.endedAt)
}

function mulberry32(seed: number) {
  let a = seed
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const DEMO_TASKS = [
  'Finish the methods chapter',
  'Problem set 04',
  'Review linear algebra notes',
  'Draft the literature review',
  'Read: attention & memory',
  'Build the practice deck',
  'Rewrite the introduction',
  'Deep work — thesis',
  'Flashcards + recall',
  'Outline the next essay',
]

export function buildDemoSessions(now = new Date()): FocusSession[] {
  const random = mulberry32(20261212)
  const sessions: FocusSession[] = []
  const currentWeek = startOfWeek(now)

  for (let w = 5; w >= 0; w -= 1) {
    const weekStart = addDays(currentWeek, -w * 7)
    const count = 7 + Math.floor(random() * 4)
    for (let i = 0; i < count; i += 1) {
      const date = addDays(weekStart, Math.floor(random() * 7))
      date.setHours(8 + Math.floor(random() * 13), Math.floor(random() * 60), 0, 0)
      const endedAt = date.getTime()
      if (endedAt > now.getTime()) continue

      const flow = random() > 0.42
      const base = flow ? 34 + (5 - w) * 5 : 25
      const durationMin = Math.max(15, Math.round(base + Math.floor(random() * 25) - 8))
      const durationMs = durationMin * 60_000
      sessions.push({
        id: `demo-${w}-${i}`,
        mode: flow ? 'flow' : 'timer',
        task: DEMO_TASKS[Math.floor(random() * DEMO_TASKS.length)],
        startedAt: endedAt - durationMs,
        endedAt,
        durationMs,
        plannedMs: flow ? undefined : durationMs,
        completed: true,
      })
    }
  }

  return sessions.sort((a, b) => a.endedAt - b.endedAt)
}
