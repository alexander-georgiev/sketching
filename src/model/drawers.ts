import { board, type Sides } from './buildingBlocks'
import { cabinetOption } from './cabinetOptions'
import { formatMm, surfaceCoordinate } from './geometry'
import { cabinetHandleSpacing, HANDLE_HOLE_DIAMETER, ROOM_AT_FAR_END } from './handles'
import { drillHole, drillJoint, type HoleSpec, type PanelHole, type ProblemOnPanels } from './holes'
import { drillRunner, runnerLength, SHORTEST_RUNNER_DEPTH } from './runners'
import type { Cabinet, HardwareValueId, Panel, PanelEdge, Settings } from './types'

// Drawers (plan section 4.7): a front, screwed to a box that hangs on two runners.

const BOX_ABOVE_FRONT_EDGE = 27
const BOX_BELOW_FRONT = 54
const MAX_BOX_HEIGHT = 250
/** Room for the runner, the box's fittings and two rows of front screws. */
const MIN_BOX_HEIGHT = 80
/** Room for the fittings at both ends of the box's front, with a front screw next to each. */
const MIN_BOX_FRONT_LENGTH = 130
const THIN_BOTTOM_INSET = 1

const FRONT_SCREW_FROM_END = 60
/** Used instead when a handle screw is in the way. */
const FRONT_SCREW_PAST_HANDLE = 85
/** Clear of the bottom, with room for the screwdriver. */
const FRONT_SCREW_FROM_BOTTOM = 40
const FRONT_SCREW_FROM_TOP = 20
/** Keeps the largest screw and head clearance holes at least 2 apart. */
const FRONT_SCREW_TO_HANDLE = 12.5

/** Clear of the cam holes, which reach 41.5 from the end. */
const HANDLE_FROM_BOX_FRONT_END = 50
const HANDLE_FROM_BOX_TOP = 3

/** The part of the runner's length that a drawer moves in the 3D view. */
const OPEN_PART = 0.75

const TOP_EDGE: PanelEdge[] = ['top']
const NO_EDGES: PanelEdge[] = []
const CLEARANCE: HardwareValueId[] = ['runnerClearance']

interface BoxSize {
  /** The outer width. */
  width: number
  height: number
  /** The same as the runner's. */
  length: number
}

interface DrawerSizes {
  count: number
  frontHeight: number
  /** Missing when no box can be made, for the reasons in `errors`. */
  box: BoxSize | undefined
  errors: string[]
}

/** The equal sizes of all the cabinet's drawers. */
export function drawerSizes(cabinet: Cabinet, settings: Settings): DrawerSizes {
  const { boardThickness: T, doorGap: G, hardwareValues } = settings
  const count = cabinetOption(cabinet, 'drawerCount')
  const frontHeight = (cabinet.height - count * G) / count
  const height = Math.min(frontHeight - BOX_BELOW_FRONT, MAX_BOX_HEIGHT)
  const width = cabinet.width - 2 * T - 2 * hardwareValues.runnerClearance.value
  const length = runnerLength(cabinet.depth)

  const errors: string[] = []
  if (!length) {
    errors.push(
      `No runner fits the depth. The shortest one needs a cabinet at least ${SHORTEST_RUNNER_DEPTH} mm deep.`,
    )
  }
  if (height < MIN_BOX_HEIGHT) {
    errors.push(
      `The drawer fronts are too low for a drawer box. They are ${formatMm(frontHeight)} mm high and need at least ${MIN_BOX_HEIGHT + BOX_BELOW_FRONT} mm. Use fewer drawers or a higher cabinet.`,
    )
  }
  if (width - 2 * T < MIN_BOX_FRONT_LENGTH) {
    errors.push('The cabinet is too narrow for a drawer box.')
  }
  const box = length && !errors.length ? { width, height, length } : undefined
  return { count, frontHeight, box, errors }
}

interface DrawerPanels {
  front: Panel
  box?: {
    left: Panel
    right: Panel
    front: Panel
    back: Panel
    bottom: Panel
  }
}

function drawerPanels(
  number: number,
  frontBottom: number,
  { frontHeight, box }: DrawerSizes,
  cabinet: Cabinet,
  settings: Settings,
): DrawerPanels {
  const { boardThickness: T, doorGap: G, thinBackThickness, hardwareValues } = settings
  const slideOut = box && box.length * OPEN_PART
  const front: Panel = {
    ...board(settings, {
      id: `drawer-${number}-front`,
      kind: 'drawer-front',
      name: 'Drawer front',
      fullName: `Drawer ${number} front`,
      length: [frontHeight, 'y'],
      width: [cabinet.width - G, 'x'],
      bandedEdges: ['left', 'right', 'bottom', 'top'],
      position: { x: G / 2, y: frontBottom, z: cabinet.depth },
    }),
    slideOut,
  }
  if (!box) return { front }

  const left = T + hardwareValues.runnerClearance.value
  const y = frontBottom + BOX_ABOVE_FRONT_EDGE
  const rear = cabinet.depth - box.length
  const innerWidth = box.width - 2 * T

  const side = (which: 'left' | 'right', x: number): Panel => ({
    ...board(settings, {
      id: `drawer-${number}-box-${which}`,
      kind: 'box-side',
      name: 'Drawer box side',
      fullName: `Drawer ${number} box side (${which})`,
      length: [box.length, 'z'],
      width: [box.height, 'y'],
      bandedEdges: TOP_EDGE,
      position: { x, y, z: rear },
    }),
    slideOut,
    outerFace: which,
  })
  const between = (which: 'front' | 'back', z: number): Panel => ({
    ...board(settings, {
      id: `drawer-${number}-box-${which}`,
      kind: `box-${which}`,
      name: `Drawer box ${which}`,
      fullName: `Drawer ${number} box ${which}`,
      length: [innerWidth, 'x'],
      width: [box.height, 'y'],
      bandedEdges: TOP_EDGE,
      position: { x: left + T, y, z },
    }),
    slideOut,
    sizeDependsOn: CLEARANCE,
  })
  const isThin = cabinetOption(cabinet, 'drawerBottom') === 'thin'
  const bottom: Panel = {
    ...board(settings, {
      id: `drawer-${number}-box-bottom`,
      kind: 'box-bottom',
      name: 'Drawer box bottom',
      fullName: `Drawer ${number} box bottom`,
      bandedEdges: NO_EDGES,
      ...(isThin
        ? {
            length: [box.width - 2 * THIN_BOTTOM_INSET, 'x'],
            width: [box.length - 2 * THIN_BOTTOM_INSET, 'z'],
            material: 'back-board',
            position: {
              x: left + THIN_BOTTOM_INSET,
              y: y - thinBackThickness,
              z: rear + THIN_BOTTOM_INSET,
            },
          }
        : {
            length: [innerWidth, 'x'],
            // Between the box's front and back, flush with the underside of all four.
            width: [box.length - 2 * T, 'z'],
            position: { x: left + T, y, z: rear + T },
          }),
    }),
    slideOut,
    sizeDependsOn: CLEARANCE,
  }
  return {
    front,
    box: {
      left: side('left', left),
      right: side('right', left + box.width - T),
      front: between('front', cabinet.depth - T),
      back: between('back', rear),
      bottom,
    },
  }
}

function drillBox(
  box: NonNullable<DrawerPanels['box']>,
  sides: Sides,
  settings: Settings,
): PanelHole[] {
  const length = box.left.length
  const y = box.left.position.y + box.left.width / 2
  const joints = [
    { panel: box.front, camFace: 'front' },
    { panel: box.back, camFace: 'rear' },
    ...(box.bottom.material === 'main-board'
      ? [{ panel: box.bottom, camFace: 'bottom' } as const]
      : []),
  ] as const
  return (['left', 'right'] as const).flatMap((at) => [
    ...joints.flatMap(({ panel, camFace }) =>
      drillJoint({ kind: 'panel', panel, end: at, camFace, facing: box[at] }, settings),
    ),
    ...drillRunner(
      { cabinetSide: sides[at], boxSide: box[at], at, length, y },
      settings,
    ),
  ])
}

/**
 * The handle's holes in the drawer front, with clearance holes for its screw heads in the box, and
 * the screws that hold the front to the box. The front screws depend on where the handle is.
 */
function drillFront(
  { front, box }: DrawerPanels,
  cabinet: Cabinet,
  settings: Settings,
): { holes: PanelHole[]; error?: string } {
  const { hardwareValues } = settings
  const spacing = cabinetHandleSpacing(cabinet, settings)
  const centre = {
    x: front.position.x + front.width / 2,
    y: front.position.y + front.length / 2,
    z: 0,
  }
  const headClearance = hardwareValues.handleScrewClearance.value
  const boxTop = box ? surfaceCoordinate(box.front, 'top') : -Infinity
  /** In a low box the handle is above it, where nothing is in the way. */
  const isBehindHandle = centre.y - headClearance / 2 < boxTop
  const handleFromEnd = box ? (box.front.length - spacing) / 2 : Infinity

  let error: string | undefined
  if (spacing + 2 * ROOM_AT_FAR_END > front.width || 2 * ROOM_AT_FAR_END > front.length) {
    error = 'It is too large for them.'
  } else if (isBehindHandle && handleFromEnd < HANDLE_FROM_BOX_FRONT_END) {
    error = 'Its screws would run into the fittings of the drawer box.'
  } else if (
    isBehindHandle &&
    centre.y + headClearance / 2 + HANDLE_FROM_BOX_TOP > boxTop
  ) {
    error =
      'Its screws would be at the upper edge of the drawer box. Change the cabinet’s height or the number of drawers.'
  }

  const holes: PanelHole[] = []
  const handleAtBox = !error && isBehindHandle
  if (!error) {
    const handle: HoleSpec = {
      purpose: 'handle',
      diameter: HANDLE_HOLE_DIAMETER,
      depth: front.thickness,
    }
    const clearance: HoleSpec = {
      purpose: 'handle-clearance',
      diameter: headClearance,
      depth: front.thickness,
      dependsOn: ['runnerClearance', 'handleScrewClearance'],
    }
    for (const x of [centre.x - spacing / 2, centre.x + spacing / 2]) {
      holes.push(drillHole(front, 'front', { ...centre, x }, handle))
      if (box && handleAtBox) holes.push(drillHole(box.front, 'rear', { ...centre, x }, clearance))
    }
  }

  if (box) {
    const pilot: HoleSpec = {
      purpose: 'front-screw',
      diameter: hardwareValues.frontScrewHoleDiameter.value,
      depth: hardwareValues.frontScrewHoleDepth.value,
      dependsOn: ['runnerClearance', 'frontScrewHoleDiameter', 'frontScrewHoleDepth'],
    }
    const clearance: HoleSpec = {
      purpose: 'front-screw-clearance',
      diameter: hardwareValues.frontScrewClearance.value,
      depth: box.front.thickness,
      dependsOn: ['frontScrewClearance'],
    }
    const fromEnd =
      handleAtBox && handleFromEnd - FRONT_SCREW_FROM_END < FRONT_SCREW_TO_HANDLE
        ? FRONT_SCREW_PAST_HANDLE
        : FRONT_SCREW_FROM_END
    const boxLeft = surfaceCoordinate(box.front, 'left')
    const boxRight = surfaceCoordinate(box.front, 'right')
    const boxBottom = surfaceCoordinate(box.front, 'bottom')
    for (const x of [boxLeft + fromEnd, boxRight - fromEnd]) {
      for (const y of [boxBottom + FRONT_SCREW_FROM_BOTTOM, boxTop - FRONT_SCREW_FROM_TOP]) {
        holes.push(
          drillHole(front, 'rear', { x, y, z: 0 }, pilot),
          drillHole(box.front, 'rear', { x, y, z: 0 }, clearance),
        )
      }
    }
  }
  return { holes, error }
}

/** All the drawers of a cabinet, numbered from the top, with the holes they need in its sides. */
export function buildDrawers(
  cabinet: Cabinet,
  settings: Settings,
  sides: Sides,
): { panels: Panel[]; holes: PanelHole[]; problems: ProblemOnPanels[] } {
  const { doorGap: G } = settings
  const sizes = drawerSizes(cabinet, settings)
  const { count, frontHeight, box, errors } = sizes
  const drawers = Array.from({ length: count }, (_, index) => {
    const below = count - 1 - index
    const frontBottom = G / 2 + below * (frontHeight + G)
    return drawerPanels(index + 1, frontBottom, sizes, cabinet, settings)
  })
  const fronts = drawers.map(({ front }) => front.id)

  const problems: ProblemOnPanels[] = errors.map((error) => ({
    panelIds: [sides.left.id, sides.right.id, ...fronts],
    problem: { severity: 'error', message: `${error} The drawer boxes and their holes are left out.` },
  }))

  const fittings = drawers.map((drawer) => drillFront(drawer, cabinet, settings))
  // The drawers are equal, so one that fails stands for all of them.
  const handleError = fittings[0]?.error
  if (handleError) {
    const spacing = cabinetHandleSpacing(cabinet, settings)
    problems.push({
      panelIds: [...fronts, ...drawers.flatMap((drawer) => drawer.box?.front.id ?? [])],
      problem: {
        severity: 'error',
        message: `A handle with holes ${spacing} mm apart does not fit the drawers. ${handleError} The handle holes are left out.`,
      },
    })
  }
  if (box && cabinetOption(cabinet, 'drawerBottom') === 'thin') {
    problems.push({
      panelIds: drawers.flatMap((drawer) => drawer.box?.bottom.id ?? []),
      problem: {
        severity: 'warning',
        message: `Drawers with a ${formatMm(settings.thinBackThickness)} mm bottom are for light loads only.`,
      },
    })
  }

  return {
    panels: drawers.flatMap((drawer) => [drawer.front, ...Object.values(drawer.box ?? {})]),
    holes: [
      ...drawers.flatMap((drawer) => (drawer.box ? drillBox(drawer.box, sides, settings) : [])),
      ...fittings.flatMap(({ holes }) => holes),
    ],
    problems,
  }
}
