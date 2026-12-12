import type { View } from '../types'
import { useSession } from '../session/SessionProvider'
import { formatClock, formatDuration } from '../lib/format'
import { BrandMark } from './Icons'

const NAV: Array<{ id: View; label: string; index: string }> = [
  { id: 'focus', label: 'Focus', index: '01' },
  { id: 'insights', label: 'Insights', index: '02' },
  { id: 'goals', label: 'Goals', index: '03' },
]

export function Header({
  view,
  onNavigate,
  onSound,
  todayMs,
  soundActive,
}: {
  view: View
  onNavigate: (view: View) => void
  onSound: () => void
  todayMs: number
  soundActive: boolean
}) {
  const { state, remaining, elapsed } = useSession()
  const showSession = state.status === 'running' || state.status === 'paused'
  const display = state.mode === 'timer' ? formatClock(remaining) : formatClock(elapsed)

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
              <span className="mini-session-mode">{state.mode}</span>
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
