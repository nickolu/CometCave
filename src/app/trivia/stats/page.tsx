'use client'

import Link from 'next/link'

import { InfiniteStats } from '@/app/trivia/components/InfiniteStats'
import { TriviaFooter } from '@/app/trivia/components/TriviaFooter'

export default function TriviaStatsPage() {
  return (
    <div className="flex flex-col gap-4 max-w-lg mx-auto pt-6">
      <div className="px-4">
        <Link
          href="/trivia"
          className="text-ds-tertiary hover:text-ds-tertiary/80 transition-colors text-sm underline-offset-4 hover:underline"
        >
          ← Back
        </Link>
      </div>

      <InfiniteStats />

      <div className="px-4 pb-6">
        <TriviaFooter current="stats" />
      </div>
    </div>
  )
}
