import { useState } from 'react'
import type { FocusSession } from '../types'
import {
  allSessionsSorted,
  bucketWeeks,
  currentStreak,
  flowComparison,
  historyHeatmap,
  longestFlow,
  weekTotal,
} from '../lib/stats'
import {
  formatDayKey,
  formatDuration,
  formatHourMinute,
  shortDate,
} from '../lib/format'
import { IconArrow } from './Icons'

type Metric = 'avg' | 'total'

function Chart({
  weeks,
  metric,
}: {
  weeks: ReturnType<typeof bucketWeeks>
  metric: Metric
}) {
  const width = 760
  const height = 280
  const pad = { left: 44, right: 14, top: 26, bottom: 38 }
  const plotW = width - pad.left - pad.right
  const plotH = height - pad.top - pad.bottom
  const values = weeks.map((week) =>
    metric === 'avg' ? week.flowAvgMs / 60_000 : week.totalMs / 60_000,
  )
  const rawMax = Math.max(0, ...values)
  const avgScales = [8, 12, 16, 20, 24, 32, 40, 48, 60, 80, 100, 120, 160, 200, 240, 320, 400, 480]
  const scaleMax =
    metric === 'avg'
      ? (avgScales.find((scale) => scale >= Math.max(8, rawMax * 1.15)) ??
        Math.ceil((rawMax * 1.15) / 120) * 120)
      : Math.max(120, Math.ceil((rawMax * 1.15) / 60) * 60)
  const group = plotW / weeks.length
  const barWidth = Math.min(42, group * 0.46)
  const empty = rawMax <= 0

  const labelFor = (value: number) => {
    if (value <= 0) return '0'
    if (value < 1) return `${Math.round(value * 60)}s`
    if (metric === 'avg') return `${Math.round(value)}m`
    return value >= 60 ? `${(value / 60).toFixed(1)}h` : `${Math.round(value)}m`
  }

  return (
    <div className="chart-wrap">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="chart-svg"
        role="img"
        aria-label={
          metric === 'avg'
            ? 'Average uninterrupted flow block per week'
            : 'Total focus time per week'
        }
      >
        {[0, 1, 2, 3, 4].map((tick) => {
          const value = (scaleMax / 4) * tick
          const y = pad.top + plotH - (tick / 4) * plotH
          return (
            <g key={tick}>
              <line
                x1={pad.left}
                x2={width - pad.right}
                y1={y}
                y2={y}
                stroke="rgba(255,255,255,0.07)"
                strokeDasharray={tick === 0 ? undefined : '2 6'}
              />
              <text
                x={pad.left - 10}
                y={y + 3}
                textAnchor="end"
                className="chart-axis-label"
              >
                {labelFor(value)}
              </text>
            </g>
          )
        })}

        {weeks.map((week, index) => {
          const value = values[index]
          const x = pad.left + group * index + (group - barWidth) / 2
          const barHeight = Math.max(0, (value / scaleMax) * plotH)
          const y = pad.top + plotH - barHeight
          const isCurrent = index === weeks.length - 1
          return (
            <g key={week.start.getTime()}>
              <rect
                x={x}
                y={y}
                width={barWidth}
                height={barHeight}
                rx={2}
                className={`chart-bar${isCurrent ? ' is-current' : ''}${
                  value > 0 ? ' has-value' : ''
                }`}
              />
              {value > 0 ? (
                <text
                  x={x + barWidth / 2}
                  y={y - 8}
                  textAnchor="middle"
                  className={`chart-value${isCurrent ? ' is-current' : ''}`}
                >
                  {labelFor(value)}
                </text>
              ) : null}
              <text
                x={x + barWidth / 2}
                y={height - 14}
                textAnchor="middle"
                className={`chart-week-label${isCurrent ? ' is-current' : ''}`}
              >
                {isCurrent ? 'NOW' : shortDate(week.start)}
              </text>
            </g>
          )
        })}
      </svg>

      {empty ? (
        <div className="chart-empty">
          <span className="micro">No data yet</span>
          <p>
            {metric === 'avg'
              ? 'Finish a flow block to draw your first line in the sand.'
              : 'Your focus time will appear here after your first session.'}
          </p>
        </div>
      ) : null}
    </div>
  )
}

export function InsightsView({
  sessions,
  onDemo,
  onClear,
  onGoFocus,
}: {
  sessions: FocusSession[]
  onDemo: () => void
  onClear: () => void
  onGoFocus: () => void
}) {
  const [metric, setMetric] = useState<Metric>('avg')
  const [now] = useState(() => new Date())
  const weeks = bucketWeeks(sessions, 8, now)
  const comparison = flowComparison(sessions, now)
  const streak = currentStreak(sessions, now)
  const heat = historyHeatmap(sessions, now)
  const best = longestFlow(sessions)
  const recent = allSessionsSorted(sessions).slice(0, 14)
  const thisWeek = weeks[weeks.length - 1]
  const weekMs = weekTotal(sessions, now)
  const todayKey = formatDayKey(now)

  const delta = comparison.deltaPct
  const deltaCopy =
    delta === null
      ? 'no previous flow week'
      : delta === 0
        ? 'level with last week'
        : `${Math.abs(delta)}% ${delta > 0 ? 'longer' : 'shorter'} than last week`

  return (
    <div className="view">
      <div className="view-head">
        <div>
          <p className="eyebrow">Patterns · 02</p>
          <h1 className="view-title">
            See the shape
            <br />
            of your work.
          </h1>
        </div>
        <div className="view-side">
          <span className="view-date">Eight weeks, no noise</span>
          <p className="view-sub">
            Only what actually happened: how long you stayed, how often you returned, and
            whether your flow blocks are getting longer.
          </p>
        </div>
      </div>

      <div className="stat-grid">
        <div className="stat-card">
          <span className="micro">This week</span>
          <b className="stat-value">{formatDuration(weekMs)}</b>
          <span className="stat-foot">{thisWeek?.count ?? 0} logged sessions</span>
        </div>
        <div className="stat-card is-highlight">
          <span className="micro">Avg flow block</span>
          <b className="stat-value">
            {comparison.currentAvgMs > 0 ? formatDuration(comparison.currentAvgMs) : '—'}
          </b>
          <span className={`stat-foot${delta !== null && delta < 0 ? ' is-down' : ''}`}>
            {delta !== null ? (
              <>
                <IconArrow direction={delta < 0 ? 'down' : 'up'} size={10} />
                {Math.abs(delta)}% vs last week
              </>
            ) : (
              'no baseline yet'
            )}
          </span>
        </div>
        <div className="stat-card">
          <span className="micro">Longest block</span>
          <b className="stat-value">{best > 0 ? formatDuration(best) : '—'}</b>
          <span className="stat-foot">personal best</span>
        </div>
        <div className="stat-card">
          <span className="micro">Streak</span>
          <b className="stat-value">{streak > 0 ? `${streak} ${streak === 1 ? 'day' : 'days'}` : '—'}</b>
          <span className="stat-foot">{streak > 0 ? 'consecutive days' : 'start today'}</span>
        </div>
      </div>

      <div className="insights-grid">
        <section className="panel chart-panel">
          <div className="panel-head">
            <div>
              <p className="micro">Flow over time</p>
              <h2 className="panel-title">
                {metric === 'avg' ? 'How long can you stay?' : 'How much did you give?'}
              </h2>
            </div>
            <div className="segmented compact" role="group" aria-label="Chart metric">
              <button
                className={metric === 'avg' ? 'is-active' : ''}
                onClick={() => setMetric('avg')}
                aria-pressed={metric === 'avg'}
              >
                Avg flow
              </button>
              <button
                className={metric === 'total' ? 'is-active' : ''}
                onClick={() => setMetric('total')}
                aria-pressed={metric === 'total'}
              >
                Total
              </button>
            </div>
          </div>

          <p className="chart-caption">
            {metric === 'avg'
              ? 'Average length of one uninterrupted flow block, week by week.'
              : 'Total logged focus time each week, timer and flow together.'}
          </p>

          <Chart weeks={weeks} metric={metric} />

          {sessions.length === 0 ? (
            <div className="chart-actions">
              <button className="text-btn" onClick={onDemo}>
                Load a sample week
              </button>
              <span>or</span>
              <button className="text-btn" onClick={onGoFocus}>
                start a real session
              </button>
            </div>
          ) : null}
        </section>

        <section className="panel consistency-panel">
          <div className="panel-head">
            <div>
              <p className="micro">Consistency</p>
              <h2 className="panel-title">Showing up.</h2>
            </div>
            <span className="big-figure">{streak}</span>
          </div>

          <div className="heatmap">
            <div className="heatmap-days" aria-hidden="true">
              {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((day, index) => (
                <span key={`${day}-${index}`}>{day}</span>
              ))}
            </div>
            <div className="heatmap-grid" role="img" aria-label="Focus history heatmap, last eight weeks">
              {heat.map((cell) => (
                <span
                  key={cell.key}
                  className={`heat-cell level-${cell.level}${
                    cell.key === todayKey ? ' is-today' : ''
                  }${cell.future ? ' is-future' : ''}`}
                  title={`${shortDate(cell.date)} · ${formatDuration(cell.ms)}`}
                />
              ))}
            </div>
          </div>

          <div className="heat-legend">
            <span>Less</span>
            <i className="level-0" />
            <i className="level-1" />
            <i className="level-2" />
            <i className="level-3" />
            <i className="level-4" />
            <span>More</span>
          </div>

          <div className="consistency-notes">
            <div>
              <span className="micro">This week</span>
              <p>
                {thisWeek?.count
                  ? `${thisWeek.count} sessions · ${formatDuration(thisWeek.totalMs)}`
                  : 'Nothing logged yet.'}
              </p>
            </div>
            <div>
              <span className="micro">Avg, last 8 weeks</span>
              <p>
                {weeks.some((week) => week.flowAvgMs > 0)
                  ? formatDuration(
                      weeks.filter((week) => week.flowAvgMs > 0).reduce((sum, week) => sum + week.flowAvgMs, 0) /
                        weeks.filter((week) => week.flowAvgMs > 0).length,
                    )
                  : 'No flow blocks yet.'}
              </p>
            </div>
          </div>
          <p className="delta-note">{deltaCopy}</p>
        </section>
      </div>

      <section className="panel log-panel">
        <div className="panel-head">
          <div>
            <p className="micro">Session log</p>
            <h2 className="panel-title">The paper trail.</h2>
          </div>
          {sessions.length > 0 ? (
            <button className="text-btn is-quiet" onClick={onClear}>
              Clear history
            </button>
          ) : null}
        </div>

        {recent.length === 0 ? (
          <div className="empty-state">
            <p>No sessions yet. Your first block will land here.</p>
            <div className="empty-actions">
              <button className="btn btn-primary small" onClick={onGoFocus}>
                Start focusing
              </button>
              <button className="btn btn-ghost small" onClick={onDemo}>
                Load sample data
              </button>
            </div>
          </div>
        ) : (
          <>
            <div className="log-head" aria-hidden="true">
              <span>When</span>
              <span>Mode</span>
              <span>Task</span>
              <span>Length</span>
            </div>
            <div className="log-list" role="list">
              {recent.map((session) => (
                <div className="log-row" key={session.id} role="listitem">
                  <span className="log-date">
                    {shortDate(new Date(session.endedAt))}
                    <i>{formatHourMinute(new Date(session.endedAt))}</i>
                  </span>
                  <span className={`mode-tag is-${session.mode}`}>{session.mode}</span>
                  <span className="log-task">{session.task}</span>
                  <span className="log-duration">{formatDuration(session.durationMs)}</span>
                </div>
              ))}
            </div>
          </>
        )}
      </section>
    </div>
  )
}
