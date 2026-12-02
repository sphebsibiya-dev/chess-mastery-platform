import { describe, expect, it } from 'vitest'
import { canAsk, historyMessages, MAX_HISTORY_TURNS } from './thread'
import type { CoachPositionContext, CoachTurn } from './types'

function turn(partial: Partial<CoachTurn> & Pick<CoachTurn, 'id' | 'status'>): CoachTurn {
  return {
    intent: 'explain-last',
    question: 'Explain last move',
    ply: 1,
    userMessage: `U${partial.id}`,
    ...partial,
  }
}

describe('historyMessages', () => {
  it('pairs each ready turn into user + assistant messages, oldest first', () => {
    const turns: CoachTurn[] = [
      turn({ id: 0, status: 'ready', userMessage: 'U0', answer: 'A0' }),
      turn({ id: 1, status: 'ready', userMessage: 'U1', answer: 'A1' }),
    ]
    expect(historyMessages(turns)).toEqual([
      { role: 'user', content: 'U0' },
      { role: 'assistant', content: 'A0' },
      { role: 'user', content: 'U1' },
      { role: 'assistant', content: 'A1' },
    ])
  })

  it('excludes loading and errored turns', () => {
    const turns: CoachTurn[] = [
      turn({ id: 0, status: 'ready', userMessage: 'U0', answer: 'A0' }),
      turn({ id: 1, status: 'loading', userMessage: 'U1' }),
      turn({ id: 2, status: 'error', userMessage: 'U2', error: 'boom' }),
    ]
    expect(historyMessages(turns)).toEqual([
      { role: 'user', content: 'U0' },
      { role: 'assistant', content: 'A0' },
    ])
  })

  it('returns nothing for an empty transcript', () => {
    expect(historyMessages([])).toEqual([])
  })

  it('caps to the most recent MAX_HISTORY_TURNS ready turns, dropping the oldest', () => {
    const total = MAX_HISTORY_TURNS + 3
    const turns: CoachTurn[] = Array.from({ length: total }, (_, i) =>
      turn({ id: i, status: 'ready', userMessage: `U${i}`, answer: `A${i}` }),
    )
    const messages = historyMessages(turns)
    expect(messages).toHaveLength(MAX_HISTORY_TURNS * 2)
    // Oldest kept turn is index `total - MAX_HISTORY_TURNS`; everything before is dropped.
    const firstKept = total - MAX_HISTORY_TURNS
    expect(messages[0]).toEqual({ role: 'user', content: `U${firstKept}` })
    expect(messages[messages.length - 1]).toEqual({ role: 'assistant', content: `A${total - 1}` })
  })
})

describe('canAsk', () => {
  const withBest: CoachPositionContext = {
    fen: 'fen',
    evalText: '0 → 0',
    template: 't',
    recommendedSan: 'Bb5',
  }
  const noBest: CoachPositionContext = { fen: 'fen', evalText: '0 → 0', template: 't' }

  it('always allows the non-revealing intents', () => {
    for (const intent of ['explain-last', 'hint-nudge', 'hint-idea'] as const) {
      expect(canAsk(intent, noBest)).toBe(true)
      expect(canAsk(intent, withBest)).toBe(true)
    }
  })

  it('requires a recommended move for explain-next and hint-move', () => {
    expect(canAsk('explain-next', withBest)).toBe(true)
    expect(canAsk('hint-move', withBest)).toBe(true)
    expect(canAsk('explain-next', noBest)).toBe(false)
    expect(canAsk('hint-move', noBest)).toBe(false)
  })

  it('falls back to bestMoveSan when recommendedSan is absent', () => {
    const ctx: CoachPositionContext = { fen: 'fen', evalText: '0 → 0', template: 't', bestMoveSan: 'Nf3' }
    expect(canAsk('explain-next', ctx)).toBe(true)
  })
})
