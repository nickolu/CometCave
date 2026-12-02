'use client'

import { doc, onSnapshot } from 'firebase/firestore'
import { useCallback, useEffect, useMemo, useState } from 'react'

import { useAuth } from '@/hooks/useAuth'
import { getFirebaseFirestore } from '@/lib/firebase/client'
import {
  NICKNAME_MAX_LENGTH,
  NicknameInUseError,
  sanitizeNickname,
} from '@/lib/users/nickname'

// Re-exported for existing trivia call sites; defined in @/lib/users/nickname.
export { NICKNAME_MAX_LENGTH, NicknameInUseError, sanitizeNickname }

export interface UseTriviaUserResult {
  loading: boolean
  isLoggedIn: boolean
  displayName: string
  nickname: string
  needsNickname: boolean
  setNickname: (raw: string) => Promise<void>
}

/**
 * The player's identity as trivia sees it: their nickname (the name on the
 * leaderboard) and whether they still need to pick one. Run history and
 * aggregate stats live server-side and are fetched by the stats surfaces.
 */
export function useTriviaUser(): UseTriviaUserResult {
  const { user, loading: authLoading } = useAuth()
  const [nickname, setNicknameState] = useState('')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (authLoading) return
    if (!user) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setNicknameState('')
      setLoading(false)
      return
    }

    setLoading(true)
    const db = getFirebaseFirestore()
    const userRef = doc(db, 'users', user.uid)

    const unsubUser = onSnapshot(
      userRef,
      (snap) => {
        const data = snap.data() as { nickname?: string } | undefined
        setNicknameState(data?.nickname ?? '')
        setLoading(false)
      },
      (err) => {
        console.error('user doc subscription error:', err)
        setLoading(false)
      }
    )

    return () => {
      unsubUser()
    }
  }, [authLoading, user])

  const setNickname = useCallback(
    async (raw: string) => {
      if (!user) return
      const clean = sanitizeNickname(raw)
      if (!clean) return
      const token = await user.getIdToken()
      const res = await fetch('/api/v1/users/me/nickname', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ nickname: clean }),
      })
      if (res.status === 409) throw new NicknameInUseError()
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string }
        throw new Error(body.error || 'Failed to set nickname.')
      }
    },
    [user]
  )

  const fallbackName = user?.displayName ?? user?.email ?? ''
  const displayName = nickname || fallbackName
  const needsNickname = !!user && !loading && !nickname

  return useMemo(
    () => ({
      loading,
      isLoggedIn: !!user,
      displayName,
      nickname,
      needsNickname,
      setNickname,
    }),
    [loading, user, displayName, nickname, needsNickname, setNickname]
  )
}
