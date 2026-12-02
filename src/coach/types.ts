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

/**
 * The preset quick actions the coach offers, plus the free-text `ask`.
 * - `explain-last`: explain the move the player actually played.
 * - `explain-next`: explain the engine's recommended move at the decision point.
 * - `show-next`: name the best move to play from the CURRENT board position.
 * - `hint-nudge` / `hint-idea` / `hint-move`: the folded-in hint tiers.
 * - `ask`: a free-text question the player typed.
 *
 * The intents that reveal a best move (`explain-next`, `hint-move`, `show-next`,
 * `ask`) are the only ones allowed to receive the engine's best move / line; the
 * others (`explain-last`, `hint-nudge`, `hint-idea`) must never see it (leak guard).
 */
export type CoachIntent =
  | 'explain-last'
  | 'explain-next'
  | 'show-next'
  | 'hint-nudge'
  | 'hint-idea'
  | 'hint-move'
  | 'ask'

/** One message on the wire to the LLM, oldest first in a transcript. */
export interface ChatMessage {
  role: 'user' | 'assistant'
  content: string
}

/** The move the coach is talking about. */
export interface CoachMove {
  san: string
  moveNumber: number
  color: 'w' | 'b'
}

/** One of the player's own notable (non-good) moves in the game played. */
export interface CoachPlayerMoment {
  /** '12. Nf3' / '12... Nf3' style label for the move. */
  moveLabel: string
  /** The move's classification (an inaccuracy / mistake / miss / blunder). */
  cls: MoveClass
}

/**
 * Everything the coach knows about the current position. Only this (shaped into
 * a message) and the user's key leave the browser, and only on an explicit
 * coach action. Which fields reach the LLM depends on the intent.
 */
export interface CoachPositionContext {
  /** Position the player faced (FEN before the move). */
  fen: string
  move?: CoachMove
  classification?: MoveClass
  /** Engine's best move in SAN; only revealed to the LLM for revealing intents. */
  bestMoveSan?: string
  /** The side the player is on, when known (undefined for pasted PGN). */
  playerColor?: 'w' | 'b'
  /** Formatted eval before → after, e.g. '+0.35 → -1.20'. */
  evalText: string
  /** The v1 template Explain sentence, passed as grounding. */
  template: string
  /** Recommended move in SAN from the decision position (revealing intents only). */
  recommendedSan?: string
  /** Recommended continuation (engine PV) from the decision position, in SAN. */
  bestLineSan?: string[]
  /** Opponent's best reply line after the move actually played, in SAN. */
  playedLineSan?: string[]
  /** FEN of the position currently on the board (posAfter; start position at ply 0). */
  currentFen: string
  /** Best move to play from the current board position, in SAN (`show-next`). */
  nextMoveSan?: string
  /** Engine continuation from the current board position, in SAN. */
  nextLineSan?: string[]
  /**
   * The full played main line in SAN, in ply order. This is the game the player
   * already played, so it carries no engine recommendation and is sent for every
   * intent (it cannot leak the best move to play next).
   */
  gameMovesSan?: string[]
  /** Board position marker into `gameMovesSan` (0 = start, N = after ply N). */
  currentPly?: number
  /** The player's own notable (non-good) moves so far, oldest first. */
  playerMoments?: CoachPlayerMoment[]
}

/** A single turn in the persistent coach transcript. */
export interface CoachTurn {
  /** Monotonic id so a resolving request updates the right turn. */
  id: number
  intent: CoachIntent
  /** The button label, shown on the question line. */
  question: string
  /** Ply this turn was asked at. */
  ply: number
  /** '12. Nf3' style label for the move in question, if any. */
  moveLabel?: string
  /** The exact user message sent to the LLM (also becomes history). */
  userMessage: string
  status: 'loading' | 'ready' | 'error'
  answer?: string
  error?: string
}

/** A single HTTP request to an LLM provider, ready for `fetch`. */
export interface LlmRequest {
  url: string
  headers: Record<string, string>
  body: string
}

/** Result of a coach call: either generated text or a user-readable error. */
export type CoachResult = { ok: true; text: string } | { ok: false; error: string }
