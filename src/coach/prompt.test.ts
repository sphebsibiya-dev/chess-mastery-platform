import { describe, expect, it } from 'vitest'
import { buildSystemPrompt, buildUserMessage } from './prompt'
import type { CoachRequestContext } from './types'

const base: CoachRequestContext = {
  fen: 'r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3',
  move: { san: 'Nf3', moveNumber: 3, color: 'w' },
  classification: 'mistake',
  bestMoveSan: 'Bb5',
  evalText: '+0.35 → -1.20',
  template: 'This move hangs a pawn.',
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
    expect(msg).toContain(base.template)
  })

  it('gives tier-specific instructions', () => {
    const nudge = buildUserMessage({ ...base, tier: 'nudge' })
    const move = buildUserMessage({ ...base, tier: 'move' })
    expect(nudge).not.toBe(move)
  })

  it('reveals the best move only at the move tier', () => {
    const nudge = buildUserMessage({ ...base, tier: 'nudge' })
    const move = buildUserMessage({ ...base, tier: 'move' })
    expect(nudge).not.toContain('Bb5')
    expect(move).toContain('Bb5')
  })
})
