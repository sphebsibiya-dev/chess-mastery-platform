import { describe, expect, it } from 'vitest'
import { buildSystemPrompt, buildUserMessage, groundingTemplate } from './prompt'
import type { CoachRequestContext } from './types'

const base: CoachRequestContext = {
  fen: 'r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3',
  move: { san: 'Nf3', moveNumber: 3, color: 'w' },
  classification: 'mistake',
  bestMoveSan: 'Bb5',
  evalText: '+0.35 → -1.20',
  // The v1 explain template ends negative moves with the best move SAN.
  template: 'This move hangs a pawn. Best was Bb5.',
  tier: 'nudge',
}

describe('buildSystemPrompt', () => {
  it('describes the coach persona and all three tiers', () => {
    const prompt = buildSystemPrompt()
    expect(prompt).toContain('Mogfish Coach')
    expect(prompt).toContain('nudge')
    expect(prompt).toContain('idea')
    expect(prompt).toContain('move')
  })
})

describe('buildUserMessage', () => {
  it('includes the FEN and the grounding template sentence', () => {
    const msg = buildUserMessage(base)
    expect(msg).toContain(base.fen)
    // The non-best-move part of the template survives at every tier.
    expect(msg).toContain('This move hangs a pawn.')
  })

  it('gives tier-specific instructions', () => {
    const nudge = buildUserMessage({ ...base, tier: 'nudge' })
    const move = buildUserMessage({ ...base, tier: 'move' })
    expect(nudge).not.toBe(move)
  })

  it('never leaks the best move SAN below the move tier, even via the template', () => {
    // The grounding template itself ends with " Best was Bb5."; it must be
    // stripped at nudge / idea so the SAN does not reach the LLM.
    const nudge = buildUserMessage({ ...base, tier: 'nudge' })
    const idea = buildUserMessage({ ...base, tier: 'idea' })
    const move = buildUserMessage({ ...base, tier: 'move' })
    expect(nudge).not.toContain('Bb5')
    expect(idea).not.toContain('Bb5')
    expect(move).toContain('Bb5')
    // The full template (with the best move) is only shown at the move tier.
    expect(move).toContain(base.template)
  })
})

describe('groundingTemplate', () => {
  it('strips a trailing "Best was X." clause below the move tier', () => {
    expect(groundingTemplate('This move hangs a pawn. Best was Bb5.', 'nudge')).toBe('This move hangs a pawn.')
    expect(groundingTemplate('This move hangs a pawn. Best was Bb5.', 'idea')).toBe('This move hangs a pawn.')
  })

  it('keeps the full template at the move tier', () => {
    const full = 'This move hangs a pawn. Best was Bb5.'
    expect(groundingTemplate(full, 'move')).toBe(full)
  })

  it('leaves templates without a best-move clause untouched', () => {
    expect(groundingTemplate('A book move in the opening.', 'nudge')).toBe('A book move in the opening.')
  })
})
