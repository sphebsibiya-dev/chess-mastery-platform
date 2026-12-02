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
  const move = { san: 'Nf3', moveNumber: 3, color: 'w' } as const
  const withBest: CoachPositionContext = {
    fen: 'fen',
    move,
    evalText: '0 → 0',
    template: 't',
    recommendedSan: 'Bb5',
    currentFen: 'curr',
    nextMoveSan: 'd4',
  }
  const noBest: CoachPositionContext = {
    fen: 'fen',
    move,
    evalText: '0 → 0',
    template: 't',
    currentFen: 'curr',
  }

  it('always allows the non-revealing intents when a move was played', () => {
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
    const ctx: CoachPositionContext = {
      fen: 'fen',
      move,
      evalText: '0 → 0',
      template: 't',
      bestMoveSan: 'Nf3',
      currentFen: 'curr',
    }
    expect(canAsk('explain-next', ctx)).toBe(true)
  })

  it('requires nextMoveSan for show-next', () => {
    expect(canAsk('show-next', withBest)).toBe(true)
    expect(canAsk('show-next', noBest)).toBe(false)
  })

  it('always allows ask (free text), even with no move or best move', () => {
    const start: CoachPositionContext = {
      fen: 'fen',
      evalText: '0',
      template: 'Start position.',
      currentFen: 'fen',
    }
    expect(canAsk('ask', start)).toBe(true)
    expect(canAsk('ask', withBest)).toBe(true)
  })

  it('disables the played-move actions at the start position (no move)', () => {
    const start: CoachPositionContext = {
      fen: 'fen',
      evalText: '0',
      template: 'Start position.',
      currentFen: 'fen',
      nextMoveSan: 'e4',
    }
    for (const intent of ['explain-last', 'explain-next', 'hint-nudge', 'hint-idea', 'hint-move'] as const) {
      expect(canAsk(intent, start)).toBe(false)
    }
    // Forward-looking actions are still available at ply 0.
    expect(canAsk('show-next', start)).toBe(true)
    expect(canAsk('ask', start)).toBe(true)
  })
})
