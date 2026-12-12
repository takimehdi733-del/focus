import type { Goal, Milestone } from '../types'
import { addDays, parseDateInput, shortDate } from './format'
import { uid } from './id'

const WEEK_MS = 7 * 86_400_000

interface PhaseTemplate {
  phase: string
  title: string
  tasks: (title: string, weeklyHours: number) => string[]
}

const PHASES: PhaseTemplate[] = [
  {
    phase: '01 · FOUNDATION',
    title: 'Define the finish line',
    tasks: (title, weeklyHours) => [
      `Write the exact definition of done for “${title}”.`,
      'List the three skills or resources this goal demands.',
      `Block ${weeklyHours}h a week in your calendar for focused work.`,
    ],
  },
  {
    phase: '02 · BUILD',
    title: 'Lay the groundwork',
    tasks: (title) => [
      `Break “${title}” into weekly checkpoints.`,
      'Finish the first three deep-work sessions.',
      'Find one reference point to measure yourself against.',
    ],
  },
  {
    phase: '03 · PRACTICE',
    title: 'Do the deep work',
    tasks: () => [
      'Produce a rough first version.',
      'Get honest feedback from someone who knows the field.',
      'Fix the two biggest gaps in the work.',
    ],
  },
  {
    phase: '04 · FINISH',
    title: 'Prove the outcome',
    tasks: () => [
      'Run one full dress rehearsal under real conditions.',
      'Ship or present the final outcome.',
      'Write a one-page retrospective and set the next goal.',
    ],
  },
]

export function createGoal(title: string, targetDate: string, weeklyHours: number): Goal {
  const now = new Date()
  const target = parseDateInput(targetDate)
  const rawWeeks = Math.ceil((target.getTime() - now.getTime()) / WEEK_MS)
  const totalWeeks = Math.min(24, Math.max(4, rawWeeks || 4))
  const hours = Math.min(40, Math.max(1, Math.round(weeklyHours)))

  const milestones: Milestone[] = PHASES.map((template, index) => {
    const fromWeek = Math.floor((index * totalWeeks) / 4)
    const toWeek = Math.max(fromWeek + 1, Math.floor(((index + 1) * totalWeeks) / 4))
    const from = addDays(now, fromWeek * 7)
    const to = addDays(now, Math.max(fromWeek, toWeek - 1) * 7 + 6)
    return {
      id: uid(),
      phase: template.phase,
      title: template.title,
      weeks: `WEEK ${fromWeek + 1}–${toWeek} · ${shortDate(from)} — ${shortDate(to)}`,
      tasks: template.tasks(title.trim(), hours).map((task) => ({
        id: uid(),
        title: task,
        done: false,
      })),
    }
  })

  return {
    id: uid(),
    title: title.trim(),
    weeklyHours: hours,
    targetDate,
    createdAt: now.getTime(),
    milestones,
  }
}

export function goalProgress(goal: Goal) {
  const tasks = goal.milestones.flatMap((m) => m.tasks)
  const done = tasks.filter((t) => t.done).length
  return {
    done,
    total: tasks.length,
    pct: tasks.length ? Math.round((done / tasks.length) * 100) : 0,
  }
}

export function milestoneState(goal: Goal, index: number): 'done' | 'active' | 'locked' {
  const milestone = goal.milestones[index]
  if (!milestone) return 'locked'
  if (milestone.tasks.every((task) => task.done)) return 'done'
  const previousDone = goal.milestones
    .slice(0, index)
    .every((m) => m.tasks.every((task) => task.done))
  return previousDone ? 'active' : 'locked'
}

export function weeksLeft(goal: Goal): number {
  const target = parseDateInput(goal.targetDate)
  return Math.max(0, Math.ceil((target.getTime() - Date.now()) / WEEK_MS))
}

export function targetLabel(goal: Goal): string {
  return shortDate(parseDateInput(goal.targetDate))
}
