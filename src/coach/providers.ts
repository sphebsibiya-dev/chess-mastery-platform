import type { ChatMessage, CoachProvider, CoachSettings, LlmRequest } from './types'

/** Native Claude Messages endpoint. */
export const ANTHROPIC_URL = 'https://api.anthropic.com/v1/messages'
/** Pinned Anthropic API version. */
export const ANTHROPIC_VERSION = '2023-06-01'
/** Reply length cap; coach answers are short. */
export const COACH_MAX_TOKENS = 512

/** Trim surrounding whitespace and any trailing slashes from a base URL. */
export function normalizeBaseUrl(baseUrl: string): string {
  return baseUrl.trim().replace(/\/+$/, '')
}

/**
 * Builds the single HTTP request for the configured provider.
 *
 * - `anthropic` → POST to the Messages API with `x-api-key`, the pinned
 *   `anthropic-version`, and the `anthropic-dangerous-direct-browser-access`
 *   header that allows the direct-from-browser CORS call. The system prompt
 *   rides the top-level `system` field; `messages` carry the conversation.
 * - `openai-compatible` → POST to `{baseUrl}/chat/completions` with a Bearer
 *   key and the system prompt prepended to the conversation as a `system`
 *   message.
 *
 * `messages` is the full transcript (prior turns as history) oldest first,
 * ending with the current user turn.
 */
export function buildRequest(
  settings: CoachSettings,
  system: string,
  messages: ChatMessage[],
): LlmRequest {
  if (settings.provider === 'anthropic') {
    return {
      url: ANTHROPIC_URL,
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': settings.apiKey,
        'anthropic-version': ANTHROPIC_VERSION,
        'anthropic-dangerous-direct-browser-access': 'true',
      },
      body: JSON.stringify({
        model: settings.model,
        max_tokens: COACH_MAX_TOKENS,
        system,
        messages,
      }),
    }
  }

  return {
    url: `${normalizeBaseUrl(settings.baseUrl)}/chat/completions`,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${settings.apiKey}`,
    },
    body: JSON.stringify({
      model: settings.model,
      max_tokens: COACH_MAX_TOKENS,
      messages: [{ role: 'system', content: system }, ...messages],
    }),
  }
}

/**
 * Pulls the assistant text out of a provider response, throwing on a shape that
 * does not carry any. The caller maps the throw to a user-readable error.
 */
export function parseResponse(provider: CoachProvider, json: unknown): string {
  if (provider === 'anthropic') {
    const content = (json as { content?: unknown })?.content
    if (Array.isArray(content)) {
      const text = content
        .filter((block): block is { type: string; text: string } => {
          return !!block && (block as { type?: unknown }).type === 'text' && typeof (block as { text?: unknown }).text === 'string'
        })
        .map((block) => block.text)
        .join('')
        .trim()
      if (text) return text
    }
    throw new Error('The Claude response had no text content.')
  }

  const text = (json as { choices?: { message?: { content?: unknown } }[] })?.choices?.[0]?.message?.content
  if (typeof text === 'string' && text.trim()) return text.trim()
  throw new Error('The provider response had no message content.')
}
