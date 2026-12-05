'use client'

import { useCallback, useEffect, useRef, useState } from 'react'

import {
  type Progress,
  STORAGE_KEY,
  emptyProgress,
  loadProgress,
  saveProgress,
} from '@/lib/singing-journey/progress'

/**
 * A calendar day in the device's own timezone.
 *
 * `toISOString().slice(0, 10)` would be tempting and wrong: it is UTC, so an
 * evening practice session in the Americas gets filed under tomorrow, and the
 * streak counter then finds a hole where a practice day should be.
 */
export function localDayKey(date: Date): string {
  const month = `${date.getMonth() + 1}`.padStart(2, '0')
  const day = `${date.getDate()}`.padStart(2, '0')
  return `${date.getFullYear()}-${month}-${day}`
}

/** Today as the device sees it. */
export function todayLocal(): string {
  return localDayKey(new Date())
}

/**
 * Your progress, kept in this browser's localStorage.
 *
 * Storage is read after mount rather than during render, so the server HTML
 * and the first client render match; `ready` flips once the saved state is in.
 * Changes are written straight away, and a change made in another tab of the
 * same browser is picked up through the `storage` event.
 */
export function useProgress() {
  const [progress, setProgress] = useState<Progress>(emptyProgress)
  const [ready, setReady] = useState(false)
  /** Latest state for handlers, so a rapid second tap never builds on a stale closure. */
  const latest = useRef<Progress>(progress)

  useEffect(() => {
    const loaded = loadProgress()
    latest.current = loaded
    setProgress(loaded)
    setReady(true)

    const onStorage = (e: StorageEvent) => {
      if (e.key !== null && e.key !== STORAGE_KEY) return
      const next = loadProgress()
      latest.current = next
      setProgress(next)
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  const commit = useCallback((completed: Record<string, true>, log: string[]) => {
    const next: Progress = { completed, log, updatedAt: Date.now() }
    latest.current = next
    setProgress(next)
    saveProgress(next)
  }, [])

  const toggleItem = useCallback(
    (id: string) => {
      const completed = { ...latest.current.completed }
      let log = latest.current.log

      if (completed[id]) {
        delete completed[id]
      } else {
        completed[id] = true
        const today = todayLocal()
        if (!log.includes(today)) log = [...log, today].sort()
      }

      commit(completed, log)
    },
    [commit]
  )

  /** Returns false when today was already logged, so the caller can skip the fanfare. */
  const logToday = useCallback((): boolean => {
    const today = todayLocal()
    if (latest.current.log.includes(today)) return false
    commit(latest.current.completed, [...latest.current.log, today].sort())
    return true
  }, [commit])

  return { completed: progress.completed, log: progress.log, ready, toggleItem, logToday }
}
