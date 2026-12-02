import type { CoachProvider, CoachSettings } from './types'

/** localStorage key; matches the existing `mogfish-` prefix. */
export const COACH_SETTINGS_KEY = 'mogfish-coach-settings'

/** The subset of `Storage` the settings store uses. */
export type CoachStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

export const DEFAULT_COACH_SETTINGS: CoachSettings = {
  provider: 'openai-compatible',
  baseUrl: 'https://api.openai.com/v1',
  model: 'gpt-4o-mini',
  apiKey: '',
}

const PROVIDERS: readonly CoachProvider[] = ['openai-compatible', 'anthropic']

function defaultStorage(): CoachStorage | undefined {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : undefined
  } catch {
    return undefined
  }
}

/** Coerces an unknown parsed value into settings, dropping anything unexpected. */
function sanitize(value: unknown): CoachSettings {
  const v = (value ?? {}) as Partial<Record<keyof CoachSettings, unknown>>
  const provider = PROVIDERS.includes(v.provider as CoachProvider)
    ? (v.provider as CoachProvider)
    : DEFAULT_COACH_SETTINGS.provider
  const str = (x: unknown, fallback: string) => (typeof x === 'string' ? x : fallback)
  return {
    provider,
    baseUrl: str(v.baseUrl, DEFAULT_COACH_SETTINGS.baseUrl),
    model: str(v.model, DEFAULT_COACH_SETTINGS.model),
    apiKey: str(v.apiKey, DEFAULT_COACH_SETTINGS.apiKey),
  }
}

/** Loads settings, returning defaults on missing or corrupt storage. Never throws. */
export function loadCoachSettings(storage: CoachStorage | undefined = defaultStorage()): CoachSettings {
  try {
    const raw = storage?.getItem(COACH_SETTINGS_KEY)
    if (!raw) return { ...DEFAULT_COACH_SETTINGS }
    return sanitize(JSON.parse(raw))
  } catch {
    return { ...DEFAULT_COACH_SETTINGS }
  }
}

/**
 * Normalizes settings before they are stored or used: Anthropic has a fixed
 * endpoint, so its base URL is dropped rather than persisting a stale (and
 * unused) OpenAI default alongside a Claude key.
 */
export function normalizeCoachSettings(settings: CoachSettings): CoachSettings {
  if (settings.provider === 'anthropic') return { ...settings, baseUrl: '' }
  return settings
}

/** Persists settings. Never throws (private-mode / quota failures are swallowed). */
export function saveCoachSettings(
  settings: CoachSettings,
  storage: CoachStorage | undefined = defaultStorage(),
): void {
  try {
    storage?.setItem(COACH_SETTINGS_KEY, JSON.stringify(normalizeCoachSettings(settings)))
  } catch {
    /* ignore */
  }
}

/** Removes the stored settings. Never throws. */
export function clearCoachSettings(storage: CoachStorage | undefined = defaultStorage()): void {
  try {
    storage?.removeItem(COACH_SETTINGS_KEY)
  } catch {
    /* ignore */
  }
}

/**
 * Whether the coach has enough to make a call: a key, plus a base URL for the
 * OpenAI-compatible provider (Anthropic uses a fixed endpoint).
 */
export function isCoachConfigured(settings: CoachSettings): boolean {
  if (settings.apiKey.trim().length === 0) return false
  if (settings.provider === 'openai-compatible' && settings.baseUrl.trim().length === 0) return false
  return true
}
