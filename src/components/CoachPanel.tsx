import { useState, type FormEvent } from 'react'
import { COACH_INTENTS, INTENT_LABELS } from '../coach/prompt'
import { canAsk } from '../coach/thread'
import type { CoachPositionContext } from '../coach/types'
import type { CoachController } from './useCoachSettings'

export interface CoachPanelProps {
  coach: CoachController
  /** Grounding for the current position; sent with each quick action. */
  context: CoachPositionContext
  /** Ply the current context belongs to, tagged onto new turns. */
  currentPly: number
  /** '12. Nf3' style label for the current move, tagged onto new turns. */
  currentMoveLabel?: string
  /** Open the BYOK settings dialog (gear / "Add a key"). */
  onOpenSettings(): void
}

/**
 * Bring-your-own-key coach card at the top of the Analysis tab. With a key it is
 * a persistent transcript driven by preset quick-action buttons (explain the
 * last / next move plus the folded-in nudge / idea / show-move hints); the thread
 * survives move navigation and prior turns ride along as history. Without a key
 * it falls back to the v1 template sentence plus an "Add a key" call to action.
 */
export default function CoachPanel({
  coach,
  context,
  currentPly,
  currentMoveLabel,
  onOpenSettings,
}: CoachPanelProps) {
  const { configured, turns, pending } = coach
  const [draft, setDraft] = useState('')

  const send = (intent: (typeof COACH_INTENTS)[number]) => {
    void coach.send(intent, context, { ply: currentPly, moveLabel: currentMoveLabel })
  }

  const submitAsk = (event: FormEvent) => {
    event.preventDefault()
    const text = draft.trim()
    if (!text || pending || !canAsk('ask', context)) return
    void coach.send('ask', context, { ply: currentPly, moveLabel: currentMoveLabel }, text)
    setDraft('')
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
        {configured && turns.length > 0 && (
          <button type="button" className="coach-panel-clear" onClick={coach.clearThread}>
            Clear chat
          </button>
        )}
      </div>

      {configured ? (
        <>
          <div className="coach-transcript" role="log" aria-live="polite">
            {turns.length === 0 ? (
              <p className="muted">Pick a quick action to ask your coach about this game.</p>
            ) : (
              turns.map((turn) => (
                <div key={turn.id} className="coach-turn">
                  <p className="coach-turn-question">
                    {turn.question}
                    {turn.moveLabel ? ` · ${turn.moveLabel}` : ''}
                  </p>
                  {turn.status === 'loading' && <p className="muted">Asking your coach…</p>}
                  {turn.status === 'ready' && turn.answer && (
                    <p className="coach-panel-reply">{turn.answer}</p>
                  )}
                  {turn.status === 'error' && turn.error && (
                    <p className="coach-panel-error" role="alert">
                      {turn.error}
                    </p>
                  )}
                </div>
              ))
            )}
          </div>

          <div className="coach-panel-tiers" role="group" aria-label="Ask the coach">
            {COACH_INTENTS.map((intent) => (
              <button
                key={intent}
                type="button"
                className="coach-panel-btn"
                disabled={pending || !canAsk(intent, context)}
                onClick={() => send(intent)}
              >
                {INTENT_LABELS[intent]}
              </button>
            ))}
          </div>

          <form className="coach-panel-ask" onSubmit={submitAsk}>
            <input
              type="text"
              className="coach-panel-input"
              placeholder="Ask your coach anything…"
              aria-label="Ask the coach a question"
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              disabled={pending}
            />
            <button
              type="submit"
              className="coach-panel-btn primary"
              disabled={pending || draft.trim().length === 0 || !canAsk('ask', context)}
            >
              Send
            </button>
          </form>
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
