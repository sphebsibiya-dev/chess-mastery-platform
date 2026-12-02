import { describe, expect, it } from 'vitest'
import {
  COACH_SETTINGS_KEY,
  DEFAULT_COACH_SETTINGS,
  isCoachConfigured,
  loadCoachSettings,
  saveCoachSettings,
} from './settings'
import type { CoachSettings } from './types'

/** In-memory storage standing in for localStorage. */
function fakeStorage(initial: Record<string, string> = {}) {
  const map = new Map(Object.entries(initial))
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => void map.set(k, v),
    removeItem: (k: string) => void map.delete(k),
  }
}

describe('isCoachConfigured', () => {
  const openai: CoachSettings = { provider: 'openai-compatible', baseUrl: 'https://x/v1', model: 'm', apiKey: '' }

  it('is false without a key and true with one', () => {
    expect(isCoachConfigured(openai)).toBe(false)
    expect(isCoachConfigured({ ...openai, apiKey: 'sk-x' })).toBe(true)
  })

  it('needs a base URL for the OpenAI-compatible provider', () => {
    expect(isCoachConfigured({ ...openai, apiKey: 'sk-x', baseUrl: '' })).toBe(false)
  })

  it('does not need a base URL for Anthropic', () => {
    expect(isCoachConfigured({ provider: 'anthropic', baseUrl: '', model: 'm', apiKey: 'sk-ant' })).toBe(true)
  })
})

describe('load / save round-trip', () => {
  it('persists and reloads settings', () => {
    const storage = fakeStorage()
    const settings: CoachSettings = {
      provider: 'anthropic',
      baseUrl: '',
      model: 'claude-3-5-sonnet-latest',
      apiKey: 'sk-ant-123',
    }
    saveCoachSettings(settings, storage)
    expect(loadCoachSettings(storage)).toEqual(settings)
  })

  it('does not persist a base URL for Anthropic', () => {
    const storage = fakeStorage()
    saveCoachSettings(
      { provider: 'anthropic', baseUrl: 'https://api.openai.com/v1', model: 'claude', apiKey: 'sk-ant' },
      storage,
    )
    expect(loadCoachSettings(storage).baseUrl).toBe('')
  })

  it('returns defaults when nothing is stored', () => {
    expect(loadCoachSettings(fakeStorage())).toEqual(DEFAULT_COACH_SETTINGS)
  })

  it('returns defaults on corrupt JSON without throwing', () => {
    const storage = fakeStorage({ [COACH_SETTINGS_KEY]: 'not json{' })
    expect(() => loadCoachSettings(storage)).not.toThrow()
    expect(loadCoachSettings(storage)).toEqual(DEFAULT_COACH_SETTINGS)
  })

  it('tolerates a missing storage', () => {
    expect(loadCoachSettings(undefined)).toEqual(DEFAULT_COACH_SETTINGS)
    expect(() => saveCoachSettings(DEFAULT_COACH_SETTINGS, undefined)).not.toThrow()
  })
})
