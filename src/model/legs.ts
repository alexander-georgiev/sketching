import { legHeight } from './layout'
import type { Cabinet, Settings } from './types'

export const LEG_RADIUS = 20
/** From the body's sides, front and rear to a leg's centre. The plan gives no positions. */
const LEG_INSET = 60

/** One leg near each corner of a cabinet that stands on legs, from the body's left rear corner. */
export function legPositions(cabinet: Cabinet, settings: Settings): { x: number; z: number }[] {
  if (legHeight(cabinet, settings) <= 0) return []
  return [LEG_INSET, cabinet.width - LEG_INSET].flatMap((x) =>
    [LEG_INSET, cabinet.depth - LEG_INSET].map((z) => ({ x, z })),
  )
}
