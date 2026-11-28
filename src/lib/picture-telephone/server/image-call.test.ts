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

  describe('missing model', () => {
    const missing = (model: string) =>
      apiError(400, { code: 'invalid_value', param: 'model', message: `400 The model '${model}' does not exist.` })
    const modelsCalled = (generate: { mock: { calls: Array<[Record<string, unknown>, unknown?]> } }) =>
      generate.mock.calls.map(call => call[0].model)

    it('falls through to the next model with the same params, without the minimal fallback', async () => {
      const { c, generate } = client(async params => {
        if (params.model === 'gpt-image-2') throw missing('gpt-image-2')
        return { data: [{ b64_json: B64 }] }
      })
      const out = await generateImageWith(c, 'p', 'gpt-image-2')
      expect(out).toEqual({ b64: B64, mime: 'image/jpeg' })
      expect(modelsCalled(generate)).toEqual(['gpt-image-2', 'gpt-image-2.6-flare'])
      expect(generate.mock.calls[1][0]).toMatchObject({ output_format: 'jpeg' })
      expect(isOptimisedUnsupported()).toBe(false)
      expect(console.warn).toHaveBeenCalledWith(expect.stringContaining('gpt-image-2'))
    })

    it('recognises model_not_found by code and a message-only match', async () => {
      for (const err of [
        apiError(404, { code: 'model_not_found', message: 'nope' }),
        apiError(400, { message: "The model `x` does not exist or you do not have access" }),
      ]) {
        resetImageParamCache()
        const { c, generate } = client(async params => {
          if (params.model === 'gpt-image-2') throw err
          return { data: [{ b64_json: B64 }] }
        })
        await generateImageWith(c, 'p', 'gpt-image-2')
        expect(modelsCalled(generate)).toEqual(['gpt-image-2', 'gpt-image-2.6-flare'])
      }
    })

    it('remembers the dead model and skips it on the next call', async () => {
      const { c, generate } = client(async params => {
        if (params.model === 'gpt-image-2') throw missing('gpt-image-2')
        return { data: [{ b64_json: B64 }] }
      })
      await generateImageWith(c, 'p', 'gpt-image-2')
      generate.mockClear()
      await generateImageWith(c, 'q', 'gpt-image-2')
      expect(modelsCalled(generate)).toEqual(['gpt-image-2.6-flare'])
    })

    it('tries the env override model first, then the fallbacks without duplicates', async () => {
      const { c, generate } = client(async params => {
        if (params.model !== 'gpt-image-1-mini') throw missing(String(params.model))
        return { data: [{ b64_json: B64 }] }
      })
      await generateImageWith(c, 'p', 'custom-model')
      expect(modelsCalled(generate)).toEqual(['custom-model', 'gpt-image-2', 'gpt-image-2.6-flare', 'gpt-image-1-mini'])
    })

    it('throws the last error when every model is missing', async () => {
      const { c, generate } = client(async params => {
        throw missing(String(params.model))
      })
      await expect(generateImageWith(c, 'p', 'gpt-image-2')).rejects.toMatchObject({
        status: 400,
        message: expect.stringContaining('gpt-image-1-mini'),
      })
      expect(generate).toHaveBeenCalledTimes(3)
    })

    it('does not log the prompt', async () => {
      const { c } = client(async params => {
        if (params.model === 'gpt-image-2') throw missing('gpt-image-2')
        return { data: [{ b64_json: B64 }] }
      })
      await generateImageWith(c, 'secret-prompt-text', 'gpt-image-2')
      expect(JSON.stringify(vi.mocked(console.warn).mock.calls)).not.toContain('secret-prompt-text')
    })
  })
})
