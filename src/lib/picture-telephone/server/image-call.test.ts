import { beforeEach, describe, expect, it, vi } from 'vitest'

import { ContentPolicyError } from './handlers'
import { type ImageClient, generateImageWith, isOptimisedUnsupported, resetImageParamCache } from './image-call'

const B64 = Buffer.from('img').toString('base64')

function apiError(status: number, extra: Record<string, unknown> = {}) {
  return Object.assign(new Error(String(extra.message ?? 'bad')), { status, ...extra })
}

function client(impl: (params: Record<string, unknown>) => Promise<unknown>) {
  const generate = vi.fn(async (params: Record<string, unknown>, _options?: unknown) => impl(params))
  return { c: { images: { generate } } as unknown as ImageClient, generate }
}

describe('generateImageWith', () => {
  beforeEach(() => {
    resetImageParamCache()
    vi.spyOn(console, 'warn').mockImplementation(() => {})
  })

  it('uses the optimised params and reports jpeg when they work', async () => {
    const { c, generate } = client(async () => ({ data: [{ b64_json: B64 }] }))
    const out = await generateImageWith(c, 'p', 'gpt-image-1')
    expect(out).toEqual({ b64: B64, mime: 'image/jpeg' })
    expect(generate.mock.calls[0][0]).toMatchObject({ quality: 'low', output_format: 'jpeg', output_compression: 60, moderation: 'auto' })
    expect(isOptimisedUnsupported()).toBe(false)
  })

  it('falls back to the minimal params on a non-policy 400 and remembers it', async () => {
    const { c, generate } = client(async params => {
      if ('output_format' in params) throw apiError(400, { type: 'invalid_request_error', param: 'output_format', message: 'Unknown parameter' })
      return { data: [{ b64_json: B64 }] }
    })
    const out = await generateImageWith(c, 'p', 'gpt-image-1')
    expect(out).toEqual({ b64: B64, mime: 'image/png' })
    expect(generate).toHaveBeenCalledTimes(2)
    expect(generate.mock.calls[1][0]).toEqual({ model: 'gpt-image-1', prompt: 'p', n: 1, size: '1024x1024' })
    expect(isOptimisedUnsupported()).toBe(true)

    await generateImageWith(c, 'q', 'gpt-image-1')
    expect(generate).toHaveBeenCalledTimes(3) // straight to minimal
    expect(generate.mock.calls[2][0]).toEqual({ model: 'gpt-image-1', prompt: 'q', n: 1, size: '1024x1024' })
  })

  it('does not fall back on a content-policy 400', async () => {
    const { c, generate } = client(async () => {
      throw apiError(400, { code: 'moderation_blocked', message: 'Your request was rejected by the safety system.' })
    })
    await expect(generateImageWith(c, 'p', 'm')).rejects.toBeInstanceOf(ContentPolicyError)
    expect(generate).toHaveBeenCalledTimes(1)
    expect(isOptimisedUnsupported()).toBe(false)
  })

  it('does not fall back on 5xx and tags the error with the param set', async () => {
    const { c, generate } = client(async () => {
      throw apiError(503)
    })
    await expect(generateImageWith(c, 'p', 'm')).rejects.toMatchObject({ status: 503, paramSet: 'optimised' })
    expect(generate).toHaveBeenCalledTimes(1)
  })

  it('surfaces the minimal failure, tagged minimal, and does not remember', async () => {
    const { c } = client(async () => {
      throw apiError(400, { message: 'invalid' })
    })
    await expect(generateImageWith(c, 'p', 'm')).rejects.toMatchObject({ status: 400, paramSet: 'minimal' })
    expect(isOptimisedUnsupported()).toBe(false)
  })

  it('passes the timeout and disables SDK retries', async () => {
    const { c, generate } = client(async () => ({ data: [{ b64_json: B64 }] }))
    await generateImageWith(c, 'p', 'm', { timeoutMs: 30_000 })
    expect(generate.mock.calls[0][1]).toEqual({ timeout: 30_000, maxRetries: 0 })
  })
})
