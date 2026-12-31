import { drillJoint, drillShelfPins, withHoles, type JointKind } from './holes'
import { legHeight } from './layout'
import type { Axis, Cabinet, Material, Panel, PanelEdge, PanelSurface, Settings, Vec3 } from './types'

const RAIL_WIDTH = 100
const SHELF_SIDE_CLEARANCE = 1
const SHELF_SETBACK = 20
const THIN_BACK_INSET = 1

const FRONT_EDGE: PanelEdge[] = ['front']
const ALL_DOOR_EDGES: PanelEdge[] = ['left', 'right', 'bottom', 'top']
const NO_EDGES: PanelEdge[] = []

/** The body's left, lower, rear corner, from the wall's left end at floor level. */
export function bodyOrigin(cabinet: Cabinet, settings: Settings): Vec3 {
  return {
    x: cabinet.x,
    y: cabinet.heightAboveFloor + legHeight(cabinet, settings),
    z: settings.thinBackThickness,
  }
}

/** Turns a cabinet and the project settings into its drilled panels (plan section 4). */
export function generatePanels(cabinet: Cabinet, settings: Settings): Panel[] {
  const { width: W, height: H, depth: D } = cabinet
  const { boardThickness: T, doorGap: G, thinBackThickness } = settings
  const innerWidth = W - 2 * T

  const board = (
    id: string,
    kind: Panel['kind'],
    [name, fullName]: [string, string],
    [length, lengthAxis]: [number, Axis],
    [width, widthAxis]: [number, Axis],
    bandedEdges: PanelEdge[],
    position: Vec3,
    material: Material = 'main-board',
  ): Panel => ({
    id,
    kind,
    name,
    fullName,
    length,
    width,
    thickness: material === 'back-board' ? thinBackThickness : T,
    material,
    bandedEdges,
    lengthAxis,
    widthAxis,
    position,
    holes: [],
  })

  const doorHeight = H - G
  const doorWidth = (W - 2 * G) / 2

  const side = (id: string, fullName: string, x: number) =>
    board(id, 'side', ['Side', fullName], [H, 'y'], [D, 'z'], FRONT_EDGE, { x, y: 0, z: 0 })
  const topRail = (id: string, name: string, bandedEdges: PanelEdge[], z: number) =>
    board(id, 'top-rail', [name, name], [innerWidth, 'x'], [RAIL_WIDTH, 'z'], bandedEdges, {
      x: T,
      y: H - T,
      z,
    })
  const door = (id: string, fullName: string, x: number) =>
    board(
      id,
      'door',
      ['Door', fullName],
      [doorHeight, 'y'],
      [doorWidth, 'x'],
      ALL_DOOR_EDGES,
      { x, y: G / 2, z: D },
    )

  const sideLeft = side('side-left', 'Side (left)', 0)
  const sideRight = side('side-right', 'Side (right)', W - T)
  const bottom = board(
    'bottom',
    'bottom',
    ['Bottom', 'Bottom'],
    [innerWidth, 'x'],
    [D, 'z'],
    FRONT_EDGE,
    { x: T, y: 0, z: 0 },
  )
  const topRailFront = topRail('top-rail-front', 'Top rail (front)', FRONT_EDGE, D - RAIL_WIDTH)
  const topRailRear = topRail('top-rail-rear', 'Top rail (rear)', NO_EDGES, 0)
  const shelf = board(
    'shelf-1',
    'adjustable-shelf',
    ['Adjustable shelf', 'Adjustable shelf'],
    [innerWidth - 2 * SHELF_SIDE_CLEARANCE, 'x'],
    [D - SHELF_SETBACK, 'z'],
    FRONT_EDGE,
    // Halfway up the clear space between the bottom and the top rails.
    { x: T + SHELF_SIDE_CLEARANCE, y: (H - T) / 2, z: 0 },
  )
  const panels = [
    sideLeft,
    sideRight,
    bottom,
    topRailFront,
    topRailRear,
    shelf,
    door('door-left', 'Door (left)', G / 2),
    door('door-right', 'Door (right)', W - G / 2 - doorWidth),
    board(
      'thin-back',
      'thin-back',
      ['Thin back', 'Thin back'],
      [W - 2 * THIN_BACK_INSET, 'x'],
      [H - 2 * THIN_BACK_INSET, 'y'],
      NO_EDGES,
      { x: THIN_BACK_INSET, y: THIN_BACK_INSET, z: -thinBackThickness },
      'back-board',
    ),
  ]

  const joinToSides = (panel: Panel, kind: JointKind, camFace: PanelSurface) => [
    ...drillJoint({ kind, panel, end: 'left', camFace, facing: sideLeft }, settings),
    ...drillJoint({ kind, panel, end: 'right', camFace, facing: sideRight }, settings),
  ]
  const clearSpace = { from: T, to: H - T }

  return withHoles(panels, [
    ...joinToSides(bottom, 'panel', 'bottom'),
    ...joinToSides(topRailFront, 'rail', 'top'),
    ...joinToSides(topRailRear, 'rail', 'top'),
    ...drillShelfPins(shelf, sideLeft, 'right', clearSpace),
    ...drillShelfPins(shelf, sideRight, 'left', clearSpace),
  ])
}