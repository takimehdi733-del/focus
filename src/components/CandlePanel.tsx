import { useSession } from '../session/SessionProvider'
import { formatClock, formatHourMinute } from '../lib/format'
import { Candle } from './Candle'

export function CandlePanel() {
  const { state, now, remaining, progress, setTask, setMode } = useSession()
  const isTimer = state.mode === 'timer'
  const running = state.status === 'running'
  const paused = state.status === 'paused'
  const done = state.status === 'done'

  const candleState = !isTimer
    ? 'idle'
    : done
      ? 'done'
      : running
        ? 'burning'
        : paused
          ? 'paused'
          : 'idle'

  const statusText = !isTimer
    ? 'standby'
    : done
      ? 'burned out'
      : running
        ? 'burning'
        : paused
          ? 'held'
          : 'unlit'

  const doneBy = done ? '—' : formatHourMinute(new Date(now + remaining))

  return (
    <aside className={`panel candle-panel${isTimer ? '' : ' is-inactive'}`}>
      <div className="candle-head">
        <div>
          <p className="micro">Deadline candle</p>
          <h2 className="candle-title">One task. One wick.</h2>
        </div>
        <span className={`candle-state is-${candleState}`}>
          <i />
          {statusText}
        </span>
      </div>

      <input
        className="task-input"
        value={state.task}
        onChange={(event) => setTask(event.target.value)}
        placeholder="What are you finishing?"
        aria-label="Deadline task"
        maxLength={90}
      />

      <div className="candle-stage">
        <Candle progress={isTimer ? progress : 0} state={candleState} dim={!isTimer} />
      </div>

      <div className="candle-readout">
        <div>
          <span className="micro">Time left</span>
          <b>{formatClock(isTimer ? remaining : state.durationMs)}</b>
        </div>
        <div>
          <span className="micro">Done by</span>
          <b>{isTimer ? doneBy : '—'}</b>
        </div>
        <div>
          <span className="micro">Burn</span>
          <b>{Math.round((isTimer ? progress : 0) * 100)}%</b>
        </div>
      </div>

      {isTimer ? (
        <p className="candle-hint">
          The wax is the time you have. Set the length above, name the task, then start.
        </p>
      ) : (
        <div className="candle-swap">
          <p>Deadline candles live in Timer mode.</p>
          <button onClick={() => setMode('timer')}>Switch to timer</button>
        </div>
      )}
    </aside>
  )
}
