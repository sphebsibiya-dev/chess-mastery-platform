import { describe, expect, it, vi } from 'vitest'
import { callCoach, type CoachFetch } from './llmClient'
import type { CoachRequestContext, CoachSettings } from './types'

const settings: CoachSettings = {
  provider: 'openai-compatible',
  baseUrl: 'https://api.openai.com/v1',
  model: 'gpt-4o-mini',
  apiKey: 'sk-x',
}

const ctx: CoachRequestContext = {
  fen: 'startpos-fen',
  evalText: '+0.20 → +0.10',
  template: 'A good move.',
  tier: 'idea',
}

const ok = (content: string): CoachFetch =>
  vi.fn(async () => ({ ok: true, status: 200, json: async () => ({ choices: [{ message: { content } }] }) }))

describe('callCoach', () => {
  it('returns the generated text on a 200', async () => {
    const result = await callCoach(settings, ctx, ok('Develop your pieces.'))
    expect(result).toEqual({ ok: true, text: 'Develop your pieces.' })
  })

  it('maps a 401 to an auth error', async () => {
    const fetchImpl: CoachFetch = vi.fn(async () => ({ ok: false, status: 401, json: async () => ({}) }))
    const result = await callCoach(settings, ctx, fetchImpl)
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.error.toLowerCase()).toContain('authentication')
  })

  it('maps a thrown network error to a failure', async () => {
    const fetchImpl: CoachFetch = vi.fn(async () => {
      throw new Error('network down')
    })
    const result = await callCoach(settings, ctx, fetchImpl)
    expect(result.ok).toBe(false)
  })

  it('fails fast when unconfigured, without calling fetch', async () => {
    const fetchImpl = ok('unused')
    const result = await callCoach({ ...settings, apiKey: '' }, ctx, fetchImpl)
    expect(result.ok).toBe(false)
    expect(fetchImpl).not.toHaveBeenCalled()
  })

  it('maps a malformed 200 body to a failure', async () => {
    const fetchImpl: CoachFetch = vi.fn(async () => ({ ok: true, status: 200, json: async () => ({ nope: true }) }))
    const result = await callCoach(settings, ctx, fetchImpl)
    expect(result.ok).toBe(false)
  })
})
