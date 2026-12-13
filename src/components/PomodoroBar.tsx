import { useSession } from '../session/SessionProvider'
import {
  POMODORO_BREAK_MAX,
  POMODORO_BREAK_MIN,
  POMODORO_BREAK_STEP,
  POMODORO_FOCUS_MAX,
  POMODORO_FOCUS_MIN,
  POMODORO_FOCUS_STEP,
} from '../lib/pomodoro'

function LengthControl({
  label,
  ms,
  min,
  max,
  step,
  disabled,
  onChange,
}: {
  label: string
  ms: number
  min: number
  max: number
  step: number
  disabled: boolean
  onChange: (ms: number) => void
}) {
  const minutes = Math.round(ms / 60_000)

  return (
    <div className="pomodoro-control">
      <span className="micro">{label}</span>
      <button
        className="pomodoro-step"
        onClick={() => onChange(ms - step)}
        disabled={disabled || ms <= min}
        aria-label={`Shorten ${label.toLowerCase()} length`}
        title={`Shorten ${label.toLowerCase()}`}
      >
        −
      </button>
      <b className="pomodoro-value">
        {minutes}
        <i>m</i>
      </b>
      <button
        className="pomodoro-step"
        onClick={() => onChange(ms + step)}
        disabled={disabled || ms >= max}
        aria-label={`Lengthen ${label.toLowerCase()} length`}
        title={`Lengthen ${label.toLowerCase()}`}
      >
        +
      </button>
    </div>
  )
}

export function PomodoroBar({ className = '' }: { className?: string }) {
  const {
    state,
    setPomodoroFocus,
    setPomodoroBreak,
  } = useSession()

  const locked = state.status !== 'idle'
  const round = state.phase === 'break' ? state.rounds : state.rounds + 1

  return (
    <div
      className={`pomodoro-bar${className ? ` ${className}` : ''}`}
      role="group"
      aria-label="Pomodoro lengths"
    >
      <LengthControl
        label="Focus"
        ms={state.focusMs}
        min={POMODORO_FOCUS_MIN}
        max={POMODORO_FOCUS_MAX}
        step={POMODORO_FOCUS_STEP}
        disabled={locked}
        onChange={setPomodoroFocus}
      />
      <span className="pomodoro-divider" aria-hidden="true" />
      <LengthControl
        label="Break"
        ms={state.breakMs}
        min={POMODORO_BREAK_MIN}
        max={POMODORO_BREAK_MAX}
        step={POMODORO_BREAK_STEP}
        disabled={locked}
        onChange={setPomodoroBreak}
      />
      <span className="pomodoro-round">
        {state.phase === 'break' ? 'Break' : `Round ${String(round).padStart(2, '0')}`}
      </span>
    </div>
  )
}
