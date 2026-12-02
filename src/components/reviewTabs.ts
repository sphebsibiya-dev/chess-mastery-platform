import type { MoveClass } from '../review/types'
import { CLASS_INFO } from './analysisView'
import type { AnalysisState } from './useGameAnalysis'

export type ReviewTab = 'report' | 'analysis' | 'insights'

export type ReviewTabKey = 'ArrowLeft' | 'ArrowRight' | 'Home' | 'End'

/** Left-to-right tab order once analysis is done. */
export const REVIEW_TABS: readonly ReviewTab[] = ['report', 'analysis', 'insights']

/** The tabs available for a given state: only Analysis until the review is done. */
export function availableTabs(done: boolean): ReviewTab[] {
  return done ? [...REVIEW_TABS] : ['analysis']
}

/**
 * Which tab the review side panel shows. Until analysis is done only Analysis
 * is available (progress, errors, retry). Once done, Report is the default and
 * the user's own choice is kept after that.
 */
export function activeTab(status: AnalysisState['status'], chosen: ReviewTab | null): ReviewTab {
  if (status !== 'done') return 'analysis'
  return chosen ?? 'report'
}

/** Target for arrow / Home / End navigation within the Report | Analysis | Insights tablist. */
export function tabForKey(current: ReviewTab, key: ReviewTabKey, done: boolean): ReviewTab {
  const available = availableTabs(done)
  if (key === 'Home') return available[0]
  if (key === 'End') return available[available.length - 1]
  if (available.length === 1) return available[0]
  const index = Math.max(0, available.indexOf(current))
  const step = key === 'ArrowRight' ? 1 : -1
  const next = (index + step + available.length) % available.length
  return available[next]
}

const PLURAL: Record<MoveClass, string> = {
  brilliant: 'brilliant moves',
  great: 'great moves',
  best: 'best moves',
  excellent: 'excellent moves',
  good: 'good moves',
  book: 'book moves',
  inaccuracy: 'inaccuracies',
  mistake: 'mistakes',
  miss: 'misses',
  blunder: 'blunders',
  forced: 'forced moves',
}

/** Accessible label for a summary count button: 'White: 2 mistakes, go to the first'. */
export function countButtonLabel(color: 'w' | 'b', cls: MoveClass, count: number): string {
  const side = color === 'w' ? 'White' : 'Black'
  const noun = count === 1 ? CLASS_INFO[cls].label.toLowerCase() : PLURAL[cls]
  return `${side}: ${count} ${noun}, go to the first`
}
