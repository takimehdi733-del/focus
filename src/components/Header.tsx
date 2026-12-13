import type { View } from '../types'
import { useSession } from '../session/SessionProvider'
import { formatClock, formatDuration } from '../lib/format'
import { BrandMark } from './Icons'

const NAV: Array<{ id: View; label: string; index: string }> = [
  { id: 'focus', label: 'Focus', index: '01' },
  { id: 'tasks', label: 'Tasks', index: '02' },
  { id: 'calendar', label: 'Calendar', index: '03' },
  { id: 'insights', label: 'Insights', index: '04' },
  { id: 'goals', label: 'Goals', index: '05' },
]

export function Header({
  view,
  onNavigate,
  onSound,
  todayMs,
  soundActive,
  openTodos,
}: {
  view: View
  onNavigate: (view: View) => void
  onSound: () => void
  todayMs: number
  soundActive: boolean
  openTodos: number
}) {
  const { state, remaining, elapsed } = useSession()
  const showSession = state.status === 'running' || state.status === 'paused'
  const display =
    state.mode === 'timer' || state.mode === 'pomodoro'
      ? formatClock(remaining)
      : formatClock(elapsed)
  const modeLabel =
    state.mode === 'pomodoro' ? (state.phase === 'break' ? 'break' : 'pomodoro') : state.mode

  return (
    <header className="site-header">
      <div className="header-inner">
        <button className="brand" onClick={() => onNavigate('focus')} aria-label="Vanta — focus room">
          <span className="brand-mark">
            <BrandMark size={21} />
          </span>
          <span className="brand-word">VANTA</span>
          <span className="brand-tag">focus</span>
        </button>

        <nav className="nav" aria-label="Primary">
          {NAV.map((item) => (
            <button
              key={item.id}
              className={`nav-btn${view === item.id ? ' is-active' : ''}`}
              onClick={() => onNavigate(item.id)}
              aria-current={view === item.id ? 'page' : undefined}
            >
              <span className="nav-index">{item.index}</span>
              {item.label}
              {item.id === 'tasks' && openTodos > 0 ? (
                <span className="nav-badge" aria-label={`${openTodos} open tasks`}>
                  {openTodos > 99 ? '99+' : openTodos}
                </span>
              ) : null}
            </button>
          ))}
        </nav>

        <div className="header-meta">
          {showSession ? (
            <button
              className={`mini-session${state.status === 'paused' ? ' is-paused' : ''}`}
              onClick={() => onNavigate('focus')}
              title="Back to the session"
            >
              <span className="status-dot" />
              <span>{display}</span>
              <span className="mini-session-mode">{modeLabel}</span>
            </button>
          ) : null}
          <span className="today-total">
            <span className="micro">Today</span>
            <b>{formatDuration(todayMs)}</b>
          </span>
          <button
            className={`sound-ind${soundActive ? ' is-on' : ''}`}
            onClick={onSound}
            title="Open the sound mixer"
            aria-label="Open the sound mixer"
          >
            <span className="sound-bars" aria-hidden="true">
              <i />
              <i />
              <i />
            </span>
            <span className="micro">Sound</span>
          </button>
        </div>
      </div>
    </header>
  )
}
