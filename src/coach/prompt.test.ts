import { describe, expect, it } from 'vitest'
import { buildSystemPrompt, buildTurnMessage, groundingTemplate } from './prompt'
import type { CoachPositionContext } from './types'

const base: CoachPositionContext = {
  fen: 'r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3',
  move: { san: 'Nf3', moveNumber: 3, color: 'w' },
  classification: 'mistake',
  bestMoveSan: 'Bb5',
  playerColor: 'w',
  evalText: '+0.35 → -1.20',
  // The v1 explain template ends negative moves with the best move SAN.
  template: 'This move hangs a pawn. Best was Bb5.',
  recommendedSan: 'Bb5',
  bestLineSan: ['Bb5', 'a6', 'Ba4'],
  playedLineSan: ['exd4', 'Nxd4', 'Nf6'],
  currentFen: 'r1bqkb1r/pppp1ppp/2n2n2/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 4 4',
  nextMoveSan: 'd4',
  nextLineSan: ['d4', 'exd4', 'Nxd4'],
}

describe('buildSystemPrompt', () => {
  it('describes the coach persona and the hint tier names', () => {
    const prompt = buildSystemPrompt()
    expect(prompt).toContain('Mogfish Coach')
    expect(prompt).toContain('nudge')
    expect(prompt).toContain('idea')
    expect(prompt).toContain('move')
  })
})

describe('buildTurnMessage', () => {
  it('includes the FEN and the grounding template sentence', () => {
    const msg = buildTurnMessage(base, 'hint-nudge')
    expect(msg).toContain(base.fen)
    // The non-best-move part of the template survives for every intent.
    expect(msg).toContain('This move hangs a pawn.')
  })

  it('gives intent-specific instructions', () => {
    const nudge = buildTurnMessage(base, 'hint-nudge')
    const move = buildTurnMessage(base, 'hint-move')
    expect(nudge).not.toBe(move)
  })

  it('explain-last includes the played line but never the recommended move', () => {
    const msg = buildTurnMessage(base, 'explain-last')
    expect(msg).toContain('Nf6') // from playedLineSan
    expect(msg).not.toContain('Bb5') // recommended move must not leak
  })

  it('explain-next includes the recommended move and the best line', () => {
    const msg = buildTurnMessage(base, 'explain-next')
    expect(msg).toContain('Bb5')
    expect(msg).toContain('Ba4') // from bestLineSan
  })

  it('show-next includes the current FEN and the best move to play now', () => {
    const msg = buildTurnMessage(base, 'show-next')
    expect(msg).toContain(base.currentFen)
    expect(msg).toContain('Best move to play now: d4')
    expect(msg).toContain('Nxd4') // from nextLineSan
  })

  it('ask includes the free-text question and may use the recommended move', () => {
    const msg = buildTurnMessage(base, 'ask', 'Is my king safe here?')
    expect(msg).toContain("Player's question: Is my king safe here?")
    // ask is a revealing intent, so the recommended move is allowed through.
    expect(msg).toContain('Bb5')
    expect(msg).toContain(base.currentFen)
  })

  it('adds the player-colour line when set and omits it when absent', () => {
    expect(buildTurnMessage(base, 'hint-idea')).toContain('You are playing: White')
    const black: CoachPositionContext = { ...base, playerColor: 'b' }
    expect(buildTurnMessage(black, 'hint-idea')).toContain('You are playing: Black')
    const noColor: CoachPositionContext = { ...base, playerColor: undefined }
    expect(buildTurnMessage(noColor, 'hint-idea')).not.toContain('You are playing:')
  })

  it('never leaks the best move SAN for nudge / idea, even via the template', () => {
    // The grounding template itself ends with " Best was Bb5."; it must be
    // stripped for nudge / idea so the SAN does not reach the LLM.
    const nudge = buildTurnMessage(base, 'hint-nudge')
    const idea = buildTurnMessage(base, 'hint-idea')
    const last = buildTurnMessage(base, 'explain-last')
    const move = buildTurnMessage(base, 'hint-move')
    expect(nudge).not.toContain('Bb5')
    expect(idea).not.toContain('Bb5')
    expect(move).toContain('Bb5')
    // The full template (with the best move) is only shown for revealing intents.
    expect(move).toContain(base.template)
    // The forward-looking fields (current-position FEN and the "best move to play
    // now") are revealing too, so they must never reach the non-revealing intents.
    for (const msg of [nudge, idea, last]) {
      expect(msg).not.toContain(base.currentFen)
      expect(msg).not.toContain('Best move to play now')
    }
  })
})

describe('groundingTemplate', () => {
  it('strips a trailing "Best was X." clause for non-revealing intents', () => {
    expect(groundingTemplate('This move hangs a pawn. Best was Bb5.', 'hint-nudge')).toBe(
      'This move hangs a pawn.',
    )
    expect(groundingTemplate('This move hangs a pawn. Best was Bb5.', 'hint-idea')).toBe(
      'This move hangs a pawn.',
    )
    expect(groundingTemplate('This move hangs a pawn. Best was Bb5.', 'explain-last')).toBe(
      'This move hangs a pawn.',
    )
  })

  it('keeps the full template for revealing intents', () => {
    const full = 'This move hangs a pawn. Best was Bb5.'
    expect(groundingTemplate(full, 'hint-move')).toBe(full)
    expect(groundingTemplate(full, 'explain-next')).toBe(full)
  })

  it('leaves templates without a best-move clause untouched', () => {
    expect(groundingTemplate('A book move in the opening.', 'hint-nudge')).toBe(
      'A book move in the opening.',
    )
  })
})
