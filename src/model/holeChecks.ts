import {
  formatMm,
  isFace,
  outwardSign,
  panelDatums,
  panelExtent,
  surfaceAxis,
  surfaceCoordinate,
  toBodyPoint,
} from './geometry'
import { PURPOSES, surfaceName } from './panelDrawing'
import type { Axis, Hole, HolePurpose, Panel, PanelProblem, Vec3 } from './types'

/**
 * The least board that has to be left around a hole: next to another hole, behind its bottom, and
 * towards the panel's faces and edges. Chipboard thinner than this breaks out while drilling.
 */
export const MIN_WALL = 1

/** Absorbs floating-point noise in distances that are exactly at a limit. */
const TOLERANCE = 1e-6

/** Holes that must have a bottom, even where the board happens to be as thin as they are deep. */
const BLIND: ReadonlySet<HolePurpose> = new Set<HolePurpose>([
  'cam',
  'bolt',
  'dowel',
  'shelf-pin',
  'hinge-cup',
  'cup-screw',
  'plate-screw',
])

const AXES: readonly Axis[] = ['x', 'y', 'z']

/** The board that a hole removes, in the cabinet body's coordinates. */
interface Cylinder {
  hole: Hole
  axis: Axis
  /** The centre of the opening. */
  centre: Vec3
  /** The coordinate of the hole's bottom along its axis. */
  bottom: number
  from: number
  to: number
  radius: number
}

function cylinder(panel: Panel, hole: Hole): Cylinder {
  const axis = surfaceAxis(hole.surface)
  const opening = surfaceCoordinate(panel, hole.surface)
  const bottom = opening - outwardSign(hole.surface) * hole.depth
  return {
    hole,
    axis,
    centre: { ...toBodyPoint(panel, hole.position), [axis]: opening },
    bottom,
    from: Math.min(opening, bottom),
    to: Math.max(opening, bottom),
    radius: hole.diameter / 2,
  }
}

/**
 * Whether two holes have less than `wall` of board between them. Each is grown by half of it. That
 * is exact, except where a rim faces a rim, where it asks for up to 0.4 times the wall more.
 */
function comeWithin(a: Cylinder, b: Cylinder, wall: number): boolean {
  const radiusA = a.radius + wall / 2
  const radiusB = b.radius + wall / 2

  if (a.axis === b.axis) {
    const [u, v] = AXES.filter((axis) => axis !== a.axis) as [Axis, Axis]
    const apart = Math.hypot(a.centre[u] - b.centre[u], a.centre[v] - b.centre[v])
    const shared = Math.min(a.to, b.to) - Math.max(a.from, b.from) + wall
    return shared > TOLERANCE && radiusA + radiusB - apart > TOLERANCE
  }

  // Square to each other. In any plane along both holes each is a rectangle, whose width depends
  // on the plane's distance from the hole's centre line. They meet if some plane has both wide
  // enough to reach the other.
  const distanceTo = ({ from, to }: Cylinder, value: number) =>
    Math.max(from - wall / 2 - value, value - to - wall / 2, 0)
  const fromBToA = distanceTo(a, b.centre[a.axis])
  const fromAToB = distanceTo(b, a.centre[b.axis])
  if (radiusB - fromBToA <= TOLERANCE || radiusA - fromAToB <= TOLERANCE) return false
  const third = AXES.find((axis) => axis !== a.axis && axis !== b.axis)!
  return (
    Math.sqrt(radiusB ** 2 - fromBToA ** 2) +
      Math.sqrt(radiusA ** 2 - fromAToB ** 2) -
      Math.abs(a.centre[third] - b.centre[third]) >
    TOLERANCE
  )
}

/** Whether this is a Minifix bolt hole in a panel's end and the cam hole that it has to run into. */
function isBoltInOwnCam(panel: Panel, bolt: Cylinder, cam: Cylinder): boolean {
  if (bolt.hole.purpose !== 'bolt' || cam.hole.purpose !== 'cam') return false
  if (isFace(panel, bolt.hole.surface) || !isFace(panel, cam.hole.surface)) return false
  const tip = { ...bolt.centre, [bolt.axis]: bolt.bottom }
  return (
    AXES.every((axis) => axis === cam.axis || Math.abs(tip[axis] - cam.centre[axis]) < TOLERANCE) &&
    tip[cam.axis] > cam.from &&
    tip[cam.axis] < cam.to
  )
}

function describe(panel: Panel, { purpose, surface, position }: Hole): string {
  const datums = panelDatums(panel)
  const distances = (['length', 'width', 'thickness'] as const)
    .filter((key) => surfaceAxis(datums[key]) !== surfaceAxis(surface))
    .map(
      (key) => `${formatMm(position[key])} mm from the ${surfaceName(panel, datums[key]).toLowerCase()}`,
    )
  return `${PURPOSES[purpose]} (${surfaceName(panel, surface).toLowerCase()}, ${distances.join(', ')})`
}

/**
 * The panel's holes that run into each other, break through its far side, or leave it at an edge.
 * Holes that go wrong in the same way are one problem.
 */
export function findHoleErrors(panel: Panel): PanelProblem[] {
  const holes = panel.holes.map((hole) => cylinder(panel, hole))
  const extent = panelExtent(panel)
  const groups = new Map<string, { message: string; count: number }>()
  const report = (kind: string, purposes: HolePurpose[], message: () => string) => {
    const key = JSON.stringify([kind, purposes.toSorted()])
    const group = groups.get(key)
    if (group) group.count += 1
    else groups.set(key, { message: message(), count: 1 })
  }

  holes.forEach((a, index) => {
    const { hole } = a
    for (const b of holes.slice(index + 1)) {
      if (!comeWithin(a, b, MIN_WALL)) continue
      if (isBoltInOwnCam(panel, a, b) || isBoltInOwnCam(panel, b, a)) continue
      const how = comeWithin(a, b, 0)
        ? 'run into each other'
        : `have less than ${MIN_WALL} mm of board between them`
      report(
        how,
        [hole.purpose, b.hole.purpose],
        () => `Holes in ${panel.fullName} ${how}: ${describe(panel, hole)} and ${describe(panel, b.hole)}.`,
      )
    }

    const behind = extent[a.axis] - hole.depth
    const goesThrough =
      isFace(panel, hole.surface) && !BLIND.has(hole.purpose) && Math.abs(behind) < TOLERANCE
    if (!goesThrough && behind < MIN_WALL - TOLERANCE) {
      report(
        'through',
        [hole.purpose],
        () =>
          `A hole breaks through the far side of ${panel.fullName}: ${describe(panel, hole)} is ${formatMm(hole.depth)} mm deep in ${formatMm(extent[a.axis])} mm of board.`,
      )
    }

    const isInside = AXES.every((axis) => {
      const from = a.centre[axis] - panel.position[axis]
      const needed = a.radius + MIN_WALL - TOLERANCE
      return axis === a.axis || (from >= needed && extent[axis] - from >= needed)
    })
    if (!isInside) {
      report(
        'outside',
        [hole.purpose],
        () =>
          `A hole leaves ${panel.fullName} or comes within ${MIN_WALL} mm of its edge: ${describe(panel, hole)}, Ø${formatMm(hole.diameter)}.`,
      )
    }
  })

  return [...groups.values()].map(({ message, count }) => ({
    severity: 'error',
    message: count > 1 ? `${message} The same goes wrong in ${count} places.` : message,
    panelId: panel.id,
  }))
}
