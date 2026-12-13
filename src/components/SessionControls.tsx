import { useSession } from '../session/SessionProvider'
import { IconPause, IconPlay, IconReset } from './Icons'

export function SessionControls({ className = '' }: { className?: string }) {
  const { state, canLogFlow, toggle, reset, logFlow } = useSession()

  const running = state.status === 'running'
  const paused = state.status === 'paused'
  const done = state.status === 'done'

  const primaryLabel = done
    ? 'New session'
    : running
      ? 'Pause'
      : paused
        ? 'Resume'
        : 'Start'

  return (
    <div className={`session-controls${className ? ` ${className}` : ''}`}>
      <button className="btn btn-primary" onClick={toggle}>
        {running ? <IconPause /> : <IconPlay />}
        <span>{primaryLabel}</span>
      </button>

      {canLogFlow ? (
        <button className="btn btn-ghost" onClick={logFlow}>
          Stop &amp; log
        </button>
      ) : null}

      {state.status !== 'idle' && !done ? (
        <button
          className="icon-btn"
          onClick={reset}
          aria-label="Reset session"
          title="Reset session"
        >
          <IconReset size={15} />
        </button>
      ) : null}
    </div>
  )
}
