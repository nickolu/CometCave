'use client'

import Link from 'next/link'
import { useMemo, useState } from 'react'

import {
  COURSE,
  type CourseItem,
  type CoursePhase,
  type ItemType,
  videosFor,
} from '@/lib/singing-journey/curriculum'

import { localDayKey, todayLocal, useProgress } from './use-progress'

const TYPE_META: Record<ItemType, { label: string; color: string; bg: string }> = {
  warmup: { label: 'Warm-up', color: 'var(--sj-warmup-ink)', bg: 'var(--sj-warmup-bg)' },
  concept: { label: 'Learn', color: 'var(--sj-accent)', bg: 'var(--sj-learn-bg)' },
  song: { label: 'Sing it', color: 'var(--sj-song-ink)', bg: 'var(--sj-song-bg)' },
}

const SOLFEGE = ['do', 're', 'mi', 'fa', 'sol', 'la', 'ti', 'do']
/** Four weeks of dots on the Progress tab. */
const GRID_DAYS = 28

/** A rising scale that fills as you work — the page's one signature drawing. */
function ScaleMeter({ fraction, width = 240 }: { fraction: number; width?: number }) {
  const n = SOLFEGE.length
  const filled = Math.round(fraction * n)
  const h = 64
  return (
    <svg
      viewBox={`0 0 ${width} ${h}`}
      width="100%"
      style={{ maxWidth: width, display: 'block' }}
      role="img"
      aria-label={`Progress: ${Math.round(fraction * 100)} percent`}
    >
      {SOLFEGE.map((s, i) => {
        const x = 14 + (i * (width - 28)) / (n - 1)
        const y = h - 16 - (i * (h - 34)) / (n - 1)
        const done = i < filled
        return (
          <g key={`${s}-${i}`}>
            {i < n - 1 && (
              <line
                x1={x}
                y1={y}
                x2={14 + ((i + 1) * (width - 28)) / (n - 1)}
                y2={h - 16 - ((i + 1) * (h - 34)) / (n - 1)}
                stroke={i < filled - 1 ? 'var(--sj-accent)' : 'var(--sj-line-strong)'}
                strokeWidth="1.5"
                strokeLinecap="round"
              />
            )}
            <circle
              cx={x}
              cy={y}
              r={done ? 4 : 3.5}
              fill={done ? 'var(--sj-accent)' : 'var(--sj-card)'}
              stroke={done ? 'var(--sj-accent)' : 'var(--sj-line-strong)'}
              strokeWidth="1.5"
            />
            <text
              x={x}
              y={h - 2}
              textAnchor="middle"
              fontSize="9"
              fontWeight="500"
              fill="var(--sj-muted)"
            >
              {s}
            </text>
          </g>
        )
      })}
    </svg>
  )
}

const CARD: React.CSSProperties = {
  background: 'var(--sj-card)',
  borderRadius: 10,
  padding: 24,
  border: '1px solid var(--sj-line)',
  boxShadow: '0 1px 2px var(--sj-shadow)',
}

/**
 * The page's own world: its palette, its reset, its scope.
 *
 * The colors live here as custom properties rather than inline hex, both
 * because the repo's lint rule requires it and because this palette is
 * deliberately *not* the cave's design system: an editorial, printed-page look (warm
 * paper, near-black ink, one deep teal accent), kept behind one id so it cannot leak
 * into anything else.
 */
function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div
      id="singing-journey"
      style={{
        minHeight: '100dvh',
        background: 'var(--sj-bg)',
        color: 'var(--sj-ink)',
        fontFamily: 'var(--font-singing-body), sans-serif',
      }}
    >
      <style>{`
        #singing-journey {
          --sj-bg: #F7F4EE;
          --sj-card: #FFFFFF;
          --sj-ink: #1E1F1D;
          --sj-accent: #0F4C4A;
          --sj-accent-hover: #0B3B39;
          --sj-accent-soft: #E3EEEC;
          --sj-done: #2F6B4F;
          --sj-warmup-ink: #6E4B0E;
          --sj-song-ink: #8A3A47;
          --sj-muted: #55574F;
          --sj-faded: #666860;
          --sj-line: #E2DDD2;
          --sj-line-strong: #8C8676;
          --sj-underline: #BDB6A6;
          --sj-shadow: rgba(30,31,29,0.05);
          --sj-warmup-bg: #EFE6D2;
          --sj-learn-bg: #E1EAE7;
          --sj-song-bg: #F0DFDC;
        }
        #singing-journey * { box-sizing: border-box; }
        #singing-journey button { cursor: pointer; font-family: inherit; }
        #singing-journey a { color: inherit; }
        #singing-journey .tabbtn:focus-visible,
        #singing-journey .itemrow:focus-visible,
        #singing-journey .bigbtn:focus-visible,
        #singing-journey a:focus-visible { outline: 2px solid var(--sj-accent); outline-offset: 2px; border-radius: 6px; }
        @keyframes singing-fade { from { opacity: 0; transform: translateY(4px); } to { opacity: 1; transform: none; } }
        #singing-journey .topbtn { display: inline-flex; align-items: center; gap: 6px; background: transparent; color: var(--sj-ink); border: 1px solid var(--sj-line-strong); border-radius: 8px; padding: 6px 14px; font-size: 13px; font-weight: 500; text-decoration: none; }
        #singing-journey .topbtn:hover { background: var(--sj-accent-soft); border-color: var(--sj-accent); }
        #singing-journey .primarybtn:hover:not(:disabled) { background: var(--sj-accent-hover); }
        #singing-journey .celebrate { animation: singing-fade 0.3s ease-out; }
        @media (prefers-reduced-motion: reduce) { #singing-journey .celebrate { animation: none; } }
      `}</style>
      {children}
    </div>
  )
}

type Tab = 'today' | 'course' | 'progress'

export default function SingingJourneyPage() {
  const { completed, log, ready, toggleItem, logToday } = useProgress()
  const [tab, setTab] = useState<Tab>('today')
  const [openPhase, setOpenPhase] = useState<string | null>('p1')
  const [celebrate, setCelebrate] = useState(false)
  const [shareStatus, setShareStatus] = useState('')

  const allWeeks = useMemo(() => COURSE.flatMap(p => p.weeks.map(w => ({ ...w, phase: p }))), [])
  const allItems = useMemo(() => allWeeks.flatMap(w => w.items), [allWeeks])

  // The first week with anything left in it — falls back to the last week so a
  // finished course still has something to show.
  const currentWeek = useMemo(
    () => allWeeks.find(w => w.items.some(i => !completed[i.id])) ?? allWeeks[allWeeks.length - 1],
    [allWeeks, completed]
  )
  const nextItem = currentWeek.items.find(i => !completed[i.id])

  const streak = useMemo(() => {
    const days = new Set(log)
    const cursor = new Date()
    // A day with no practice yet does not break the streak until it is over.
    if (!days.has(todayLocal())) cursor.setDate(cursor.getDate() - 1)
    let count = 0
    while (days.has(localDayKey(cursor))) {
      count++
      cursor.setDate(cursor.getDate() - 1)
    }
    return count
  }, [log])

  const practicedToday = log.includes(todayLocal())
  const totalDone = allItems.filter(i => completed[i.id]).length
  const totalItems = allItems.length

  const phaseFraction = (phase: CoursePhase) => {
    const items = phase.weeks.flatMap(w => w.items)
    return items.filter(i => completed[i.id]).length / items.length
  }

  const onShare = async () => {
    const url = `${window.location.origin}/singing-journey`
    const text = 'A free 16-week singing practice course: warm up, learn songs, and track your streak.'
    try {
      if (navigator.share) {
        await navigator.share({ title: 'Singing Journey', text, url })
        return
      }
      await navigator.clipboard.writeText(`${text} ${url}`)
      setShareStatus('Link copied.')
    } catch (err) {
      if ((err as Error)?.name === 'AbortError') return
      setShareStatus('Could not copy the link.')
    }
    setTimeout(() => setShareStatus(''), 2500)
  }

  const onLogPractice = () => {
    if (!logToday()) return
    setCelebrate(true)
    setTimeout(() => setCelebrate(false), 1600)
  }

  if (!ready) {
    return (
      <Shell>
        <div style={{ padding: 40, color: 'var(--sj-accent)', fontWeight: 500 }}>Warming up…</div>
      </Shell>
    )
  }

  return (
    <Shell>
      <header
        style={{
          borderBottom: '1px solid var(--sj-line)',
          color: 'var(--sj-ink)',
          padding: '32px 20px 28px',
        }}
      >
        <div
          style={{
            maxWidth: 680,
            margin: '0 auto 14px',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 8,
          }}
        >
          <Link href="/" className="topbtn" aria-label="Return to the cave" title="Return to the cave">
            <span aria-hidden>←</span> Cave
          </Link>
          <button type="button" className="topbtn" onClick={onShare}>
            Share
          </button>
        </div>
        <p
          role="status"
          style={{ maxWidth: 680, margin: '-6px auto 8px', fontSize: 12, fontWeight: 500, color: 'var(--sj-muted)', minHeight: 0 }}
        >
          {shareStatus}
        </p>
        <div
          style={{
            maxWidth: 680,
            margin: '0 auto',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-end',
            gap: 12,
            flexWrap: 'wrap',
          }}
        >
          <div>
            <h1
              style={{
                fontFamily: 'var(--font-singing-display), sans-serif',
                fontWeight: 600,
                fontSize: 30,
                letterSpacing: '-0.02em',
                lineHeight: 1.15,
                margin: 0,
              }}
            >
              Singing Journey
            </h1>
            <div style={{ color: 'var(--sj-muted)', fontWeight: 500, fontSize: 13, marginTop: 6 }}>
              {currentWeek.phase.name} · {currentWeek.label} · {totalDone}/{totalItems} steps done
            </div>
          </div>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              border: '1px solid var(--sj-line-strong)',
              borderRadius: 8,
              padding: '8px 14px',
              fontSize: 13,
              fontWeight: 500,
              color: 'var(--sj-ink)',
            }}
          >
            <svg
              width="14"
              height="14"
              viewBox="0 0 14 14"
              fill="none"
              stroke="var(--sj-accent)"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <rect x="1.75" y="2.75" width="10.5" height="9.5" rx="1.5" />
              <path d="M1.75 5.75h10.5M4.5 1.5v2.5M9.5 1.5v2.5" />
            </svg>
            <span>
              <strong style={{ fontWeight: 600, fontSize: 15 }}>{streak}</strong>-day streak
            </span>
          </div>
        </div>
      </header>

      <main style={{ maxWidth: 680, margin: '0 auto', padding: '18px 16px 60px' }}>
        <nav style={{ display: 'flex', gap: 8, marginBottom: 18 }} aria-label="Sections">
          {(
            [
              ['today', 'Today'],
              ['course', 'Course map'],
              ['progress', 'Progress'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              className="tabbtn"
              onClick={() => setTab(key)}
              aria-current={tab === key ? 'page' : undefined}
              style={{
                flex: 1,
                padding: '10px 0',
                borderRadius: 8,
                border: `1px solid ${tab === key ? 'var(--sj-accent)' : 'var(--sj-line)'}`,
                fontWeight: 500,
                fontSize: 14,
                background: tab === key ? 'var(--sj-accent)' : 'var(--sj-card)',
                color: tab === key ? 'var(--sj-card)' : 'var(--sj-muted)',
              }}
            >
              {label}
            </button>
          ))}
        </nav>

        {tab === 'today' && (
          <section>
            <div style={{ ...CARD, marginBottom: 14 }}>
              <div
                style={{
                  fontSize: 11,
                  fontWeight: 600,
                  letterSpacing: '0.12em',
                  textTransform: 'uppercase',
                  color: 'var(--sj-accent)',
                }}
              >
                Up next · {currentWeek.phase.name}, {currentWeek.label}
              </div>
              {nextItem ? (
                <>
                  <div
                    style={{
                      fontFamily: 'var(--font-singing-display), sans-serif',
                      fontSize: 22,
                      fontWeight: 600,
                      letterSpacing: '-0.01em',
                      margin: '10px 0 6px',
                    }}
                  >
                    {nextItem.title}
                  </div>
                  <div
                    style={{
                      fontSize: 13,
                      fontWeight: 500,
                      color: 'var(--sj-muted)',
                      marginBottom: 18,
                    }}
                  >
                    <span
                      style={{
                        background: TYPE_META[nextItem.type].bg,
                        color: TYPE_META[nextItem.type].color,
                        padding: '3px 10px',
                        borderRadius: 6,
                        fontWeight: 600,
                        marginRight: 8,
                      }}
                    >
                      {TYPE_META[nextItem.type].label}
                    </span>
                    about {nextItem.min} min
                  </div>
                  <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                    {videosFor(nextItem).map(video => (
                      <a
                        key={video.url}
                        href={video.url}
                        target="_blank"
                        rel="noreferrer"
                        style={{
                          background: 'var(--sj-accent)',
                          color: 'var(--sj-card)',
                          textDecoration: 'none',
                          fontWeight: 500,
                          fontSize: 14,
                          padding: '12px 18px',
                          borderRadius: 8,
                        }}
                      >
                        {video.search
                          ? 'Find one on YouTube'
                          : video.label ? `Watch: ${video.label}` : 'Watch on YouTube'}
                      </a>
                    ))}
                    <button
                      type="button"
                      className="bigbtn"
                      onClick={() => toggleItem(nextItem.id)}
                      style={{
                        background: 'var(--sj-card)',
                        color: 'var(--sj-done)',
                        border: '1px solid var(--sj-done)',
                        fontWeight: 500,
                        padding: '12px 18px',
                        borderRadius: 8,
                        fontSize: 14,
                      }}
                    >
                      Mark done
                    </button>
                  </div>
                </>
              ) : (
                <div
                  style={{
                    fontFamily: 'var(--font-singing-display), sans-serif',
                    fontSize: 20,
                    fontWeight: 600,
                    letterSpacing: '-0.01em',
                    marginTop: 8,
                  }}
                >
                  Course complete.
                </div>
              )}
            </div>

            <div style={CARD}>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 10,
                  flexWrap: 'wrap',
                }}
              >
                <div>
                  <div
                    style={{
                      fontFamily: 'var(--font-singing-display), sans-serif',
                      fontSize: 18,
                      fontWeight: 600,
                      letterSpacing: '-0.01em',
                    }}
                  >
                    Did you practice today?
                  </div>
                  <div style={{ fontSize: 13, fontWeight: 500, color: 'var(--sj-muted)' }}>
                    Even 10 minutes counts.
                  </div>
                </div>
                <button
                  type="button"
                  className="bigbtn primarybtn"
                  onClick={onLogPractice}
                  disabled={practicedToday}
                  style={{
                    background: practicedToday ? 'var(--sj-accent-soft)' : 'var(--sj-accent)',
                    color: practicedToday ? 'var(--sj-accent)' : 'var(--sj-card)',
                    border: '1px solid var(--sj-accent)',
                    fontWeight: 500,
                    padding: '12px 18px',
                    borderRadius: 8,
                    fontSize: 14,
                    cursor: practicedToday ? 'default' : 'pointer',
                  }}
                >
                  {practicedToday ? 'Logged today' : "Log today's practice"}
                </button>
              </div>
              {celebrate && (
                <div
                  className="celebrate"
                  style={{
                    marginTop: 12,
                    fontFamily: 'var(--font-singing-display), sans-serif',
                    fontSize: 18,
                    fontWeight: 600,
                    color: 'var(--sj-accent)',
                  }}
                >
                  Streak: {streak} day{streak === 1 ? '' : 's'}.
                </div>
              )}
            </div>
          </section>
        )}

        {tab === 'course' && (
          <section>
            {COURSE.map((phase, pi) => {
              const open = openPhase === phase.id
              return (
                <div
                  key={phase.id}
                  style={{ ...CARD, padding: 0, marginBottom: 14, overflow: 'hidden' }}
                >
                  <button
                    type="button"
                    onClick={() => setOpenPhase(open ? null : phase.id)}
                    aria-expanded={open}
                    className="tabbtn"
                    style={{
                      width: '100%',
                      textAlign: 'left',
                      background: 'none',
                      border: 'none',
                      padding: 22,
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                      }}
                    >
                      <div>
                        <div
                          style={{
                            fontSize: 11,
                            fontWeight: 600,
                            letterSpacing: '0.12em',
                            textTransform: 'uppercase',
                            color: 'var(--sj-accent)',
                          }}
                        >
                          Phase {pi + 1}
                        </div>
                        <div
                          style={{
                            fontFamily: 'var(--font-singing-display), sans-serif',
                            fontSize: 20,
                            fontWeight: 600,
                            letterSpacing: '-0.01em',
                            margin: '2px 0',
                          }}
                        >
                          {phase.name}
                        </div>
                        <div style={{ fontSize: 13, fontWeight: 400, color: 'var(--sj-muted)' }}>
                          {phase.tagline}
                        </div>
                      </div>
                      <div
                        aria-hidden="true"
                        style={{
                          fontFamily: 'var(--font-singing-display), sans-serif',
                          fontSize: 18,
                          color: 'var(--sj-accent)',
                        }}
                      >
                        {open ? '–' : '+'}
                      </div>
                    </div>
                    <div style={{ marginTop: 8 }}>
                      <ScaleMeter fraction={phaseFraction(phase)} />
                    </div>
                  </button>

                  {open &&
                    phase.weeks.map(week => (
                      <div
                        key={week.id}
                        style={{
                          borderTop: '1px solid var(--sj-line)',
                          padding: '14px 22px',
                        }}
                      >
                        <div
                          style={{
                            fontWeight: 600,
                            fontSize: 13,
                            color: 'var(--sj-muted)',
                            marginBottom: 8,
                          }}
                        >
                          {week.label}
                        </div>
                        {week.items.map((item: CourseItem) => {
                          const done = !!completed[item.id]
                          const meta = TYPE_META[item.type]
                          const videos = videosFor(item)
                          // One video: the title is the link. More than one — parts, or a
                          // rotation you choose from — the title stays plain text and every
                          // option is listed by name, so nothing is hidden behind the title.
                          const single = videos.length === 1 ? videos[0] : undefined
                          const listed = videos.length > 1 ? videos : []
                          return (
                            <div
                              key={item.id}
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: 10,
                                padding: '7px 0',
                              }}
                            >
                              <button
                                type="button"
                                className="itemrow"
                                onClick={() => toggleItem(item.id)}
                                aria-pressed={done}
                                aria-label={`${item.title} — ${done ? 'done' : 'not done yet'}`}
                                style={{
                                  width: 26,
                                  height: 26,
                                  borderRadius: 6,
                                  flexShrink: 0,
                                  border: `1.5px solid ${done ? 'var(--sj-done)' : 'var(--sj-line-strong)'}`,
                                  background: done ? 'var(--sj-done)' : 'var(--sj-card)',
                                  color: 'var(--sj-card)',
                                  fontWeight: 600,
                                  fontSize: 14,
                                  lineHeight: 1,
                                }}
                              >
                                {done && (
                                  <svg
                                    width="12"
                                    height="12"
                                    viewBox="0 0 12 12"
                                    fill="none"
                                    stroke="currentColor"
                                    strokeWidth="1.5"
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    aria-hidden="true"
                                  >
                                    <path d="M2.5 6.5l2.5 2.5 4.5-5.5" />
                                  </svg>
                                )}
                              </button>
                              <span
                                style={{
                                  background: meta.bg,
                                  color: meta.color,
                                  padding: '2px 8px',
                                  borderRadius: 6,
                                  fontSize: 11,
                                  fontWeight: 600,
                                  flexShrink: 0,
                                }}
                              >
                                {meta.label}
                              </span>
                              <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                                {single ? (
                                  <a
                                    href={single.url}
                                    target="_blank"
                                    rel="noreferrer"
                                    style={{
                                      fontSize: 14,
                                      fontWeight: 500,
                                      // Longhand, not the `textDecoration` shorthand: React
                                      // warns when a shorthand and a longhand for the same
                                      // property both change on a rerender, and this row does.
                                      textDecorationLine: done ? 'line-through' : 'underline',
                                      textDecorationColor: 'var(--sj-underline)',
                                      color: done ? 'var(--sj-faded)' : 'var(--sj-ink)',
                                    }}
                                  >
                                    {item.title}
                                  </a>
                                ) : (
                                  // Nothing to watch — a step you just do.
                                  <span
                                    style={{
                                      fontSize: 14,
                                      fontWeight: 500,
                                      textDecorationLine: done ? 'line-through' : 'none',
                                      color: done ? 'var(--sj-faded)' : 'var(--sj-ink)',
                                    }}
                                  >
                                    {item.title}
                                  </span>
                                )}
                                {listed.length > 0 && (
                                  <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
                                    {listed.map(video => (
                                      <a
                                        key={video.url}
                                        href={video.url}
                                        target="_blank"
                                        rel="noreferrer"
                                        style={{
                                          fontSize: 12,
                                          fontWeight: 500,
                                          color: 'var(--sj-accent)',
                                          textDecorationLine: 'underline',
                                          textDecorationColor: 'var(--sj-underline)',
                                        }}
                                      >
                                        {video.label ? `Watch: ${video.label}` : 'Also watch'}
                                      </a>
                                    ))}
                                  </div>
                                )}
                              </div>
                            </div>
                          )
                        })}
                      </div>
                    ))}
                </div>
              )
            })}
          </section>
        )}

        {tab === 'progress' && (
          <section>
            <div style={{ ...CARD, marginBottom: 14 }}>
              <h2
                style={{
                  fontFamily: 'var(--font-singing-display), sans-serif',
                  fontSize: 20,
                  fontWeight: 600,
                  letterSpacing: '-0.01em',
                  marginBottom: 6,
                  marginTop: 0,
                }}
              >
                The whole journey
              </h2>
              <ScaleMeter fraction={totalDone / totalItems} width={360} />
              <div
                style={{ fontWeight: 500, fontSize: 13, color: 'var(--sj-muted)', marginTop: 6 }}
              >
                {totalDone} of {totalItems} steps · {Math.round((totalDone / totalItems) * 100)}%
              </div>
            </div>

            <div style={CARD}>
              <h2
                style={{
                  fontFamily: 'var(--font-singing-display), sans-serif',
                  fontSize: 20,
                  fontWeight: 600,
                  letterSpacing: '-0.01em',
                  marginBottom: 10,
                  marginTop: 0,
                }}
              >
                Practice days
              </h2>
              <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
                {Array.from({ length: GRID_DAYS }).map((_, i) => {
                  const d = new Date()
                  d.setDate(d.getDate() - (GRID_DAYS - 1 - i))
                  const key = localDayKey(d)
                  const hit = log.includes(key)
                  return (
                    <div
                      key={key}
                      title={`${key} — ${hit ? 'practiced' : 'no practice'}`}
                      role="img"
                      aria-label={`${key}, ${hit ? 'practiced' : 'no practice'}`}
                      style={{
                        width: 18,
                        height: 18,
                        borderRadius: 4,
                        background: hit ? 'var(--sj-accent)' : 'var(--sj-card)',
                        border: `1px solid ${hit ? 'var(--sj-accent)' : 'var(--sj-line)'}`,
                      }}
                    />
                  )
                })}
              </div>
              <div
                style={{ fontWeight: 500, fontSize: 13, color: 'var(--sj-muted)', marginTop: 10 }}
              >
                Last 4 weeks · {log.length} total practice day{log.length === 1 ? '' : 's'} ·
                current streak {streak}
              </div>
            </div>
          </section>
        )}
      </main>
    </Shell>
  )
}
