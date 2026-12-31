import { surfaceCoordinate } from './geometry'
import { cabinetHandleSpacing, drillHandle, type HandlePlace } from './handles'
import { hangDoor } from './hinges'
import {
  drillJoint,
  drillShelfPins,
  type JointKind,
  type PanelHole,
  type ProblemOnPanels,
} from './holes'
import type { Span } from './layout'
import type {
  Axis,
  Cabinet,
  HingeSide,
  Material,
  Panel,
  PanelEdge,
  PanelSurface,
  Settings,
  Vec3,
} from './types'

// What the templates are put together from (plan section 4). Each function makes panels, or the
// holes that connect panels, and knows nothing about the template that uses it.

export const RAIL_WIDTH = 100
const SHELF_SIDE_CLEARANCE = 1
const SHELF_SETBACK = 20
const THIN_BACK_INSET = 1

const FRONT_EDGE: PanelEdge[] = ['front']
const ALL_FRONT_EDGES: PanelEdge[] = ['left', 'right', 'bottom', 'top']
const NO_EDGES: PanelEdge[] = []

export interface BoardSpec {
  id: string
  kind: Panel['kind']
  /** Shared by identical panels. */
  name: string
  /** Tells the cabinet's panels apart. The name, if left out. */
  fullName?: string
  length: [size: number, axis: Axis]
  width: [size: number, axis: Axis]
  bandedEdges: PanelEdge[]
  position: Vec3
  material?: Material
}

/** An undrilled panel. */
export function board(settings: Settings, spec: BoardSpec): Panel {
  const { name, fullName = name, material = 'main-board' } = spec
  const [length, lengthAxis] = spec.length
  const [width, widthAxis] = spec.width
  return {
    id: spec.id,
    kind: spec.kind,
    name,
    fullName,
    length,
    width,
    thickness: material === 'back-board' ? settings.thinBackThickness : settings.boardThickness,
    material,
    bandedEdges: spec.bandedEdges,
    lengthAxis,
    widthAxis,
    position: spec.position,
    holes: [],
    problems: [],
  }
}

/** The two upright panels that a compartment is between: the cabinet's sides, or one and a divider. */
export interface Sides {
  left: Panel
  right: Panel
}

export function bodySides({ width, height, depth }: Cabinet, settings: Settings): Sides {
  const side = (which: 'left' | 'right', x: number) =>
    board(settings, {
      id: `side-${which}`,
      kind: 'side',
      name: 'Side',
      fullName: `Side (${which})`,
      length: [height, 'y'],
      width: [depth, 'z'],
      bandedEdges: FRONT_EDGE,
      position: { x, y: 0, z: 0 },
    })
  return { left: side('left', 0), right: side('right', width - settings.boardThickness) }
}

const innerWidth = ({ width }: Cabinet, { boardThickness }: Settings) => width - 2 * boardThickness

export function bottomPanel(cabinet: Cabinet, settings: Settings): Panel {
  return board(settings, {
    id: 'bottom',
    kind: 'bottom',
    name: 'Bottom',
    length: [innerWidth(cabinet, settings), 'x'],
    width: [cabinet.depth, 'z'],
    bandedEdges: FRONT_EDGE,
    position: { x: settings.boardThickness, y: 0, z: 0 },
  })
}

/** A solid top. Its cams go on its top face. */
export function topPanel(cabinet: Cabinet, settings: Settings): Panel {
  return {
    ...bottomPanel(cabinet, settings),
    id: 'top',
    kind: 'top',
    name: 'Top',
    fullName: 'Top',
    position: { x: settings.boardThickness, y: cabinet.height - settings.boardThickness, z: 0 },
  }
}

/** An upright rail inside the cabinet, flush with the rear edges. Its cams go on its rear face. */
export function backRail(
  cabinet: Cabinet,
  settings: Settings,
  at: 'under the top' | 'on the bottom',
): Panel {
  const { boardThickness: T } = settings
  return board(settings, {
    id: 'back-rail',
    kind: 'back-rail',
    name: 'Back rail',
    length: [innerWidth(cabinet, settings), 'x'],
    width: [RAIL_WIDTH, 'y'],
    bandedEdges: NO_EDGES,
    position: { x: T, y: at === 'on the bottom' ? T : cabinet.height - T - RAIL_WIDTH, z: 0 },
  })
}

export function topRails(cabinet: Cabinet, settings: Settings): { front: Panel; rear: Panel } {
  const rail = (which: 'front' | 'rear', bandedEdges: PanelEdge[], z: number) =>
    board(settings, {
      id: `top-rail-${which}`,
      kind: 'top-rail',
      name: `Top rail (${which})`,
      length: [innerWidth(cabinet, settings), 'x'],
      width: [RAIL_WIDTH, 'z'],
      bandedEdges,
      position: { x: settings.boardThickness, y: cabinet.height - settings.boardThickness, z },
    })
  return {
    front: rail('front', FRONT_EDGE, cabinet.depth - RAIL_WIDTH),
    rear: rail('rear', NO_EDGES, 0),
  }
}

/** An upright panel standing on the bottom, as deep as the fixed shelf that lies on it. */
export function divider(
  cabinet: Cabinet,
  settings: Settings,
  { x, to }: { x: number; to: number },
): Panel {
  const { boardThickness: T } = settings
  return board(settings, {
    id: 'divider',
    kind: 'divider',
    name: 'Divider',
    length: [to - T, 'y'],
    width: [cabinet.depth - SHELF_SETBACK, 'z'],
    bandedEdges: FRONT_EDGE,
    position: { x, y: T, z: 0 },
  })
}

export interface ShelfSpec {
  id: string
  /** Shared by identical shelves, if it is not the usual name. */
  name?: string
  /** Tells several shelves of one cabinet apart. */
  fullName?: string
  /** The upright panels that carry it. */
  sides: Sides
  /** The height of its underside. */
  underside: number
  /** How far it stops short of the rear edges of the sides, for a back rail. */
  rear?: number
}

function widthBetween({ left, right }: Sides): Span {
  return { from: surfaceCoordinate(left, 'right'), to: surfaceCoordinate(right, 'left') }
}

export function adjustableShelf(
  cabinet: Cabinet,
  settings: Settings,
  { id, name = 'Adjustable shelf', fullName, sides, underside, rear = 0 }: ShelfSpec,
): Panel {
  const { from, to } = widthBetween(sides)
  return board(settings, {
    id,
    kind: 'adjustable-shelf',
    name,
    fullName,
    length: [to - from - 2 * SHELF_SIDE_CLEARANCE, 'x'],
    width: [cabinet.depth - SHELF_SETBACK - rear, 'z'],
    bandedEdges: FRONT_EDGE,
    position: { x: from + SHELF_SIDE_CLEARANCE, y: underside, z: rear },
  })
}

/** A shelf joined to both sides. Its cams go on its underside. */
export function fixedShelf(
  cabinet: Cabinet,
  settings: Settings,
  { id, name = 'Fixed shelf', fullName, sides, underside, rear = 0 }: ShelfSpec,
): Panel {
  const { from, to } = widthBetween(sides)
  return board(settings, {
    id,
    kind: 'fixed-shelf',
    name,
    fullName,
    length: [to - from, 'x'],
    width: [cabinet.depth - SHELF_SETBACK - rear, 'z'],
    bandedEdges: FRONT_EDGE,
    position: { x: from, y: underside, z: rear },
  })
}

export function thinBack({ width, height }: Cabinet, settings: Settings): Panel {
  return board(settings, {
    id: 'thin-back',
    kind: 'thin-back',
    name: 'Thin back',
    length: [width - 2 * THIN_BACK_INSET, 'x'],
    width: [height - 2 * THIN_BACK_INSET, 'y'],
    bandedEdges: NO_EDGES,
    position: { x: THIN_BACK_INSET, y: THIN_BACK_INSET, z: -settings.thinBackThickness },
    material: 'back-board',
  })
}

/** A door as high as the cabinet, less the door gap (plan section 4.3). */
function door(
  cabinet: Cabinet,
  settings: Settings,
  spec: { id: string; fullName: string; x: number; width: number; hingeSide: HingeSide },
): Panel {
  const { doorGap: G } = settings
  const { id, fullName, x, width, hingeSide } = spec
  return {
    ...board(settings, {
      id,
      kind: 'door',
      name: 'Door',
      fullName,
      length: [cabinet.height - G, 'y'],
      width: [width, 'x'],
      bandedEdges: ALL_FRONT_EDGES,
      position: { x, y: G / 2, z: cabinet.depth },
    }),
    hingeSide,
  }
}

export function oneDoor(cabinet: Cabinet, settings: Settings, hingeSide: HingeSide): Panel {
  const { doorGap: G } = settings
  const width = cabinet.width - G
  return door(cabinet, settings, { id: 'door', fullName: 'Door', x: G / 2, width, hingeSide })
}

/** Two equal doors, hinged on the cabinet's outer sides. */
export function twoDoors(cabinet: Cabinet, settings: Settings): Panel[] {
  const { doorGap: G } = settings
  const width = (cabinet.width - 2 * G) / 2
  const half = (hingeSide: HingeSide, x: number) =>
    door(cabinet, settings, {
      id: `door-${hingeSide}`,
      fullName: `Door (${hingeSide})`,
      x,
      width,
      hingeSide,
    })
  return [half('left', G / 2), half('right', cabinet.width - G / 2 - width)]
}

/** The joints at both ends of a panel that spans between the sides. */
export function joinToSides(
  panel: Panel,
  kind: JointKind,
  camFace: PanelSurface,
  sides: Sides,
  settings: Settings,
): PanelHole[] {
  return [
    ...drillJoint({ kind, panel, end: 'left', camFace, facing: sides.left }, settings),
    ...drillJoint({ kind, panel, end: 'right', camFace, facing: sides.right }, settings),
  ]
}

export function pinShelves(
  shelves: Panel[],
  sides: Sides,
  clearSpace: Span,
  hinges: Span[] = [],
): PanelHole[] {
  return shelves.flatMap((shelf) => [
    ...drillShelfPins(shelf, sides.left, 'right', clearSpace, hinges),
    ...drillShelfPins(shelf, sides.right, 'left', clearSpace, hinges),
  ])
}

/** The hinge and handle holes of doors that hang on the cabinet's sides. */
export function fitDoors(
  {
    doors,
    sides,
    shelves,
    handleAt,
  }: { doors: Panel[]; sides: Sides; shelves: Panel[]; handleAt: HandlePlace },
  cabinet: Cabinet,
  settings: Settings,
): { holes: PanelHole[]; problems: ProblemOnPanels[] } {
  const fittings = doors.flatMap((panel) => [
    hangDoor({ door: panel, support: sides[panel.hingeSide!], shelves }, settings),
    drillHandle(panel, handleAt, cabinetHandleSpacing(cabinet, settings)),
  ])
  return {
    holes: fittings.flatMap((f) => f.holes),
    problems: fittings.flatMap((f) => f.problems),
  }
}
