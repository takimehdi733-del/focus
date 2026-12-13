export interface PomodoroSettings {
  focusMs: number
  breakMs: number
}

export const POMODORO_KEY = 'vanta.pomodoro.v1'

export const DEFAULT_POMODORO: PomodoroSettings = {
  focusMs: 25 * 60_000,
  breakMs: 5 * 60_000,
}

export const POMODORO_FOCUS_MIN = 5 * 60_000
export const POMODORO_FOCUS_MAX = 120 * 60_000
export const POMODORO_BREAK_MIN = 60_000
export const POMODORO_BREAK_MAX = 60 * 60_000

export const POMODORO_FOCUS_STEP = 5 * 60_000
export const POMODORO_BREAK_STEP = 60_000

const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, Math.round(value)))

export function clampPomodoroFocus(ms: number): number {
  return clamp(ms, POMODORO_FOCUS_MIN, POMODORO_FOCUS_MAX)
}

export function clampPomodoroBreak(ms: number): number {
  return clamp(ms, POMODORO_BREAK_MIN, POMODORO_BREAK_MAX)
}

export function sanitizePomodoro(value: unknown): PomodoroSettings {
  const raw =
    value && typeof value === 'object' ? (value as Record<string, unknown>) : {}

  return {
    focusMs: clampPomodoroFocus(
      typeof raw.focusMs === 'number' && Number.isFinite(raw.focusMs)
        ? raw.focusMs
        : DEFAULT_POMODORO.focusMs,
    ),
    breakMs: clampPomodoroBreak(
      typeof raw.breakMs === 'number' && Number.isFinite(raw.breakMs)
        ? raw.breakMs
        : DEFAULT_POMODORO.breakMs,
    ),
  }
}
