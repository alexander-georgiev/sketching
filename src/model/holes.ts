import {
  oppositeSurface,
  outwardSign,
  panelDatums,
  panelExtent,
  surfaceAxis,
  surfaceCoordinate,
  thicknessAxis,
  toPanelPoint,
} from './geometry'
import type { Span } from './layout'
import type { Hole, Panel, PanelProblem, PanelSurface, Settings, Vec3 } from './types'

/** A hole together with the panel it belongs to. */
export interface PanelHole {
  panelId: string
  hole: Hole
}

export type HoleSpec = Pick<Hole, 'purpose' | 'diameter' | 'depth'> & Partial<Pick<Hole, 'dependsOn'>>

const CAM: HoleSpec = { purpose: 'cam', diameter: 15, depth: 13.5 }
const CAM_FROM_END = 34
const END_BOLT: HoleSpec = { purpose: 'bolt', diameter: 8, depth: CAM_FROM_END }
const FACE_BOLT_DIAMETER = 5
const FACE_DOWEL: HoleSpec = { purpose: 'dowel', diameter: 8, depth: 12 }
const END_DOWEL: HoleSpec = { purpose: 'dowel', diameter: 8, depth: 20 }

const SHELF_PIN: HoleSpec = { purpose: 'shelf-pin', diameter: 5, depth: 12 }
/** 37 from the front edge of the cabinet's sides, which shelves are 20 behind. */
const PIN_FROM_SHELF_FRONT = 17
const PIN_FROM_SHELF_REAR = 50
/** How far a shelf can be lowered and raised to its spare pin holes. */
export const SPARE_PIN_OFFSETS = [-32, 32]

/**
 * A hole drilled square into a surface of the panel. The point is in the cabinet body's
 * coordinates, and only its position across the surface matters.
 */
export function drillHole(
  panel: Panel,
  surface: PanelSurface,
  point: Vec3,
  { dependsOn = [], ...spec }: HoleSpec,
): PanelHole {
  const opening = { ...point, [surfaceAxis(surface)]: surfaceCoordinate(panel, surface) }
  return {
    panelId: panel.id,
    hole: { ...spec, dependsOn, surface, position: toPanelPoint(panel, opening) },
  }
}

export function withHoles(panels: Panel[], holes: PanelHole[]): Panel[] {
  return panels.map((panel) => ({
    ...panel,
    holes: [...panel.holes, ...holes.filter((h) => h.panelId === panel.id).map((h) => h.hole)],
  }))
}

/** A problem together with the panels whose drawings it affects. */
export interface ProblemOnPanels {
  panelIds: string[]
  problem: PanelProblem
}

export function withProblems(panels: Panel[], problems: ProblemOnPanels[]): Panel[] {
  return panels.map((panel) => ({
    ...panel,
    problems: [
      ...panel.problems,
      ...problems.filter((p) => p.panelIds.includes(panel.id)).map((p) => p.problem),
    ],
  }))
}

export type JointKind = 'panel' | 'rail'

/** The end or edge of one panel meets the face of another. */
export interface Joint {
  kind: JointKind
  /** The panel whose end is drilled. It also gets the cam holes. */
  panel: Panel
  end: PanelSurface
  camFace: PanelSurface
  /** The panel whose face is drilled. */
  facing: Panel
}

/**
 * Distances of the fittings from one end of a joint, in whole mm (plan section 4.5). They are the
 * same from the other end when the length is whole.
 */
export function fittingPositions(kind: JointKind, length: number) {
  const fromBothEnds = (distance: number) => {
    const near = Math.round(distance)
    return [near, Math.round(length - near)]
  }
  if (kind === 'rail') return { minifix: fromBothEnds(length / 4), dowels: [] }
  if (length < 250) {
    return { minifix: fromBothEnds(length / 5), dowels: fromBothEnds((2 * length) / 5) }
  }
  return { minifix: fromBothEnds(50), dowels: fromBothEnds(82) }
}

/**
 * All the holes of one joint, in both panels. Each fitting is placed once in the cabinet and then
 * drilled into both, so the two panels cannot disagree.
 */
export function drillJoint(joint: Joint, settings: Settings): PanelHole[] {
  const { kind, panel, end, camFace, facing } = joint
  const acrossAxis = thicknessAxis(panel)
  const endAxis = surfaceAxis(end)
  const jointAxis = (['x', 'y', 'z'] as const).find((a) => a !== acrossAxis && a !== endAxis)!
  const { length, width } = panelDatums(panel)
  const start = surfaceAxis(length) === jointAxis ? length : width
  const contact = surfaceCoordinate(panel, end)

  const pointAt = (distance: number, fromEnd = 0): Vec3 => {
    const point = { ...panel.position }
    point[acrossAxis] += panel.thickness / 2
    point[jointAxis] = surfaceCoordinate(panel, start) - distance * outwardSign(start)
    point[endAxis] = contact - fromEnd * outwardSign(end)
    return point
  }

  const facingSurface = oppositeSurface(end)
  const faceBolt: HoleSpec = {
    purpose: 'bolt',
    diameter: FACE_BOLT_DIAMETER,
    depth: settings.hardwareValues.boltHoleDepth.value,
    dependsOn: ['boltHoleDepth'],
  }
  const { minifix, dowels } = fittingPositions(kind, panelExtent(panel)[jointAxis])

  return [
    ...minifix.flatMap((distance) => [
      drillHole(facing, facingSurface, pointAt(distance), faceBolt),
      drillHole(panel, end, pointAt(distance), END_BOLT),
      drillHole(panel, camFace, pointAt(distance, CAM_FROM_END), CAM),
    ]),
    ...dowels.flatMap((distance) => [
      drillHole(facing, facingSurface, pointAt(distance), FACE_DOWEL),
      drillHole(panel, end, pointAt(distance), END_DOWEL),
    ]),
  ]
}

/** The heights that an adjustable shelf takes up together with the pins it rests on. */
export function shelfOnPins(underside: number, thickness: number): Span {
  return { from: underside - SHELF_PIN.diameter, to: underside + thickness }
}

/** Whether something fits in the clear space without being level with a hinge. */
export function isClear({ from, to }: Span, clearSpace: Span, hinges: Span[]): boolean {
  return (
    from >= clearSpace.from &&
    to <= clearSpace.to &&
    !hinges.some((hinge) => from < hinge.to && to > hinge.from)
  )
}

/**
 * The pin holes for an adjustable shelf in one of the two panels that carry it (plan section 4.6).
 *
 * The shelf rests on the pins, so they are centred half a pin below its underside. A spare set is
 * left out if the shelf or its pins would not fit there: outside the clear space, which also keeps
 * the pins away from the joints above and below, or level with a hinge.
 *
 * Depths are measured from the shelf, so that the pins at both of its ends match even where one of the
 * supports, such as a divider, is less deep than the other.
 */
export function drillShelfPins(
  shelf: Panel,
  support: Panel,
  surface: PanelSurface,
  clearSpace: Span,
  hinges: Span[] = [],
): PanelHole[] {
  const underside = surfaceCoordinate(shelf, 'bottom')
  const fits = (offset: number) =>
    isClear(shelfOnPins(underside + offset, shelf.thickness), clearSpace, hinges)

  return [0, ...SPARE_PIN_OFFSETS.filter(fits)].flatMap((offset) =>
    [
      surfaceCoordinate(shelf, 'front') - PIN_FROM_SHELF_FRONT,
      surfaceCoordinate(shelf, 'rear') + PIN_FROM_SHELF_REAR,
    ].map((z) =>
      drillHole(
        support,
        surface,
        { x: 0, y: underside + offset - SHELF_PIN.diameter / 2, z },
        SHELF_PIN,
      ),
    ),
  )
}