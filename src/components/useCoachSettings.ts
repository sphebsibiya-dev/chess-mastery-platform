import { useCallback, useRef, useState } from 'react'
import { callCoach } from '../coach/llmClient'
import { clearCoachSettings, isCoachConfigured, loadCoachSettings, saveCoachSettings } from '../coach/settings'
import type { CoachRequestContext, CoachSettings } from '../coach/types'

/** State of the in-flight coach request. */
export type CoachStatus = 'idle' | 'loading' | 'ready' | 'error'

export interface CoachController {
  settings: CoachSettings
  configured: boolean
  status: CoachStatus
  /** The latest coach reply, when `status === 'ready'`. */
  result: string | null
  /** The latest error message, when `status === 'error'`. */
  error: string | null
  /** Persist new settings and apply them to future requests. */
  save(next: CoachSettings): void
  /** Forget the stored key and settings. */
  clear(): void
  /** Run a coach request for the given context. */
  ask(ctx: CoachRequestContext): Promise<void>
  /** Drop the current reply / error and cancel any in-flight request's effect. */
  reset(): void
}

/**
 * Wraps the coach settings store plus one in-flight request. Settings live in
 * localStorage; `ask` is guarded by a request id so a stale response (e.g. after
 * the user moved on) cannot overwrite a newer one.
 */
export function useCoachSettings(): CoachController {
  const [settings, setSettings] = useState<CoachSettings>(() => loadCoachSettings())
  const [status, setStatus] = useState<CoachStatus>('idle')
  const [result, setResult] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const requestId = useRef(0)

  const save = useCallback((next: CoachSettings) => {
    saveCoachSettings(next)
    setSettings(next)
  }, [])

  const clear = useCallback(() => {
    clearCoachSettings()
    setSettings(loadCoachSettings())
  }, [])

  const reset = useCallback(() => {
    requestId.current += 1
    setStatus('idle')
    setResult(null)
    setError(null)
  }, [])

  const ask = useCallback(
    async (ctx: CoachRequestContext) => {
      const id = ++requestId.current
      setStatus('loading')
      setResult(null)
      setError(null)
      const res = await callCoach(settings, ctx)
      if (id !== requestId.current) return
      if (res.ok) {
        setResult(res.text)
        setStatus('ready')
      } else {
        setError(res.error)
        setStatus('error')
      }
    },
    [settings],
  )

  return {
    settings,
    configured: isCoachConfigured(settings),
    status,
    result,
    error,
    save,
    clear,
    ask,
    reset,
  }
}
