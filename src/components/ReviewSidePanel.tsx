import { useEffect, useId, useMemo, useRef, useState, type ComponentProps, type KeyboardEvent } from 'react'
import { uciToSan } from '../chess/uci'
import { pvToLine } from '../chess/pvLine'
import type { CoachPlayerMoment, CoachPositionContext } from '../coach/types'
import type { MoveClass } from '../review/types'
import { explainMove } from '../review/explain'
import { summarizeReview } from '../review/summary'
import { formatEval } from './analysisView'
import AnalysisPanel from './AnalysisPanel'
import CoachPanel from './CoachPanel'
import CoachSettingsDialog from './CoachSettingsDialog'
import InsightsPanel from './InsightsPanel'
import ReviewCoach, { type ReviewCoachArrow } from './ReviewCoach'
import ReviewSummary from './ReviewSummary'
import { activeTab, availableTabs, tabForKey, type ReviewTab, type ReviewTabKey } from './reviewTabs'
import { useCoachSettings } from './useCoachSettings'

type ReviewSidePanelProps = ComponentProps<typeof AnalysisPanel> & {
  /** White's win% for every position analysed so far. */
  whiteWp: readonly number[]
  /**
   * Ask the board to show a preview FEN (Show best / Show follow-up / Retry).
   * The optional arrows are drawn on `fen`'s position key once the preview
   * settles; pass null to clear the preview.
   */
  onPreviewFen(fen: string | null, arrows?: ReviewCoachArrow[]): void
  /** Ask the board to enter Retry mode. */
  onRetry(): void
  /** True while the board is in Retry mode (dragging enabled). */
  retryActive: boolean
  /** Feedback message after a Retry attempt, or null for none. */
  retryMessage: string | null
  /**
   * The resolved side the player is on (always definite): `game.userColor` for
   * online imports, else derived from the board orientation for pasted PGN.
   */
  playerColor: 'w' | 'b'
}

/** Classifications worth surfacing as the player's own mistakes. */
const NOTABLE_CLASSES: ReadonlySet<MoveClass> = new Set<MoveClass>([
  'inaccuracy',
  'mistake',
  'miss',
  'blunder',
])

const TAB_LABELS: Record<ReviewTab, string> = {
  report: 'Report',
  analysis: 'Analysis',
  insights: 'Insights',
}

/**
 * Report / Analysis / Insights tabs under the board, plus a gear button that
 * opens the BYOK coach settings dialog. Report is the default once analysis is
 * done; until then only Analysis (progress, errors, guided coach) is available.
 */
export default function ReviewSidePanel({
  whiteWp,
  onPreviewFen,
  onRetry,
  retryActive,
  retryMessage,
  playerColor,
  ...panelProps
}: ReviewSidePanelProps) {
  const { analysis, game, ply, onSelectPly } = panelProps
  const { state } = analysis
  const [chosen, setChosen] = useState<ReviewTab | null>(null)
  const tab = activeTab(state.status, chosen)
  const id = useId()
  const done = state.status === 'done'

  const coach = useCoachSettings()
  const [settingsOpen, setSettingsOpen] = useState(false)

  const reviews = done ? state.reviews : undefined
  const report = useMemo(
    () => (reviews ? summarizeReview(game, reviews, whiteWp) : undefined),
    [game, reviews, whiteWp],
  )

  const startReview = () => {
    onSelectPly(1)
    setChosen('analysis')
  }

  const tabs = availableTabs(done)

  const selectTab = (key: ReviewTab) => setChosen(done ? key : null)

  const onTabKeyDown = (event: KeyboardEvent<HTMLButtonElement>, current: ReviewTab) => {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return
    event.preventDefault()
    event.stopPropagation()
    const target = tabForKey(current, event.key as ReviewTabKey, done)
    setChosen(done ? target : null)
    document.getElementById(`${id}-tab-${target}`)?.focus()
  }

  // Current move and its review (for the coach cards).
  const currentMove = ply > 0 ? game.moves[ply - 1] : undefined
  const currentReview = reviews?.[ply - 1]
  const positions = analysis.positions
  const posBefore = positions[ply - 1]
  const posAfter = positions[ply]
  // The position currently on the board: posAfter for ply > 0, the start
  // position at ply 0. Drives `show-next` (best move to play from here).
  const current = positions[ply]
  const opening = done ? state.opening : undefined

  // The BYOK CoachPanel is available at any analysed position, including the
  // start (ply 0) where no move has been played yet.
  const showCoachPanel = tab === 'analysis' && done && current !== undefined
  // The guided ReviewCoach (board preview / retry) still needs a played move.
  const showReviewCoach =
    showCoachPanel &&
    ply > 0 &&
    currentMove !== undefined &&
    currentReview !== undefined &&
    posBefore !== undefined &&
    posAfter !== undefined

  // '12. Nf3' style label for the current move, tagged onto coach turns.
  const coachMoveLabel = currentMove
    ? `${currentMove.moveNumber}${currentMove.color === 'w' ? '.' : '...'} ${currentMove.san}`
    : undefined

  // Context for the BYOK coach card: the position the player faced, the engine
  // verdict, the v1 template sentence used as grounding, the recommended and
  // played continuations (decision point), plus the current board position and
  // the best move to play from it (forward-looking "show next move"). At ply 0
  // there is no played move, so only the start-position fields are provided.
  const coachContext: CoachPositionContext | undefined = useMemo(() => {
    if (!showCoachPanel || current === undefined) return undefined
    const nextMoveSan = current.bestMove ? uciToSan(current.fen, current.bestMove) : undefined
    const nextLineSan = pvToLine(current.fen, current.pv).map((m) => m.san)

    // Whole-game context: the full played main line and the player's own notable
    // moves so far. Both describe the game already played, so they carry no
    // forward-looking engine recommendation and are safe for every intent.
    const gameMovesSan = game.moves.map((m) => m.san)
    const playerMoments: CoachPlayerMoment[] = (reviews ?? []).flatMap((review, i) => {
      const mv = game.moves[i]
      if (!mv || mv.color !== playerColor || !NOTABLE_CLASSES.has(review.cls)) return []
      const label = `${mv.moveNumber}${mv.color === 'w' ? '.' : '...'} ${mv.san}`
      return [{ moveLabel: label, cls: review.cls }]
    })

    if (
      ply > 0 &&
      currentMove !== undefined &&
      currentReview !== undefined &&
      posBefore !== undefined &&
      posAfter !== undefined
    ) {
      const recommendedSan = posBefore.bestMove
        ? uciToSan(posBefore.fen, posBefore.bestMove)
        : undefined
      const bestLineSan = pvToLine(posBefore.fen, posBefore.pv).map((m) => m.san)
      const playedLineSan = pvToLine(posAfter.fen, posAfter.pv).map((m) => m.san)
      return {
        fen: currentMove.fenBefore,
        move: { san: currentMove.san, moveNumber: currentMove.moveNumber, color: currentMove.color },
        classification: currentReview.cls,
        bestMoveSan: currentReview.bestMoveSan,
        playerColor,
        evalText: `${formatEval(posBefore.eval)} → ${formatEval(posAfter.eval)}`,
        template: explainMove(currentReview, { move: currentMove, posBefore, posAfter, opening }),
        recommendedSan,
        bestLineSan,
        playedLineSan,
        currentFen: current.fen,
        nextMoveSan,
        nextLineSan,
        gameMovesSan,
        currentPly: ply,
        playerMoments,
      }
    }

    // Start position (ply 0): no played move, only a forward-looking context.
    return {
      fen: current.fen,
      playerColor,
      evalText: formatEval(current.eval),
      template: 'Start position.',
      currentFen: current.fen,
      nextMoveSan,
      nextLineSan,
      gameMovesSan,
      currentPly: ply,
      playerMoments,
    }
  }, [showCoachPanel, current, game, playerColor, reviews, ply, currentMove, currentReview, posBefore, posAfter, opening])

  // Keep the transcript across move navigation, but start fresh on a new game.
  // `game.id` is stable within one imported game.
  useEffect(() => {
    coach.clearThread()
  }, [game.id, coach.clearThread])

  // FIX #2: When the coach transitions from visible to hidden (tab switch,
  // ply → 0, or analysis reset), clear all guided-review board state so the
  // board does not stay at a stale preview FEN and dragging is disabled.
  const prevShowCoachRef = useRef(showReviewCoach)
  useEffect(() => {
    const wasShown = prevShowCoachRef.current
    prevShowCoachRef.current = showReviewCoach
    if (wasShown && !showReviewCoach) {
      onPreviewFen(null)
    }
  }, [showReviewCoach, onPreviewFen])

  return (
    <div className="review-side">
      <div className="review-tabs-row">
        <div className="review-tabs" role="tablist" aria-label="Review">
          {tabs.map((key) => (
            <button
              key={key}
              type="button"
              role="tab"
              id={`${id}-tab-${key}`}
              aria-controls={`${id}-panel`}
              aria-selected={tab === key}
              tabIndex={tab === key ? 0 : -1}
              onClick={() => selectTab(key)}
              onKeyDown={(event) => onTabKeyDown(event, key)}
            >
              {TAB_LABELS[key]}
            </button>
          ))}
        </div>
        <button
          type="button"
          className="review-settings-gear"
          aria-label="Coach settings"
          aria-haspopup="dialog"
          onClick={() => setSettingsOpen(true)}
        >
          ⚙
        </button>
      </div>

      <div role="tabpanel" id={`${id}-panel`} aria-labelledby={`${id}-tab-${tab}`}>
        {tab === 'report' && done && report ? (
          <ReviewSummary
            game={game}
            accuracy={state.accuracy}
            opening={state.opening}
            report={report}
            onSelectPly={onSelectPly}
            onStartReview={startReview}
          />
        ) : tab === 'insights' && done ? (
          <InsightsPanel report={report} />
        ) : (
          <>
            {showCoachPanel && coachContext && (
              <CoachPanel
                coach={coach}
                context={coachContext}
                currentPly={ply}
                currentMoveLabel={coachMoveLabel}
                onOpenSettings={() => setSettingsOpen(true)}
              />
            )}
            <AnalysisPanel {...panelProps} />
            {showReviewCoach && (
              <ReviewCoach
                key={ply}
                review={currentReview}
                move={currentMove}
                posBefore={posBefore}
                posAfter={posAfter}
                opening={opening}
                retryActive={retryActive}
                retryMessage={retryMessage}
                onPreviewFen={onPreviewFen}
                onRetry={onRetry}
                onSelectPly={onSelectPly}
                ply={ply}
                total={game.moves.length}
              />
            )}
          </>
        )}
      </div>

      <CoachSettingsDialog
        open={settingsOpen}
        settings={coach.settings}
        onSave={coach.save}
        onClear={coach.clear}
        onClose={() => setSettingsOpen(false)}
      />
    </div>
  )
}
