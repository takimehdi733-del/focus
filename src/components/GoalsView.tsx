import { useState } from 'react'
import type { FormEvent } from 'react'
import type { Goal } from '../types'
import {
  createGoal,
  goalProgress,
  migrateLegacyGoal,
  stepState,
  stepWindow,
  targetLabel,
  weeksLeft,
} from '../lib/goals'
import {
  addDays,
  dateInputValue,
  shortDate,
} from '../lib/format'
import { readJSON, useLocalStorage } from '../hooks/useLocalStorage'
import { uid } from '../lib/id'
import { IconCheck, IconSpark, IconTarget } from './Icons'

const GOAL_KEY = 'vanta.goal.v2'
const LEGACY_GOAL_KEY = 'vanta.goal.v1'
const MAX_STEPS = 24

const STEP_PLACEHOLDERS = [
  'e.g. Outline the syllabus and gather the resources',
  'e.g. Finish the first draft',
  'e.g. Get feedback from someone who knows the field',
  'Next step…',
]

interface StepDraft {
  id: string
  value: string
}

const blankStep = (): StepDraft => ({ id: uid(), value: '' })
const blankSteps = (): StepDraft[] => [blankStep(), blankStep(), blankStep()]

function loadInitialGoal(): Goal | null {
  try {
    const raw = window.localStorage.getItem(GOAL_KEY)
    if (raw !== null) {
      const stored = readJSON<Goal | null>(GOAL_KEY, null)
      return stored && Array.isArray(stored.steps) ? stored : null
    }
    return migrateLegacyGoal(readJSON<unknown>(LEGACY_GOAL_KEY, null))
  } catch {
    return null
  }
}

export function GoalsView() {
  const [initialGoal] = useState(loadInitialGoal)
  const [goal, setGoal] = useLocalStorage<Goal | null>(GOAL_KEY, initialGoal)
  const [title, setTitle] = useState('')
  const [defaultTarget] = useState(() => dateInputValue(addDays(new Date(), 56)))
  const [targetDate, setTargetDate] = useState(defaultTarget)
  const [today] = useState(() => dateInputValue(new Date()))
  const [weeklyHours, setWeeklyHours] = useState('6')
  const [drafts, setDrafts] = useState<StepDraft[]>(blankSteps)

  const filledSteps = drafts.filter((draft) => draft.value.trim()).length

  const updateDraft = (id: string, value: string) => {
    setDrafts((prev) => prev.map((draft) => (draft.id === id ? { ...draft, value } : draft)))
  }

  const addDraft = () => {
    setDrafts((prev) => (prev.length >= MAX_STEPS ? prev : [...prev, blankStep()]))
  }

  const removeDraft = (id: string) => {
    setDrafts((prev) => {
      const next = prev.filter((draft) => draft.id !== id)
      return next.length ? next : [blankStep()]
    })
  }

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const stepTitles = drafts.map((draft) => draft.value.trim()).filter(Boolean)
    if (!title.trim() || !stepTitles.length) return
    const hours = Math.max(1, Math.min(40, Number(weeklyHours) || 6))
    setGoal(createGoal(title, stepTitles, targetDate || defaultTarget, hours))
    setTitle('')
    setDrafts(blankSteps())
  }

  const toggleStep = (stepId: string) => {
    setGoal((prev) => {
      if (!prev) return prev
      return {
        ...prev,
        steps: prev.steps.map((step) =>
          step.id === stepId ? { ...step, done: !step.done } : step,
        ),
      }
    })
  }

  const newGoal = () => {
    if (!goal) return
    const ok = window.confirm('Start a new goal? The current roadmap will be replaced.')
    if (!ok) return
    setGoal(null)
  }

  if (!goal) {
    return (
      <div className="view">
        <div className="view-head">
          <div>
            <p className="eyebrow">The long game · 05</p>
            <h1 className="view-title">
              Name the goal.
              <br />Write the route.
            </h1>
          </div>
          <div className="view-side">
            <span className="view-date">Your steps, mapped</span>
            <p className="view-sub">
              Give the work a destination, then write the steps that get you there. Vanta
              turns your list into a roadmap you can tick off one step at a time.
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

            <div className="steps-field">
              <div className="steps-head">
                <span>Steps to get there</span>
                <span className="steps-count">
                  {filledSteps} {filledSteps === 1 ? 'step' : 'steps'}
                </span>
              </div>

              <div className="step-inputs">
                {drafts.map((draft, index) => (
                  <div className="step-input-row" key={draft.id}>
                    <span className="step-input-index">
                      {String(index + 1).padStart(2, '0')}
                    </span>
                    <input
                      value={draft.value}
                      onChange={(event) => updateDraft(draft.id, event.target.value)}
                      placeholder={STEP_PLACEHOLDERS[index] ?? 'Next step…'}
                      maxLength={140}
                      aria-label={`Step ${index + 1}`}
                    />
                    <button
                      type="button"
                      className="step-remove"
                      onClick={() => removeDraft(draft.id)}
                      aria-label={`Remove step ${index + 1}`}
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>

              <div className="steps-foot">
                <button
                  type="button"
                  className="add-step"
                  onClick={addDraft}
                  disabled={drafts.length >= MAX_STEPS}
                >
                  <span>+</span> Add step
                </button>
                <span className="steps-limit">
                  {drafts.length} / {MAX_STEPS}
                </span>
              </div>
            </div>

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
              <button
                className="btn btn-primary"
                type="submit"
                disabled={!title.trim() || filledSteps === 0}
              >
                <IconSpark />
                Build the roadmap
              </button>
              <span className="form-note">
                {filledSteps === 0
                  ? 'Add at least one step'
                  : `${filledSteps} ${filledSteps === 1 ? 'step' : 'steps'} · kept on this device`}
              </span>
            </div>
          </form>

          <div className="goal-form-note">
            <span className="micro">How it works</span>
            <p>
              The goal is the title. The steps are the plan. Each one becomes a checkpoint on
              a single roadmap, spaced across your target date. Tick them off as you finish;
              progress is saved locally.
            </p>
          </div>
        </section>
      </div>
    )
  }

  const progress = goalProgress(goal)
  const complete = progress.pct === 100
  const remainingWeeks = weeksLeft(goal)
  const nextStep = goal.steps.find((step) => !step.done)

  return (
    <div className="view">
      <div className="view-head">
        <div>
          <p className="eyebrow">The long game · 05</p>
          <h1 className="view-title">
            One goal,
            <br />
            one route.
          </h1>
        </div>
        <div className="view-side">
          <span className="view-date">Your roadmap</span>
          <p className="view-sub">
            Every step you wrote, in order. Tick one off and the line moves closer to the
            finish.
          </p>
        </div>
      </div>

      <section className="panel goal-summary">
        <div className="goal-summary-main">
          <div className="goal-summary-top">
            <span className="tag">
              <IconSpark size={11} />
              Your roadmap
            </span>
            <div className="goal-actions">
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
            {progress.done} of {progress.total} steps complete
            <span>·</span>
            {complete ? 'the route is complete' : `${progress.total - progress.done} steps to go`}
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
            <p className="micro">The roadmap</p>
            <h2 className="panel-title">Your steps, in order.</h2>
          </div>
          <span className="map-hint">
            <i />
            Tick off each step as you finish it
          </span>
        </div>

        <div className="roadmap">
          {goal.steps.map((step, index) => {
            const state = stepState(goal, index)

            return (
              <div className={`roadmap-step is-${state}`} key={step.id}>
                <div className="roadmap-rail">
                  <span className="roadmap-node">
                    {step.done ? <IconCheck size={12} /> : String(index + 1).padStart(2, '0')}
                  </span>
                </div>

                <div className="roadmap-card">
                  <div className="roadmap-head">
                    <span className="micro">
                      STEP {String(index + 1).padStart(2, '0')}
                      <i> / </i>
                      {stepWindow(goal, index)}
                    </span>
                    <span className="roadmap-state">
                      {state === 'done' ? 'complete' : state === 'active' ? 'in motion' : 'ahead'}
                    </span>
                  </div>

                  <h3>{step.title}</h3>

                  <div className="roadmap-foot">
                    <button
                      className="roadmap-check"
                      onClick={() => toggleStep(step.id)}
                      aria-pressed={step.done}
                    >
                      <span className="task-box">
                        {step.done ? <IconCheck size={9} /> : null}
                      </span>
                      <span>{step.done ? 'Completed' : 'Mark complete'}</span>
                    </button>
                    <span className="roadmap-index">
                      {index + 1} / {goal.steps.length}
                    </span>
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
              <p>You walked the whole route. Take a breath, then set the next one.</p>
            </div>
            <button className="btn btn-primary small" onClick={newGoal}>
              Set a new goal
            </button>
          </div>
        ) : (
          <div className="map-footer">
            <span className="micro">Next step</span>
            <p>{nextStep?.title ?? 'All steps complete.'}</p>
          </div>
        )}
      </section>
    </div>
  )
}
