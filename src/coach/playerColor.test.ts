import { describe, expect, it } from 'vitest'
import { resolvePlayerColor } from './playerColor'

describe('resolvePlayerColor', () => {
  it('uses userColor when set, ignoring orientation (online imports)', () => {
    // A White player viewing from Black (Flip) is still playing White.
    expect(resolvePlayerColor('w', 'black')).toBe('w')
    // A Black player viewing from White is still playing Black.
    expect(resolvePlayerColor('b', 'white')).toBe('b')
    expect(resolvePlayerColor('w', 'white')).toBe('w')
    expect(resolvePlayerColor('b', 'black')).toBe('b')
  })

  it('falls back to orientation when userColor is undefined (pasted PGN)', () => {
    expect(resolvePlayerColor(undefined, 'black')).toBe('b')
    expect(resolvePlayerColor(undefined, 'white')).toBe('w')
  })
})
