import { HINT_TIERS, HINT_TIER_LABELS } from '../coach/prompt'
import type { CoachRequestContext, HintTier } from '../coach/types'
import type { CoachController } from './useCoachSettings'

export interface CoachPanelProps {
  coach: CoachController
  /** Position context for the current move, minus the tier (filled on ask). */
  context: Omit<CoachRequestContext, 'tier'>
  /** Open the BYOK settings dialog (gear / "Add a key"). */
  onOpenSettings(): void
}

/**
 * Bring-your-own-key coach card in the Analysis tab. With a key, three tier
 * buttons ask the user's own LLM for a nudge / idea / full move. Without a key
 * it falls back to the v1 template sentence plus an "Add a key" call to action.
 */
export default function CoachPanel({ coach, context, onOpenSettings }: CoachPanelProps) {
  const { configured, status, result, error } = coach
  const loading = status === 'loading'

  const ask = (tier: HintTier) => {
    void coach.ask({ ...context, tier })
  }

  return (
    <section className="coach-panel" aria-label="Coach">
      <div className="coach-panel-header">
        <span className="coach-panel-title">
          <span className="coach-panel-mascot" aria-hidden="true">
            🐟
          </span>
          Coach
        </span>
        {!configured && <span className="coach-panel-badge muted">No key</span>}
      </div>

      {configured ? (
        <>
          <div className="coach-panel-tiers" role="group" aria-label="Ask the coach">
            {HINT_TIERS.map((tier) => (
              <button
                key={tier}
                type="button"
                className="coach-panel-btn"
                disabled={loading}
                onClick={() => ask(tier)}
              >
                {HINT_TIER_LABELS[tier]}
              </button>
            ))}
          </div>

          <div className="coach-panel-output" aria-live="polite">
            {loading && <p className="muted">Asking your coach…</p>}
            {status === 'ready' && result && <p className="coach-panel-reply">{result}</p>}
            {status === 'error' && error && (
              <p className="coach-panel-error" role="alert">
                {error}
              </p>
            )}
            {status === 'idle' && <p className="muted">Pick a hint level to ask your coach about this move.</p>}
          </div>
        </>
      ) : (
        <div className="coach-panel-fallback">
          <p className="coach-panel-reply">{context.template}</p>
          <p className="muted">Add your own LLM key to get live coaching with escalating hints.</p>
          <button type="button" className="coach-panel-btn primary" onClick={onOpenSettings}>
            Add a key
          </button>
        </div>
      )}
    </section>
  )
}
