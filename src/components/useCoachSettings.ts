import { useCallback, useRef, useState } from 'react'
import { callCoach } from '../coach/llmClient'
import { buildTurnMessage, INTENT_LABELS } from '../coach/prompt'
import { clearCoachSettings, isCoachConfigured, loadCoachSettings, saveCoachSettings } from '../coach/settings'
import { historyMessages } from '../coach/thread'
import type { ChatMessage, CoachIntent, CoachPositionContext, CoachSettings, CoachTurn } from '../coach/types'

/** Extra metadata for a turn: where in the game it was asked. */
export interface SendMeta {
  ply: number
  moveLabel?: string
}

export interface CoachController {
  settings: CoachSettings
  configured: boolean
  /** The persistent transcript, oldest first. */
  turns: CoachTurn[]
  /** True while any turn is still loading. */
  pending: boolean
  /** Persist new settings and apply them to future requests. */
  save(next: CoachSettings): void
  /** Forget the stored key and settings. */
  clear(): void
  /**
   * Ask a quick action for the current position, appending a turn. For the
   * free-text `ask` intent, `freeText` is the typed question: it becomes the
   * turn's question shown in the transcript and is woven into the LLM message.
   */
  send(
    intent: CoachIntent,
    ctx: CoachPositionContext,
    meta: SendMeta,
    freeText?: string,
  ): Promise<void>
  /** Empty the transcript (new game) and void any in-flight turns. */
  clearThread(): void
}

/**
 * Wraps the coach settings store plus a persistent, multi-turn transcript.
 * Settings live in localStorage; the transcript is in-memory only. Each `send`
 * appends a loading turn, sends the prior `ready` turns as history, and updates
 * that turn by id so concurrent requests never clobber each other. A `generation`
 * counter lets `clearThread` void any still-in-flight responses.
 */
export function useCoachSettings(): CoachController {
  const [settings, setSettings] = useState<CoachSettings>(() => loadCoachSettings())
  const [turns, setTurns] = useState<CoachTurn[]>([])
  // Synchronous mirror of `turns`, so `send` can compose history and append a
  // turn without depending on when React flushes a state updater.
  const turnsRef = useRef<CoachTurn[]>([])
  const nextId = useRef(0)
  const generation = useRef(0)

  const setTurnsBoth = useCallback((update: (prev: CoachTurn[]) => CoachTurn[]) => {
    const next = update(turnsRef.current)
    turnsRef.current = next
    setTurns(next)
  }, [])

  const save = useCallback((next: CoachSettings) => {
    saveCoachSettings(next)
    setSettings(next)
  }, [])

  const clear = useCallback(() => {
    clearCoachSettings()
    setSettings(loadCoachSettings())
  }, [])

  const clearThread = useCallback(() => {
    generation.current += 1
    turnsRef.current = []
    setTurns([])
  }, [])

  const send = useCallback(
    async (intent: CoachIntent, ctx: CoachPositionContext, meta: SendMeta, freeText?: string) => {
      const id = nextId.current++
      const askedGeneration = generation.current
      const userMessage = buildTurnMessage(ctx, intent, freeText)
      // The free-text question is shown verbatim; quick actions show their label.
      const question = intent === 'ask' && freeText ? freeText : INTENT_LABELS[intent]

      const loadingTurn: CoachTurn = {
        id,
        intent,
        question,
        ply: meta.ply,
        moveLabel: meta.moveLabel,
        userMessage,
        status: 'loading',
      }

      // Compose history from the turns before this one, then append the new turn.
      const messages: ChatMessage[] = [
        ...historyMessages(turnsRef.current),
        { role: 'user', content: userMessage },
      ]
      setTurnsBoth((prev) => [...prev, loadingTurn])

      const res = await callCoach(settings, messages)

      // Drop the result if the thread was cleared while the request was in flight.
      if (askedGeneration !== generation.current) return

      setTurnsBoth((prev) =>
        prev.map((turn) => {
          if (turn.id !== id) return turn
          return res.ok
            ? { ...turn, status: 'ready', answer: res.text }
            : { ...turn, status: 'error', error: res.error }
        }),
      )
    },
    [settings, setTurnsBoth],
  )

  return {
    settings,
    configured: isCoachConfigured(settings),
    turns,
    pending: turns.some((turn) => turn.status === 'loading'),
    save,
    clear,
    send,
    clearThread,
  }
}
