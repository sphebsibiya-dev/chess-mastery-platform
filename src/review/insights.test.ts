import { describe, expect, it } from 'vitest'
import { gameInsights } from './insights'
import { SUMMARY_CLASS_ORDER, type ClassCounts, type PhaseReport, type ReviewReport } from './summary'
import type { MoveClass } from './types'

function counts(overrides: Partial<Record<MoveClass, { w: number; b: number }>>): ClassCounts {
  const c = {} as ClassCounts
  for (const cls of SUMMARY_CLASS_ORDER) c[cls] = { w: { count: 0 }, b: { count: 0 } }
  for (const [cls, v] of Object.entries(overrides)) {
    c[cls as MoveClass] = { w: { count: v.w }, b: { count: v.b } }
  }
  return c
}

function phase(name: PhaseReport['phase'], w?: number, b?: number, reached = true): PhaseReport {
  return {
    phase: name,
    range: reached ? { start: 1, end: 2 } : undefined,
    accuracy: { w, b },
    grade: {},
  }
}

function report(over: Partial<ReviewReport>): ReviewReport {
  return {
    counts: counts({}),
    rating: {},
    phases: [phase('opening', 90, 92), phase('middlegame', 70, 60), phase('endgame', 85, 80)],
    ...over,
  }
}

describe('gameInsights', () => {
  it('picks the reached phase with the lowest mean accuracy', () => {
    const insights = gameInsights(report({}))
    expect(insights.weakestPhase).toEqual({ phase: 'middlegame', accuracy: 65 })
  })

  it('ignores phases that were not reached', () => {
    const insights = gameInsights(
      report({ phases: [phase('opening', 90, 90), phase('middlegame', undefined, undefined, false), phase('endgame', 50, 50)] }),
    )
    expect(insights.weakestPhase?.phase).toBe('endgame')
  })

  it('reports the most frequent error class across both sides', () => {
    const insights = gameInsights(report({ counts: counts({ inaccuracy: { w: 1, b: 1 }, mistake: { w: 2, b: 1 }, blunder: { w: 1, b: 0 } }) }))
    expect(insights.frequentError).toEqual({ cls: 'mistake', count: 3 })
  })

  it('returns nothing when the game was clean', () => {
    const insights = gameInsights(report({ counts: counts({ best: { w: 5, b: 5 } }) }))
    expect(insights.frequentError).toBeUndefined()
  })
})
