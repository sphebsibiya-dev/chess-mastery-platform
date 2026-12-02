import { buildSystemPrompt, buildUserMessage } from './prompt'
import { buildRequest, parseResponse } from './providers'
import { isCoachConfigured } from './settings'
import type { CoachRequestContext, CoachResult, CoachSettings } from './types'

/** Minimal response shape the client needs from a fetch implementation. */
export interface CoachFetchResponse {
  ok: boolean
  status: number
  json(): Promise<unknown>
}

/** The slice of `fetch` the coach uses, so tests can inject a fake. */
export type CoachFetch = (
  url: string,
  init: { method: string; headers: Record<string, string>; body: string },
) => Promise<CoachFetchResponse>

/** User-readable message for a failed HTTP status. */
function httpError(status: number): string {
  if (status === 401 || status === 403) {
    return `Authentication failed (${status}). Check your API key in Coach settings.`
  }
  if (status === 429) return 'Rate limited by the provider (429). Try again in a moment.'
  if (status >= 500) return `The provider had an error (${status}). Try again shortly.`
  return `The request failed (${status}).`
}

/**
 * Runs one coach request against the user's configured provider: builds the
 * prompt + HTTP request, does a single fetch, and maps every failure
 * (unconfigured, HTTP error, malformed body, network throw) to a
 * `{ ok: false, error }`. Nothing but the key and the position context leaves
 * the browser, and only on this explicit call.
 */
export async function callCoach(
  settings: CoachSettings,
  ctx: CoachRequestContext,
  fetchImpl: CoachFetch = fetch as unknown as CoachFetch,
): Promise<CoachResult> {
  if (!isCoachConfigured(settings)) {
    return { ok: false, error: 'Add an API key in Coach settings to use the coach.' }
  }

  const request = buildRequest(settings, buildSystemPrompt(), buildUserMessage(ctx))

  let response: CoachFetchResponse
  try {
    response = await fetchImpl(request.url, {
      method: 'POST',
      headers: request.headers,
      body: request.body,
    })
  } catch {
    return { ok: false, error: 'Could not reach the provider. Check your connection and base URL.' }
  }

  if (!response.ok) return { ok: false, error: httpError(response.status) }

  try {
    const json = await response.json()
    return { ok: true, text: parseResponse(settings.provider, json) }
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Could not read the provider response.' }
  }
}
