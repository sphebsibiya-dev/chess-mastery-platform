import type { MoveClass } from '../review/types'

/**
 * Which LLM API shape the coach talks to.
 * - `openai-compatible`: any OpenAI `/chat/completions` endpoint (OpenAI,
 *   OpenRouter, local servers, …) via a base URL and a Bearer key.
 * - `anthropic`: the native Claude Messages API.
 */
export type CoachProvider = 'openai-compatible' | 'anthropic'

/** Bring-your-own-key coach configuration, persisted in localStorage. */
export interface CoachSettings {
  provider: CoachProvider
  /** Only used for `openai-compatible`; ignored for Anthropic. */
  baseUrl: string
  model: string
  apiKey: string
}

/** How much the coach gives away, from a gentle hint to the full answer. */
export type HintTier = 'nudge' | 'idea' | 'move'

/** The move the coach is talking about. */
export interface CoachMove {
  san: string
  moveNumber: number
  color: 'w' | 'b'
}

/**
 * Everything the coach knows about the current position. Only this and the
 * user's key leave the browser, and only on an explicit coach action.
 */
export interface CoachRequestContext {
  /** Position the player faced (FEN before the move). */
  fen: string
  move?: CoachMove
  classification?: MoveClass
  /** Engine's best move in SAN; only revealed to the LLM at the `move` tier. */
  bestMoveSan?: string
  /** Formatted eval before → after, e.g. '+0.35 → -1.20'. */
  evalText: string
  /** The v1 template Explain sentence, passed as grounding. */
  template: string
  tier: HintTier
}

/** A single HTTP request to an LLM provider, ready for `fetch`. */
export interface LlmRequest {
  url: string
  headers: Record<string, string>
  body: string
}

/** Result of a coach call: either generated text or a user-readable error. */
export type CoachResult = { ok: true; text: string } | { ok: false; error: string }
