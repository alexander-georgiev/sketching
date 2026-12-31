import { legHeight } from './layout'
import type { Axis, Cabinet, Material, Panel, PanelEdge, Settings, Vec3 } from './types'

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
    y: (cabinet.heightAboveFloor ?? 0) + legHeight(cabinet, settings),
    z: settings.thinBackThickness,
  }
}

/** The panel's extent along each axis. */
export function panelExtent(panel: Panel): Vec3 {
  const extent: Vec3 = { x: panel.thickness, y: panel.thickness, z: panel.thickness }
  extent[panel.lengthAxis] = panel.length
  extent[panel.widthAxis] = panel.width
  return extent
}

/** Turns a cabinet and the project settings into its panels (plan section 4). */
export function generatePanels(cabinet: Cabinet, settings: Settings): Panel[] {
  const { width: W, height: H, depth: D } = cabinet
  const { boardThickness: T, doorGap: G, thinBackThickness } = settings
  const innerWidth = W - 2 * T

  const board = (
    id: string,
    kind: Panel['kind'],
    name: string,
    [length, lengthAxis]: [number, Axis],
    [width, widthAxis]: [number, Axis],
    bandedEdges: PanelEdge[],
    position: Vec3,
    material: Material = 'main-board',
  ): Panel => ({
    id,
    kind,
    name,
    length,
    width,
    thickness: material === 'back-board' ? thinBackThickness : T,
    material,
    bandedEdges,
    lengthAxis,
    widthAxis,
    position,
  })

  const doorHeight = H - G
  const doorWidth = (W - 2 * G) / 2

  return [
    board('side-left', 'side', 'Side', [H, 'y'], [D, 'z'], FRONT_EDGE, { x: 0, y: 0, z: 0 }),
    board('side-right', 'side', 'Side', [H, 'y'], [D, 'z'], FRONT_EDGE, {
      x: W - T,
      y: 0,
      z: 0,
    }),
    board('bottom', 'bottom', 'Bottom', [innerWidth, 'x'], [D, 'z'], FRONT_EDGE, {
      x: T,
      y: 0,
      z: 0,
    }),
    board(
      'top-rail-front',
      'top-rail',
      'Top rail (front)',
      [innerWidth, 'x'],
      [RAIL_WIDTH, 'z'],
      FRONT_EDGE,
      { x: T, y: H - T, z: D - RAIL_WIDTH },
    ),
    board(
      'top-rail-rear',
      'top-rail',
      'Top rail (rear)',
      [innerWidth, 'x'],
      [RAIL_WIDTH, 'z'],
      NO_EDGES,
      { x: T, y: H - T, z: 0 },
    ),
    board(
      'shelf-1',
      'adjustable-shelf',
      'Adjustable shelf',
      [innerWidth - 2 * SHELF_SIDE_CLEARANCE, 'x'],
      [D - SHELF_SETBACK, 'z'],
      FRONT_EDGE,
      // Halfway up the clear space between the bottom and the top rails.
      { x: T + SHELF_SIDE_CLEARANCE, y: (H - T) / 2, z: 0 },
    ),
    board('door-left', 'door', 'Door', [doorHeight, 'y'], [doorWidth, 'x'], ALL_DOOR_EDGES, {
      x: G / 2,
      y: G / 2,
      z: D,
    }),
    board('door-right', 'door', 'Door', [doorHeight, 'y'], [doorWidth, 'x'], ALL_DOOR_EDGES, {
      x: W - G / 2 - doorWidth,
      y: G / 2,
      z: D,
    }),
    board(
      'thin-back',
      'thin-back',
      'Thin back',
      [W - 2 * THIN_BACK_INSET, 'x'],
      [H - 2 * THIN_BACK_INSET, 'y'],
      NO_EDGES,
      { x: THIN_BACK_INSET, y: THIN_BACK_INSET, z: -thinBackThickness },
      'back-board',
    ),
  ]
}
