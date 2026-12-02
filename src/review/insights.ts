import type { PhaseName, ReviewReport } from './summary'
import type { MoveClass } from './types'

/** Error classes, worst last; used to rank "most frequent mistake". */
export const ERROR_CLASSES: readonly MoveClass[] = ['inaccuracy', 'mistake', 'miss', 'blunder']

export interface PhaseWeakness {
  phase: PhaseName
  /** Mean accuracy across the sides that played in the phase, 0..100. */
  accuracy: number
}

export interface FrequentError {
  cls: MoveClass
  /** Combined count across both sides. */
  count: number
}

export interface GameInsights {
  /** Reached phase with the lowest mean accuracy, if any phase was reached. */
  weakestPhase?: PhaseWeakness
  /** Most common error class in the game, if any error was made. */
  frequentError?: FrequentError
}

/**
 * A single-game "preview" of the kind of content the Insights tab will one day
 * aggregate across many games: the weakest phase and the most frequent mistake.
 * Pure; derived only from the already-computed review report.
 */
export function gameInsights(report: ReviewReport): GameInsights {
  let weakestPhase: PhaseWeakness | undefined
  for (const phase of report.phases) {
    if (!phase.range) continue
    const accs = [phase.accuracy.w, phase.accuracy.b].filter((a): a is number => a !== undefined)
    if (accs.length === 0) continue
    const mean = accs.reduce((sum, a) => sum + a, 0) / accs.length
    if (!weakestPhase || mean < weakestPhase.accuracy) {
      weakestPhase = { phase: phase.phase, accuracy: mean }
    }
  }

  let frequentError: FrequentError | undefined
  for (const cls of ERROR_CLASSES) {
    const count = report.counts[cls].w.count + report.counts[cls].b.count
    if (count === 0) continue
    if (!frequentError || count > frequentError.count) {
      frequentError = { cls, count }
    }
  }

  return { weakestPhase, frequentError }
}
