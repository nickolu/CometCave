import { type NextRequest, NextResponse } from 'next/server'

import { verifyRequestAuth } from '@/lib/api/auth'
import { type InfiniteResetResult, resetInfiniteStats } from '@/lib/trivia/resetStats'

interface ResponsePayload {
  infinite?: InfiniteResetResult
  partialFailure?: { scope: 'infinite'; message: string }
}

export async function POST(request: NextRequest) {
  const auth = await verifyRequestAuth(request)
  if ('error' in auth) return auth.error

  const payload: ResponsePayload = {}

  try {
    payload.infinite = await resetInfiniteStats(auth.claims.uid)
  } catch (err) {
    console.error('resetInfiniteStats failed:', err)
    payload.partialFailure = { scope: 'infinite', message: 'Failed to reset stats.' }
    return NextResponse.json(payload, { status: 500 })
  }

  return NextResponse.json(payload)
}
