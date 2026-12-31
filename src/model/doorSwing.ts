import { surfaceCoordinate } from './geometry'
import type { Panel } from './types'

/** Under 90, so that open doors of neighbouring cabinets and their handles do not meet. */
const OPEN_DEGREES = 80

export interface DoorSwing {
  /** The upright line that the door turns about, in the cabinet body's coordinates. */
  x: number
  z: number
  /** Around the y axis, in radians. Positive turns z towards x. */
  angle: number
}

/**
 * How a door opens in the 3D view. A concealed hinge moves the door inwards as it turns, so that
 * its outer front edge hardly moves. Turning about that edge comes close, and keeps the door clear
 * of the cabinet's side and of whatever stands next to it.
 */
export function doorSwing(door: Panel): DoorSwing {
  const degrees = door.hingeSide === 'left' ? -OPEN_DEGREES : OPEN_DEGREES
  return {
    x: surfaceCoordinate(door, door.hingeSide!),
    z: surfaceCoordinate(door, 'front'),
    angle: (degrees * Math.PI) / 180,
  }
}
