export type Mode = 'timer' | 'chrono' | 'flow'
export type SessionStatus = 'idle' | 'running' | 'paused' | 'done'

export interface SessionState {
  mode: Mode
  status: SessionStatus
  durationMs: number
  elapsedMs: number
  startedAt: number | null
  sessionStart: number | null
  task: string
}

export interface FocusSession {
  id: string
  mode: 'timer' | 'flow'
  task: string
  startedAt: number
  endedAt: number
  durationMs: number
  plannedMs?: number
  completed: boolean
}

export interface GoalTask {
  id: string
  title: string
  done: boolean
}

export interface Milestone {
  id: string
  phase: string
  title: string
  weeks: string
  tasks: GoalTask[]
}

export interface Goal {
  id: string
  title: string
  weeklyHours: number
  targetDate: string
  createdAt: number
  milestones: Milestone[]
}

export type View = 'focus' | 'insights' | 'goals'
