import { createAnthropic } from '@ai-sdk/anthropic'
import { generateText } from 'ai'
import OpenAI from 'openai'

import { requireSignedIn, spendForClaims } from '@/lib/api/ai-gate'
import { isOwnerEmail } from '@/lib/auth/owner'
import { getImageGenerationDisableReason, isImageGenerationAllowed } from '@/lib/utils'

import { TEXT_MODEL } from '../safety/config'
import { openAiModeration } from '../safety/moderate'
import { checkAndIncrementModerateLimit } from '../safety/rate-limit'

import { type Deps } from './handlers'
import { type ImageClient, generateImageWith } from './image-call'

/** The production wiring. Built per request so a missing key is a clean failure, not an import-time crash. */
export function realDeps(): Deps {
  return {
    env: process.env,
    async requireSignedIn(request) {
      const gate = await requireSignedIn(request)
      return gate
    },
    isOwner: claims => isOwnerEmail(claims.email),
    async spend(claims, feature) {
      const res = await spendForClaims(claims, feature)
      return 'error' in res ? res : null
    },
    moderation: openAiModeration(),
    imageGenerationAllowed: isImageGenerationAllowed,
    imageDisableReason: getImageGenerationDisableReason,
    async generateImage(prompt, model, opts) {
      const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY })
      return generateImageWith(openai as unknown as ImageClient, prompt, model, opts)
    },
    async completeText({ system, user, image, maxTokens, temperature }) {
      const anthropic = createAnthropic({ apiKey: process.env.ANTHROPIC_API_KEY })
      const { text } = await generateText({
        model: anthropic(TEXT_MODEL),
        system,
        messages: [
          {
            role: 'user',
            content: image
              ? [
                  { type: 'text', text: user },
                  { type: 'image', image: image.base64, mimeType: image.mime },
                ]
              : user,
          },
        ],
        maxTokens,
        temperature,
      })
      return text
    },
    checkModerateLimit: checkAndIncrementModerateLimit,
    random: Math.random,
  }
}
