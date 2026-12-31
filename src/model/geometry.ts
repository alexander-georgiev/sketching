import type { Axis, Panel, PanelPoint, PanelSurface, Vec3 } from './types'

const SURFACES: Record<PanelSurface, { axis: Axis; outward: 1 | -1; opposite: PanelSurface }> = {
  left: { axis: 'x', outward: -1, opposite: 'right' },
  right: { axis: 'x', outward: 1, opposite: 'left' },
  bottom: { axis: 'y', outward: -1, opposite: 'top' },
  top: { axis: 'y', outward: 1, opposite: 'bottom' },
  rear: { axis: 'z', outward: -1, opposite: 'front' },
  front: { axis: 'z', outward: 1, opposite: 'rear' },
}

/**
 * The surface that hole positions are measured from along each axis. Depth is measured from the
 * front, because that is the banded edge where panels are flush with each other.
 */
const DATUMS: Record<Axis, PanelSurface> = { x: 'left', y: 'bottom', z: 'front' }

export const surfaceAxis = (surface: PanelSurface): Axis => SURFACES[surface].axis
export const outwardSign = (surface: PanelSurface): 1 | -1 => SURFACES[surface].outward
export const oppositeSurface = (surface: PanelSurface): PanelSurface => SURFACES[surface].opposite

export function thicknessAxis({ lengthAxis, widthAxis }: Panel): Axis {
  return (['x', 'y', 'z'] as const).find((axis) => axis !== lengthAxis && axis !== widthAxis)!
}

/** The three surfaces of a panel that its holes are measured from. */
export function panelDatums(panel: Panel): Record<keyof PanelPoint, PanelSurface> {
  return {
    length: DATUMS[panel.lengthAxis],
    width: DATUMS[panel.widthAxis],
    thickness: DATUMS[thicknessAxis(panel)],
  }
}

/** Whether the surface is one of the panel's two large faces, rather than an edge. */
export function isFace(panel: Panel, surface: PanelSurface): boolean {
  return surfaceAxis(surface) === thicknessAxis(panel)
}

/** The panel's extent along each axis. */
export function panelExtent(panel: Panel): Vec3 {
  const extent: Vec3 = { x: panel.thickness, y: panel.thickness, z: panel.thickness }
  extent[panel.lengthAxis] = panel.length
  extent[panel.widthAxis] = panel.width
  return extent
}

/** Where a surface of the panel lies along its axis, in the cabinet body's coordinates. */
export function surfaceCoordinate(panel: Panel, surface: PanelSurface): number {
  const axis = surfaceAxis(surface)
  return panel.position[axis] + (outwardSign(surface) > 0 ? panelExtent(panel)[axis] : 0)
}

/** Converts a point in the cabinet body's coordinates to distances from the panel's datums. */
export function toPanelPoint(panel: Panel, point: Vec3): PanelPoint {
  const distance = (datum: PanelSurface) =>
    // Adding 0 turns -0 into 0.
    (surfaceCoordinate(panel, datum) - point[surfaceAxis(datum)]) * outwardSign(datum) + 0
  const { length, width, thickness } = panelDatums(panel)
  return { length: distance(length), width: distance(width), thickness: distance(thickness) }
}