import type { Axis, Panel } from '../types'
import { placeHoles, type PlacedHole } from './holeProblems'

// For tests, and independent of the code that places panels and holes.

const AXES = ['x', 'y', 'z'] as const
const TOLERANCE = 0.001

type Block = Record<Axis, [from: number, to: number]>

const overlap = (a: Block, b: Block) =>
  AXES.every((axis) => Math.min(a[axis][1], b[axis][1]) - Math.max(a[axis][0], b[axis][0]) > TOLERANCE)

/** The space a panel takes up, including where it passes while its drawer opens by `opening`. */
function blockOf(panel: Panel, opening = 0): Block {
  const along = (axis: Axis): [number, number] => {
    const size =
      axis === panel.lengthAxis
        ? panel.length
        : axis === panel.widthAxis
          ? panel.width
          : panel.thickness
    const from = panel.position[axis]
    return [from, from + size + (axis === 'z' && panel.slideOut ? opening : 0)]
  }
  return { x: along('x'), y: along('y'), z: along('z') }
}

/** Pairs of panels in the same place, with the drawers closed or on their way out by `opening`. */
export function findPanelCollisions(panels: Panel[], opening = 0): string[] {
  const drawerOf = (panel: Panel) => panel.slideOut && panel.id.split('-')[1]
  return panels.flatMap((a, index) =>
    panels.slice(index + 1).flatMap((b) => {
      // The panels of one drawer move together.
      const distance = drawerOf(a) && drawerOf(a) === drawerOf(b) ? 0 : opening
      return overlap(blockOf(a, distance), blockOf(b, distance)) ? [`${a.id} / ${b.id}`] : []
    }),
  )
}

/** The square block around a hole, so that this reports rather too much than too little. */
function blockAround({ opening, tip, direction, hole }: PlacedHole): Block {
  const along = (axis: Axis): [number, number] =>
    direction[axis] === 0
      ? [opening[axis] - hole.diameter / 2, opening[axis] + hole.diameter / 2]
      : [Math.min(opening[axis], tip[axis]), Math.max(opening[axis], tip[axis])]
  return { x: along('x'), y: along('y'), z: along('z') }
}

/** A bolt hole is meant to end on the axis of its cam hole. */
const isBoltInCam = (cam: PlacedHole, bolt: PlacedHole) =>
  cam.hole.purpose === 'cam' &&
  bolt.hole.purpose === 'bolt' &&
  AXES.every(
    (axis) => cam.direction[axis] !== 0 || Math.abs(cam.opening[axis] - bolt.tip[axis]) < TOLERANCE,
  )

/** Pairs of holes that meet inside a panel, from the same surface or from different ones. */
export function findHoleCollisions(panels: Panel[]): string[] {
  return panels.flatMap((panel) => {
    const holes = placeHoles([panel])
    return holes.flatMap((a, index) =>
      holes
        .slice(index + 1)
        .filter((b) => !isBoltInCam(a, b) && !isBoltInCam(b, a))
        .filter((b) => overlap(blockAround(a), blockAround(b)))
        .map((b) => `${panel.id}: ${a.hole.purpose} / ${b.hole.purpose}`),
    )
  })
}
