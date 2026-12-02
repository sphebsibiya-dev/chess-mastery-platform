import type { ChatMessage, CoachIntent, CoachPositionContext, CoachTurn } from './types'

/**
 * Turns the persistent transcript into the `messages` history for the next LLM
 * call: each `ready` turn contributes a `{user}` / `{assistant}` pair, oldest
 * first. Loading and errored turns are skipped so only completed exchanges ride
 * along as context.
 */
export function historyMessages(turns: readonly CoachTurn[]): ChatMessage[] {
  const messages: ChatMessage[] = []
  for (const turn of turns) {
    if (turn.status !== 'ready' || turn.answer === undefined) continue
    messages.push({ role: 'user', content: turn.userMessage })
    messages.push({ role: 'assistant', content: turn.answer })
  }
  return messages
}

/**
 * Whether a quick action can be asked for the current position. The intents that
 * reveal the engine's recommendation (`explain-next`, `hint-move`) need a best
 * move to exist; on book / forced positions with none they are disabled. Every
 * other intent is always available.
 */
export function canAsk(intent: CoachIntent, ctx: CoachPositionContext): boolean {
  if (intent === 'explain-next' || intent === 'hint-move') {
    return Boolean(ctx.recommendedSan ?? ctx.bestMoveSan)
  }
  return true
}
