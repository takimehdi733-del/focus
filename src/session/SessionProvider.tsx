import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import type { ReactNode } from 'react'
import type { FocusSession, Mode, SessionState } from '../types'
import { audio } from '../lib/audio'
import { COMPLETION_TRACK } from '../lib/soundLibrary'
import {
  clampPomodoroBreak,
  clampPomodoroFocus,
  DEFAULT_POMODORO,
  POMODORO_KEY,
  sanitizePomodoro,
} from '../lib/pomodoro'
import type { PomodoroSettings } from '../lib/pomodoro'
import { useLocalStorage } from '../hooks/useLocalStorage'

const DEFAULT_DURATION = 25 * 60_000

const INITIAL_STATE: SessionState = {
  mode: 'timer',
  status: 'idle',
  durationMs: DEFAULT_DURATION,
  elapsedMs: 0,
  startedAt: null,
  sessionStart: null,
  task: '',
  phase: 'focus',
  rounds: 0,
  focusMs: DEFAULT_POMODORO.focusMs,
  breakMs: DEFAULT_POMODORO.breakMs,
}

interface SessionContextValue {
  state: SessionState
  now: number
  elapsed: number
  remaining: number
  progress: number
  canLogFlow: boolean
  start: () => void
  pause: () => void
  toggle: () => void
  reset: () => void
  setMode: (mode: Mode) => void
  setDuration: (ms: number) => void
  setTask: (task: string) => void
  setPomodoroFocus: (ms: number) => void
  setPomodoroBreak: (ms: number) => void
  skipBreak: () => void
  logFlow: () => void
}

const SessionContext = createContext<SessionContextValue | null>(null)

export function useSession(): SessionContextValue {
  const context = useContext(SessionContext)
  if (!context) throw new Error('useSession must be used inside SessionProvider')
  return context
}

export function SessionProvider({
  onLog,
  children,
}: {
  onLog: (session: Omit<FocusSession, 'id'>) => void
  children: ReactNode
}) {
  const [pomodoroSettings, setPomodoroSettings] = useLocalStorage<PomodoroSettings>(
    POMODORO_KEY,
    DEFAULT_POMODORO,
    sanitizePomodoro,
  )
  const [state, setState] = useState<SessionState>(() => ({
    ...INITIAL_STATE,
    focusMs: pomodoroSettings.focusMs,
    breakMs: pomodoroSettings.breakMs,
  }))
  const [now, setNow] = useState(() => Date.now())
  const completedRef = useRef(false)
  const timerDurationRef = useRef(DEFAULT_DURATION)

  useEffect(() => {
    if (state.status !== 'running') return
    const id = window.setInterval(() => setNow(Date.now()), 200)
    return () => window.clearInterval(id)
  }, [state.status])

  useEffect(() => {
    const onVisible = () => setNow(Date.now())
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [])

  // A new pomodoro break is a fresh countdown, so let its completion fire even
  // though the previous focus block has just completed.
  useEffect(() => {
    if (state.mode === 'pomodoro' && state.phase === 'break' && state.elapsedMs === 0) {
      completedRef.current = false
    }
  }, [state.mode, state.phase, state.elapsedMs])

  const elapsed =
    state.elapsedMs +
    (state.status === 'running' && state.startedAt
      ? Math.max(0, now - state.startedAt)
      : 0)

  const countdown = state.mode === 'timer' || state.mode === 'pomodoro'
  const remaining = Math.max(0, state.durationMs - elapsed)
  const progress =
    countdown && state.durationMs > 0 ? Math.min(1, elapsed / state.durationMs) : 0

  useEffect(() => {
    if (
      !countdown ||
      state.status !== 'running' ||
      elapsed < state.durationMs ||
      completedRef.current
    ) {
      return
    }

    completedRef.current = true
    const endedAt = Date.now()
    const startedAt = state.sessionStart ?? endedAt - state.durationMs
    const task = state.task.trim() || 'Focus session'
    const focusBlock = state.mode === 'pomodoro' && state.phase === 'focus'

    if (state.mode === 'timer' || focusBlock) {
      audio.completion(COMPLETION_TRACK)
      onLog({
        mode: state.mode === 'timer' ? 'timer' : 'pomodoro',
        task,
        startedAt,
        endedAt,
        durationMs: state.durationMs,
        plannedMs: state.durationMs,
        completed: true,
      })
    } else {
      // Break finished.
      audio.chime()
    }

    setNow(endedAt)
    setState((prev) => {
      if (prev.mode === 'timer') {
        return {
          ...prev,
          status: 'done',
          elapsedMs: prev.durationMs,
          startedAt: null,
        }
      }

      if (prev.phase === 'focus') {
        // Move straight into the break, keeping the round running.
        return {
          ...prev,
          status: 'running',
          phase: 'break',
          rounds: prev.rounds + 1,
          durationMs: prev.breakMs,
          elapsedMs: 0,
          startedAt: endedAt,
          sessionStart: endedAt,
        }
      }

      // Return to a full focus block, but wait for the user to choose the next
      // round rather than auto-starting more work.
      return {
        ...prev,
        status: 'idle',
        phase: 'focus',
        durationMs: prev.focusMs,
        elapsedMs: 0,
        startedAt: null,
        sessionStart: null,
      }
    })
  }, [
    countdown,
    elapsed,
    onLog,
    state.durationMs,
    state.mode,
    state.phase,
    state.sessionStart,
    state.status,
    state.task,
  ])

  const start = useCallback(() => {
    const t = Date.now()
    setNow(t)
    completedRef.current = false
    audio.stopCompletion()
    if (state.mode === 'timer' || (state.mode === 'pomodoro' && state.phase === 'focus')) {
      audio.preloadCompletion(COMPLETION_TRACK)
    }
    setState((prev) => {
      if (prev.status === 'running') return prev
      const resume = prev.status === 'paused'
      return {
        ...prev,
        status: 'running',
        startedAt: t,
        elapsedMs: resume ? prev.elapsedMs : 0,
        sessionStart: resume && prev.sessionStart ? prev.sessionStart : t,
      }
    })
  }, [state.mode, state.phase])

  const pause = useCallback(() => {
    const t = Date.now()
    setNow(t)
    setState((prev) => {
      if (prev.status !== 'running' || !prev.startedAt) return prev
      return {
        ...prev,
        status: 'paused',
        elapsedMs: prev.elapsedMs + Math.max(0, t - prev.startedAt),
        startedAt: null,
      }
    })
  }, [])

  const reset = useCallback(() => {
    completedRef.current = false
    audio.stopCompletion()
    setNow(Date.now())
    setState((prev) => ({
      ...prev,
      status: 'idle',
      elapsedMs: 0,
      startedAt: null,
      sessionStart: null,
      phase: prev.mode === 'pomodoro' ? 'focus' : prev.phase,
      rounds: prev.mode === 'pomodoro' ? 0 : prev.rounds,
      durationMs: prev.mode === 'pomodoro' ? prev.focusMs : prev.durationMs,
    }))
  }, [])

  const toggle = useCallback(() => {
    if (state.status === 'done') {
      reset()
      return
    }
    if (state.status === 'running') {
      pause()
    } else {
      start()
    }
  }, [state.status, pause, reset, start])

  const setMode = useCallback((mode: Mode) => {
    completedRef.current = false
    audio.stopCompletion()
    setNow(Date.now())
    setState((prev) => {
      if (prev.mode === mode) return prev
      return {
        ...prev,
        mode,
        status: 'idle',
        elapsedMs: 0,
        startedAt: null,
        sessionStart: null,
        phase: 'focus',
        rounds: 0,
        durationMs:
          mode === 'timer'
            ? timerDurationRef.current
            : mode === 'pomodoro'
              ? prev.focusMs
              : prev.durationMs,
      }
    })
  }, [])

  const setDuration = useCallback((ms: number) => {
    const clamped = Math.min(8 * 3_600_000, Math.max(60_000, Math.round(ms)))
    timerDurationRef.current = clamped
    completedRef.current = false
    setState((prev) => {
      if (prev.status === 'running' || prev.status === 'paused') return prev
      return {
        ...prev,
        mode: 'timer',
        durationMs: clamped,
        status: 'idle',
        elapsedMs: 0,
        startedAt: null,
        sessionStart: null,
        phase: 'focus',
      }
    })
  }, [])

  const setPomodoroFocus = useCallback(
    (ms: number) => {
      const clamped = clampPomodoroFocus(ms)
      setPomodoroSettings((prev) => ({ ...prev, focusMs: clamped }))
      setState((prev) => {
        const next = { ...prev, focusMs: clamped }
        if (prev.mode === 'pomodoro' && prev.status === 'idle' && prev.phase === 'focus') {
          next.durationMs = clamped
        }
        return next
      })
    },
    [setPomodoroSettings],
  )

  const setPomodoroBreak = useCallback(
    (ms: number) => {
      const clamped = clampPomodoroBreak(ms)
      setPomodoroSettings((prev) => ({ ...prev, breakMs: clamped }))
      setState((prev) => {
        const next = { ...prev, breakMs: clamped }
        if (prev.mode === 'pomodoro' && prev.status === 'idle' && prev.phase === 'break') {
          next.durationMs = clamped
        }
        return next
      })
    },
    [setPomodoroSettings],
  )

  const setTask = useCallback((task: string) => {
    setState((prev) => ({ ...prev, task }))
  }, [])

  const skipBreak = useCallback(() => {
    if (state.mode !== 'pomodoro' || state.phase !== 'break') return

    completedRef.current = false
    audio.stopCompletion()
    setNow(Date.now())
    setState((prev) => ({
      ...prev,
      status: 'idle',
      phase: 'focus',
      durationMs: prev.focusMs,
      elapsedMs: 0,
      startedAt: null,
      sessionStart: null,
    }))
  }, [state.mode, state.phase])

  const logFlow = useCallback(() => {
    const t = Date.now()
    const duration =
      state.elapsedMs +
      (state.status === 'running' && state.startedAt ? Math.max(0, t - state.startedAt) : 0)
    if (duration >= 10_000) {
      onLog({
        mode: 'flow',
        task: state.task.trim() || 'Flow block',
        startedAt: state.sessionStart ?? t - duration,
        endedAt: t,
        durationMs: duration,
        completed: true,
      })
    }
    completedRef.current = false
    setNow(t)
    setState((prev) => ({
      ...prev,
      status: 'idle',
      elapsedMs: 0,
      startedAt: null,
      sessionStart: null,
    }))
  }, [state.elapsedMs, state.sessionStart, state.startedAt, state.status, state.task, onLog])

  const canLogFlow =
    state.mode === 'flow' &&
    (state.status === 'running' || state.status === 'paused') &&
    elapsed >= 10_000

  const value = useMemo<SessionContextValue>(
    () => ({
      state,
      now,
      elapsed,
      remaining,
      progress,
      canLogFlow,
      start,
      pause,
      toggle,
      reset,
      setMode,
      setDuration,
      setTask,
      setPomodoroFocus,
      setPomodoroBreak,
      skipBreak,
      logFlow,
    }),
    [
      state,
      now,
      elapsed,
      remaining,
      progress,
      canLogFlow,
      start,
      pause,
      toggle,
      reset,
      setMode,
      setDuration,
      setTask,
      setPomodoroFocus,
      setPomodoroBreak,
      skipBreak,
      logFlow,
    ],
  )

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>
}
