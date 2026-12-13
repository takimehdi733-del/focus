import { useMemo, useState } from 'react'
import type { FocusSession, Goal, Todo } from '../types'
import { readJSON } from '../hooks/useLocalStorage'
import {
  addMonths,
  calendarCells,
  monthTitle,
  sameMonth,
  startOfMonth,
  WEEKDAYS,
} from '../lib/calendar'
import {
  formatDayKey,
  formatDuration,
  formatHourMinute,
  longDate,
  parseDateInput,
  shortDate,
} from '../lib/format'
import { IconCalendar, IconCheck, IconChevron, IconTarget } from './Icons'

function sessionsByDay(sessions: FocusSession[]) {
  const map = new Map<string, FocusSession[]>()
  for (const session of sessions) {
    const key = formatDayKey(new Date(session.endedAt))
    const list = map.get(key)
    if (list) list.push(session)
    else map.set(key, [session])
  }
  for (const list of map.values()) list.sort((a, b) => b.endedAt - a.endedAt)
  return map
}

function tasksDoneByDay(todos: Todo[]) {
  const map = new Map<string, Todo[]>()
  for (const todo of todos) {
    if (!todo.done || !todo.completedAt) continue
    const key = formatDayKey(new Date(todo.completedAt))
    const list = map.get(key)
    if (list) list.push(todo)
    else map.set(key, [todo])
  }
  for (const list of map.values()) {
    list.sort((a, b) => (b.completedAt ?? 0) - (a.completedAt ?? 0))
  }
  return map
}

export function CalendarView({
  sessions,
  todos,
}: {
  sessions: FocusSession[]
  todos: Todo[]
}) {
  const [today] = useState(() => new Date())
  const todayKey = formatDayKey(today)
  const [month, setMonth] = useState(() => startOfMonth(today))
  const [selectedKey, setSelectedKey] = useState(todayKey)
  const [goal] = useState(() => readJSON<Goal | null>('vanta.goal.v2', null))

  const cells = useMemo(() => calendarCells(month), [month])
  const sessionMap = useMemo(() => sessionsByDay(sessions), [sessions])
  const doneMap = useMemo(() => tasksDoneByDay(todos), [todos])

  const goalTarget = goal && typeof goal.targetDate === 'string' ? goal.targetDate : null
  const isCurrentMonth = sameMonth(month, today)

  const monthStats = useMemo(() => {
    const monthKeys = new Set<string>()
    let total = 0
    let active = 0
    let max = 0
    let bestKey = ''
    let bestMs = 0

    for (const cell of cells) {
      if (!cell.inMonth) continue
      monthKeys.add(cell.key)
      const dayMs = (sessionMap.get(cell.key) ?? []).reduce(
        (sum, session) => sum + session.durationMs,
        0,
      )
      total += dayMs
      if (dayMs > 0) active += 1
      if (dayMs > max) max = dayMs
      if (dayMs > bestMs) {
        bestMs = dayMs
        bestKey = cell.key
      }
    }

    let completed = 0
    for (const [key, list] of doneMap) {
      if (monthKeys.has(key)) completed += list.length
    }

    const written = todos.filter((todo) =>
      monthKeys.has(formatDayKey(new Date(todo.createdAt))),
    ).length

    return {
      total,
      active,
      max: Math.max(1, max),
      bestKey,
      bestMs,
      completed,
      written,
    }
  }, [cells, sessionMap, doneMap, todos])

  const selectedDate = parseDateInput(selectedKey)
  const selectedSessions = sessionMap.get(selectedKey) ?? []
  const selectedTasks = doneMap.get(selectedKey) ?? []
  const selectedMs = selectedSessions.reduce((sum, session) => sum + session.durationMs, 0)
  const selectedGoal = Boolean(goalTarget && goalTarget === selectedKey)

  const goToMonth = (next: Date) => {
    setMonth(next)
    setSelectedKey(sameMonth(next, today) ? todayKey : formatDayKey(next))
  }

  return (
    <div className="view">
      <div className="view-head">
        <div>
          <p className="eyebrow">The month · 03</p>
          <h1 className="view-title">
            See the month
            <br />
            take shape.
          </h1>
        </div>
        <div className="view-side">
          <span className="view-date">A record, day by day</span>
          <p className="view-sub">
            Every session leaves a mark here. Look back across the month, then step into a
            day to see the focus it held and the tasks that left your list.
          </p>
        </div>
      </div>

      <div className="calendar-grid">
        <section className="panel calendar-panel" aria-label="Focus calendar">
          <div className="calendar-head">
            <div>
              <p className="micro">Focus record</p>
              <h2 className="calendar-month">{monthTitle(month)}</h2>
            </div>
            <div className="calendar-nav">
              <button
                className="calendar-nav-btn"
                onClick={() => goToMonth(addMonths(month, -1))}
                aria-label="Previous month"
              >
                <IconChevron direction="left" />
              </button>
              <button
                className={`calendar-today-btn${isCurrentMonth ? ' is-current' : ''}`}
                onClick={() => {
                  setMonth(startOfMonth(today))
                  setSelectedKey(todayKey)
                }}
              >
                Today
              </button>
              <button
                className="calendar-nav-btn"
                onClick={() => goToMonth(addMonths(month, 1))}
                aria-label="Next month"
              >
                <IconChevron direction="right" />
              </button>
            </div>
          </div>

          <div className="calendar-weekdays" aria-hidden="true">
            {WEEKDAYS.map((day) => (
              <span key={day}>{day}</span>
            ))}
          </div>

          <div className="calendar-cells">
            {cells.map((cell) => {
              const daySessions = sessionMap.get(cell.key) ?? []
              const dayMs = daySessions.reduce(
                (sum, session) => sum + session.durationMs,
                0,
              )
              const dayTasks = doneMap.get(cell.key) ?? []
              const load = dayMs > 0 ? Math.max(6, Math.round((dayMs / monthStats.max) * 100)) : 0
              const selected = cell.key === selectedKey
              const isToday = cell.key === todayKey
              const isGoalDate = Boolean(goalTarget && goalTarget === cell.key)

              return (
                <button
                  key={cell.key}
                  type="button"
                  className={`calendar-cell${cell.inMonth ? '' : ' is-outside'}${
                    selected ? ' is-selected' : ''
                  }${isToday ? ' is-today' : ''}${dayMs > 0 ? ' has-focus' : ''}`}
                  onClick={() => {
                    if (!cell.inMonth) setMonth(startOfMonth(cell.date))
                    setSelectedKey(cell.key)
                  }}
                  aria-pressed={selected}
                  aria-label={`${longDate(cell.date)}. ${
                    dayMs > 0 ? `${formatDuration(dayMs)} focused.` : 'No focus logged.'
                  }${dayTasks.length ? ` ${dayTasks.length} tasks checked off.` : ''}${
                    isGoalDate ? ' Goal target date.' : ''
                  }`}
                >
                  {load > 0 ? (
                    <span
                      className="calendar-cell-fill"
                      style={{ height: `${load}%` }}
                      aria-hidden="true"
                    />
                  ) : null}

                  <span className="calendar-cell-top">
                    <span className="calendar-day-number">{cell.date.getDate()}</span>
                    {isGoalDate ? (
                      <span className="calendar-goal-dot" aria-hidden="true" />
                    ) : null}
                  </span>

                  <span className="calendar-cell-bottom">
                    {dayMs > 0 ? (
                      <span className="calendar-cell-load">{formatDuration(dayMs)}</span>
                    ) : null}
                    {dayTasks.length ? (
                      <span className="calendar-cell-dots" aria-hidden="true">
                        {dayTasks.slice(0, 3).map((todo) => (
                          <i key={todo.id} />
                        ))}
                      </span>
                    ) : null}
                  </span>
                </button>
              )
            })}
          </div>

          <div className="calendar-legend">
            <span>
              <i className="calendar-legend-fill" />
              Focus time
            </span>
            <span>
              <i className="calendar-legend-dot" />
              Task checked off
            </span>
            {goalTarget ? (
              <span>
                <i className="calendar-legend-target" />
                Goal date
              </span>
            ) : null}
          </div>

          <div className="calendar-foot">
            <span>
              <b>{formatDuration(monthStats.total)}</b> focused
            </span>
            <span>
              <b>{monthStats.active}</b> active days
            </span>
            <span>
              <b>{monthStats.completed}</b> checked off
            </span>
            <span>
              <b>{monthStats.written}</b> written down
            </span>
            {monthStats.bestMs > 0 ? (
              <span>
                best day <b>{shortDate(parseDateInput(monthStats.bestKey))}</b>
              </span>
            ) : null}
          </div>
        </section>

        <aside className="panel calendar-detail" aria-label="Selected day">
          <div className="calendar-detail-head">
            <p className="micro">{selectedKey === todayKey ? 'Today' : 'Selected day'}</p>
            <h2 className="calendar-detail-date">{longDate(selectedDate)}</h2>
            <div className="calendar-day-total">
              <b>{formatDuration(selectedMs)}</b>
              <span>
                {selectedSessions.length === 0
                  ? 'no focus logged'
                  : `${selectedSessions.length} ${
                      selectedSessions.length === 1 ? 'session' : 'sessions'
                    }`}
              </span>
            </div>
          </div>

          {selectedGoal && goal ? (
            <div className="calendar-goal">
              <span className="calendar-goal-icon">
                <IconTarget size={14} />
              </span>
              <div>
                <p className="micro">Goal target</p>
                <p>{goal.title}</p>
              </div>
            </div>
          ) : null}

          <div className="calendar-section">
            <div className="calendar-section-head">
              <p className="micro">Sessions</p>
              <span>{selectedSessions.length}</span>
            </div>
            {selectedSessions.length ? (
              <ul className="calendar-sessions">
                {selectedSessions.map((session) => (
                  <li className="calendar-session" key={session.id}>
                    <span className="calendar-session-time">
                      {formatHourMinute(new Date(session.startedAt))}
                    </span>
                    <span className="calendar-session-body">
                      <b>{session.task}</b>
                      <i>
                        {session.mode === 'flow'
                          ? 'flow block'
                          : session.mode === 'pomodoro'
                            ? 'pomodoro'
                            : 'timer'}
                      </i>
                    </span>
                    <span className="calendar-session-dur">
                      {formatDuration(session.durationMs)}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="calendar-empty">
                <IconCalendar size={13} />
                No focus logged on this day.
              </p>
            )}
          </div>

          <div className="calendar-section">
            <div className="calendar-section-head">
              <p className="micro">Checked off</p>
              <span>{selectedTasks.length}</span>
            </div>
            {selectedTasks.length ? (
              <ul className="calendar-tasks">
                {selectedTasks.map((todo) => (
                  <li key={todo.id}>
                    <span className="calendar-task-check">
                      <IconCheck size={9} />
                    </span>
                    <span>{todo.title}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="calendar-empty">
                <IconCheck size={13} />
                Nothing left the list on this day.
              </p>
            )}
          </div>
        </aside>
      </div>
    </div>
  )
}
