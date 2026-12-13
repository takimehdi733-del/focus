import { useSession } from '../session/SessionProvider'
import { formatClock, formatHourMinute } from '../lib/format'
import type { DisplaySettings } from '../types'
import { Candle } from './Candle'
import { SessionControls } from './SessionControls'
import { SessionModes } from './SessionModes'

export function CandlePanel({
  display,
  standalone = false,
}: {
  display: DisplaySettings
  standalone?: boolean
}) {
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
    <aside className={`panel candle-panel${isTimer ? '' : ' is-inactive'}${standalone ? ' is-standalone' : ''}`}>
      {standalone && display.showModes ? (
        <div className="candle-modes">
          <SessionModes />
        </div>
      ) : null}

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

      {display.showTasks ? (
        <input
          className="task-input"
          value={state.task}
          onChange={(event) => setTask(event.target.value)}
          placeholder="What are you finishing?"
          aria-label="Deadline task"
          maxLength={90}
        />
      ) : null}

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

      {standalone ? <SessionControls className="candle-controls" /> : null}

      {isTimer ? (
        display.showHints ? (
          <p className="candle-hint">
            The wax is the time you have.{' '}
            {display.showTasks
              ? 'Name the task, drag the ring to set the length, then start.'
              : 'Drag the ring to set the length, then start.'}
          </p>
        ) : null
      ) : (
        <div className="candle-swap">
          <p>Deadline candles live in Timer mode.</p>
          <button onClick={() => setMode('timer')}>Switch to timer</button>
        </div>
      )}
    </aside>
  )
}
