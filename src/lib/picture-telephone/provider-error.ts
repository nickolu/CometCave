import type { WorkErrorCode } from './types'

export class ProviderError extends Error {
  code: WorkErrorCode
  retryable: boolean
  debug?: string

  constructor(code: WorkErrorCode, message: string, retryable = false, debug?: string) {
    super(message)
    this.name = 'ProviderError'
    this.code = code
    this.retryable = retryable
    if (debug) this.debug = debug
  }
}
