import { describe, expect, it } from 'vitest'
import { ANTHROPIC_URL, ANTHROPIC_VERSION, buildRequest, normalizeBaseUrl, parseResponse } from './providers'
import type { ChatMessage, CoachSettings } from './types'

const user: ChatMessage[] = [{ role: 'user', content: 'USER' }]

const anthropic: CoachSettings = {
  provider: 'anthropic',
  baseUrl: '',
  model: 'claude-3-5-sonnet-latest',
  apiKey: 'sk-ant-123',
}

const openai: CoachSettings = {
  provider: 'openai-compatible',
  baseUrl: 'https://api.openai.com/v1',
  model: 'gpt-4o-mini',
  apiKey: 'sk-x',
}

describe('buildRequest — Anthropic', () => {
  const req = buildRequest(anthropic, 'SYSTEM', user)

  it('posts to the Messages API with the required headers', () => {
    expect(req.url).toBe(ANTHROPIC_URL)
    expect(req.headers['x-api-key']).toBe('sk-ant-123')
    expect(req.headers['anthropic-version']).toBe(ANTHROPIC_VERSION)
    expect(req.headers['anthropic-dangerous-direct-browser-access']).toBe('true')
  })

  it('sends system at the top level and a user-only message, with max_tokens', () => {
    const body = JSON.parse(req.body)
    expect(body.system).toBe('SYSTEM')
    expect(body.messages).toEqual([{ role: 'user', content: 'USER' }])
    expect(typeof body.max_tokens).toBe('number')
    expect(body.model).toBe('claude-3-5-sonnet-latest')
  })
})

describe('buildRequest — OpenAI-compatible', () => {
  const req = buildRequest(openai, 'SYSTEM', user)

  it('posts to /chat/completions with a Bearer key', () => {
    expect(req.url).toBe('https://api.openai.com/v1/chat/completions')
    expect(req.headers.Authorization).toBe('Bearer sk-x')
  })

  it('sends system and user messages', () => {
    const body = JSON.parse(req.body)
    expect(body.messages).toEqual([
      { role: 'system', content: 'SYSTEM' },
      { role: 'user', content: 'USER' },
    ])
    expect(body.model).toBe('gpt-4o-mini')
  })
})

describe('buildRequest — multi-turn history', () => {
  const history: ChatMessage[] = [
    { role: 'user', content: 'Q1' },
    { role: 'assistant', content: 'A1' },
    { role: 'user', content: 'Q2' },
  ]

  it('sends the transcript verbatim for Anthropic', () => {
    const body = JSON.parse(buildRequest(anthropic, 'SYSTEM', history).body)
    expect(body.system).toBe('SYSTEM')
    expect(body.messages).toEqual(history)
  })

  it('prepends only the system message for OpenAI-compatible', () => {
    const body = JSON.parse(buildRequest(openai, 'SYSTEM', history).body)
    expect(body.messages).toEqual([{ role: 'system', content: 'SYSTEM' }, ...history])
  })
})

describe('normalizeBaseUrl', () => {
  it('drops trailing slashes so both forms yield the same endpoint', () => {
    const withSlash = buildRequest({ ...openai, baseUrl: 'https://x/v1/' }, 's', user)
    const noSlash = buildRequest({ ...openai, baseUrl: 'https://x/v1' }, 's', user)
    expect(withSlash.url).toBe('https://x/v1/chat/completions')
    expect(noSlash.url).toBe('https://x/v1/chat/completions')
    expect(normalizeBaseUrl('  https://x/v1///  ')).toBe('https://x/v1')
  })
})

describe('parseResponse', () => {
  it('reads Anthropic content blocks', () => {
    expect(parseResponse('anthropic', { content: [{ type: 'text', text: 'Hi' }] })).toBe('Hi')
  })

  it('reads an OpenAI choice', () => {
    expect(parseResponse('openai-compatible', { choices: [{ message: { content: 'Yo' } }] })).toBe('Yo')
  })

  it('throws on a malformed shape', () => {
    expect(() => parseResponse('anthropic', { foo: 1 })).toThrow()
    expect(() => parseResponse('openai-compatible', { choices: [] })).toThrow()
  })
})
