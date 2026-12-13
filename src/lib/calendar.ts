import { formatDayKey, startOfDay, startOfWeek } from './format'

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
]

export const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

export interface CalendarCell {
  date: Date
  key: string
  inMonth: boolean
}

export function startOfMonth(date: Date): Date {
  const start = startOfDay(date)
  start.setDate(1)
  return start
}

export function addMonths(date: Date, delta: number): Date {
  const next = startOfMonth(date)
  next.setMonth(next.getMonth() + delta)
  return next
}

export function sameMonth(a: Date, b: Date): boolean {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth()
}

export function monthTitle(date: Date): string {
  return `${MONTH_NAMES[date.getMonth()]} ${date.getFullYear()}`
}

/**
 * A fixed six-week grid keeps the calendar from jumping between months.
 * Weeks begin on Monday, matching the week grouping used elsewhere.
 */
export function calendarCells(month: Date): CalendarCell[] {
  const first = startOfMonth(month)
  const gridStart = startOfWeek(first)

  return Array.from({ length: 42 }, (_, index) => {
    const date = new Date(gridStart)
    date.setDate(gridStart.getDate() + index)
    return {
      date,
      key: formatDayKey(date),
      inMonth: sameMonth(date, first),
    }
  })
}
