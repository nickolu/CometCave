import localFont from 'next/font/local'

import type { Metadata } from 'next'
import type React from 'react'

/**
 * This page keeps its own type rather than the cave's: one family, Plus Jakarta
 * Sans, set editorially. Hierarchy comes from weight, size and tracking, not from
 * a second face. Both CSS variables point at the same file so the display/body
 * split stays available without a second download.
 */
const jakartaDisplay = localFont({
  src: '../fonts/plus-jakarta-sans-200-800-latin.woff2',
  weight: '200 800',
  variable: '--font-singing-display',
  display: 'swap',
})

const jakartaBody = localFont({
  src: '../fonts/plus-jakarta-sans-200-800-latin.woff2',
  weight: '200 800',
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
  return <div className={`${jakartaDisplay.variable} ${jakartaBody.variable}`}>{children}</div>
}
