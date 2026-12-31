import { formatMm, oppositeSurface, outwardSign, surfaceCoordinate } from './geometry'
import { drillHole, type HoleSpec, type PanelHole, type ProblemOnPanels } from './holes'
import type { Span } from './layout'
import type { Range } from './templates'
import type { HardwareValueId, Panel, Settings } from './types'

/** The drilling and overlay characteristics of a hinge with its mounting plate (plan section 4.4). */
export interface HingeProfile {
  label: string
  cupDiameter: number
  /** Distance between the two screws that fix the cup, along the hinge line. */
  cupScrewSpacing: number
  /** How much further from the door's edge those screws are than the cup's centre. */
  cupScrewOffset: number
  /** How far the hinge and its plate reach past their outermost screws, along the hinge line. */
  screwToEnd: number
  /**
   * The profile's overlay formula: overlay = overlayAtZero + K - plate height, where K is the
   * distance from the door's edge to the cup's edge.
   */
  overlayAtZero: number
  k: Range
  /** The project's hardware values that hold the measurements still to be confirmed. */
  values: Record<
    | 'plateHeight'
    | 'plateSetback'
    | 'plateHoleSpacing'
    | 'cupDepth'
    | 'cupScrewHoleDiameter'
    | 'cupScrewHoleDepth'
    | 'plateScrewHoleDiameter'
    | 'plateScrewHoleDepth',
    HardwareValueId
  >
}

export const SAMET_MASTER_110: HingeProfile = {
  label: 'Samet Master 110°',
  cupDiameter: 35,
  cupScrewSpacing: 48,
  cupScrewOffset: 6,
  // Scaled from the supplier's photo, where the hinge is about 60 long. Only used to tell whether
  // something is in the hinge's way, never to place a hole.
  screwToEnd: 6,
  overlayAtZero: 18,
  k: { min: 3, max: 7 },
  values: {
    plateHeight: 'plateHeight',
    plateSetback: 'plateSetback',
    plateHoleSpacing: 'plateHoleSpacing',
    cupDepth: 'hingeCupDepth',
    cupScrewHoleDiameter: 'cupScrewHoleDiameter',
    cupScrewHoleDepth: 'cupScrewHoleDepth',
    plateScrewHoleDiameter: 'plateScrewHoleDiameter',
    plateScrewHoleDepth: 'plateScrewHoleDepth',
  },
}

const BOARD_DENSITY = 680
const FROM_DOOR_END = 100
/** Kept free above and below a hinge, because its length is only an estimate. */
const HINGE_CLEARANCE = 5
/** Absorbs floating-point noise in values that are exactly at a limit. */
const TOLERANCE = 1e-6

/** Read from Blum's chart. Each row holds up to and including its height and weight. */
const HINGE_LIMITS = [
  { hinges: 2, height: 750, weight: 6 },
  { hinges: 3, height: 1500, weight: 12 },
  { hinges: 4, height: 2100, weight: 17 },
  { hinges: 5, height: 2500, weight: 22 },
]
const MOST = HINGE_LIMITS.at(-1)!

/** In kg, estimated from the finished size. */
export function doorWeight({ length, width, thickness }: Panel): number {
  return (length * width * thickness * BOARD_DENSITY) / 1e9
}

/** Undefined when the door is beyond the hinge limits. */
export function hingeCount(height: number, weight: number): number | undefined {
  // The first row that allows both is also the larger of the two separate results.
  return HINGE_LIMITS.find(
    (row) => height <= row.height + TOLERANCE && weight <= row.weight + TOLERANCE,
  )?.hinges
}

/**
 * Heights of the hinges above the door's bottom end. The first and last are exactly 100 from the
 * ends. The ones between them are evenly spaced, each rounded to the nearest whole mm.
 */
export function hingeHeights(doorHeight: number, count: number): number[] {
  const last = doorHeight - FROM_DOOR_END
  const step = (last - FROM_DOOR_END) / (count - 1)
  return Array.from({ length: count }, (_, index) =>
    index === count - 1 ? last : Math.round(FROM_DOOR_END + index * step),
  )
}

/** K, the distance from the door's edge to the cup's edge that gives the project's door gap. */
export function cupEdgeDistance(settings: Settings, profile = SAMET_MASTER_110): number {
  const overlay = settings.boardThickness - settings.doorGap / 2
  return overlay - profile.overlayAtZero + settings.hardwareValues[profile.values.plateHeight].value
}

interface HingePlan {
  k: number
  /** Heights of the hinge lines, in the cabinet body's coordinates. */
  hinges: number[]
  /** How high each hinge is with its plate. */
  hingeLength: number
}

/** Where a door's hinges go, or why they cannot work. */
function planHinges(
  door: Panel,
  settings: Settings,
  profile: HingeProfile,
): HingePlan | { failure: string; panelId?: string } {
  const valueOf = (id: HardwareValueId) => settings.hardwareValues[id].value
  const { plateHeight, plateHoleSpacing } = profile.values

  const k = cupEdgeDistance(settings, profile)
  if (k < profile.k.min - TOLERANCE || k > profile.k.max + TOLERANCE) {
    return {
      failure: `The hinge cannot achieve the door gap. A gap of ${formatMm(settings.doorGap)} mm with a mounting plate ${formatMm(valueOf(plateHeight))} mm high puts the hinge cup ${formatMm(k)} mm from the door’s edge, and this hinge needs ${profile.k.min} to ${profile.k.max} mm.`,
    }
  }

  const weight = doorWeight(door)
  const count = hingeCount(door.length, weight)
  if (!count) {
    return {
      failure: `${door.fullName} is beyond the hinge limits. It is ${formatMm(door.length)} mm high and weighs about ${formatMm(weight)} kg, and hinges carry up to ${MOST.height} mm and ${MOST.weight} kg.`,
      panelId: door.id,
    }
  }

  const hingeLength =
    Math.max(profile.cupScrewSpacing, valueOf(plateHoleSpacing)) + 2 * profile.screwToEnd
  // The hinges are evenly spaced, so this also covers the ones between the first and the last.
  const lowest = 2 * FROM_DOOR_END + (count - 1) * hingeLength
  if (door.length < lowest - TOLERANCE) {
    return {
      failure: `${door.fullName} is too low for its ${count} hinges. It is ${formatMm(door.length)} mm high and needs at least ${formatMm(lowest)} mm.`,
      panelId: door.id,
    }
  }

  // The door's bottom end is half a door gap up.
  const bottom = surfaceCoordinate(door, 'bottom')
  return { k, hingeLength, hinges: hingeHeights(door.length, count).map((h) => bottom + h) }
}

/**
 * The heights at which a door's hinges leave no room for a shelf or its pins, in the cabinet body's
 * coordinates. There are none when the hinges cannot work, because then they are not drilled.
 */
export function hingeSpans(door: Panel, settings: Settings, profile = SAMET_MASTER_110): Span[] {
  const plan = planHinges(door, settings, profile)
  if ('failure' in plan) return []
  const reach = plan.hingeLength / 2 + HINGE_CLEARANCE
  return plan.hinges.map((y) => ({ from: y - reach, to: y + reach }))
}

interface HangingDoor {
  door: Panel
  /** The upright panel that carries the door. */
  support: Panel
  /** Shelves that a hinge could run into. */
  shelves: Panel[]
}

/**
 * All the holes of one door's hinges, in the door and in the panel that carries it. Each hinge is
 * placed once in the cabinet and then drilled into both, so the two panels cannot disagree. When
 * the hinges cannot work, there are no holes and the problem says why.
 */
export function hangDoor(
  { door, support, shelves }: HangingDoor,
  settings: Settings,
  profile = SAMET_MASTER_110,
): { holes: PanelHole[]; problems: ProblemOnPanels[] } {
  const { values } = profile
  const valueOf = (id: HardwareValueId) => settings.hardwareValues[id].value
  const plan = planHinges(door, settings, profile)
  if ('failure' in plan) {
    const { failure, panelId } = plan
    const problem = {
      severity: 'error',
      message: `${failure} The hinge holes are left out.`,
      ...(panelId && { panelId }),
    } as const
    return { holes: [], problems: [{ panelIds: [door.id, support.id], problem }] }
  }

  const { k, hinges } = plan
  const plateHoleSpacing = valueOf(values.plateHoleSpacing)
  const hingeEdge = door.hingeSide!
  const intoDoor = -outwardSign(hingeEdge)
  const cupX = surfaceCoordinate(door, hingeEdge) + intoDoor * (k + profile.cupDiameter / 2)
  const cup: HoleSpec = {
    purpose: 'hinge-cup',
    diameter: profile.cupDiameter,
    depth: valueOf(values.cupDepth),
    dependsOn: [values.plateHeight, values.cupDepth],
  }
  const cupScrew: HoleSpec = {
    purpose: 'cup-screw',
    diameter: valueOf(values.cupScrewHoleDiameter),
    depth: valueOf(values.cupScrewHoleDepth),
    dependsOn: [values.plateHeight, values.cupScrewHoleDiameter, values.cupScrewHoleDepth],
  }
  const plateScrew: HoleSpec = {
    purpose: 'plate-screw',
    diameter: valueOf(values.plateScrewHoleDiameter),
    depth: valueOf(values.plateScrewHoleDepth),
    dependsOn: [
      values.plateSetback,
      values.plateHoleSpacing,
      values.plateScrewHoleDiameter,
      values.plateScrewHoleDepth,
    ],
  }
  const innerFace = oppositeSurface(hingeEdge)
  const plateZ = surfaceCoordinate(support, 'front') - valueOf(values.plateSetback)

  const holes = hinges.flatMap((y) => [
    drillHole(door, 'rear', { x: cupX, y, z: 0 }, cup),
    ...[-0.5, 0.5].map((part) =>
      drillHole(
        door,
        'rear',
        {
          x: cupX + intoDoor * profile.cupScrewOffset,
          y: y + part * profile.cupScrewSpacing,
          z: 0,
        },
        cupScrew,
      ),
    ),
    ...[-0.5, 0.5].map((part) =>
      drillHole(support, innerFace, { x: 0, y: y + part * plateHoleSpacing, z: plateZ }, plateScrew),
    ),
  ])

  const problems = shelves
    .filter((shelf) =>
      hingeSpans(door, settings, profile).some(
        ({ from, to }) =>
          to > surfaceCoordinate(shelf, 'bottom') && from < surfaceCoordinate(shelf, 'top'),
      ),
    )
    .map((shelf) => ({
      panelIds: [door.id, support.id],
      problem: {
        severity: 'warning' as const,
        message: `${shelf.fullName} is at the height of a hinge of ${door.fullName}, so the two would collide.`,
        panelId: door.id,
      },
    }))
  return { holes, problems }
}
