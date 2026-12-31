import { legHeight } from './layout'
import { TEMPLATES } from './templates'
import type { Cabinet, Panel, Settings, Vec3 } from './types'

/**
 * The body's left, lower, rear corner, from the wall's left end at floor level. A sink base has no
 * thin back, but stands as far from the wall as its neighbours, so that all fronts line up.
 */
export function bodyOrigin(cabinet: Cabinet, settings: Settings): Vec3 {
  return {
    x: cabinet.x,
    y: cabinet.heightAboveFloor + legHeight(cabinet, settings),
    z: settings.thinBackThickness,
  }
}

/**
 * Turns a cabinet and the project settings into its drilled panels (plan section 4). A design that
 * cannot be built still gets its panels, but without the holes that would be wrong, and with the
 * reason in `problems`.
 */
export function generatePanels(cabinet: Cabinet, settings: Settings): Panel[] {
  return TEMPLATES[cabinet.template].buildPanels(cabinet, settings)
}
