import OpenAI from 'openai'

import { IMAGE_COMPRESSION, IMAGE_FORMAT, IMAGE_MIME, IMAGE_MIME_PNG, IMAGE_QUALITY, IMAGE_SIZE } from '../safety/config'

import { ContentPolicyError, type GeneratedImage, errorSummary } from './handlers'

/* The OpenAI call behind `generateImage`. The optimised params (quality,
   output_format, output_compression, moderation) are not guaranteed to be
   accepted for every model, so a non-policy 400 retries once with the minimal
   set the other image routes in this app use (PNG output), and the instance
   remembers so later calls skip the doomed first try. */

export interface ImageClient {
  images: {
    generate(
      params: Record<string, unknown>,
      options?: { timeout?: number; maxRetries?: number },
    ): Promise<{ data?: Array<{ b64_json?: string | null }> }>
  }
}

export type ParamSet = 'optimised' | 'minimal'

/** Warm-instance memory: the optimised params were refused, go straight to minimal. */
let optimisedUnsupported = false

export function resetImageParamCache(): void {
  optimisedUnsupported = false
}

export function isOptimisedUnsupported(): boolean {
  return optimisedUnsupported
}

function isContentBlock(err: unknown): boolean {
  const e = err as { status?: number; code?: string; type?: string; message?: unknown } | null
  if (e?.status !== 400) return false
  if (e.code === 'moderation_blocked' || e.code === 'content_policy_violation') return true
  return typeof e.message === 'string' && /content[ _]policy|moderation|safety system/i.test(e.message)
}

/** A 400 that is about the request shape, not the content. */
function isParamRejection(err: unknown): boolean {
  return (err as { status?: number } | null)?.status === 400 && !isContentBlock(err)
}

function tag(err: unknown, paramSet: ParamSet): unknown {
  if (err && typeof err === 'object') {
    const e = err as { status?: number; transient?: boolean; paramSet?: string }
    e.paramSet = paramSet
    if (typeof e.status !== 'number' && err instanceof OpenAI.APIConnectionError) e.transient = true
  }
  return err
}

async function run(
  client: ImageClient,
  paramSet: ParamSet,
  prompt: string,
  model: string,
  timeoutMs: number | undefined,
): Promise<GeneratedImage> {
  const params: Record<string, unknown> =
    paramSet === 'optimised'
      ? {
          model,
          prompt,
          n: 1,
          size: IMAGE_SIZE,
          quality: IMAGE_QUALITY,
          output_format: IMAGE_FORMAT,
          output_compression: IMAGE_COMPRESSION,
          moderation: 'auto',
        }
      : { model, prompt, n: 1, size: IMAGE_SIZE }
  try {
    const res = await client.images.generate(params, { timeout: timeoutMs, maxRetries: 0 })
    const b64 = res.data?.[0]?.b64_json
    if (!b64) throw new Error('no image returned')
    return { b64, mime: paramSet === 'optimised' ? IMAGE_MIME : IMAGE_MIME_PNG }
  } catch (err) {
    if (isContentBlock(err)) throw new ContentPolicyError()
    throw tag(err, paramSet)
  }
}

export async function generateImageWith(
  client: ImageClient,
  prompt: string,
  model: string,
  opts: { timeoutMs?: number } = {},
): Promise<GeneratedImage> {
  const started = Date.now()
  const total = opts.timeoutMs
  if (optimisedUnsupported) return run(client, 'minimal', prompt, model, total)

  try {
    return await run(client, 'optimised', prompt, model, total)
  } catch (err) {
    if (!isParamRejection(err)) throw err
    // Log the rejection: it is the diagnosis for the whole fallback.
    console.warn('[picture-telephone] optimised image params rejected, retrying minimal', errorSummary(err))
    const left = total === undefined ? undefined : Math.max(total - (Date.now() - started), 1000)
    const image = await run(client, 'minimal', prompt, model, left)
    optimisedUnsupported = true
    return image
  }
}
