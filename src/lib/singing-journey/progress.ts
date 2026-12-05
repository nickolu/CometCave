/**
 * Singing Journey progress, kept in this browser.
 *
 * There is no account and no server: ticks and practice days live in
 * localStorage. That data can be edited by anyone with dev tools, or left
 * behind by an older version of the course, so it is parsed defensively —
 * item ids the course no longer defines are dropped, dates must be real and
 * plausible, and the log is capped.
 *
 * `completed` stores only the ticks. Unchecking deletes the key rather than
 * writing `false`.
 */
import { ITEM_IDS } from './curriculum'

export const STORAGE_KEY = 'singing-journey-progress-v1'

/** Two years of daily practice — far past the sixteen-week course. */
const MAX_LOG_DAYS = 730
/** Guards against a clock-skewed device logging a day that hasn't happened. */
const FUTURE_GRACE_DAYS = 2
/** Generous sanity floor: anything older is not a real entry. */
const EARLIEST_LOG_DAY = '2020-01-01'

export interface Progress {
  /** Item id → true. Only ticked items are present. */
  completed: Record<string, true>
  /** Practice days as local `YYYY-MM-DD`, unique and ascending. */
  log: string[]
  /** Epoch millis of the last change. */
  updatedAt: number
}

export function emptyProgress(): Progress {
  return { completed: {}, log: [], updatedAt: 0 }
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** `YYYY-MM-DD` that round-trips — rejects '2026-02-31' as well as '2026-2-1'. */
function isRealDay(day: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return false
  const parsed = new Date(`${day}T00:00:00Z`)
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === day
}

function latestAcceptableDay(now: Date): string {
  const limit = new Date(now)
  limit.setUTCDate(limit.getUTCDate() + FUTURE_GRACE_DAYS)
  return limit.toISOString().slice(0, 10)
}

/** Turns whatever was in storage into valid progress; never throws. */
export function parseProgress(raw: string | null, now: Date = new Date()): Progress {
  if (!raw) return emptyProgress()
  let data: unknown
  try {
    data = JSON.parse(raw)
  } catch {
    return emptyProgress()
  }
  if (!isPlainObject(data)) return emptyProgress()

  const completed: Record<string, true> = {}
  if (isPlainObject(data.completed)) {
    for (const [id, done] of Object.entries(data.completed)) {
      if (done === true && ITEM_IDS.has(id)) completed[id] = true
    }
  }

  const latest = latestAcceptableDay(now)
  const days = Array.isArray(data.log) ? data.log : []
  const log = Array.from(
    new Set(
      days.filter(
        (day): day is string =>
          typeof day === 'string' && isRealDay(day) && day >= EARLIEST_LOG_DAY && day <= latest
      )
    )
  )
    .sort()
    .slice(-MAX_LOG_DAYS)

  const updatedAt =
    typeof data.updatedAt === 'number' && Number.isFinite(data.updatedAt) ? data.updatedAt : 0
  return { completed, log, updatedAt }
}

export function loadProgress(): Progress {
  if (typeof window === 'undefined') return emptyProgress()
  try {
    return parseProgress(window.localStorage.getItem(STORAGE_KEY))
  } catch {
    return emptyProgress()
  }
}

/** Saves progress; returns false where storage is unavailable (private mode, full quota). */
export function saveProgress(p: Progress): boolean {
  if (typeof window === 'undefined') return false
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(p))
    return true
  } catch {
    return false
  }
}
