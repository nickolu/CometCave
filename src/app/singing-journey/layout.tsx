import localFont from 'next/font/local'

import type { Metadata } from 'next'
import type React from 'react'

/**
 * This page keeps the fonts it was designed with rather than the cave's.
 * It is a practice course with its own look, so it has its own type.
 */
const fredoka = localFont({
  src: '../fonts/fredoka-300-700-latin.woff2',
  weight: '300 700',
  variable: '--font-singing-display',
  display: 'swap',
})

const nunito = localFont({
  src: '../fonts/nunito-200-1000-latin.woff2',
  weight: '200 1000',
  variable: '--font-singing-body',
  display: 'swap',
})

export const metadata: Metadata = {
  title: 'Singing Journey - CometCave',
  description:
    'A free 16-week singing practice course. Warm up, learn technique, sing songs you love, and track your practice streak. Your progress stays in your browser.',
  keywords: ['singing course', 'learn to sing', 'vocal warm-ups', 'singing practice', 'voice lessons'],
  authors: [{ name: 'CometCave' }],
  openGraph: {
    title: 'Singing Journey - a free 16-week singing course',
    description:
      'Warm up, learn technique, sing songs you love, and track your practice streak.',
    url: 'https://cometcave.com/singing-journey',
    siteName: 'CometCave',
    type: 'website',
  },
  twitter: {
    card: 'summary',
    title: 'Singing Journey - a free 16-week singing course',
    description:
      'Warm up, learn technique, sing songs you love, and track your practice streak.',
    creator: '@cometcave',
  },
}

export default function SingingJourneyLayout({ children }: { children: React.ReactNode }) {
  return <div className={`${fredoka.variable} ${nunito.variable}`}>{children}</div>
}
