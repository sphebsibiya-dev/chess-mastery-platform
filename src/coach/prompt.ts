import type { CoachIntent, CoachPositionContext } from './types'

/** Display label for each quick action (used by the UI buttons). */
export const INTENT_LABELS: Record<CoachIntent, string> = {
  'explain-last': 'Explain',
  'explain-next': 'Explain next move',
  'show-next': 'Show next move',
  'hint-nudge': 'Nudge',
  'hint-idea': 'Idea',
  'hint-move': 'Show the move',
  ask: 'Ask',
}

/**
 * Order the quick-action buttons are offered in. `explain-next` is intentionally
 * not offered (it duplicates `hint-move`) and `ask` is the free-text box, not a
 * button; both stay defined for the leak guard and prompt layer.
 */
export const COACH_INTENTS: readonly CoachIntent[] = [
  'explain-last',
  'show-next',
  'hint-nudge',
  'hint-idea',
  'hint-move',
]

/**
 * Whether an intent is allowed to see (and reveal) a best move / line. Only
 * these intents may; the others (`explain-last`, `hint-nudge`, `hint-idea`) must
 * never receive the best move, the best SAN, or any recommended line (leak guard).
 */
const REVEALS_BEST: Record<CoachIntent, boolean> = {
  'explain-last': false,
  'explain-next': true,
  'show-next': true,
  'hint-nudge': false,
  'hint-idea': false,
  'hint-move': true,
  ask: true,
}

/** Per-intent instruction appended to the user message. */
const INTENT_INSTRUCTIONS: Record<CoachIntent, string> = {
  'explain-last':
    'Explain the move the player actually played: what it does, why it earned this ' +
    'classification, and how the game continues. You may use the opponent’s best ' +
    'reply line shown. Do NOT name or hint at a better move for the player.',
  'explain-next':
    'Explain the engine’s recommended move in this position: name it and say ' +
    'briefly why it is best, using the recommended line shown.',
  'show-next':
    'Name the best move to play from the current position and explain briefly why.',
  'hint-nudge':
    'Give a gentle nudge only. Point to the area of the board or the kind of idea ' +
    'worth looking at, in one short sentence. Do NOT name the move or reveal the ' +
    'engine line.',
  'hint-idea':
    'Explain the key idea or plan in one or two sentences, without stating the exact ' +
    'move, so the player can still find it themselves.',
  'hint-move': 'Name the best move and explain briefly why it works.',
  ask: 'Answer the player’s question using the position and engine data above; be concise and honest.',
}

/**
 * The coach persona and its quick actions. Pure; no position data. The output
 * must mention the persona and the hint tier names so the instruction set is
 * self-describing.
 */
export function buildSystemPrompt(): string {
  return [
    'You are Mogfish Coach, a warm, encouraging chess coach helping a player learn',
    'from their own games. Keep replies short, concrete and plain-spoken; never',
    'lecture. Ground every answer in the engine data you are given rather than',
    'guessing, and stay honest about what the position shows. The conversation may',
    'span several moves of the game, so use the earlier turns for context.',
    '',
    'You are given the full game the player already played as numbered movetext, with',
    '[current] marking the position on the board, plus a summary of their own move',
    'quality so far. Ground "what to play next" in how the player has been playing,',
    'from their side; you already know the whole played game, so refer to it freely.',
    '',
    'Each request is one of these quick actions, named in the message:',
    `- Explain last move: ${INTENT_INSTRUCTIONS['explain-last']}`,
    `- Explain next move: ${INTENT_INSTRUCTIONS['explain-next']}`,
    `- Show next move: ${INTENT_INSTRUCTIONS['show-next']}`,
    `- nudge: ${INTENT_INSTRUCTIONS['hint-nudge']}`,
    `- idea: ${INTENT_INSTRUCTIONS['hint-idea']}`,
    `- move: ${INTENT_INSTRUCTIONS['hint-move']}`,
    `- Ask: ${INTENT_INSTRUCTIONS['ask']}`,
    '',
    'When the player’s side is given, frame your answer from that side’s point of view.',
    'Only reveal the best move when the action explicitly asks for it.',
  ].join('\n')
}

/** '12. Nf3' for White, '12... Nf3' for Black. */
function moveLabel(move: NonNullable<CoachPositionContext['move']>): string {
  return `${move.moveNumber}${move.color === 'w' ? '.' : '...'} ${move.san}`
}

/**
 * Numbered movetext for the full played main line, with `[current]` marking the
 * position on the board (after `currentPly` plies; before move 1 at ply 0). This
 * is the game the player already played, so it reveals no forward recommendation.
 */
function buildMovetext(movesSan: readonly string[], currentPly: number): string {
  const parts: string[] = []
  if (currentPly === 0) parts.push('[current]')
  movesSan.forEach((san, i) => {
    if (i % 2 === 0) parts.push(`${i / 2 + 1}.`)
    parts.push(san)
    if (i + 1 === currentPly) parts.push('[current]')
  })
  return parts.join(' ')
}

/**
 * The v1 explain template ends negative-move sentences with " Best was <SAN>."
 * (see src/review/explain.ts). That clause names the engine's answer, so it must
 * be removed from the grounding text unless the intent reveals the best move.
 */
export function groundingTemplate(template: string, intent: CoachIntent): string {
  if (REVEALS_BEST[intent]) return template
  return template.replace(/\s*Best was\s+\S+\.\s*$/, '').trim()
}

/**
 * The user message for one coach turn: the position, the grounding template
 * sentence, intent-specific line(s), and the intent instruction. A best move /
 * line is only included for revealing intents so the non-revealing ones cannot
 * leak the answer. `freeText` carries the typed question for the `ask` intent.
 */
export function buildTurnMessage(
  ctx: CoachPositionContext,
  intent: CoachIntent,
  freeText?: string,
): string {
  const lines: string[] = [`Quick action: ${INTENT_LABELS[intent]}`, `Position (FEN): ${ctx.fen}`]
  if (ctx.playerColor) lines.push(`You are playing: ${ctx.playerColor === 'w' ? 'White' : 'Black'}`)
  if (ctx.move) lines.push(`Move played: ${moveLabel(ctx.move)}`)
  if (ctx.classification) lines.push(`Move classification: ${ctx.classification}`)
  lines.push(ctx.move ? `Engine eval (before → after): ${ctx.evalText}` : `Engine eval: ${ctx.evalText}`)
  lines.push(`Template note: ${groundingTemplate(ctx.template, intent)}`)

  // The whole played game (what the player already did) is safe for every intent:
  // it carries no engine recommendation for what to play next.
  if (ctx.gameMovesSan && ctx.gameMovesSan.length > 0) {
    lines.push(
      `Game so far (SAN, [current] marks the position on the board): ${buildMovetext(ctx.gameMovesSan, ctx.currentPly ?? 0)}`,
    )
  }
  lines.push(
    ctx.playerMoments && ctx.playerMoments.length > 0
      ? `Your move quality so far: ${ctx.playerMoments.map((m) => `${m.moveLabel} ${m.cls}`).join('; ')}`
      : 'Your move quality so far: No notable mistakes yet.',
  )

  if (intent === 'explain-last') {
    if (ctx.playedLineSan && ctx.playedLineSan.length > 0) {
      lines.push(`Opponent's best reply line: ${ctx.playedLineSan.join(' ')}`)
    }
  } else if (intent === 'show-next') {
    lines.push(`Current position (FEN): ${ctx.currentFen}`)
    if (ctx.nextMoveSan) lines.push(`Best move to play now: ${ctx.nextMoveSan}`)
    if (ctx.nextLineSan && ctx.nextLineSan.length > 0) {
      lines.push(`Line: ${ctx.nextLineSan.join(' ')}`)
    }
  } else if (intent === 'ask') {
    lines.push(`Current position (FEN): ${ctx.currentFen}`)
    if (ctx.recommendedSan) lines.push(`Engine's recommended move here: ${ctx.recommendedSan}`)
    if (ctx.bestLineSan && ctx.bestLineSan.length > 0) {
      lines.push(`Recommended line: ${ctx.bestLineSan.join(' ')}`)
    }
    if (ctx.nextMoveSan) lines.push(`Best move to play now: ${ctx.nextMoveSan}`)
    if (ctx.nextLineSan && ctx.nextLineSan.length > 0) {
      lines.push(`Next line: ${ctx.nextLineSan.join(' ')}`)
    }
    if (freeText) lines.push(`Player's question: ${freeText}`)
  } else if (REVEALS_BEST[intent]) {
    if (ctx.recommendedSan) lines.push(`Engine's recommended move here: ${ctx.recommendedSan}`)
    if (ctx.bestLineSan && ctx.bestLineSan.length > 0) {
      lines.push(`Recommended line: ${ctx.bestLineSan.join(' ')}`)
    }
  }

  lines.push('', INTENT_INSTRUCTIONS[intent])
  return lines.join('\n')
}
