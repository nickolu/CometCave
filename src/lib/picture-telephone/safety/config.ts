/* Picture Telephone safety tunables. Everything a human might want to adjust
   lives here. These are first guesses, deliberately stricter than OpenAI's own
   flags because the audience includes kids. Server-only: never import this
   from a client component. */

export const MODERATION_MODEL = 'omni-moderation-latest'
export const MODERATION_TIMEOUT_MS = 8000

/** A category's score at or above its value rejects the content. */
export const MODERATION_THRESHOLDS: Readonly<Record<string, number>> = {
  'sexual': 0.2,
  'sexual/minors': 0.01,
  'violence': 0.3,
  'violence/graphic': 0.1,
  'harassment': 0.4,
  'harassment/threatening': 0.2,
  'hate': 0.2,
  'hate/threatening': 0.1,
  'illicit': 0.3,
  'illicit/violent': 0.2,
  'self-harm': 0.1,
  'self-harm/intent': 0.05,
  'self-harm/instructions': 0.05,
}

// gpt-image-1 was shut down on 2026-10-23. PICTURE_TELEPHONE_IMAGE_MODEL, when
// set, is tried before these; a model the API reports as missing falls through
// to the next one.
export const DEFAULT_IMAGE_MODEL = 'gpt-image-2'
export const IMAGE_MODEL_FALLBACKS: readonly string[] = ['gpt-image-2', 'gpt-image-2.6-flare', 'gpt-image-1-mini']
export const IMAGE_SIZE = '1024x1024'
export const IMAGE_QUALITY = 'low'
export const IMAGE_FORMAT = 'jpeg'
export const IMAGE_COMPRESSION = 60
export const IMAGE_MIME = 'image/jpeg'
/** The minimal param set returns the API default, PNG. */
export const IMAGE_MIME_PNG = 'image/png'

/* Time budget for the image route (maxDuration is 120s). New generation calls
   only start while there is room for them; the rest is headroom for moderation
   and signing. */
export const IMAGE_BUDGET_MS = 100_000
export const IMAGE_RESERVE_MS = 10_000
export const IMAGE_CALL_TIMEOUT_MS = 40_000
export const IMAGE_MIN_CALL_MS = 15_000

export function imageModel(env: Record<string, string | undefined> = process.env): string {
  return env.PICTURE_TELEPHONE_IMAGE_MODEL?.trim() || DEFAULT_IMAGE_MODEL
}

export const TEXT_MODEL = 'claude-haiku-4-5-20251001'

/** Longest accepted request fields. */
export const MAX_SENTENCE_RAW = 400
export const MAX_MODERATE_TEXT = 200
/** Longest accepted data URL for `describe` (base64 characters). A 1024px PNG is ~1.5-3 MB; Vercel's body limit is ~4.5 MB. */
export const MAX_DESCRIBE_IMAGE_CHARS = 4_000_000

/** Per-uid cap on the free `moderate` route. */
export const MODERATE_RATE_WINDOW_MS = 60 * 60 * 1000
export const MODERATE_RATE_MAX = 60

/** Used when the safer rewrite itself is rejected or unavailable. */
export const SAFE_SCENE_SENTENCE = 'a friendly cartoon scene with a cheerful animal'

export const TEXT_REJECTED_MESSAGE = 'Try another one. That sentence cannot be drawn.'
export const IMAGE_REJECTED_MESSAGE = 'That one is too tricky to draw. Try describing something else!'
