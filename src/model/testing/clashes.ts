import type { Axis, Panel, Vec3 } from '../types'
import { extentOf, placeHoles, type PlacedHole } from './holeProblems'

// For tests. Like holeProblems.ts, it does not use the code that places shelves and holes.

const AXES = ['x', 'y', 'z'] as const
const TOLERANCE = 0.001
/** Half the length of the hinge, which is about 60. */
const HINGE_REACH = 30

type Extent = Record<Axis, [from: number, to: number]>

const centreLine = ({ opening, tip }: PlacedHole): Extent => {
  const along = (axis: Axis): [number, number] => [
    Math.min(opening[axis], tip[axis]),
    Math.max(opening[axis], tip[axis]),
  ]
  return { x: along('x'), y: along('y'), z: along('z') }
}

/** Between two lines that each run along an axis. */
function distance(a: Extent, b: Extent): number {
  return Math.hypot(...AXES.map((axis) => Math.max(0, a[axis][0] - b[axis][1], b[axis][0] - a[axis][1])))
}

/** A bolt hole in a panel's end and the cam hole it leads to are meant to meet. */
const isFitting = (a: PlacedHole, b: PlacedHole) =>
  (a.hole.purpose === 'bolt' && b.hole.purpose === 'cam' && !a.inFace) ||
  (a.hole.purpose === 'cam' && b.hole.purpose === 'bolt' && !b.inFace)

const name = ({ panel, hole, opening: { x, y, z } }: PlacedHole) =>
  `${panel.id} ${hole.purpose} at ${x}, ${y}, ${z}`

/** Pairs of holes that run into each other inside a panel, from the same or from different faces. */
export function findHoleCollisions(panels: Panel[]): string[] {
  return panels.flatMap((panel) => {
    const holes = placeHoles([panel])
    const lines = holes.map(centreLine)
    return holes.flatMap((a, index) =>
      holes.slice(index + 1).flatMap((b, offset) => {
        const reach = (a.hole.diameter + b.hole.diameter) / 2
        const between = distance(lines[index]!, lines[index + 1 + offset]!)
        if (between >= reach) return []
        // The dowel next to a bolt never meets its cam, so only the pair on one line is allowed.
        if (isFitting(a, b) && between < TOLERANCE) return []
        return [`${name(a)} meets ${name(b)}`]
      }),
    )
  })
}

/** Pairs of panels that would be in the same place. */
export function findPanelOverlaps(panels: Panel[]): string[] {
  const share = (a: Panel, b: Panel) =>
    AXES.every((axis) => {
      const to = (panel: Panel) => panel.position[axis] + (extentOf(panel) as Vec3)[axis]
      return Math.min(to(a), to(b)) - Math.max(a.position[axis], b.position[axis]) > TOLERANCE
    })
  return panels.flatMap((a, index) =>
    panels.slice(index + 1).filter((b) => share(a, b)).map((b) => `${a.id} overlaps ${b.id}`),
  )
}

/** Shelves, and shelf-pin holes in the sides, that are at the height of a hinge. */
export function findHingeClashes(panels: Panel[]): string[] {
  const holes = placeHoles(panels)
  const hinges = holes.filter((h) => h.hole.purpose === 'hinge-cup').map((h) => h.opening.y)
  const isAtHinge = (from: number, to: number) =>
    hinges.some((y) => from < y + HINGE_REACH - TOLERANCE && to > y - HINGE_REACH + TOLERANCE)
  return [
    ...panels
      .filter((p) => p.kind === 'adjustable-shelf' || p.kind === 'fixed-shelf')
      .filter((p) => isAtHinge(p.position.y, p.position.y + p.thickness))
      .map((p) => `${p.id} is at a hinge`),
    ...holes
      .filter(({ hole }) => hole.purpose === 'shelf-pin')
      .filter(({ hole, opening: { y } }) => isAtHinge(y - hole.diameter / 2, y + hole.diameter / 2))
      .map((h) => `${name(h)} is at a hinge`),
  ]
}
