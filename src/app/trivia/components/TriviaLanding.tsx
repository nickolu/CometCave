'use client'

import Image from 'next/image'
import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'

import { useTriviaUser } from '@/app/trivia/hooks/useTriviaUser'
import { SignInToPlay } from '@/components/ai-gate'
import { NicknameDialog } from '@/components/nickname-dialog'
import { ChunkyButton } from '@/components/ui/chunky-button'
import { ChunkyCard, ChunkyCardContent, ChunkyCardHeader, ChunkyCardTitle } from '@/components/ui/chunky-card'
import { useAuth } from '@/hooks/useAuth'

import { ResetStatsDialog } from './ResetStatsDialog'
import { TriviaFooter } from './TriviaFooter'

interface LandingStats {
  runsPlayed: number
  bestRun: { score: number; longestStreak: number } | null
  bestStreak: number
  totalAnswered: number
  totalCorrect: number
}

export function TriviaLanding() {
  const { user, loading: authLoading, configured: authConfigured, signOut } = useAuth()
  const { displayName, nickname, needsNickname, setNickname } = useTriviaUser()
  const [nicknameDialogOpen, setNicknameDialogOpen] = useState(false)
  const [resetDialogOpen, setResetDialogOpen] = useState(false)
  const [stats, setStats] = useState<LandingStats | null>(null)
  const [statsVersion, setStatsVersion] = useState(0)

  // Anonymous Firebase users are signed in technically (so games can persist
  // per-device state) but should be treated as "not signed in" for the UI's
  // purposes — sign-in CTAs, account menu, profile display.
  const isNamedUser = !!user && !user.isAnonymous
  const showSignInPromos = authConfigured && !authLoading && !isNamedUser
  const nicknameSeed = nickname || user?.displayName || ''

  // Lifetime totals for the tiles below the play button. Only named players
  // have any — runs need an account — so anonymous visitors skip the fetch.
  useEffect(() => {
    if (!user || user.isAnonymous) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setStats(null)
      return
    }
    const controller = new AbortController()
    async function load() {
      try {
        const token = await user!.getIdToken()
        const res = await fetch('/api/v1/trivia/stats/me', {
          headers: { Authorization: `Bearer ${token}` },
          signal: controller.signal,
        })
        if (res.ok) setStats((await res.json()) as LandingStats)
      } catch (e) {
        if (e instanceof Error && e.name === 'AbortError') return
        // The tiles fall back to zeros; the page is still playable.
      }
    }
    load()
    return () => controller.abort()
  }, [user, statsVersion])

  const accuracy =
    stats && stats.totalAnswered > 0
      ? Math.round((stats.totalCorrect / stats.totalAnswered) * 100)
      : 0

  return (
    <div className="flex flex-col items-center gap-6 max-w-lg mx-auto py-8">
      <div className="w-full flex justify-end min-h-[1.75rem] text-sm">
        {!authConfigured ? null : authLoading ? null : isNamedUser && user ? (
          <UserMenu
            displayName={displayName || user.email || 'Account'}
            photoURL={user.photoURL}
            onSignOut={signOut}
            onEditNickname={() => setNicknameDialogOpen(true)}
            onResetStats={() => setResetDialogOpen(true)}
          />
        ) : (
          <Link
            href="/auth?redirect=/trivia"
            className="text-ds-tertiary/80 hover:text-ds-tertiary underline-offset-4 hover:underline transition-colors"
          >
            Sign in
          </Link>
        )}
      </div>

      <div className="text-center">
        <h1 className="font-headline text-headline-lg text-ds-tertiary drop-shadow-[0_4px_0_var(--surface-container-lowest)] mb-2">
          Trivia
        </h1>
        <p className="text-on-surface/70 text-lg text-balance">
          Fresh questions every run. Five lives, two skips, and a streak that multiplies your score.
        </p>
      </div>

      {needsNickname && (
        <button
          type="button"
          onClick={() => setNicknameDialogOpen(true)}
          className="w-full flex items-center justify-between gap-3 px-4 py-2.5 rounded-lg bg-surface-variant/15 border border-surface-variant/30 text-sm text-left hover:bg-surface-variant/20 transition-colors"
        >
          <span className="text-on-surface/80">
            Pick a nickname for the leaderboard
          </span>
          <span className="text-ds-tertiary whitespace-nowrap font-semibold">
            Set nickname →
          </span>
        </button>
      )}

      <ChunkyCard variant="surface-container-high" className="w-full">
        <ChunkyCardHeader>
          <ChunkyCardTitle className="text-on-surface text-center">
            {stats && stats.bestRun
              ? `Your best run: ${stats.bestRun.score.toLocaleString()} pts`
              : 'How far can you go?'}
          </ChunkyCardTitle>
        </ChunkyCardHeader>
        <ChunkyCardContent className="flex flex-col items-center gap-3">
          {showSignInPromos ? (
            <SignInToPlay compact game="Trivia" redirectTo="/trivia/infinite" />
          ) : (
            <>
              <Link href="/trivia/infinite" className="w-full">
                <ChunkyButton variant="primary" size="hero" className="w-full">
                  Start a Run
                </ChunkyButton>
              </Link>
              <Link href="/trivia/infinite?mode=practice" className="w-full">
                <ChunkyButton variant="ghost" size="sm" className="w-full">
                  Practice Mode
                </ChunkyButton>
              </Link>
              <p className="text-on-surface/50 text-xs text-center">
                Practice runs don&apos;t count toward your stats or the leaderboard.
              </p>
            </>
          )}
        </ChunkyCardContent>
      </ChunkyCard>

      {isNamedUser && (
        <div className="grid grid-cols-2 gap-4 w-full">
          <ChunkyCard variant="surface-variant">
            <ChunkyCardContent className="pt-6 text-center">
              <div className="text-3xl font-bold text-ds-tertiary">
                {stats?.bestRun ? stats.bestRun.score.toLocaleString() : 0}
              </div>
              <div className="text-on-surface/60 text-sm">Best Run</div>
            </ChunkyCardContent>
          </ChunkyCard>
          <ChunkyCard variant="surface-variant">
            <ChunkyCardContent className="pt-6 text-center">
              <div className="text-3xl font-bold text-on-surface-variant">{stats?.bestStreak ?? 0}</div>
              <div className="text-on-surface/60 text-sm">Best Streak</div>
            </ChunkyCardContent>
          </ChunkyCard>
          <ChunkyCard variant="surface-variant">
            <ChunkyCardContent className="pt-6 text-center">
              <div className="text-3xl font-bold text-on-surface">{stats?.runsPlayed ?? 0}</div>
              <div className="text-on-surface/60 text-sm">Runs Played</div>
            </ChunkyCardContent>
          </ChunkyCard>
          <ChunkyCard variant="surface-variant">
            <ChunkyCardContent className="pt-6 text-center">
              <div className="text-3xl font-bold text-on-surface">{accuracy}%</div>
              <div className="text-on-surface/60 text-sm">Accuracy</div>
            </ChunkyCardContent>
          </ChunkyCard>
        </div>
      )}

      <TriviaFooter current="home" />

      {nicknameDialogOpen && (
        <NicknameDialog
          initialValue={nicknameSeed}
          onClose={() => setNicknameDialogOpen(false)}
          onSave={setNickname}
        />
      )}

      {resetDialogOpen && (
        <ResetStatsDialog
          onClose={() => setResetDialogOpen(false)}
          onResetComplete={() => setStatsVersion((v) => v + 1)}
        />
      )}
    </div>
  )
}

function UserMenu({
  displayName,
  photoURL,
  onSignOut,
  onEditNickname,
  onResetStats,
}: {
  displayName: string
  photoURL: string | null
  onSignOut: () => Promise<void>
  onEditNickname: () => void
  onResetStats: () => void
}) {
  const [open, setOpen] = useState(false)
  const containerRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    if (!open) return
    function onPointerDown(e: PointerEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false)
      }
    }
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') setOpen(false)
    }
    window.addEventListener('pointerdown', onPointerDown)
    window.addEventListener('keydown', onKeyDown)
    return () => {
      window.removeEventListener('pointerdown', onPointerDown)
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [open])

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex items-center gap-2 text-on-surface/70 hover:text-on-surface transition-colors px-2 py-1 rounded-md hover:bg-surface-container/40"
        aria-haspopup="menu"
        aria-expanded={open}
      >
        {photoURL && (
          <Image
            src={photoURL}
            alt=""
            width={24}
            height={24}
            className="rounded-full"
            unoptimized
          />
        )}
        <span className="text-on-surface/80 truncate max-w-[10rem]">{displayName}</span>
        <span className="text-on-surface/40 text-xs">▾</span>
      </button>
      {open && (
        <div
          role="menu"
          className="absolute right-0 mt-1 min-w-[10rem] rounded-md border border-outline-variant bg-surface-container shadow-lg z-20 overflow-hidden"
        >
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false)
              onEditNickname()
            }}
            className="w-full text-left px-3 py-2 text-sm text-on-surface/80 hover:bg-surface-variant/20 hover:text-on-surface transition-colors"
          >
            Edit nickname
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false)
              onResetStats()
            }}
            className="w-full text-left px-3 py-2 text-sm text-on-surface/80 hover:bg-surface-variant/20 hover:text-on-surface transition-colors"
          >
            Reset stats…
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false)
              onSignOut().catch((err) => console.error('Sign out failed:', err))
            }}
            className="w-full text-left px-3 py-2 text-sm text-on-surface/80 hover:bg-surface-variant/20 hover:text-on-surface transition-colors"
          >
            Sign out
          </button>
        </div>
      )}
    </div>
  )
}
