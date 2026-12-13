import { useRef, useState } from 'react'
import type {
  KeyboardEvent as ReactKeyboardEvent,
  PointerEvent as ReactPointerEvent,
} from 'react'
import { useSession } from '../session/SessionProvider'
import { formatClock, formatDuration } from '../lib/format'
import type { DisplaySettings, Mode } from '../types'
import { MODE_LABELS } from '../lib/modes'
import { SessionModes } from './SessionModes'
import { SessionControls } from './SessionControls'
import { PomodoroBar } from './PomodoroBar'

const RADIUS = 136
const CIRCUMFERENCE = 2 * Math.PI * RADIUS
const DIAL_MIN = 1
const DIAL_MAX = 240
const TICKS = Array.from({ length: 16 }, (_, index) => index)

const MODE_COPY: Record<Mode, string> = {
  timer: 'The candle burns with the clock. One task, one deadline.',
  pomodoro: 'Focus in rounds, then step away for a real break. Both lengths are yours to set.',
  chrono: 'A plain stopwatch. It is not counted in your insights.',
  flow: 'Stop when you naturally need a break. Your block length becomes the baseline.',
}

const dialPoint = (radius: number, angle: number) => ({
  x: 150 + radius * Math.sin(angle),
  y: 150 - radius * Math.cos(angle),
})

export function SessionPanel({
  display,
  allowTaskEdit = false,
  candleVisible = true,
}: {
  display: DisplaySettings
  allowTaskEdit?: boolean
  candleVisible?: boolean
}) {
  const {
    state,
    remaining,
    elapsed,
    progress,
    setDuration,
    setTask,
  } = useSession()

  const ringRef = useRef<HTMLDivElement>(null)
  const dragPointer = useRef<number | null>(null)
  const [dragMinutes, setDragMinutes] = useState<number | null>(null)

  const running = state.status === 'running'
  const paused = state.status === 'paused'
  const done = state.status === 'done'
  const isTimer = state.mode === 'timer'
  const isPomodoro = state.mode === 'pomodoro'
  const isCountdown = isTimer || isPomodoro
  const onBreak = isPomodoro && state.phase === 'break'
  const adjustable = isTimer && state.status === 'idle'
  const minutes = dragMinutes ?? state.durationMs / 60_000
  const displayMs =
    dragMinutes !== null
      ? dragMinutes * 60_000
      : isCountdown
        ? remaining
        : elapsed

  const dialFraction = Math.min(1, Math.max(0, minutes / DIAL_MAX))
  const dialAngle = dialFraction * Math.PI * 2
  const handle = dialPoint(RADIUS, dialAngle)

  const label = dragMinutes !== null
    ? 'Setting'
    : isTimer
      ? done
        ? 'Burned out'
        : running
          ? 'Focusing'
          : paused
            ? 'Paused'
            : 'Ready'
      : isPomodoro
        ? running
          ? onBreak
            ? 'On break'
            : 'Focusing'
          : paused
            ? 'Paused'
            : state.rounds > 0
              ? 'Next round'
              : 'Ready'
        : running
          ? state.mode === 'flow'
            ? 'Flowing'
            : 'Running'
          : paused
            ? 'On hold'
            : 'Ready'

  const statusClass = `${done
    ? 'is-done'
    : paused
      ? 'is-paused'
      : running
        ? 'is-running'
        : 'is-idle'}${onBreak ? ' is-break' : ''}`

  const angle = progress * Math.PI * 2
  const dot = dialPoint(RADIUS, angle)
  const showDot = isCountdown && (running || paused) && progress > 0.004 && progress < 0.999

  const minutesFromPointer = (event: ReactPointerEvent<HTMLDivElement>) => {
    const rect = ringRef.current?.getBoundingClientRect()
    if (!rect) return null

    const dx = event.clientX - (rect.left + rect.width / 2)
    const dy = event.clientY - (rect.top + rect.height / 2)
    const ringRadius = (Math.min(rect.width, rect.height) * RADIUS) / 300
    const tolerance = Math.max(30, rect.width * 0.13)

    if (Math.abs(Math.hypot(dx, dy) - ringRadius) > tolerance) return null

    let pointerAngle = Math.atan2(dy, dx) + Math.PI / 2
    if (pointerAngle < 0) pointerAngle += Math.PI * 2

    const value = (pointerAngle / (Math.PI * 2)) * DIAL_MAX
    return Math.max(DIAL_MIN, Math.min(DIAL_MAX, Math.round(value)))
  }

  const startDrag = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!adjustable) return
    if (event.pointerType === 'mouse' && event.button !== 0) return

    const value = minutesFromPointer(event)
    if (value === null) return

    event.preventDefault()
    event.currentTarget.setPointerCapture(event.pointerId)
    dragPointer.current = event.pointerId
    setDragMinutes(value)
  }

  const moveDrag = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (dragPointer.current !== event.pointerId) return
    const value = minutesFromPointer(event)
    if (value !== null) setDragMinutes(value)
  }

  const endDrag = (event: ReactPointerEvent<HTMLDivElement>, commit: boolean) => {
    if (dragPointer.current !== event.pointerId) return

    const value = commit ? minutesFromPointer(event) ?? dragMinutes : null
    dragPointer.current = null
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId)
    }
    setDragMinutes(null)
    if (value !== null) setDuration(value * 60_000)
  }

  const keyAdjust = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (!adjustable) return

    let next = Math.round(minutes)
    if (event.key === 'ArrowRight' || event.key === 'ArrowUp') {
      next += event.shiftKey ? 10 : 1
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowDown') {
      next -= event.shiftKey ? 10 : 1
    } else if (event.key === 'PageUp') {
      next += 10
    } else if (event.key === 'PageDown') {
      next -= 10
    } else if (event.key === 'Home') {
      next = DIAL_MIN
    } else if (event.key === 'End') {
      next = DIAL_MAX
    } else {
      return
    }

    event.preventDefault()
    setDuration(Math.max(DIAL_MIN, Math.min(DIAL_MAX, next)) * 60_000)
  }

  return (
    <section className={`panel session-panel ${statusClass}`} aria-labelledby="session-heading">
      <div className="session-top">
        {display.showModes ? (
          <SessionModes />
        ) : (
          <span className="session-mode-note">{MODE_LABELS[state.mode]}</span>
        )}

        {isTimer ? (
          <div className="session-length">
            <span className="micro">Length</span>
            <b>{formatDuration(minutes * 60_000)}</b>
          </div>
        ) : isPomodoro ? (
          <span className="session-mode-note">
            {onBreak ? 'Break time' : 'Focus block'}
          </span>
        ) : (
          <span className="session-mode-note">
            {state.mode === 'chrono' ? 'Untracked stopwatch' : 'No fixed clock'}
          </span>
        )}
      </div>

      {isPomodoro ? <PomodoroBar /> : null}

      <div className="session-stage">
        <div
          ref={ringRef}
          className={`ring-wrap${adjustable ? ' is-adjustable' : ''}${dragMinutes !== null ? ' is-dragging' : ''}`}
          role={adjustable ? 'slider' : undefined}
          tabIndex={adjustable ? 0 : undefined}
          title={adjustable ? 'Drag around the ring, or use the arrow keys, to set the timer length' : undefined}
          aria-label={adjustable ? 'Timer length' : undefined}
          aria-valuemin={adjustable ? DIAL_MIN : undefined}
          aria-valuemax={adjustable ? DIAL_MAX : undefined}
          aria-valuenow={adjustable ? Math.round(minutes) : undefined}
          aria-valuetext={adjustable ? `${Math.round(minutes)} minutes` : undefined}
          onPointerDown={startDrag}
          onPointerMove={moveDrag}
          onPointerUp={(event) => endDrag(event, true)}
          onPointerCancel={(event) => endDrag(event, false)}
          onKeyDown={keyAdjust}
        >
          <svg viewBox="0 0 300 300" className="ring-svg" aria-hidden="true">
            <g transform="rotate(-90 150 150)">
              <circle className="ring-track" cx="150" cy="150" r={RADIUS} />
              {isTimer ? (
                adjustable ? (
                  <circle
                    className="ring-dial"
                    cx="150"
                    cy="150"
                    r={RADIUS}
                    strokeDasharray={CIRCUMFERENCE}
                    strokeDashoffset={CIRCUMFERENCE * (1 - dialFraction)}
                  />
                ) : (
                  <circle
                    className="ring-progress"
                    cx="150"
                    cy="150"
                    r={RADIUS}
                    strokeDasharray={CIRCUMFERENCE}
                    strokeDashoffset={CIRCUMFERENCE * (1 - progress)}
                  />
                )
              ) : isPomodoro ? (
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
              {showDot ? <circle className="ring-dot" cx={dot.x} cy={dot.y} r={2.4} /> : null}
            </g>

            {adjustable ? (
              <>
                {TICKS.map((tick) => {
                  const tickAngle = (tick / TICKS.length) * Math.PI * 2
                  const major = tick % 4 === 0
                  const outer = dialPoint(147, tickAngle)
                  const inner = dialPoint(major ? 140.5 : 143.5, tickAngle)
                  return (
                    <line
                      key={tick}
                      className={`ring-tick${major ? ' is-major' : ''}`}
                      x1={inner.x}
                      y1={inner.y}
                      x2={outer.x}
                      y2={outer.y}
                    />
                  )
                })}
                <circle className="ring-handle-halo" cx={handle.x} cy={handle.y} r={9} />
                <circle className="ring-handle-dot" cx={handle.x} cy={handle.y} r={3.2} />
              </>
            ) : null}
          </svg>

          <div className="ring-time">
            <span className="status-label" id="session-heading">
              <i className="status-tick" />
              {label}
            </span>
            <span
              className="time-value"
              role="timer"
              aria-label={`${formatClock(displayMs)} ${isCountdown ? 'remaining' : 'elapsed'}`}
            >
              {formatClock(displayMs)}
            </span>
            {display.showTasks && !allowTaskEdit ? (
              <span className={`session-task${state.task ? '' : ' is-empty'}`}>
                {state.task || (isCountdown ? 'One task. One candle.' : 'Name the work in the candle panel.')}
              </span>
            ) : null}
            {adjustable ? (
              <span className="dial-caption">Drag the outer ring to set</span>
            ) : null}
            {isPomodoro && state.status === 'idle' ? (
              <span className="dial-caption">Set focus and break above</span>
            ) : null}
          </div>
        </div>
      </div>

      {allowTaskEdit && display.showTasks ? (
        <input
          className="task-input session-task-input"
          value={state.task}
          onChange={(event) => setTask(event.target.value)}
          placeholder="What are you finishing?"
          aria-label="Deadline task"
          maxLength={90}
        />
      ) : null}

      <SessionControls />

      {display.showHints ? (
        <p className="session-hint">
          {isTimer && !candleVisible
            ? 'Drag the ring to set the length. One task, one deadline.'
            : MODE_COPY[state.mode]}
        </p>
      ) : null}
    </section>
  )
}
