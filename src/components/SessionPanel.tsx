import { useSession } from '../session/SessionProvider'
import { formatClock } from '../lib/format'
import type { Mode } from '../types'
import { IconPause, IconPlay, IconReset } from './Icons'

const MODES: Array<{ id: Mode; label: string }> = [
  { id: 'timer', label: 'Timer' },
  { id: 'chrono', label: 'Chrono' },
  { id: 'flow', label: 'Flowtime' },
]

const PRESETS = [15, 25, 50, 90]
const RADIUS = 136
const CIRCUMFERENCE = 2 * Math.PI * RADIUS

const MODE_COPY: Record<Mode, string> = {
  timer: 'The candle burns with the clock. One task, one deadline.',
  chrono: 'A plain stopwatch. It is not counted in your insights.',
  flow: 'Stop when you naturally need a break. Your block length becomes the baseline.',
}

export function SessionPanel() {
  const {
    state,
    remaining,
    elapsed,
    progress,
    canLogFlow,
    toggle,
    reset,
    setMode,
    setDuration,
    logFlow,
  } = useSession()

  const minutes = state.durationMs / 60_000
  const running = state.status === 'running'
  const paused = state.status === 'paused'
  const done = state.status === 'done'
  const isTimer = state.mode === 'timer'
  const display = isTimer ? remaining : elapsed

  const commitDraft = (raw: string, input: HTMLInputElement) => {
    const value = Number(raw)
    if (Number.isFinite(value) && value >= 1 && value <= 480) {
      setDuration(value * 60_000)
    } else {
      input.value = String(Math.round(state.durationMs / 60_000))
    }
  }

  const label = isTimer
    ? done
      ? 'Burned out'
      : running
        ? 'Focusing'
        : paused
          ? 'Paused'
          : 'Ready'
    : running
      ? state.mode === 'flow'
        ? 'Flowing'
        : 'Running'
      : paused
        ? 'On hold'
        : 'Ready'

  const statusClass = done
    ? 'is-done'
    : paused
      ? 'is-paused'
      : running
        ? 'is-running'
        : 'is-idle'

  const primaryLabel = done
    ? 'New session'
    : running
      ? 'Pause'
      : paused
        ? 'Resume'
        : 'Start'

  const angle = progress * Math.PI * 2
  const dotX = 150 + RADIUS * Math.cos(angle)
  const dotY = 150 + RADIUS * Math.sin(angle)
  const showDot = isTimer && (running || paused) && progress > 0.004 && progress < 0.999

  return (
    <section className={`panel session-panel ${statusClass}`} aria-labelledby="session-heading">
      <div className="session-top">
        <div className="segmented" role="group" aria-label="Session mode">
          {MODES.map((mode) => (
            <button
              key={mode.id}
              className={state.mode === mode.id ? 'is-active' : ''}
              onClick={() => setMode(mode.id)}
              aria-pressed={state.mode === mode.id}
            >
              {mode.label}
            </button>
          ))}
        </div>

        {isTimer ? (
          <div className="presets" aria-label="Timer length">
            {PRESETS.map((preset) => (
              <button
                key={preset}
                className={Math.round(minutes) === preset ? 'is-active' : ''}
                onClick={() => setDuration(preset * 60_000)}
                disabled={running || paused}
              >
                {preset}
              </button>
            ))}
            <label className="custom-minutes">
              <input
                key={state.durationMs}
                defaultValue={Math.round(minutes)}
                onChange={(event) => {
                  event.target.value = event.target.value.replace(/[^\d]/g, '').slice(0, 3)
                }}
                onBlur={(event) => commitDraft(event.currentTarget.value, event.currentTarget)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') {
                    event.currentTarget.blur()
                  }
                }}
                inputMode="numeric"
                aria-label="Custom timer length in minutes"
                disabled={running || paused}
              />
              <span>min</span>
            </label>
          </div>
        ) : (
          <span className="session-mode-note">
            {state.mode === 'chrono' ? 'Untracked stopwatch' : 'No fixed clock'}
          </span>
        )}
      </div>

      <div className="session-stage">
        <div className="ring-wrap">
          <svg viewBox="0 0 300 300" className="ring-svg" aria-hidden="true">
            <g transform="rotate(-90 150 150)">
              <circle className="ring-track" cx="150" cy="150" r={RADIUS} />
              {isTimer ? (
                <circle
                  className="ring-progress"
                  cx="150"
                  cy="150"
                  r={RADIUS}
                  strokeDasharray={CIRCUMFERENCE}
                  strokeDashoffset={CIRCUMFERENCE * (1 - progress)}
                />
              ) : (
                <circle
                  className={`ring-flow${running ? ' is-spinning' : ''}`}
                  cx="150"
                  cy="150"
                  r={RADIUS}
                />
              )}
              {showDot ? <circle className="ring-dot" cx={dotX} cy={dotY} r={2.4} /> : null}
            </g>
          </svg>

          <div className="ring-time">
            <span className="status-label" id="session-heading">
              <i className="status-tick" />
              {label}
            </span>
            <span className="time-value" role="timer" aria-label={`${formatClock(display)} ${isTimer ? 'remaining' : 'elapsed'}`}>
              {formatClock(display)}
            </span>
            <span className={`session-task${state.task ? '' : ' is-empty'}`}>
              {state.task || (isTimer ? 'One task. One candle.' : 'Name the work in the candle panel.')}
            </span>
          </div>
        </div>
      </div>

      <div className="session-controls">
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
          <button className="icon-btn" onClick={reset} aria-label="Reset session" title="Reset session">
            <IconReset size={15} />
          </button>
        ) : null}
      </div>

      <p className="session-hint">{MODE_COPY[state.mode]}</p>
    </section>
  )
}
