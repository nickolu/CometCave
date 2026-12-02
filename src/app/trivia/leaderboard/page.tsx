'use client'

import { useRouter } from 'next/navigation'

import { InfiniteLeaderboard } from '@/app/trivia/components/InfiniteLeaderboard'

export default function TriviaLeaderboardPage() {
  const router = useRouter()

  return (
    <div className="flex flex-col gap-4 max-w-lg mx-auto pt-6">
      <InfiniteLeaderboard onBack={() => router.push('/trivia')} />
    </div>
  )
}
