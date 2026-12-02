/**
 * Resolve a definite player colour for the coach.
 *
 * Online imports carry the user's side in `userColor`, which always wins (the
 * board's Flip button must not change whose side the coach reasons from). Pasted
 * PGN has no known user, so we fall back to the board `orientation` the player
 * chose: viewing from Black's side means they are playing Black, otherwise White.
 */
export function resolvePlayerColor(
  userColor: 'w' | 'b' | undefined,
  orientation: 'white' | 'black',
): 'w' | 'b' {
  return userColor ?? (orientation === 'black' ? 'b' : 'w')
}
