import type { CabinetOptions } from './cabinetOptions'
import type { HandleSpacing } from './handles'

// All measurements are in millimetres.
// Axes: x runs right along the wall, y runs up, z runs out from the wall.

export type Axis = 'x' | 'y' | 'z'
export type Vec3 = Record<Axis, number>

export interface Wall {
  width: number
  height: number
}

/** A hardware measurement that is unconfirmed until checked against the actual item. */
export type HardwareValueId =
  | 'plateHeight'
  | 'plateSetback'
  | 'plateHoleSpacing'
  | 'hingeCupDepth'
  | 'cupScrewHoleDiameter'
  | 'cupScrewHoleDepth'
  | 'plateScrewHoleDiameter'
  | 'plateScrewHoleDepth'
  | 'runnerClearance'
  | 'runnerScrewHoleDiameter'
  | 'runnerScrewHoleDepth'
  | 'runner300RearScrew'
  | 'boxFrontRunnerScrew'
  | 'boxRearRunnerScrew'
  | 'frontScrewHoleDiameter'
  | 'frontScrewHoleDepth'
  | 'frontScrewClearance'
  | 'handleScrewClearance'
  | 'boltHoleDepth'

export interface HardwareValue {
  value: number
  confirmed: boolean
}

export interface Settings {
  boardThickness: number
  thinBackThickness: number
  bandingThickness: number
  doorGap: number
  legHeight: number
  /** Adds to the height of base cabinets. The countertop itself is not a panel. */
  countertopThickness: number
  /** Distance between a handle's two holes. A cabinet can override it. */
  handleSpacing: HandleSpacing
  /** A shelf with a longer unsupported span gets a warning. A rule of thumb. */
  shelfSpanLimit: number
  hardwareValues: Record<HardwareValueId, HardwareValue>
}

export type TemplateId =
  | 'base-two-doors'
  | 'base-one-door'
  | 'sink-base'
  | 'wall-cabinet'
  | 'open-shelf-unit'
  | 'drawer-base'
  | 'wardrobe'

export interface Cabinet extends Partial<CabinetOptions> {
  id: string
  template: TemplateId
  name: string
  /** Distance from the wall's left end to the cabinet body. */
  x: number
  /** Whether legs of the project's leg height carry the body. */
  onLegs: boolean
  /** Height of the cabinet's lowest point: the feet if it stands on legs, otherwise the body. */
  heightAboveFloor: number
  /** Body dimensions, excluding legs, fronts and the thin back. */
  width: number
  height: number
  depth: number
}

export interface Obstacle {
  id: string
  name: string
  /** Distance from the wall's left end to the obstacle's left edge. */
  x: number
  /** Height of the obstacle's lower edge. */
  heightAboveFloor: number
  width: number
  height: number
  /** Only on a column, which is solid and as high as the wall: how far it stands out from the wall. */
  columnDepth?: number
}

export interface Project {
  /** Identifies the project within this browser. Not part of a saved file. */
  id: string
  name: string
  wall: Wall
  settings: Settings
  cabinets: Cabinet[]
  obstacles: Obstacle[]
}

export type PanelKind =
  | 'side'
  | 'bottom'
  | 'top'
  | 'top-rail'
  | 'back-rail'
  | 'divider'
  | 'thin-back'
  | 'adjustable-shelf'
  | 'fixed-shelf'
  | 'door'
  | 'drawer-front'
  | 'box-side'
  | 'box-front'
  | 'box-back'
  | 'box-bottom'

export type Material = 'main-board' | 'back-board'

/** An edge of a panel, named by the side of the cabinet it faces. */
export type PanelEdge = 'left' | 'right' | 'bottom' | 'top' | 'rear' | 'front'

/** A face or an edge of a panel, named by the side of the cabinet it faces. */
export type PanelSurface = PanelEdge

/**
 * A point on a panel, as distances from its finished left, bottom and front surfaces, whichever of
 * them each direction has. A side's `width`, for example, is measured from its front edge.
 */
export interface PanelPoint {
  length: number
  width: number
  thickness: number
}

export type HolePurpose =
  | 'cam'
  | 'bolt'
  | 'dowel'
  | 'shelf-pin'
  | 'hinge-cup'
  | 'cup-screw'
  | 'plate-screw'
  | 'handle'
  | 'handle-clearance'
  | 'runner-screw'
  | 'front-screw'
  | 'front-screw-clearance'

/** A round hole drilled square into a face or an edge. */
export interface Hole {
  purpose: HolePurpose
  /** The surface the drill enters. */
  surface: PanelSurface
  /** The centre of the hole on that surface. */
  position: PanelPoint
  diameter: number
  /** Equal to the panel's thickness for a hole straight through its faces. */
  depth: number
  /** The hardware values that the hole's position or size comes from. */
  dependsOn: readonly HardwareValueId[]
}

/** The side of a door that its hinges are on, seen from the front. */
export type HingeSide = 'left' | 'right'

export type Severity = 'error' | 'warning'

/** Something wrong with a cabinet's design, written for the user. */
export interface PanelProblem {
  severity: Severity
  message: string
  /** The panel it is about, if it is not about the whole cabinet. */
  panelId?: string
}

export interface Panel {
  id: string
  kind: PanelKind
  /** Shared by identical panels, which the cut list groups. */
  name: string
  /** Tells the cabinet's panels apart, as in "Side (left)". */
  fullName: string
  /** Finished size. */
  length: number
  width: number
  thickness: number
  material: Material
  bandedEdges: readonly PanelEdge[]
  lengthAxis: Axis
  widthAxis: Axis
  /** The panel's left, lower, rear corner, from the same corner of the cabinet body. */
  position: Vec3
  holes: readonly Hole[]
  /** Only on doors. */
  hingeSide?: HingeSide
  /** Only on the panels of a drawer: how far they move out when it is open in the 3D view. */
  slideOut?: number
  /** Only on the sides of a drawer box: the face towards the cabinet's side. */
  outerFace?: PanelSurface
  /** The hardware values that the panel's size comes from. */
  sizeDependsOn?: readonly HardwareValueId[]
  /** What makes this panel's drawing unusable (errors) or doubtful (warnings). */
  problems: readonly PanelProblem[]
}
