import { oppositeSurface, outwardSign, surfaceCoordinate } from './geometry'
import { drillHole, type HoleSpec, type PanelHole, type ProblemOnPanels } from './holes'
import type { Cabinet, Panel, Settings } from './types'

/** The distances between a handle's two holes that the supplier has. */
export const HANDLE_SPACINGS = [96, 128, 160, 192, 224] as const
export type HandleSpacing = (typeof HANDLE_SPACINGS)[number]

export const HANDLE_HOLE_DIAMETER = 5
const FROM_OPENING_EDGE = 45
const FROM_NEAREST_END = 60
/** What has to be left of the door beyond each hole, for the handle's own end. */
export const ROOM_AT_FAR_END = 15

/**
 * Where a door's handle is: near its top on floor cabinets, near its bottom on wall cabinets, or
 * centred at a height in the cabinet body's coordinates.
 */
export type HandlePlace = 'top' | 'bottom' | { centre: number }

export function cabinetHandleSpacing(cabinet: Cabinet, settings: Settings): HandleSpacing {
  const { handleSpacing: own = 'project' } = cabinet
  return own === 'project' ? settings.handleSpacing : own
}

/** The heights of the two holes in the cabinet body's coordinates. */
function holeHeights(door: Panel, place: HandlePlace, spacing: HandleSpacing): number[] {
  if (typeof place === 'object') return [place.centre - spacing / 2, place.centre + spacing / 2]
  return [FROM_NEAREST_END, FROM_NEAREST_END + spacing].map(
    (distance) => surfaceCoordinate(door, place) - outwardSign(place) * distance,
  )
}

/** Drills a vertical handle's two holes straight through a door (plan section 4.8). */
export function drillHandle(
  door: Panel,
  place: HandlePlace,
  spacing: HandleSpacing,
): { holes: PanelHole[]; problems: ProblemOnPanels[] } {
  const heights = holeHeights(door, place, spacing)
  if (
    Math.min(...heights) - ROOM_AT_FAR_END < surfaceCoordinate(door, 'bottom') ||
    Math.max(...heights) + ROOM_AT_FAR_END > surfaceCoordinate(door, 'top') ||
    FROM_OPENING_EDGE + ROOM_AT_FAR_END > door.width
  ) {
    const problem = {
      severity: 'error',
      message: `A handle with holes ${spacing} mm apart does not fit ${door.fullName}${typeof place === 'object' ? ' at its height above the floor' : ''}. Its handle holes are left out.`,
      panelId: door.id,
    } as const
    return { holes: [], problems: [{ panelIds: [door.id], problem }] }
  }

  const openingEdge = oppositeSurface(door.hingeSide!)
  const x = surfaceCoordinate(door, openingEdge) - outwardSign(openingEdge) * FROM_OPENING_EDGE
  // Drilled from the front, where a clean edge matters most.
  const spec: HoleSpec = { purpose: 'handle', diameter: HANDLE_HOLE_DIAMETER, depth: door.thickness }
  const holes = heights.map((y) => drillHole(door, 'front', { x, y, z: 0 }, spec))
  return { holes, problems: [] }
}
