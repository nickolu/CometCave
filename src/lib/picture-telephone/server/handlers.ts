import { type AiFeature } from '@/lib/ai/limits'

import { mockDescribeLine, mockImageDataUrl } from '../mock'
import {
  IMAGE_BUDGET_MS,
  IMAGE_CALL_TIMEOUT_MS,
  IMAGE_MIN_CALL_MS,
  IMAGE_REJECTED_MESSAGE,
  IMAGE_RESERVE_MS,
  MAX_DESCRIBE_IMAGE_CHARS,
  MAX_MODERATE_TEXT,
  MAX_SENTENCE_RAW,
  MODERATION_MODEL,
  SAFE_SCENE_SENTENCE,
  TEXT_MODEL,
  TEXT_REJECTED_MESSAGE,
  imageModel,
} from '../safety/config'
import { cleanDescription, describeWithPersona } from '../safety/describe'
import { isMockMode } from '../safety/mock-mode'
import { type ModerationFn, isUnavailable, moderateImage } from '../safety/moderate'
import { GENTLEST_REWRITE_SYSTEM, REWRITE_SYSTEM, STARTER_SYSTEM, isKnownPersona, personaSystem } from '../safety/personas'
import { buildImagePrompt, buildSaferPrompt } from '../safety/prompt'
import { getSigningKey, imageDigest, parseImageDataUrl, signImage, verifyImage } from '../safety/signing'
import { type TextVerdict, checkTextSafety } from '../safety/text-safety'
import { cleanSentence } from '../settings'
import { STARTER_THEMES, randomStarter } from '../starters'

import type { AuthClaims } from '@/lib/users/profile'

/* The four routes' logic, with every outside thing injected. The route files
   only wire the real dependencies in, so this is what the tests exercise.

   Order of operations, so rejected input costs nothing:
   sign-in -> validate -> flags -> text safety -> spend -> model call. */

type Env = Record<string, string | undefined>

export class ContentPolicyError extends Error {
  constructor() {
    super('content policy')
    this.name = 'ContentPolicyError'
  }
}

export interface GeneratedImage {
  b64: string
  mime: string
}

export interface TextRequest {
  system: string
  user: string
  image?: { base64: string; mime: string }
  maxTokens: number
  temperature: number
}

export interface Deps {
  env: Env
  requireSignedIn(request: Request): Promise<{ claims: AuthClaims } | { error: Response }>
  /** True for the cave owner. Only the owner gets `debug` on failures. */
  isOwner(claims: AuthClaims): boolean
  spend(claims: AuthClaims, feature: AiFeature): Promise<{ error: Response } | null>
  moderation: ModerationFn
  imageGenerationAllowed(): boolean
  imageDisableReason(): string
  /** Returns base64 bytes plus their real MIME type. Throws ContentPolicyError for a policy refusal, anything else is upstream. `timeoutMs` bounds the whole call. */
  generateImage(prompt: string, model: string, opts?: { timeoutMs?: number }): Promise<GeneratedImage>
  completeText(req: TextRequest): Promise<string>
  checkModerateLimit(uid: string): Promise<{ limited: boolean }>
  random(): number
}

function json(body: Record<string, unknown>, status = 200): Response {
  return Response.json(body, { status })
}

/** Owner-only failure details. Safe fields only: never prompts, sentences, images, keys or headers. */
export type Debug = Record<string, unknown>
type MakeDebug = (where: string, model: string, err?: unknown) => Debug | undefined

function fail(status: number, code: string, error: string, retryable = false, debug?: Debug): Response {
  return json(debug ? { error, code, retryable, debug } : { error, code, retryable }, status)
}

const badRequest = (msg: string) => fail(400, 'BAD_REQUEST', msg)
const textRejected = () => fail(422, 'TEXT_REJECTED', TEXT_REJECTED_MESSAGE)
const moderationDown = (debug?: Debug) =>
  fail(503, 'MODERATION_UNAVAILABLE', 'The picture checker is not available right now. Try again in a minute.', true, debug)
const notConfigured = (debug?: Debug) =>
  fail(503, 'NOT_CONFIGURED', 'Picture Telephone is not set up on this server yet.', false, debug)
const upstream = (debug?: Debug) => fail(502, 'UPSTREAM', 'The artist got stuck. Try again.', true, debug)
const imageRejected = (debug?: Debug) => fail(422, 'IMAGE_REJECTED', IMAGE_REJECTED_MESSAGE, false, debug)

/** Builds `debug` for the owner and returns undefined for everyone else. */
function debugFor(deps: Deps, claims: AuthClaims): MakeDebug {
  const owner = deps.isOwner(claims)
  return (where, model, err) => (owner ? { where, model, ...errorSummary(err) } : undefined)
}

async function readJson(request: Request): Promise<Record<string, unknown> | null> {
  const body: unknown = await request.json().catch(() => null)
  return body && typeof body === 'object' && !Array.isArray(body) ? (body as Record<string, unknown>) : null
}

/** Text layers for a human or model sentence. Mock mode runs the blocklist only. */
function textVerdict(deps: Deps, text: string): Promise<TextVerdict> {
  return checkTextSafety(text, isMockMode(deps.env) ? null : deps.moderation)
}

function verdictResponse(v: Extract<TextVerdict, { ok: false }>, debug?: Debug): Response {
  return v.reason === 'unavailable' ? moderationDown(debug) : textRejected()
}

/** Name, status, code, OpenAI type/param and a truncated message. Never log prompts, sentences, images or keys. */
export function errorSummary(err: unknown): Record<string, unknown> {
  const e = err as {
    name?: string
    status?: number
    code?: string
    type?: string
    param?: string
    message?: unknown
    paramSet?: string
  } | null
  const str = (v: unknown) => (typeof v === 'string' ? v : undefined)
  return {
    name: str(e?.name),
    status: typeof e?.status === 'number' ? e.status : undefined,
    code: str(e?.code),
    type: str(e?.type),
    param: str(e?.param),
    message: typeof e?.message === 'string' ? e.message.slice(0, 300) : undefined,
    paramSet: str(e?.paramSet),
  }
}

function logFailure(where: string, err: unknown): void {
  console.error(`[picture-telephone] ${where} failed`, errorSummary(err))
}

/** 5xx, 429, 408, network and timeout failures are worth one more try with the same prompt. */
export function isTransient(err: unknown): boolean {
  const e = err as { status?: number; name?: string; code?: string; transient?: boolean } | null
  if (!e) return false
  if (e.transient === true) return true
  if (typeof e.status === 'number') return e.status >= 500 || e.status === 429 || e.status === 408
  if (e.name === 'AbortError' || e.name === 'TimeoutError') return true
  return typeof e.code === 'string' && /^(ECONNRESET|ETIMEDOUT|ECONNREFUSED|EAI_AGAIN|UND_ERR)/.test(e.code)
}

/* ------------------------------------------------------------------ image */

type Attempt = { kind: 'ok'; b64: string; mime: string } | { kind: 'content' } | { kind: 'unavailable'; error?: unknown }

async function attemptImage(deps: Deps, prompt: string, timeoutMs: number): Promise<Attempt> {
  let image: GeneratedImage
  try {
    image = await deps.generateImage(prompt, imageModel(deps.env), { timeoutMs })
  } catch (err) {
    if (err instanceof ContentPolicyError) return { kind: 'content' }
    throw err
  }
  const { b64, mime } = image
  const decision = await moderateImage(`data:${mime};base64,${b64}`, deps.moderation)
  if (decision.allowed) return { kind: 'ok', b64, mime }
  return isUnavailable(decision) ? { kind: 'unavailable', error: decision.error } : { kind: 'content' }
}

async function saferSentence(deps: Deps, sentence: string, system = REWRITE_SYSTEM): Promise<string> {
  try {
    const raw = await deps.completeText({
      system,
      user: `Sentence to rewrite:\n"""\n${sentence}\n"""`,
      maxTokens: 60,
      temperature: 0.5,
    })
    const rewritten = cleanSentence(raw.split(/\r?\n/)[0].replace(/^["'\s]+|["'\s]+$/g, ''))
    if (!rewritten) return SAFE_SCENE_SENTENCE
    const verdict = await textVerdict(deps, rewritten)
    return verdict.ok ? rewritten : SAFE_SCENE_SENTENCE
  } catch (err) {
    logFailure('rewrite', err)
    return SAFE_SCENE_SENTENCE
  }
}

export async function handleImage(request: Request, deps: Deps): Promise<Response> {
  const gate = await deps.requireSignedIn(request)
  if ('error' in gate) return gate.error
  const debugOf = debugFor(deps, gate.claims)

  const body = await readJson(request)
  if (!body || typeof body.sentence !== 'string' || body.sentence.length > MAX_SENTENCE_RAW) {
    return badRequest('A sentence is required.')
  }
  const sentence = cleanSentence(body.sentence)
  if (!sentence) return textRejected()

  const mock = isMockMode(deps.env)
  if (!mock && !deps.imageGenerationAllowed()) {
    return fail(403, 'IMAGES_DISABLED', deps.imageDisableReason())
  }

  const verdict = await textVerdict(deps, sentence)
  if (!verdict.ok) return verdictResponse(verdict, debugOf('image:text-moderation', MODERATION_MODEL, verdict.error))

  if (mock) {
    // SVG is not describable by the real model, so mock pictures carry no signature.
    return json({ image: mockImageDataUrl(sentence), signature: null, mock: true })
  }

  const key = getSigningKey(deps.env)
  if (!key) return notConfigured(debugOf('image:config', imageModel(deps.env), new Error('signing key is not set')))

  const spent = await deps.spend(gate.claims, 'picture-telephone-image')
  if (spent) return spent.error

  const startedAt = Date.now()
  const remainingMs = () => IMAGE_BUDGET_MS - (Date.now() - startedAt) - IMAGE_RESERVE_MS

  // Progressive easing: normal prompt, then a gentle rewrite, then the gentlest
  // (a couple of harmless nouns). Prompts are built lazily so rewrites cost
  // nothing unless needed.
  const prompts: Array<() => Promise<string>> = [
    async () => buildImagePrompt(sentence),
    async () => buildSaferPrompt(await saferSentence(deps, sentence)),
    async () => buildSaferPrompt(await saferSentence(deps, sentence, GENTLEST_REWRITE_SYSTEM)),
  ]

  let where = 'image:attempt1'
  try {
    let transientRetried = false
    let lastTransient: unknown = null
    for (let i = 0; i < prompts.length; i++) {
      if (i > 0 && remainingMs() < IMAGE_MIN_CALL_MS) break
      where = `image:attempt${i + 1}`
      const prompt = await prompts[i]()
      let result: Attempt | null = null
      for (let tries = 0; tries < 2 && !result; tries++) {
        const timeoutMs = Math.min(IMAGE_CALL_TIMEOUT_MS, remainingMs())
        if (timeoutMs < IMAGE_MIN_CALL_MS) {
          if (lastTransient) throw lastTransient
          return imageRejected(debugOf('image:budget', imageModel(deps.env)))
        }
        try {
          result = await attemptImage(deps, prompt, timeoutMs)
        } catch (err) {
          // One retry of the same prompt for the whole request, then UPSTREAM.
          if (!isTransient(err) || transientRetried) throw err
          transientRetried = true
          lastTransient = err
          logFailure('image (transient, retrying)', err)
        }
      }
      if (!result) throw lastTransient
      if (result.kind === 'unavailable') return moderationDown(debugOf('image:moderation', MODERATION_MODEL, result.error))
      if (result.kind === 'ok') {
        const signature = signImage(Buffer.from(result.b64, 'base64'), key)
        return json({ image: `data:${result.mime};base64,${result.b64}`, signature, mock: false })
      }
      // content: ease the prompt and go again
    }
    return imageRejected(debugOf('image:rejected', imageModel(deps.env)))
  } catch (err) {
    logFailure('image', err)
    return upstream(debugOf(where, imageModel(deps.env), err))
  }
}

/* --------------------------------------------------------------- describe */

export async function handleDescribe(request: Request, deps: Deps): Promise<Response> {
  const gate = await deps.requireSignedIn(request)
  if ('error' in gate) return gate.error
  const debugOf = debugFor(deps, gate.claims)

  const body = await readJson(request)
  if (!body || !isKnownPersona(body.personalityId)) return badRequest('Unknown player.')
  const personalityId = body.personalityId
  const parsed = parseImageDataUrl(body.image, MAX_DESCRIBE_IMAGE_CHARS)

  if (isMockMode(deps.env)) {
    // Mock pictures are SVG and carry no signature; no model is called.
    return json({ text: mockDescribeLine(personalityId, typeof body.image === 'string' ? body.image : ''), mock: true })
  }

  if (!parsed) return badRequest('A picture is required.')
  const key = getSigningKey(deps.env)
  if (!key) return notConfigured(debugOf('describe:config', TEXT_MODEL, new Error('signing key is not set')))
  if (!verifyImage(parsed.bytes, body.signature, key)) {
    return fail(403, 'IMAGE_NOT_SIGNED', 'That picture did not come from this game.')
  }

  const spent = await deps.spend(gate.claims, 'picture-telephone-describe')
  if (spent) return spent.error

  try {
    const base64 = parsed.bytes.toString('base64')
    const seed = parseInt(imageDigest(parsed.bytes).slice(0, 8), 16)
    const outcome = await describeWithPersona(personalityId, {
      seed,
      model: extra =>
        deps.completeText({
          system: personaSystem(personalityId, extra),
          user: 'Describe this picture.',
          image: { base64, mime: parsed.mime },
          maxTokens: 60,
          temperature: 0.9,
        }),
      check: text => textVerdict(deps, text),
    })
    if (!outcome.ok) return moderationDown(debugOf('describe:moderation', MODERATION_MODEL, outcome.error))
    return json({ text: outcome.text, fallback: outcome.fallback })
  } catch (err) {
    logFailure('describe', err)
    return upstream(debugOf('describe:model', TEXT_MODEL, err))
  }
}

/* ---------------------------------------------------------------- starter */

export async function handleStarter(request: Request, deps: Deps): Promise<Response> {
  const gate = await deps.requireSignedIn(request)
  if ('error' in gate) return gate.error
  const debugOf = debugFor(deps, gate.claims)

  if (isMockMode(deps.env)) return json({ text: randomStarter(deps.random), mock: true })

  const spent = await deps.spend(gate.claims, 'picture-telephone-starter')
  if (spent) return spent.error

  // Curated sentences are hand-written and trusted, so they are the safe fallback.
  const curated = (debug?: Debug) =>
    json(debug ? { text: randomStarter(deps.random), fallback: true, debug } : { text: randomStarter(deps.random), fallback: true })
  try {
    const theme = STARTER_THEMES[Math.floor(deps.random() * STARTER_THEMES.length)]
    const raw = await deps.completeText({
      system: STARTER_SYSTEM,
      user: `Theme: ${theme}`,
      maxTokens: 60,
      temperature: 1,
    })
    const text = cleanDescription(raw)
    if (!text) return curated()
    const verdict = await textVerdict(deps, text)
    if (verdict.ok) return json({ text, fallback: false })
    return curated(
      verdict.reason === 'unavailable' ? debugOf('starter:moderation', MODERATION_MODEL, verdict.error) : undefined
    )
  } catch (err) {
    logFailure('starter', err)
    return curated(debugOf('starter', TEXT_MODEL, err))
  }
}

/* --------------------------------------------------------------- moderate */

export async function handleModerate(request: Request, deps: Deps): Promise<Response> {
  const gate = await deps.requireSignedIn(request)
  if ('error' in gate) return gate.error

  const body = await readJson(request)
  if (!body || typeof body.text !== 'string' || body.text.length > MAX_MODERATE_TEXT) {
    return badRequest('Text is required.')
  }

  try {
    const { limited } = await deps.checkModerateLimit(gate.claims.uid)
    if (limited) return fail(429, 'RATE_LIMITED', 'Slow down a little and try again soon.', true)
  } catch (err) {
    // Cannot count, so cannot allow.
    logFailure('moderate-limit', err)
    return moderationDown()
  }

  const text = cleanSentence(body.text)
  if (!text) return json({ ok: false, reason: 'blocked', message: TEXT_REJECTED_MESSAGE })
  const verdict = await textVerdict(deps, text)
  if (verdict.ok) return json({ ok: true })
  if (verdict.reason === 'unavailable') return moderationDown()
  return json({ ok: false, reason: verdict.reason, message: TEXT_REJECTED_MESSAGE })
}
