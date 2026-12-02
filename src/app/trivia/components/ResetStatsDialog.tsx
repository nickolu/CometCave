'use client'

import { useEffect, useState } from 'react'

import { ChunkyButton } from '@/components/ui/chunky-button'
import { useAuth } from '@/hooks/useAuth'

interface Props {
  onClose: () => void
  onResetComplete?: () => void
}

export function ResetStatsDialog({ onClose, onResetComplete }: Props) {
  const { user } = useAuth()
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape' && !pending) onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [onClose, pending])

  const canSubmit = !pending && !!user

  const handleSubmit = async () => {
    if (!canSubmit || !user) return
    setPending(true)
    setError(null)
    try {
      const token = await user.getIdToken()
      const res = await fetch('/api/v1/trivia/reset', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({}),
      })
      if (!res.ok) {
        let detail = `${res.status}`
        try {
          const body = (await res.json()) as { error?: string; partialFailure?: { message?: string } }
          if (body?.error) detail = body.error
          else if (body?.partialFailure?.message) detail = body.partialFailure.message
        } catch {
          // fall through with status code
        }
        setError(`Couldn't reset (${detail}). Try again.`)
        setPending(false)
        return
      }
      onResetComplete?.()
      onClose()
    } catch (err) {
      setError(
        `Couldn't reset (${err instanceof Error ? err.message : 'network error'}). Try again.`
      )
      setPending(false)
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="reset-stats-title"
      className="fixed inset-0 bg-surface-dim/80 backdrop-blur-sm flex items-center justify-center z-50 px-4"
      onClick={() => {
        if (!pending) onClose()
      }}
    >
      <div
        className="w-full max-w-sm rounded-ds-lg border border-outline-variant bg-surface-container p-6 shadow-hero"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 id="reset-stats-title" className="text-lg font-bold text-ds-tertiary mb-3">
          Reset your stats?
        </h2>
        <p className="text-on-surface/80 text-sm mb-5">
          Your best runs, accuracy, category medals, and leaderboard rank will be cleared.
          Future runs will count toward new totals. This can&apos;t be undone.
        </p>

        {error && <p className="text-ds-error text-xs mb-3">{error}</p>}

        <div className="flex gap-3 justify-end">
          <ChunkyButton variant="secondary" size="sm" onClick={onClose} disabled={pending}>
            Cancel
          </ChunkyButton>
          <ChunkyButton variant="exit" size="sm" onClick={handleSubmit} disabled={!canSubmit}>
            {pending ? 'Resetting…' : 'Reset'}
          </ChunkyButton>
        </div>
      </div>
    </div>
  )
}
