import { legHeight } from './layout'
import { TEMPLATES } from './templates'
import type { Cabinet, Settings } from './types'

export const LEG_RADIUS = 20
/** From the body's sides, front and rear to a leg's centre. The plan gives no positions. */
const LEG_INSET = 60

/**
 * The legs of a cabinet that stands on them, from the body's left rear corner: one near each corner,
 * and two under a divider, whose load the bottom could not carry on its own.
 */
export function legPositions(cabinet: Cabinet, settings: Settings): { x: number; z: number }[] {
  if (legHeight(cabinet, settings) <= 0) return []
  const middle = TEMPLATES[cabinet.template].hasDivider ? [cabinet.width / 2] : []
  return [LEG_INSET, ...middle, cabinet.width - LEG_INSET].flatMap((x) =>
    [LEG_INSET, cabinet.depth - LEG_INSET].map((z) => ({ x, z })),
  )
}
