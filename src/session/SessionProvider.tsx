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

const DEFAULT_DURATION = 25 * 60_000

const INITIAL_STATE: SessionState = {
  mode: 'timer',
  status: 'idle',
  durationMs: DEFAULT_DURATION,
  elapsedMs: 0,
  startedAt: null,
  sessionStart: null,
  task: '',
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
  const [state, setState] = useState<SessionState>(INITIAL_STATE)
  const [now, setNow] = useState(() => Date.now())
  const completedRef = useRef(false)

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

  const elapsed =
    state.elapsedMs +
    (state.status === 'running' && state.startedAt
      ? Math.max(0, now - state.startedAt)
      : 0)

  const remaining = Math.max(0, state.durationMs - elapsed)
  const progress =
    state.mode === 'timer' && state.durationMs > 0
      ? Math.min(1, elapsed / state.durationMs)
      : 0

  useEffect(() => {
    if (
      state.mode !== 'timer' ||
      state.status !== 'running' ||
      elapsed < state.durationMs ||
      completedRef.current
    ) {
      return
    }
    completedRef.current = true
    const endedAt = Date.now()
    const startedAt = state.sessionStart ?? endedAt - state.durationMs
    setState((prev) => ({
      ...prev,
      status: 'done',
      elapsedMs: prev.durationMs,
      startedAt: null,
    }))
    audio.completion(COMPLETION_TRACK)
    onLog({
      mode: 'timer',
      task: state.task.trim() || 'Focus session',
      startedAt,
      endedAt,
      durationMs: state.durationMs,
      plannedMs: state.durationMs,
      completed: true,
    })
  }, [elapsed, state.mode, state.status, state.durationMs, state.task, state.sessionStart, onLog])

  const start = useCallback(() => {
    const t = Date.now()
    setNow(t)
    completedRef.current = false
    audio.stopCompletion()
    if (state.mode === 'timer') audio.preloadCompletion(COMPLETION_TRACK)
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
  }, [state.mode])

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
    setState((prev) =>
      prev.mode === mode
        ? prev
        : {
            ...prev,
            mode,
            status: 'idle',
            elapsedMs: 0,
            startedAt: null,
            sessionStart: null,
          },
    )
  }, [])

  const setDuration = useCallback((ms: number) => {
    const clamped = Math.min(8 * 3_600_000, Math.max(60_000, Math.round(ms)))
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
      }
    })
  }, [])

  const setTask = useCallback((task: string) => {
    setState((prev) => ({ ...prev, task }))
  }, [])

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
      logFlow,
    ],
  )

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>
}
