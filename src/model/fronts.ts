import { thicknessAxis, toBodyPoint } from './geometry'
import type { Cabinet, Panel, Vec3 } from './types'

/** Whether the panel closes the cabinet's face: a door or a drawer front. */
export function isFront(panel: Panel, cabinet: Cabinet): boolean {
  return thicknessAxis(panel) === 'z' && panel.position.z >= cabinet.depth
}

/** The two hole centres of each handle on a front, in the cabinet body's coordinates. */
export function handlesOn(front: Panel): [Vec3, Vec3][] {
  const points = front.holes
    .filter((hole) => hole.purpose === 'handle')
    .map((hole) => toBodyPoint(front, hole.position))
  return Array.from({ length: Math.floor(points.length / 2) }, (_, index) => [
    points[2 * index]!,
    points[2 * index + 1]!,
  ])
}
