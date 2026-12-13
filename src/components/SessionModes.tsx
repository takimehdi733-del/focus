import { useSession } from '../session/SessionProvider'
import { MODE_LABELS } from '../lib/modes'
import type { Mode } from '../types'

const MODES: Array<{ id: Mode; label: string }> = [
  { id: 'timer', label: MODE_LABELS.timer },
  { id: 'pomodoro', label: MODE_LABELS.pomodoro },
  { id: 'chrono', label: MODE_LABELS.chrono },
  { id: 'flow', label: MODE_LABELS.flow },
]

export function SessionModes() {
  const { state, setMode } = useSession()

  return (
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
  )
}
