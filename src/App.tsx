import { useCallback, useEffect, useState } from 'react'
import type { FocusSession, Todo, View } from './types'
import { SessionProvider } from './session/SessionProvider'
import { useLocalStorage } from './hooks/useLocalStorage'
import { useSound } from './hooks/useSound'
import { ParticleMesh } from './components/ParticleMesh'
import { Header } from './components/Header'
import { FocusView } from './components/FocusView'
import { TasksView } from './components/TasksView'
import { CalendarView } from './components/CalendarView'
import { InsightsView } from './components/InsightsView'
import { GoalsView } from './components/GoalsView'
import {
  buildDemoSessions,
  sessionsToday,
  totalToday,
} from './lib/stats'
import { completeMatchingTodo, sanitizeTodos } from './lib/todos'
import { formatDuration } from './lib/format'
import { uid } from './lib/id'

interface Toast {
  id: string
  text: string
}

export default function App() {
  const [view, setView] = useState<View>('focus')
  const [sessions, setSessions] = useLocalStorage<FocusSession[]>('vanta.sessions.v1', [])
  const [todos, setTodos] = useLocalStorage<Todo[]>('vanta.todos.v1', [], sanitizeTodos)
  const [toast, setToast] = useState<Toast | null>(null)
  const sound = useSound()

  const todaySessions = sessionsToday(sessions)
  const todayMs = totalToday(sessions)
  const openTodos = todos.filter((todo) => !todo.done).length

  useEffect(() => {
    if (!toast) return
    const timer = window.setTimeout(() => setToast(null), 4200)
    return () => window.clearTimeout(timer)
  }, [toast])

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [view])

  const logSession = useCallback(
    (draft: Omit<FocusSession, 'id'>) => {
      const session: FocusSession = { ...draft, id: uid() }
      setSessions((prev) => [...prev, session].slice(-2000))
      if ((draft.mode === 'timer' || draft.mode === 'pomodoro') && draft.completed) {
        setTodos((prev) => completeMatchingTodo(prev, draft.task))
      }
      setToast({
        id: session.id,
        text:
          draft.mode === 'flow'
            ? `Flow block logged · ${formatDuration(draft.durationMs)}`
            : `${draft.task} · ${formatDuration(draft.durationMs)} complete`,
      })
    },
    [setSessions, setTodos],
  )

  const openSound = () => {
    setView('focus')
    window.setTimeout(() => {
      document.getElementById('sound')?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    }, 80)
  }

  const loadDemo = () => {
    if (sessions.length > 0) {
      const ok = window.confirm(
        'Replace your current history with a generated sample? This cannot be undone.',
      )
      if (!ok) return
    }
    setSessions(buildDemoSessions())
    setToast({ id: uid(), text: 'Sample history loaded — preview only.' })
  }

  const clearHistory = () => {
    const ok = window.confirm('Delete every logged session? This cannot be undone.')
    if (!ok) return
    setSessions([])
    setToast({ id: uid(), text: 'History cleared.' })
  }

  return (
    <SessionProvider onLog={logSession}>
      <ParticleMesh />
      <div className="mesh-veil" aria-hidden="true" />
      <div className="grain" aria-hidden="true" />

      <div className="app">
        <Header
          view={view}
          onNavigate={setView}
          onSound={openSound}
          todayMs={todayMs}
          soundActive={sound.active}
          openTodos={openTodos}
        />

        <main className="main">
          {view === 'focus' ? (
            <FocusView
              todayMs={todayMs}
              todayCount={todaySessions.length}
              sound={sound}
            />
          ) : null}
          {view === 'tasks' ? (
            <TasksView todos={todos} onChange={setTodos} onNavigate={setView} />
          ) : null}
          {view === 'calendar' ? (
            <CalendarView sessions={sessions} todos={todos} />
          ) : null}
          {view === 'insights' ? (
            <InsightsView
              sessions={sessions}
              onDemo={loadDemo}
              onClear={clearHistory}
              onGoFocus={() => setView('focus')}
            />
          ) : null}
          {view === 'goals' ? <GoalsView /> : null}
        </main>

        <footer className="site-footer">
          <div className="footer-left">
            <span className="footer-brand">VANTA</span>
            <span>A quiet room for deep work.</span>
          </div>
          <div className="footer-right">
            <span>{sessions.length} sessions archived</span>
            <span className="footer-dot">·</span>
            <span>{sound.active ? 'sound on' : 'silent'}</span>
            <span className="footer-dot">·</span>
            <span>local-first</span>
          </div>
        </footer>
      </div>

      {toast ? (
        <div className="toast" key={toast.id} role="status">
          <span className="toast-dot" />
          <span>{toast.text}</span>
        </div>
      ) : null}
    </SessionProvider>
  )
}
