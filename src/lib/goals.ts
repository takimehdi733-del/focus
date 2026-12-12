import type { Goal, GoalStep } from '../types'
import { addDays, dateInputValue, parseDateInput, shortDate } from './format'
import { uid } from './id'

const WEEK_MS = 7 * 86_400_000
const MAX_STEPS = 24

export function createGoal(
  title: string,
  stepTitles: string[],
  targetDate: string,
  weeklyHours: number,
): Goal {
  const now = new Date()
  const hours = Math.min(40, Math.max(1, Math.round(weeklyHours) || 6))
  const steps: GoalStep[] = stepTitles
    .map((step) => step.trim())
    .filter(Boolean)
    .slice(0, MAX_STEPS)
    .map((step) => ({
      id: uid(),
      title: step,
      done: false,
    }))

  return {
    id: uid(),
    title: title.trim(),
    weeklyHours: hours,
    targetDate,
    createdAt: now.getTime(),
    steps,
  }
}

export function goalProgress(goal: Goal) {
  const done = goal.steps.filter((step) => step.done).length
  return {
    done,
    total: goal.steps.length,
    pct: goal.steps.length ? Math.round((done / goal.steps.length) * 100) : 0,
  }
}

export function stepState(goal: Goal, index: number): 'done' | 'active' | 'upcoming' {
  const step = goal.steps[index]
  if (!step || step.done) return 'done'
  const firstOpen = goal.steps.findIndex((item) => !item.done)
  return firstOpen === index ? 'active' : 'upcoming'
}

export function weeksLeft(goal: Goal): number {
  const target = parseDateInput(goal.targetDate)
  return Math.max(0, Math.ceil((target.getTime() - Date.now()) / WEEK_MS))
}

export function targetLabel(goal: Goal): string {
  return shortDate(parseDateInput(goal.targetDate))
}

export function stepWindow(goal: Goal, index: number): string {
  const stepCount = goal.steps.length
  if (!stepCount) return ''
  const totalWeeks = Math.min(
    24,
    Math.max(4, Math.ceil((parseDateInput(goal.targetDate).getTime() - goal.createdAt) / WEEK_MS)),
  )
  const fromWeek = Math.floor((index * totalWeeks) / stepCount)
  const toWeek = Math.max(fromWeek + 1, Math.floor(((index + 1) * totalWeeks) / stepCount))
  const start = new Date(goal.createdAt)
  const from = addDays(start, fromWeek * 7)
  const to = addDays(start, Math.max(fromWeek, toWeek - 1) * 7 + 6)
  return `WEEK ${fromWeek + 1}–${toWeek} · ${shortDate(from)} — ${shortDate(to)}`
}

interface LegacyTask {
  id?: string
  title?: string
  done?: boolean
}

interface LegacyMilestone {
  id?: string
  title?: string
  tasks?: LegacyTask[]
}

interface LegacyGoal {
  id?: string
  title?: string
  weeklyHours?: number
  targetDate?: string
  createdAt?: number
  steps?: GoalStep[]
  milestones?: LegacyMilestone[]
}

/**
 * Older versions stored a generated map of milestones and tasks. Turn every
 * existing checkpoint into a roadmap step so no progress is thrown away.
 */
export function migrateLegacyGoal(raw: unknown): Goal | null {
  if (!raw || typeof raw !== 'object') return null
  const legacy = raw as LegacyGoal

  const steps: GoalStep[] = []
  if (Array.isArray(legacy.steps)) {
    for (const step of legacy.steps) {
      if (!step || typeof step.title !== 'string' || !step.title.trim()) continue
      steps.push({
        id: typeof step.id === 'string' ? step.id : uid(),
        title: step.title.trim(),
        done: Boolean(step.done),
      })
    }
  } else if (Array.isArray(legacy.milestones)) {
    for (const milestone of legacy.milestones) {
      if (!milestone) continue
      const tasks = Array.isArray(milestone.tasks)
        ? milestone.tasks.filter((task) => task && typeof task.title === 'string' && task.title.trim())
        : []
      if (tasks.length) {
        for (const task of tasks) {
          steps.push({
            id: typeof task.id === 'string' ? task.id : uid(),
            title: task.title!.trim(),
            done: Boolean(task.done),
          })
        }
      } else if (typeof milestone.title === 'string' && milestone.title.trim()) {
        steps.push({
          id: typeof milestone.id === 'string' ? milestone.id : uid(),
          title: milestone.title.trim(),
          done: false,
        })
      }
    }
  }

  if (!steps.length) return null

  return {
    id: typeof legacy.id === 'string' ? legacy.id : uid(),
    title:
      typeof legacy.title === 'string' && legacy.title.trim()
        ? legacy.title.trim()
        : 'Untitled goal',
    weeklyHours:
      typeof legacy.weeklyHours === 'number'
        ? Math.min(40, Math.max(1, Math.round(legacy.weeklyHours)))
        : 6,
    targetDate:
      typeof legacy.targetDate === 'string'
        ? legacy.targetDate
        : dateInputValue(addDays(new Date(), 56)),
    createdAt:
      typeof legacy.createdAt === 'number' && Number.isFinite(legacy.createdAt)
        ? legacy.createdAt
        : Date.now(),
    steps: steps.slice(0, MAX_STEPS),
  }
}
