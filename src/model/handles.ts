import { oppositeSurface, outwardSign, surfaceCoordinate } from './geometry'
import { drillHole, type HoleSpec, type PanelHole, type ProblemOnPanels } from './holes'
import type { Cabinet, Panel, Settings } from './types'

/** The distances between a handle's two holes that the supplier has. */
export const HANDLE_SPACINGS = [96, 128, 160, 192, 224] as const
export type HandleSpacing = (typeof HANDLE_SPACINGS)[number]

export const HANDLE_HOLE_DIAMETER = 5
const FROM_OPENING_EDGE = 45
const FROM_NEAREST_END = 60
/** What has to be left of the door beyond the farther hole, for the handle's own end. */
export const ROOM_AT_FAR_END = 15

/** The end of the door that the handle is near: the top on floor cabinets, the bottom on wall cabinets. */
export type HandleEnd = 'top' | 'bottom'

export function cabinetHandleSpacing(cabinet: Cabinet, settings: Settings): HandleSpacing {
  const { handleSpacing: own = 'project' } = cabinet
  return own === 'project' ? settings.handleSpacing : own
}

/** Drills a vertical handle's two holes straight through a door (plan section 4.8). */
export function drillHandle(
  door: Panel,
  end: HandleEnd,
  spacing: HandleSpacing,
): { holes: PanelHole[]; problems: ProblemOnPanels[] } {
  if (
    FROM_NEAREST_END + spacing + ROOM_AT_FAR_END > door.length ||
    FROM_OPENING_EDGE + ROOM_AT_FAR_END > door.width
  ) {
    const problem = {
      severity: 'error',
      message: `A handle with holes ${spacing} mm apart does not fit ${door.fullName}. Its handle holes are left out.`,
      panelId: door.id,
    } as const
    return { holes: [], problems: [{ panelIds: [door.id], problem }] }
  }

  const openingEdge = oppositeSurface(door.hingeSide!)
  const x = surfaceCoordinate(door, openingEdge) - outwardSign(openingEdge) * FROM_OPENING_EDGE
  // Drilled from the front, where a clean edge matters most.
  const spec: HoleSpec = { purpose: 'handle', diameter: HANDLE_HOLE_DIAMETER, depth: door.thickness }
  const holes = [FROM_NEAREST_END, FROM_NEAREST_END + spacing].map((distance) => {
    const y = surfaceCoordinate(door, end) - outwardSign(end) * distance
    return drillHole(door, 'front', { x, y, z: 0 }, spec)
  })
  return { holes, problems: [] }
}
