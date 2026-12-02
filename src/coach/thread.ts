import type { ChatMessage, CoachIntent, CoachPositionContext, CoachTurn } from './types'

/**
 * How many prior completed Q&A turns to include as history, so token cost stays
 * bounded over a long session. 6 turns → up to 12 messages; the new user turn is
 * appended on top by the caller.
 */
export const MAX_HISTORY_TURNS = 6

/**
 * Turns the persistent transcript into the `messages` history for the next LLM
 * call: each `ready` turn contributes a `{user}` / `{assistant}` pair, oldest
 * first. Loading and errored turns are skipped so only completed exchanges ride
 * along as context, and only the most recent `MAX_HISTORY_TURNS` are kept so a
 * long game does not grow the request without bound.
 */
export function historyMessages(turns: readonly CoachTurn[]): ChatMessage[] {
  const ready = turns.filter((turn) => turn.status === 'ready' && turn.answer !== undefined)
  const recent = ready.slice(-MAX_HISTORY_TURNS)
  const messages: ChatMessage[] = []
  for (const turn of recent) {
    messages.push({ role: 'user', content: turn.userMessage })
    messages.push({ role: 'assistant', content: turn.answer as string })
  }
  return messages
}

/**
 * Whether a quick action can be asked for the current position.
 * - The played-move actions (`explain-last`, `hint-nudge`, `hint-idea`,
 *   `hint-move`) need a move to have been played; at the start position (ply 0,
 *   no `ctx.move`) they are disabled.
 * - The decision-point reveal intents (`explain-next`, `hint-move`) also need a
 *   recommended best move to exist (disabled on book / forced positions).
 * - `show-next` needs a best move from the current board position (`nextMoveSan`);
 *   disabled at game over (checkmate / stalemate).
 * - `ask` (free text) is always available when the coach is configured.
 */
export function canAsk(intent: CoachIntent, ctx: CoachPositionContext): boolean {
  if (intent === 'ask') return true
  if (intent === 'show-next') return Boolean(ctx.nextMoveSan)
  // Every remaining intent talks about the move the player played.
  if (!ctx.move) return false
  if (intent === 'explain-next' || intent === 'hint-move') {
    return Boolean(ctx.recommendedSan ?? ctx.bestMoveSan)
  }
  return true
}
