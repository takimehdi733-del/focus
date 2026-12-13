import { useRef, useState } from 'react'
import type {
  CSSProperties,
  Dispatch,
  FormEvent,
  KeyboardEvent,
  SetStateAction,
} from 'react'
import type { Todo, View } from '../types'
import { useSession } from '../session/SessionProvider'
import { shortDate } from '../lib/format'
import {
  createTodo,
  nextTodo,
  sortTodos,
  todoStats,
} from '../lib/todos'
import { IconCheck, IconClose, IconPencil, IconPlus, IconTarget } from './Icons'

type Filter = 'all' | 'open' | 'done'

const FILTERS: Array<{ id: Filter; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'open', label: 'Open' },
  { id: 'done', label: 'Done' },
]

const RING_RADIUS = 50
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS

const isSameDay = (a: Date, b: Date) =>
  a.getFullYear() === b.getFullYear() &&
  a.getMonth() === b.getMonth() &&
  a.getDate() === b.getDate()

function dayLabel(timestamp: number): string {
  const date = new Date(timestamp)
  const today = new Date()
  const yesterday = new Date(today)
  yesterday.setDate(today.getDate() - 1)

  if (isSameDay(date, today)) return 'today'
  if (isSameDay(date, yesterday)) return 'yesterday'
  return shortDate(date)
}

export function TasksView({
  todos,
  onChange,
  onNavigate,
}: {
  todos: Todo[]
  onChange: Dispatch<SetStateAction<Todo[]>>
  onNavigate: (view: View) => void
}) {
  const { setTask } = useSession()
  const [draft, setDraft] = useState('')
  const [filter, setFilter] = useState<Filter>('all')
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editDraft, setEditDraft] = useState('')
  const cancelEditRef = useRef(false)
  const composerRef = useRef<HTMLInputElement>(null)

  const ordered = sortTodos(todos)
  const stats = todoStats(todos)
  const next = nextTodo(todos)
  const visible =
    filter === 'open'
      ? ordered.filter((todo) => !todo.done)
      : filter === 'done'
        ? ordered.filter((todo) => todo.done)
        : ordered

  const counts: Record<Filter, number> = {
    all: stats.total,
    open: stats.open,
    done: stats.done,
  }

  const addTodo = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const todo = createTodo(draft)
    if (!todo) return
    onChange((prev) => [todo, ...prev])
    setDraft('')
  }

  const toggleTodo = (id: string) => {
    onChange((prev) =>
      prev.map((todo) => {
        if (todo.id !== id) return todo
        const done = !todo.done
        return { ...todo, done, completedAt: done ? Date.now() : null }
      }),
    )
  }

  const removeTodo = (id: string) => {
    onChange((prev) => prev.filter((todo) => todo.id !== id))
  }

  const startEdit = (todo: Todo) => {
    setEditingId(todo.id)
    setEditDraft(todo.title)
    cancelEditRef.current = false
  }

  const commitEdit = (id: string) => {
    if (cancelEditRef.current) {
      cancelEditRef.current = false
      setEditingId(null)
      return
    }
    const clean = editDraft.trim().replace(/\s+/g, ' ').slice(0, 140)
    if (clean) {
      onChange((prev) =>
        prev.map((todo) => (todo.id === id ? { ...todo, title: clean } : todo)),
      )
    }
    setEditingId(null)
  }

  const onEditKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Escape') {
      cancelEditRef.current = true
      event.currentTarget.blur()
    }
  }

  const clearCompleted = () => {
    if (!stats.done) return
    onChange((prev) => prev.filter((todo) => !todo.done))
  }

  const focusTask = (todo: Todo) => {
    setTask(todo.title)
    onNavigate('focus')
  }

  const emptyCopy =
    stats.total === 0
      ? 'Nothing here yet. Write the first small thing.'
      : filter === 'open'
        ? 'Nothing left open. The list is quiet.'
        : filter === 'done'
          ? 'Nothing checked off yet. Start with one line.'
          : 'No tasks in this view.'

  return (
    <div className="view">
      <div className="view-head">
        <div>
          <p className="eyebrow">The short list · 02</p>
          <h1 className="view-title">
            Keep it small.
            <br />
            Clear it out.
          </h1>
        </div>
        <div className="view-side">
          <span className="view-date">A list, kept close</span>
          <p className="view-sub">
            Write down what is still asking for you. Check things off as they leave your
            head, or send one task to the focus room and give it a candle.
          </p>
        </div>
      </div>

      <div className="todo-grid">
        <section className="panel todo-panel" aria-labelledby="todo-heading">
          <div className="todo-panel-head">
            <div>
              <p className="micro">The list</p>
              <h2 className="panel-title" id="todo-heading">
                What is still open?
              </h2>
            </div>
            <div className="todo-filters" role="group" aria-label="Filter tasks">
              {FILTERS.map((item) => (
                <button
                  key={item.id}
                  className={`todo-filter${filter === item.id ? ' is-active' : ''}`}
                  onClick={() => setFilter(item.id)}
                  aria-pressed={filter === item.id}
                >
                  {item.label}
                  <span>{counts[item.id]}</span>
                </button>
              ))}
            </div>
          </div>

          <form className="todo-composer" onSubmit={addTodo}>
            <span className="todo-composer-plus" aria-hidden="true">
              <IconPlus size={13} />
            </span>
            <input
              ref={composerRef}
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              placeholder="Add a task and press Enter"
              aria-label="New task"
              maxLength={140}
              autoComplete="off"
            />
            <button
              className="todo-composer-btn"
              type="submit"
              disabled={!draft.trim()}
            >
              Add
            </button>
          </form>

          {visible.length ? (
            <ul className="todo-list">
              {visible.map((todo, index) => (
                <li
                  className={`todo-row${todo.done ? ' is-done' : ''}${
                    editingId === todo.id ? ' is-editing' : ''
                  }`}
                  key={todo.id}
                  style={{ '--todo-index': index } as CSSProperties}
                >
                  <button
                    className="todo-check"
                    role="checkbox"
                    aria-checked={todo.done}
                    aria-label={
                      todo.done ? `Mark "${todo.title}" as open` : `Complete "${todo.title}"`
                    }
                    onClick={() => toggleTodo(todo.id)}
                  >
                    {todo.done ? <IconCheck size={10} /> : null}
                  </button>

                  <div
                    className="todo-body"
                    onDoubleClick={() => startEdit(todo)}
                    title={editingId === todo.id ? undefined : 'Double-click to edit'}
                  >
                    {editingId === todo.id ? (
                      <form
                        className="todo-edit-form"
                        onSubmit={(event) => {
                          event.preventDefault()
                          commitEdit(todo.id)
                        }}
                      >
                        <input
                          className="todo-edit-input"
                          value={editDraft}
                          onChange={(event) => setEditDraft(event.target.value)}
                          onBlur={() => commitEdit(todo.id)}
                          onKeyDown={onEditKeyDown}
                          aria-label="Edit task"
                          maxLength={140}
                          autoFocus
                        />
                      </form>
                    ) : (
                      <>
                        <span className="todo-title">{todo.title}</span>
                        <span className="todo-meta">
                          {todo.done
                            ? `Done ${dayLabel(todo.completedAt ?? todo.createdAt)}`
                            : `Added ${dayLabel(todo.createdAt)}`}
                        </span>
                      </>
                    )}
                  </div>

                  <div className="todo-actions">
                    {!todo.done ? (
                      <button
                        className="todo-action is-focus"
                        onClick={() => focusTask(todo)}
                        aria-label={`Focus on "${todo.title}"`}
                        title="Send to the focus room"
                      >
                        <IconTarget size={13} />
                      </button>
                    ) : null}
                    <button
                      className="todo-action"
                      onClick={() => startEdit(todo)}
                      aria-label={`Edit "${todo.title}"`}
                      title="Edit"
                    >
                      <IconPencil size={12} />
                    </button>
                    <button
                      className="todo-action is-delete"
                      onClick={() => removeTodo(todo.id)}
                      aria-label={`Delete "${todo.title}"`}
                      title="Delete"
                    >
                      <IconClose size={11} />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <div className="todo-empty">
              <span className="todo-empty-mark">
                <IconCheck size={17} />
              </span>
              <p>{emptyCopy}</p>
              {stats.total === 0 ? (
                <button
                  className="text-btn is-quiet"
                  onClick={() => composerRef.current?.focus()}
                >
                  Write the first task
                </button>
              ) : null}
            </div>
          )}

          <div className="todo-panel-foot">
            <span>
              {stats.total === 0
                ? 'A clean page.'
                : stats.open === 0
                  ? 'Every line is clear.'
                  : `${stats.open} ${stats.open === 1 ? 'task' : 'tasks'} still open`}
            </span>
            <span className="todo-foot-note">No account · kept on this device</span>
          </div>
        </section>

        <aside className="panel todo-summary" aria-label="Task summary">
          <div className="todo-summary-head">
            <div>
              <p className="micro">Progress</p>
              <h2 className="panel-title">The shape of the list.</h2>
            </div>
            <span className="tag">{stats.open} open</span>
          </div>

          <div className="todo-ring-wrap">
            <svg className="todo-ring" viewBox="0 0 120 120" aria-hidden="true">
              <circle className="todo-ring-track" cx="60" cy="60" r={RING_RADIUS} />
              <circle
                className="todo-ring-value"
                cx="60"
                cy="60"
                r={RING_RADIUS}
                strokeDasharray={RING_CIRCUMFERENCE}
                strokeDashoffset={RING_CIRCUMFERENCE * (1 - stats.pct / 100)}
              />
            </svg>
            <div className="todo-ring-center">
              <b>{stats.pct}%</b>
              <span>
                {stats.total ? `${stats.done} / ${stats.total} done` : 'no tasks yet'}
              </span>
            </div>
          </div>

          <div className="todo-stats">
            <span>
              <b>{stats.open}</b>
              <i>Open</i>
            </span>
            <span>
              <b>{stats.done}</b>
              <i>Done</i>
            </span>
            <span>
              <b>{stats.total}</b>
              <i>Total</i>
            </span>
          </div>

          <div className="todo-next">
            <p className="micro">Next up</p>
            {next ? (
              <>
                <p className="todo-next-title">{next.title}</p>
                <button className="todo-next-btn" onClick={() => focusTask(next)}>
                  <IconTarget size={13} />
                  Give it a candle
                </button>
              </>
            ) : (
              <>
                <p className="todo-next-title is-clear">The list is clear.</p>
                <p className="todo-next-copy">
                  Leave it empty for a while. The next thing can wait.
                </p>
              </>
            )}
          </div>

          <div className="todo-summary-actions">
            <button
              className="text-btn is-quiet"
              onClick={clearCompleted}
              disabled={stats.done === 0}
            >
              Clear completed
            </button>
          </div>
        </aside>
      </div>
    </div>
  )
}
