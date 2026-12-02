import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import type { CoachProvider, CoachSettings } from '../coach/types'

export interface CoachSettingsDialogProps {
  open: boolean
  settings: CoachSettings
  onSave(next: CoachSettings): void
  onClear(): void
  onClose(): void
}

const PROVIDER_LABELS: Record<CoachProvider, string> = {
  'openai-compatible': 'OpenAI-compatible',
  anthropic: 'Claude (Anthropic)',
}

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'

/**
 * Modal for the BYOK coach: provider, model, base URL (OpenAI-compatible only)
 * and the API key. Key storage is client-side; the browser calls the provider
 * directly. Opened from the gear button in the tab bar.
 */
export default function CoachSettingsDialog({ open, settings, onSave, onClear, onClose }: CoachSettingsDialogProps) {
  const id = useId()
  const [draft, setDraft] = useState<CoachSettings>(settings)
  const dialogRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLElement | null>(null)
  // Keep the latest onClose without re-running the focus effect each render.
  const onCloseRef = useRef(onClose)
  onCloseRef.current = onClose

  // Re-seed the form whenever the dialog opens or the stored settings change.
  useEffect(() => {
    if (open) setDraft(settings)
  }, [open, settings])

  // Focus management: on open move focus into the dialog, trap Tab/Shift+Tab
  // and Escape, and restore focus to the trigger on close.
  useEffect(() => {
    if (!open) return
    triggerRef.current = document.activeElement as HTMLElement | null
    const focusables = () =>
      dialogRef.current ? Array.from(dialogRef.current.querySelectorAll<HTMLElement>(FOCUSABLE)) : []
    focusables()[0]?.focus()

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onCloseRef.current()
        return
      }
      if (e.key !== 'Tab') return
      const items = focusables()
      if (items.length === 0) return
      const first = items[0]
      const last = items[items.length - 1]
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault()
        last.focus()
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault()
        first.focus()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
      triggerRef.current?.focus?.()
    }
  }, [open])

  if (!open) return null

  const update = <K extends keyof CoachSettings>(key: K, value: CoachSettings[K]) =>
    setDraft((d) => ({ ...d, [key]: value }))

  const submit = (e: FormEvent) => {
    e.preventDefault()
    onSave({
      ...draft,
      baseUrl: draft.baseUrl.trim(),
      model: draft.model.trim(),
      apiKey: draft.apiKey.trim(),
    })
    onClose()
  }

  const clear = () => {
    onClear()
    onClose()
  }

  const isOpenAi = draft.provider === 'openai-compatible'

  return (
    <div className="coach-dialog-backdrop" onClick={onClose}>
      <div
        ref={dialogRef}
        className="coach-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby={`${id}-title`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="coach-dialog-header">
          <h2 id={`${id}-title`}>Coach settings</h2>
          <button type="button" className="coach-dialog-close" aria-label="Close" onClick={onClose}>
            ✕
          </button>
        </div>

        <form className="coach-dialog-form" onSubmit={submit}>
          <label htmlFor={`${id}-provider`}>Provider</label>
          <select
            id={`${id}-provider`}
            value={draft.provider}
            onChange={(e) => update('provider', e.target.value as CoachProvider)}
          >
            {(Object.keys(PROVIDER_LABELS) as CoachProvider[]).map((p) => (
              <option key={p} value={p}>
                {PROVIDER_LABELS[p]}
              </option>
            ))}
          </select>

          {isOpenAi && (
            <>
              <label htmlFor={`${id}-base`}>Base URL</label>
              <input
                id={`${id}-base`}
                type="url"
                inputMode="url"
                placeholder="https://api.openai.com/v1"
                value={draft.baseUrl}
                onChange={(e) => update('baseUrl', e.target.value)}
              />
            </>
          )}

          <label htmlFor={`${id}-model`}>Model</label>
          <input
            id={`${id}-model`}
            type="text"
            placeholder={isOpenAi ? 'gpt-4o-mini' : 'claude-3-5-sonnet-latest'}
            value={draft.model}
            onChange={(e) => update('model', e.target.value)}
          />

          <label htmlFor={`${id}-key`}>API key</label>
          <input
            id={`${id}-key`}
            type="password"
            autoComplete="off"
            placeholder={isOpenAi ? 'sk-…' : 'sk-ant-…'}
            value={draft.apiKey}
            onChange={(e) => update('apiKey', e.target.value)}
          />

          <p className="coach-dialog-note muted">
            Stored only in this browser. Your games stay local — only the key and the current position are sent, to your
            chosen provider, when you ask the coach.
          </p>

          <div className="coach-dialog-actions">
            <button type="button" className="coach-panel-btn" onClick={clear}>
              Clear
            </button>
            <button type="submit" className="coach-panel-btn primary">
              Save
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
