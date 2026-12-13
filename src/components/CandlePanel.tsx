import { useSession } from '../session/SessionProvider'
import { formatClock, formatHourMinute } from '../lib/format'
import type { DisplaySettings } from '../types'
import { Candle } from './Candle'
import { SessionControls } from './SessionControls'
import { SessionModes } from './SessionModes'
import { PomodoroBar } from './PomodoroBar'

export function CandlePanel({
  display,
  standalone = false,
}: {
  display: DisplaySettings
  standalone?: boolean
}) {
  const { state, now, remaining, progress, setTask, setMode } = useSession()
  const isTimer = state.mode === 'timer'
  const isPomodoro = state.mode === 'pomodoro'
  const timed = isTimer || isPomodoro
  const onBreak = isPomodoro && state.phase === 'break'
  const running = state.status === 'running'
  const paused = state.status === 'paused'
  const done = state.status === 'done'

  const candleState = !timed || onBreak
    ? 'idle'
    : done
      ? 'done'
      : running
        ? 'burning'
        : paused
          ? 'paused'
          : 'idle'

  const statusText = !timed
    ? 'standby'
    : onBreak
      ? paused
        ? 'held'
        : running
          ? 'resting'
          : 'ready'
      : done
        ? 'burned out'
        : running
          ? 'burning'
          : paused
            ? 'held'
            : 'unlit'

  const doneBy = timed && !done ? formatHourMinute(new Date(now + remaining)) : '—'
  const round = state.rounds + (state.phase === 'focus' ? 1 : 0)

  return (
    <aside className={`panel candle-panel${timed ? '' : ' is-inactive'}${onBreak ? ' is-break' : ''}${standalone ? ' is-standalone' : ''}`}>
      {standalone && display.showModes ? (
        <div className="candle-modes">
          <SessionModes />
        </div>
      ) : null}

      {isPomodoro && standalone ? <PomodoroBar className="candle-pomodoro" /> : null}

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
        <Candle
          progress={timed && !onBreak ? progress : 0}
          state={candleState}
          dim={!timed || onBreak}
        />
      </div>

      <div className="candle-readout">
        <div>
          <span className="micro">
            {onBreak ? 'Break left' : isPomodoro ? 'Focus left' : 'Time left'}
          </span>
          <b>{formatClock(timed ? remaining : state.durationMs)}</b>
        </div>
        <div>
          <span className="micro">{onBreak ? 'Back by' : 'Done by'}</span>
          <b>{timed ? doneBy : '—'}</b>
        </div>
        <div>
          <span className="micro">{isPomodoro ? 'Round' : 'Burn'}</span>
          <b>
            {isPomodoro
              ? String(round).padStart(2, '0')
              : `${Math.round((timed ? progress : 0) * 100)}%`}
          </b>
        </div>
      </div>

      {standalone ? <SessionControls className="candle-controls" /> : null}

      {timed ? (
        display.showHints ? (
          <p className="candle-hint">
            {onBreak
              ? 'Step away. The next focus is ready when you are.'
              : isPomodoro
                ? `The focus block is the wax. ${
                    display.showTasks
                      ? 'Name the task, choose your lengths, then start.'
                      : 'Choose your lengths, then start.'
                  }`
                : `The wax is the time you have. ${
                    display.showTasks
                      ? 'Name the task, drag the ring to set the length, then start.'
                      : 'Drag the ring to set the length, then start.'
                  }`}
          </p>
        ) : null
      ) : (
        <div className="candle-swap">
          <p>Deadline candles live in Timer and Pomodoro modes.</p>
          <button onClick={() => setMode('timer')}>Switch to timer</button>
        </div>
      )}
    </aside>
  )
}
