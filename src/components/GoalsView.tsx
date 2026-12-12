import { useState } from 'react'
import type { FormEvent } from 'react'
import type { Goal } from '../types'
import {
  createGoal,
  goalProgress,
  milestoneState,
  targetLabel,
  weeksLeft,
} from '../lib/goals'
import {
  addDays,
  dateInputValue,
  shortDate,
} from '../lib/format'
import { useLocalStorage } from '../hooks/useLocalStorage'
import { IconCheck, IconSpark, IconTarget } from './Icons'

const STORAGE_KEY = 'vanta.goal.v1'

export function GoalsView() {
  const [goal, setGoal] = useLocalStorage<Goal | null>(STORAGE_KEY, null)
  const [title, setTitle] = useState('')
  const [defaultTarget] = useState(() => dateInputValue(addDays(new Date(), 56)))
  const [targetDate, setTargetDate] = useState(defaultTarget)
  const [today] = useState(() => dateInputValue(new Date()))
  const [weeklyHours, setWeeklyHours] = useState('6')

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!title.trim()) return
    const hours = Math.max(1, Math.min(40, Number(weeklyHours) || 6))
    setGoal(createGoal(title, targetDate || defaultTarget, hours))
    setTitle('')
  }

  const toggleTask = (milestoneId: string, taskId: string) => {
    setGoal((prev) => {
      if (!prev) return prev
      return {
        ...prev,
        milestones: prev.milestones.map((milestone) =>
          milestone.id !== milestoneId
            ? milestone
            : {
                ...milestone,
                tasks: milestone.tasks.map((task) =>
                  task.id === taskId ? { ...task, done: !task.done } : task,
                ),
              },
        ),
      }
    })
  }

  const regenerate = () => {
    if (!goal) return
    const ok = window.confirm(
      'Regenerate the map? This clears every completed checkpoint and builds a fresh path.',
    )
    if (!ok) return
    setGoal(createGoal(goal.title, goal.targetDate, goal.weeklyHours))
  }

  const newGoal = () => {
    if (!goal) return
    const ok = window.confirm('Start a new goal? The current map will be replaced.')
    if (!ok) return
    setGoal(null)
  }

  if (!goal) {
    return (
      <div className="view">
        <div className="view-head">
          <div>
            <p className="eyebrow">The long game · 03</p>
            <h1 className="view-title">
              Give the work
              <br />a destination.
            </h1>
          </div>
          <div className="view-side">
            <span className="view-date">One goal, mapped</span>
            <p className="view-sub">
              Name the thing you are working toward. Vanta breaks it into four phases and
              twelve checkpoints, then lets your finished sessions move you along the path.
            </p>
          </div>
        </div>

        <section className="panel goal-form-panel">
          <div className="goal-form-heading">
            <span className="goal-form-icon">
              <IconTarget size={20} />
            </span>
            <div>
              <p className="micro">New goal</p>
              <h2 className="panel-title">What are you working toward?</h2>
            </div>
          </div>

          <form onSubmit={submit} className="goal-form">
            <label className="field">
              <span>Goal</span>
              <input
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                placeholder="e.g. Pass CFA Level I, write the thesis, learn Japanese"
                maxLength={90}
                autoFocus
                required
              />
            </label>

            <div className="field-row">
              <label className="field">
                <span>Target date</span>
                <input
                  type="date"
                  value={targetDate}
                  min={today}
                  onChange={(event) => setTargetDate(event.target.value)}
                />
              </label>
              <label className="field">
                <span>Hours per week</span>
                <input
                  type="number"
                  min={1}
                  max={40}
                  value={weeklyHours}
                  onChange={(event) => setWeeklyHours(event.target.value)}
                />
              </label>
            </div>

            <div className="goal-form-actions">
              <button className="btn btn-primary" type="submit">
                <IconSpark />
                Generate the map
              </button>
              <span className="form-note">4 phases · 12 checkpoints · kept on this device</span>
            </div>
          </form>

          <div className="goal-form-note">
            <span className="micro">How it works</span>
            <p>
              The map is a directional template, built locally. Finish a checkpoint, watch the
              path light up. If the destination changes, regenerate it in one click.
            </p>
          </div>
        </section>
      </div>
    )
  }

  const progress = goalProgress(goal)
  const complete = progress.pct === 100
  const remainingWeeks = weeksLeft(goal)

  return (
    <div className="view">
      <div className="view-head">
        <div>
          <p className="eyebrow">The long game · 03</p>
          <h1 className="view-title">
            One goal,
            <br />
            mapped.
          </h1>
        </div>
        <div className="view-side">
          <span className="view-date">Auto-generated path</span>
          <p className="view-sub">
            Four phases, twelve checkpoints. Each finished task moves the light one step closer
            to the end of the line.
          </p>
        </div>
      </div>

      <section className="panel goal-summary">
        <div className="goal-summary-main">
          <div className="goal-summary-top">
            <span className="tag">
              <IconSpark size={11} />
              Auto-generated map
            </span>
            <div className="goal-actions">
              <button className="text-btn is-quiet" onClick={regenerate}>
                Regenerate
              </button>
              <button className="text-btn is-quiet" onClick={newGoal}>
                New goal
              </button>
            </div>
          </div>

          <h1 className="goal-title">{goal.title}</h1>

          <div className="goal-meta">
            <span>
              <i>Target</i>
              <b>{targetLabel(goal)}</b>
            </span>
            <span>
              <i>Time left</i>
              <b>{remainingWeeks === 0 ? 'now' : `${remainingWeeks} wk`}</b>
            </span>
            <span>
              <i>Commitment</i>
              <b>{goal.weeklyHours} h / wk</b>
            </span>
            <span>
              <i>Started</i>
              <b>{shortDate(new Date(goal.createdAt))}</b>
            </span>
          </div>

          <div className="goal-progress-track" aria-hidden="true">
            <span style={{ width: `${progress.pct}%` }} />
          </div>
          <p className="goal-progress-copy">
            {progress.done} of {progress.total} checkpoints complete
            <span>·</span>
            {complete
              ? 'the line is lit end to end'
              : `${progress.total - progress.done} checkpoints to go`}
          </p>
        </div>

        <div className="goal-percentage">
          <span className="big-figure">{progress.pct}%</span>
          <span className="micro">{complete ? 'complete' : 'in motion'}</span>
        </div>
      </section>

      <section className="panel goal-map-panel">
        <div className="panel-head">
          <div>
            <p className="micro">The path</p>
            <h2 className="panel-title">Foundation, build, practice, finish.</h2>
          </div>
          <span className="map-hint">
            <i />
            Finish a phase to unlock the next
          </span>
        </div>

        <div className="map-list">
          {goal.milestones.map((milestone, index) => {
            const state = milestoneState(goal, index)
            const total = milestone.tasks.length
            const done = milestone.tasks.filter((task) => task.done).length
            const pct = total ? Math.round((done / total) * 100) : 0

            return (
              <div className={`milestone is-${state}`} key={milestone.id}>
                <div className="map-rail">
                  <span className="map-node">
                    {state === 'done' ? <IconCheck size={12} /> : String(index + 1).padStart(2, '0')}
                  </span>
                </div>

                <div className="milestone-card">
                  <div className="milestone-head">
                    <span className="micro">
                      {milestone.phase}
                      <i> / </i>
                      {milestone.weeks}
                    </span>
                    <span className="milestone-state">
                      {state === 'done' ? 'complete' : state === 'active' ? 'in motion' : 'later'}
                    </span>
                  </div>

                  <h3>{milestone.title}</h3>

                  <div className="task-list">
                    {milestone.tasks.map((task) => (
                      <button
                        key={task.id}
                        className={`task-row${task.done ? ' is-done' : ''}`}
                        onClick={() => toggleTask(milestone.id, task.id)}
                        aria-pressed={task.done}
                        disabled={state === 'locked'}
                      >
                        <span className="task-box">
                          {task.done ? <IconCheck size={9} /> : null}
                        </span>
                        <span className="task-title">{task.title}</span>
                      </button>
                    ))}
                  </div>

                  <div className="milestone-foot">
                    <span>
                      {done}/{total} checkpoints
                    </span>
                    <div className="mini-track" aria-hidden="true">
                      <i style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                </div>
              </div>
            )
          })}
        </div>

        {complete ? (
          <div className="goal-complete">
            <IconSpark size={16} />
            <div>
              <p className="micro">Goal complete</p>
              <p>You lit the whole line. Take a breath, then set the next one.</p>
            </div>
            <button className="btn btn-primary small" onClick={newGoal}>
              Set a new goal
            </button>
          </div>
        ) : (
          <div className="map-footer">
            <span className="micro">Next checkpoint</span>
            <p>
              {goal.milestones
                .flatMap((milestone) => milestone.tasks)
                .find((task) => !task.done)?.title ?? 'All checkpoints complete.'}
            </p>
          </div>
        )}
      </section>
    </div>
  )
}
