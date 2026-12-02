import type { CoachRequestContext, HintTier } from './types'

/** Display label for each hint tier (used by the UI buttons). */
export const HINT_TIER_LABELS: Record<HintTier, string> = {
  nudge: 'Nudge',
  idea: 'Idea',
  move: 'Show the move',
}

/** Order the tiers are offered in, least to most revealing. */
export const HINT_TIERS: readonly HintTier[] = ['nudge', 'idea', 'move']

/** Per-tier instruction appended to the user message. */
const TIER_INSTRUCTIONS: Record<HintTier, string> = {
  nudge:
    'Give a gentle nudge only (tier: nudge). Point to the area of the board or the ' +
    'kind of idea worth looking at, in one short sentence. Do NOT name the move or ' +
    'reveal the engine line.',
  idea:
    'Explain the key idea or plan (tier: idea) in one or two sentences, without ' +
    'stating the exact move, so the player can still find it themselves.',
  move:
    'Give the answer (tier: move): name the best move and explain briefly why it ' +
    'works.',
}

/**
 * The coach persona and its three hint tiers. Pure; no position data. The
 * output must mention the persona and every tier name so the instruction set is
 * self-describing.
 */
export function buildSystemPrompt(): string {
  return [
    'You are Mogfish Coach, a warm, encouraging chess coach helping a player learn',
    'from their own games. Keep replies short, concrete and plain-spoken; never',
    'lecture. Ground every answer in the engine data you are given rather than',
    'guessing, and stay honest about what the position shows.',
    '',
    'You answer at exactly one of three hint tiers, named in the request:',
    `- nudge: ${TIER_INSTRUCTIONS.nudge}`,
    `- idea: ${TIER_INSTRUCTIONS.idea}`,
    `- move: ${TIER_INSTRUCTIONS.move}`,
    '',
    'Only reveal as much as the requested tier allows.',
  ].join('\n')
}

/** '12. Nf3' for White, '12... Nf3' for Black. */
function moveLabel(move: NonNullable<CoachRequestContext['move']>): string {
  return `${move.moveNumber}${move.color === 'w' ? '.' : '...'} ${move.san}`
}

/**
 * The v1 explain template ends negative-move sentences with " Best was <SAN>."
 * (see src/review/explain.ts). That clause names the engine's answer, so it must
 * be removed from the grounding text at the nudge / idea tiers; only the `move`
 * tier is allowed to see the best move.
 */
export function groundingTemplate(template: string, tier: HintTier): string {
  if (tier === 'move') return template
  return template.replace(/\s*Best was\s+\S+\.\s*$/, '').trim()
}

/**
 * The user message for one coach request: the position, the grounding template
 * sentence and a tier-specific instruction. The engine's best move is only
 * included at the `move` tier so lower tiers cannot leak the answer.
 */
export function buildUserMessage(ctx: CoachRequestContext): string {
  const lines: string[] = [`Position (FEN): ${ctx.fen}`]
  if (ctx.move) lines.push(`Move played: ${moveLabel(ctx.move)}`)
  if (ctx.classification) lines.push(`Move classification: ${ctx.classification}`)
  lines.push(`Engine eval (before → after): ${ctx.evalText}`)
  lines.push(`Template note: ${groundingTemplate(ctx.template, ctx.tier)}`)
  if (ctx.tier === 'move' && ctx.bestMoveSan) {
    lines.push(`Engine's best move here: ${ctx.bestMoveSan}`)
  }
  lines.push('', TIER_INSTRUCTIONS[ctx.tier])
  return lines.join('\n')
}
