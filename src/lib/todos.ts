import type { Todo } from '../types'
import { uid } from './id'

export const MAX_TODOS = 200
const MAX_TITLE = 140

function cleanTitle(value: string): string {
  return value.trim().replace(/\s+/g, ' ').slice(0, MAX_TITLE)
}

export function createTodo(title: string): Todo | null {
  const clean = cleanTitle(title)
  if (!clean) return null
  return {
    id: uid(),
    title: clean,
    done: false,
    createdAt: Date.now(),
    completedAt: null,
  }
}

/** Keep only usable records, so a damaged or older store cannot break the view. */
export function sanitizeTodos(value: unknown): Todo[] {
  if (!Array.isArray(value)) return []

  const todos: Todo[] = []
  for (const item of value) {
    if (!item || typeof item !== 'object') continue
    const raw = item as Partial<Todo>
    if (typeof raw.title !== 'string') continue
    const title = cleanTitle(raw.title)
    if (!title) continue

    const done = Boolean(raw.done)
    const createdAt =
      typeof raw.createdAt === 'number' && Number.isFinite(raw.createdAt)
        ? raw.createdAt
        : Date.now()
    const completedAt =
      done && typeof raw.completedAt === 'number' && Number.isFinite(raw.completedAt)
        ? raw.completedAt
        : done
          ? createdAt
          : null

    todos.push({
      id: typeof raw.id === 'string' && raw.id ? raw.id : uid(),
      title,
      done,
      createdAt,
      completedAt,
    })
    if (todos.length >= MAX_TODOS) break
  }

  return todos
}

/** Open items keep their writing order; finished items settle to the bottom, newest first. */
export function sortTodos(todos: Todo[]): Todo[] {
  return [...todos].sort((a, b) => {
    if (a.done !== b.done) return a.done ? 1 : -1
    if (a.done && b.done) return (b.completedAt ?? 0) - (a.completedAt ?? 0)
    return a.createdAt - b.createdAt
  })
}

export function todoStats(todos: Todo[]) {
  const done = todos.filter((todo) => todo.done).length
  const total = todos.length
  return {
    done,
    open: total - done,
    total,
    pct: total ? Math.round((done / total) * 100) : 0,
  }
}

export function nextTodo(todos: Todo[]): Todo | null {
  return sortTodos(todos).find((todo) => !todo.done) ?? null
}

/** Check off the open task that matches a completed focus session. */
export function completeMatchingTodo(todos: Todo[], sessionTask: string): Todo[] {
  const needle = cleanTitle(sessionTask).toLowerCase()
  if (!needle) return todos

  const match = todos.find(
    (todo) => !todo.done && cleanTitle(todo.title).toLowerCase() === needle,
  )
  if (!match) return todos

  const completedAt = Date.now()
  return todos.map((todo) =>
    todo.id === match.id ? { ...todo, done: true, completedAt } : todo,
  )
}
