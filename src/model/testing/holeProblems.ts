import type { Axis, Hole, Panel, PanelSurface, Vec3 } from '../types'

// For tests. It works out where holes are without the code that places them, so that a mistake
// there cannot hide itself.

const AXES = ['x', 'y', 'z'] as const
const TOLERANCE = 0.001

const NORMALS: Record<PanelSurface, [Axis, 1 | -1]> = {
  left: ['x', -1],
  right: ['x', 1],
  bottom: ['y', -1],
  top: ['y', 1],
  rear: ['z', -1],
  front: ['z', 1],
}

export interface PlacedHole {
  panel: Panel
  hole: Hole
  /** The centre of the opening, in the cabinet body's coordinates. */
  opening: Vec3
  /** The drilling direction, into the panel. */
  direction: Vec3
  /** The centre of the hole's far end. */
  tip: Vec3
  inFace: boolean
}

function extentOf(panel: Panel): Vec3 {
  const along = (axis: Axis) =>
    axis === panel.lengthAxis
      ? panel.length
      : axis === panel.widthAxis
        ? panel.width
        : panel.thickness
  return { x: along('x'), y: along('y'), z: along('z') }
}

/** Every hole in the cabinet, placed in 3D from its panel's position. */
export function placeHoles(panels: Panel[]): PlacedHole[] {
  return panels.flatMap((panel) => {
    const extent = extentOf(panel)
    return panel.holes.map((hole): PlacedHole => {
      const opening = { ...panel.position }
      for (const axis of AXES) {
        const distance =
          axis === panel.lengthAxis
            ? hole.position.length
            : axis === panel.widthAxis
              ? hole.position.width
              : hole.position.thickness
        // Distances are from the left, the bottom and the front.
        opening[axis] += axis === 'z' ? extent.z - distance : distance
      }
      const [axis, outward] = NORMALS[hole.surface]
      const direction = { x: 0, y: 0, z: 0, [axis]: -outward }
      const tip = { ...opening, [axis]: opening[axis] - outward * hole.depth }
      const inFace = axis !== panel.lengthAxis && axis !== panel.widthAxis
      return { panel, hole, opening, direction, tip, inFace }
    })
  })
}

const samePoint = (a: Vec3, b: Vec3) => AXES.every((axis) => Math.abs(a[axis] - b[axis]) < TOLERANCE)
const areOpposite = (a: Vec3, b: Vec3) => AXES.every((axis) => a[axis] + b[axis] === 0)
const arePerpendicular = (a: Vec3, b: Vec3) => AXES.every((axis) => a[axis] * b[axis] === 0)

const describeHole = ({ panel, hole, opening: { x, y, z } }: PlacedHole) =>
  `${panel.id}: ${hole.purpose} hole in ${hole.surface} at x ${x}, y ${y}, z ${z}`

/**
 * Lists every joint hole without its counterparts in the assembled cabinet, and every hole that is
 * not within its panel. An empty list means that the cabinet can be put together.
 */
export function findHoleProblems(panels: Panel[]): string[] {
  const holes = placeHoles(panels)
  const problems: string[] = []

  /** Holes that continue this one in another panel: from the same point, the opposite way. */
  const counterparts = (placed: PlacedHole) =>
    holes.filter(
      (other) =>
        other.panel !== placed.panel &&
        other.inFace !== placed.inFace &&
        other.hole.purpose === placed.hole.purpose &&
        samePoint(other.opening, placed.opening) &&
        areOpposite(other.direction, placed.direction),
    )
  /** Cam holes that the tip of this bolt hole ends in the centre of. */
  const camsFor = (bolt: PlacedHole) =>
    holes.filter(({ panel, hole, opening, direction }) => {
      if (panel !== bolt.panel || hole.purpose !== 'cam') return false
      if (!arePerpendicular(direction, bolt.direction)) return false
      const [axis] = NORMALS[hole.surface]
      const depthAtBolt = Math.abs(bolt.tip[axis] - opening[axis])
      return (
        samePoint({ ...opening, [axis]: bolt.tip[axis] }, bolt.tip) &&
        depthAtBolt + bolt.hole.diameter / 2 <= hole.depth
      )
    })

  for (const placed of holes) {
    const { panel, hole, opening, inFace } = placed
    const report = (problem: string) => problems.push(`${describeHole(placed)} ${problem}`)

    if (hole.purpose === 'bolt' || hole.purpose === 'dowel') {
      const { length } = counterparts(placed)
      if (length !== 1) report(`has ${length} counterparts`)
    }
    if (hole.purpose === 'bolt' && !inFace && camsFor(placed).length !== 1) {
      report('does not end in one cam hole')
    }
    if (
      hole.purpose === 'cam' &&
      holes.filter((h) => h.hole.purpose === 'bolt' && !h.inFace && camsFor(h).includes(placed))
        .length !== 1
    ) {
      report('is not reached by one bolt hole')
    }

    const extent = extentOf(panel)
    const [drillAxis, outward] = NORMALS[hole.surface]
    const surfaceAt = panel.position[drillAxis] + (outward > 0 ? extent[drillAxis] : 0)
    if (Math.abs(opening[drillAxis] - surfaceAt) > TOLERANCE) report('is not on its surface')
    if (!(hole.depth > 0 && hole.depth <= extent[drillAxis])) report('is too deep')
    for (const axis of AXES.filter((a) => a !== drillAxis)) {
      const from = opening[axis] - panel.position[axis]
      if (from < hole.diameter / 2 || from > extent[axis] - hole.diameter / 2) {
        report('is not within its panel')
      }
    }
  }
  return problems
}
