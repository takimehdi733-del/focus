export type Mode = 'timer' | 'pomodoro' | 'chrono' | 'flow'
export type PomodoroPhase = 'focus' | 'break'
export type SessionStatus = 'idle' | 'running' | 'paused' | 'done'
export type FocusLayout = 'split' | 'timer' | 'candle' | 'stack'

export interface DisplaySettings {
  layout: FocusLayout
  showHeading: boolean
  showTasks: boolean
  showHints: boolean
  showModes: boolean
}

export interface SessionState {
  mode: Mode
  status: SessionStatus
  durationMs: number
  elapsedMs: number
  startedAt: number | null
  sessionStart: number | null
  task: string
  phase: PomodoroPhase
  rounds: number
  focusMs: number
  breakMs: number
}

export interface FocusSession {
  id: string
  mode: 'timer' | 'pomodoro' | 'flow'
  task: string
  startedAt: number
  endedAt: number
  durationMs: number
  plannedMs?: number
  completed: boolean
}

export interface GoalStep {
  id: string
  title: string
  done: boolean
}

export interface Goal {
  id: string
  title: string
  weeklyHours: number
  targetDate: string
  createdAt: number
  steps: GoalStep[]
}

export interface Todo {
  id: string
  title: string
  done: boolean
  createdAt: number
  completedAt: number | null
}

export type View = 'focus' | 'tasks' | 'calendar' | 'insights' | 'goals'
