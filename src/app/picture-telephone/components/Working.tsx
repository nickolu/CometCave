'use client'

import { useEffect, useRef, useState } from 'react'

import { ChunkyButton } from '@/components/ui/chunky-button'

import type { WorkError } from '@/lib/picture-telephone/types'

interface WorkingProps {
  kind: 'image' | 'describe' | 'starter'
  name: string
  emoji?: string
  error: WorkError | null
  onRetry: () => void
}

/** Owner-only error details: selectable monospace text plus a Copy button. */
function DebugBlock({ text }: { text: string }) {
  const [copied, setCopied] = useState(false)
  const copy = () => {
    navigator.clipboard
      ?.writeText(text)
      .then(() => setCopied(true))
      .catch(() => setCopied(false))
  }
  return (
    <div className="mx-auto mt-3 flex w-full max-w-md flex-col items-center gap-2">
      <pre
        data-testid="pt-debug"
        className="w-full select-text whitespace-pre-wrap break-all rounded border border-white/20 bg-black/30 p-2 text-left font-mono text-xs"
      >
        {text}
      </pre>
      <button type="button" onClick={copy} className="rounded border border-white/30 px-3 py-1 text-xs">
        {copied ? 'Copied' : 'Copy'}
      </button>
    </div>
  )
}

/** Says who is busy and with what, never what is on the page. */
export function Working({ kind, name, emoji, error, onRetry }: WorkingProps) {
  const headingRef = useRef<HTMLHeadingElement>(null)

  useEffect(() => {
    headingRef.current?.focus()
  }, [kind, name, error])

  const message =
    kind === 'image'
      ? 'Drawing…'
      : kind === 'starter'
        ? `${name} is thinking of something to draw…`
        : `${name} is squinting at the picture…`

  return (
    <section className="pt-center" aria-labelledby="pt-working-heading">
      <div className="pt-avatar" aria-hidden>
        {kind === 'image' ? '🖍️' : (emoji ?? '🤖')}
      </div>
      <div role="status" aria-live="polite" aria-atomic="true" className="flex flex-col items-center gap-3">
        <h2 id="pt-working-heading" ref={headingRef} tabIndex={-1} className="pt-heading">
          {error ? 'That did not work' : message}
        </h2>
        {error ? <p className="pt-sub">{error.message || 'Something went wrong. Try again.'}</p> : <div className="pt-spinner" aria-hidden />}
      </div>
      {error?.debug && <DebugBlock text={error.debug} />}
      {error && (
        <div className="pt-actions justify-center">
          <ChunkyButton size="lg" onClick={onRetry}>
            Try again
          </ChunkyButton>
        </div>
      )}
    </section>
  )
}
