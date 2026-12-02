import { gameInsights } from '../review/insights'
import type { PhaseName, ReviewReport } from '../review/summary'
import { CLASS_INFO } from './analysisView'

export interface InsightsPanelProps {
  /** The current game's review report, or undefined until analysis is done. */
  report: ReviewReport | undefined
}

const PHASE_LABEL: Record<PhaseName, string> = {
  opening: 'opening',
  middlegame: 'middlegame',
  endgame: 'endgame',
}

/**
 * Stub for the future cross-game Insights tab. True weakness reports need many
 * games; the viewer has one, so this shows a "coming soon" note plus a light
 * single-game preview (weakest phase + most frequent mistake), clearly labelled
 * as from this game only.
 */
export default function InsightsPanel({ report }: InsightsPanelProps) {
  const insights = report ? gameInsights(report) : undefined

  return (
    <section className="insights-panel" aria-label="Insights">
      <p className="insights-lead">
        <strong>Insights are coming soon.</strong> Cross-game weakness reports need a batch of your games to spot real
        patterns. This viewer has just one, so here is a quick read of it.
      </p>

      {insights && (insights.weakestPhase || insights.frequentError) ? (
        <ul className="insights-preview" aria-label="From this game only">
          <li className="muted insights-preview-label">From this game only:</li>
          {insights.weakestPhase && (
            <li>
              Weakest phase: <strong>{PHASE_LABEL[insights.weakestPhase.phase]}</strong>{' '}
              <span className="muted">({insights.weakestPhase.accuracy.toFixed(1)} accuracy)</span>
            </li>
          )}
          {insights.frequentError && (
            <li>
              Most frequent slip:{' '}
              <strong>
                {insights.frequentError.count}× {CLASS_INFO[insights.frequentError.cls].label.toLowerCase()}
              </strong>
            </li>
          )}
        </ul>
      ) : (
        <p className="muted">Run a review to see a quick read of this game.</p>
      )}
    </section>
  )
}
