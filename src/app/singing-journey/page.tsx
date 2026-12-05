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
  warmup: { label: 'Warm-up', color: 'var(--sj-amber)', bg: 'var(--sj-warmup-bg)' },
  concept: { label: 'Learn', color: 'var(--sj-purple)', bg: 'var(--sj-learn-bg)' },
  song: { label: 'Sing it', color: 'var(--sj-pink)', bg: 'var(--sj-song-bg)' },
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
                stroke={i < filled - 1 ? 'var(--sj-purple)' : 'var(--sj-line)'}
                strokeWidth="2.5"
                strokeLinecap="round"
              />
            )}
            <circle
              cx={x}
              cy={y}
              r={done ? 7 : 5.5}
              fill={done ? 'var(--sj-purple)' : 'var(--sj-card)'}
              stroke={done ? 'var(--sj-purple)' : 'var(--sj-line-strong)'}
              strokeWidth="2"
            />
            <text
              x={x}
              y={h - 2}
              textAnchor="middle"
              fontSize="9"
              fontWeight="800"
              fill={done ? 'var(--sj-ink)' : 'var(--sj-ghost)'}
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
  borderRadius: 20,
  padding: 20,
  boxShadow: '0 2px 10px rgba(124,58,237,0.08)',
}

/**
 * The page's own world: its palette, its reset, its scope.
 *
 * The colors live here as custom properties rather than inline hex, both
 * because the repo's lint rule requires it and because this palette is
 * deliberately *not* the cave's design system — it is the look it was designed with, kept
 * behind one id so it cannot leak into anything else.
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
          --sj-bg: #FBF8FF;
          --sj-card: #ffffff;
          --sj-ink: #2A1E3F;
          --sj-purple: #7C3AED;
          --sj-purple-soft: #A855F7;
          --sj-pink: #FF5E8A;
          --sj-amber: #FFB020;
          --sj-green: #1F9E7A;
          --sj-muted: #5C4B7D;
          --sj-faded: #8578A3;
          --sj-disabled: #6B5C89;
          --sj-ghost: #A79BC2;
          --sj-lilac: #EFE8FA;
          --sj-lilac-dim: #F0EAFB;
          --sj-line: #E4DAF6;
          --sj-line-strong: #CBBBEA;
          --sj-underline: #E0D5F5;
          --sj-warmup-bg: #FFF4DC;
          --sj-learn-bg: #F0E8FF;
          --sj-song-bg: #FFE7EE;
        }
        #singing-journey * { box-sizing: border-box; }
        #singing-journey button { cursor: pointer; font-family: inherit; }
        #singing-journey a { color: inherit; }
        #singing-journey .tabbtn:focus-visible,
        #singing-journey .itemrow:focus-visible,
        #singing-journey .bigbtn:focus-visible,
        #singing-journey a:focus-visible { outline: 3px solid var(--sj-purple); outline-offset: 2px; border-radius: 6px; }
        @keyframes singing-pop { 0% { transform: scale(0.6); opacity: 0; } 60% { transform: scale(1.15); } 100% { transform: scale(1); opacity: 1; } }
        #singing-journey .topbtn { display: inline-flex; align-items: center; gap: 4px; background: rgba(255,255,255,0.18); color: var(--sj-card); border: none; border-radius: 999px; padding: 6px 14px; font-size: 13px; font-weight: 800; text-decoration: none; }
        #singing-journey .topbtn:hover { background: rgba(255,255,255,0.3); }
        #singing-journey .topbtn:focus-visible { outline-color: var(--sj-card); }
        #singing-journey .celebrate { animation: singing-pop 0.5s ease; }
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
        <div style={{ padding: 40, color: 'var(--sj-purple)', fontWeight: 800 }}>Warming up…</div>
      </Shell>
    )
  }

  return (
    <Shell>
      <header
        style={{
          background:
            'linear-gradient(120deg, var(--sj-purple) 0%, var(--sj-purple-soft) 55%, var(--sj-pink) 130%)',
          color: 'var(--sj-card)',
          padding: '28px 20px 22px',
          borderRadius: '0 0 28px 28px',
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
          style={{ maxWidth: 680, margin: '-6px auto 8px', fontSize: 12, fontWeight: 700, minHeight: 0 }}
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
                fontWeight: 700,
                fontSize: 28,
                lineHeight: 1.1,
                margin: 0,
              }}
            >
              Singing Journey
            </h1>
            <div style={{ opacity: 0.9, fontWeight: 700, fontSize: 13, marginTop: 4 }}>
              {currentWeek.phase.name} · {currentWeek.label} · {totalDone}/{totalItems} steps done
            </div>
          </div>
          <div
            style={{
              background: 'rgba(255,255,255,0.18)',
              borderRadius: 16,
              padding: '8px 14px',
              textAlign: 'center',
            }}
          >
            <div
              style={{
                fontFamily: 'var(--font-singing-display), sans-serif',
                fontSize: 24,
                fontWeight: 700,
              }}
            >
              🔥 {streak}
            </div>
            <div
              style={{
                fontSize: 11,
                fontWeight: 800,
                letterSpacing: 0.5,
                textTransform: 'uppercase',
              }}
            >
              day streak
            </div>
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
                borderRadius: 14,
                border: 'none',
                fontWeight: 800,
                fontSize: 14,
                background: tab === key ? 'var(--sj-ink)' : 'var(--sj-lilac)',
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
                  fontSize: 12,
                  fontWeight: 800,
                  letterSpacing: 1,
                  textTransform: 'uppercase',
                  color: 'var(--sj-purple)',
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
                      margin: '8px 0 4px',
                    }}
                  >
                    {nextItem.title}
                  </div>
                  <div
                    style={{
                      fontSize: 13,
                      fontWeight: 700,
                      color: 'var(--sj-muted)',
                      marginBottom: 14,
                    }}
                  >
                    <span
                      style={{
                        background: TYPE_META[nextItem.type].bg,
                        color: TYPE_META[nextItem.type].color,
                        padding: '3px 10px',
                        borderRadius: 999,
                        fontWeight: 800,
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
                          background: 'var(--sj-pink)',
                          color: 'var(--sj-card)',
                          textDecoration: 'none',
                          fontWeight: 800,
                          padding: '12px 18px',
                          borderRadius: 14,
                        }}
                      >
                        {video.search
                          ? '🔎 Find one on YouTube'
                          : `▶ ${video.label ?? 'Watch on YouTube'}`}
                      </a>
                    ))}
                    <button
                      type="button"
                      className="bigbtn"
                      onClick={() => toggleItem(nextItem.id)}
                      style={{
                        background: 'var(--sj-green)',
                        color: 'var(--sj-card)',
                        border: 'none',
                        fontWeight: 800,
                        padding: '12px 18px',
                        borderRadius: 14,
                        fontSize: 14,
                      }}
                    >
                      ✓ Done!
                    </button>
                  </div>
                </>
              ) : (
                <div
                  style={{
                    fontFamily: 'var(--font-singing-display), sans-serif',
                    fontSize: 20,
                    marginTop: 8,
                  }}
                >
                  Course complete — encore! 🎤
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
                    }}
                  >
                    Did you practice today?
                  </div>
                  <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--sj-muted)' }}>
                    Even 10 minutes counts.
                  </div>
                </div>
                <button
                  type="button"
                  className="bigbtn"
                  onClick={onLogPractice}
                  disabled={practicedToday}
                  style={{
                    background: practicedToday ? 'var(--sj-lilac)' : 'var(--sj-amber)',
                    color: practicedToday ? 'var(--sj-disabled)' : 'var(--sj-ink)',
                    border: 'none',
                    fontWeight: 800,
                    padding: '12px 18px',
                    borderRadius: 14,
                    fontSize: 14,
                    cursor: practicedToday ? 'default' : 'pointer',
                  }}
                >
                  {practicedToday ? 'Logged ✓' : 'I practiced! 🎵'}
                </button>
              </div>
              {celebrate && (
                <div
                  className="celebrate"
                  style={{
                    marginTop: 12,
                    fontFamily: 'var(--font-singing-display), sans-serif',
                    fontSize: 18,
                    color: 'var(--sj-purple)',
                  }}
                >
                  🔥 Streak: {streak} day{streak === 1 ? '' : 's'} — keep singing!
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
                      padding: 18,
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
                            fontWeight: 800,
                            letterSpacing: 1,
                            textTransform: 'uppercase',
                            color: 'var(--sj-purple)',
                          }}
                        >
                          Phase {pi + 1}
                        </div>
                        <div
                          style={{
                            fontFamily: 'var(--font-singing-display), sans-serif',
                            fontSize: 20,
                            fontWeight: 600,
                          }}
                        >
                          {phase.name}
                        </div>
                        <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--sj-muted)' }}>
                          {phase.tagline}
                        </div>
                      </div>
                      <div
                        aria-hidden="true"
                        style={{
                          fontFamily: 'var(--font-singing-display), sans-serif',
                          fontSize: 18,
                          color: 'var(--sj-purple)',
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
                          borderTop: '1.5px solid var(--sj-lilac-dim)',
                          padding: '12px 18px',
                        }}
                      >
                        <div
                          style={{
                            fontWeight: 800,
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
                                  borderRadius: 9,
                                  flexShrink: 0,
                                  border: `2.5px solid ${done ? 'var(--sj-green)' : 'var(--sj-line-strong)'}`,
                                  background: done ? 'var(--sj-green)' : 'var(--sj-card)',
                                  color: 'var(--sj-card)',
                                  fontWeight: 900,
                                  fontSize: 14,
                                  lineHeight: 1,
                                }}
                              >
                                {done ? '✓' : ''}
                              </button>
                              <span
                                style={{
                                  background: meta.bg,
                                  color: meta.color,
                                  padding: '2px 8px',
                                  borderRadius: 999,
                                  fontSize: 11,
                                  fontWeight: 800,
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
                                      fontWeight: 700,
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
                                      fontWeight: 700,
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
                                          fontWeight: 800,
                                          color: 'var(--sj-purple)',
                                          textDecorationLine: 'underline',
                                          textDecorationColor: 'var(--sj-underline)',
                                        }}
                                      >
                                        ▶ {video.label ?? 'Also watch'}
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
                  marginBottom: 6,
                  marginTop: 0,
                }}
              >
                The whole journey
              </h2>
              <ScaleMeter fraction={totalDone / totalItems} width={360} />
              <div
                style={{ fontWeight: 800, fontSize: 13, color: 'var(--sj-muted)', marginTop: 6 }}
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
                        borderRadius: 6,
                        background: hit ? 'var(--sj-amber)' : 'var(--sj-lilac-dim)',
                        border: hit ? 'none' : '1.5px solid var(--sj-line)',
                      }}
                    />
                  )
                })}
              </div>
              <div
                style={{ fontWeight: 800, fontSize: 13, color: 'var(--sj-muted)', marginTop: 10 }}
              >
                Last 4 weeks · {log.length} total practice day{log.length === 1 ? '' : 's'} ·
                current streak 🔥 {streak}
              </div>
            </div>
          </section>
        )}
      </main>
    </Shell>
  )
}
