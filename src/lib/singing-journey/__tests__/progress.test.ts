import { describe, expect, it } from 'vitest'

import { parseProgress } from '@/lib/singing-journey/progress'

const NOW = new Date('2026-06-15T12:00:00Z')
const parse = (value: unknown) => parseProgress(JSON.stringify(value), NOW)

describe('parseProgress', () => {
  it('returns empty progress for null, garbage and non-objects', () => {
    const empty = { completed: {}, log: [], updatedAt: 0 }
    expect(parseProgress(null, NOW)).toEqual(empty)
    expect(parseProgress('', NOW)).toEqual(empty)
    expect(parseProgress('{not json', NOW)).toEqual(empty)
    expect(parseProgress('42', NOW)).toEqual(empty)
    expect(parseProgress('[]', NOW)).toEqual(empty)
    expect(parseProgress('null', NOW)).toEqual(empty)
  })

  it('keeps ticked known ids and drops unknown or unticked ones', () => {
    const { completed } = parse({ completed: { w1a: true, w2b: false, nope: true, w3c: 'yes' } })
    expect(completed).toEqual({ w1a: true })
  })

  it('tolerates wrongly-shaped fields', () => {
    expect(parse({ completed: [], log: 'x' })).toEqual({ completed: {}, log: [], updatedAt: 0 })
  })

  it('keeps only real YYYY-MM-DD dates', () => {
    const { log } = parse({
      log: ['2026-06-01', '2026-02-31', '2026-6-1', 'today', 20260601, null, '2026-06-01T00:00'],
    })
    expect(log).toEqual(['2026-06-01'])
  })

  it('drops dates before the sanity floor and beyond two days ahead', () => {
    const { log } = parse({ log: ['2019-12-31', '2020-01-01', '2026-06-16', '2026-06-17', '2026-06-18'] })
    expect(log).toEqual(['2020-01-01', '2026-06-16', '2026-06-17'])
  })

  it('dedupes and sorts ascending', () => {
    const { log } = parse({ log: ['2026-06-03', '2026-06-01', '2026-06-03', '2026-06-02'] })
    expect(log).toEqual(['2026-06-01', '2026-06-02', '2026-06-03'])
  })

  it('caps the log at 730 days, keeping the most recent', () => {
    const start = Date.UTC(2023, 0, 1)
    const days = Array.from({ length: 800 }, (_, i) =>
      new Date(start + i * 86_400_000).toISOString().slice(0, 10)
    )
    const { log } = parseProgress(JSON.stringify({ log: days }), new Date('2026-12-31T00:00:00Z'))
    expect(log).toHaveLength(730)
    expect(log[log.length - 1]).toBe(days[days.length - 1])
  })

  it('keeps a finite updatedAt and ignores anything else', () => {
    expect(parse({ updatedAt: 123 }).updatedAt).toBe(123)
    expect(parse({ updatedAt: '123' }).updatedAt).toBe(0)
  })
})
