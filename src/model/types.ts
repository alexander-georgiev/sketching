// All measurements are in millimetres.
// Axes: x runs right along the wall, y runs up, z runs out from the wall.

export type Axis = 'x' | 'y' | 'z'
export type Vec3 = Record<Axis, number>

export interface Wall {
  width: number
  height: number
}

export interface Settings {
  boardThickness: number
  thinBackThickness: number
  /** Missing from projects saved before it was added, so read it through `cutSize`. */
  bandingThickness: number
  doorGap: number
  legHeight: number
}

export type TemplateId = 'base-two-doors'

export interface Cabinet {
  id: string
  template: TemplateId
  name: string
  /** Distance from the wall's left end to the cabinet body. */
  x: number
  /**
   * Height of the cabinet's lowest point: the feet if it stands on legs, otherwise the body.
   * Missing in projects saved before it existed, which means 0.
   */
  heightAboveFloor?: number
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
}

export interface Project {
  wall: Wall
  settings: Settings
  cabinets: Cabinet[]
  /** Missing in projects saved before obstacles existed. */
  obstacles?: Obstacle[]
}

export type PanelKind = 'side' | 'bottom' | 'top-rail' | 'thin-back' | 'adjustable-shelf' | 'door'

export type Material = 'main-board' | 'back-board'

/** An edge of a panel, named by the side of the cabinet it faces. */
export type PanelEdge = 'left' | 'right' | 'bottom' | 'top' | 'rear' | 'front'

export interface Panel {
  id: string
  kind: PanelKind
  name: string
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
}
