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
  /** Body dimensions, excluding legs, fronts and the thin back. */
  width: number
  height: number
  depth: number
}

export interface Project {
  /** Identifies the project within this browser. Not part of a saved file. */
  id: string
  name: string
  wall: Wall
  settings: Settings
  cabinets: Cabinet[]
}

export type PanelKind = 'side' | 'bottom' | 'top-rail' | 'thin-back' | 'adjustable-shelf' | 'door'

export interface Panel {
  id: string
  kind: PanelKind
  name: string
  /** Finished size. */
  length: number
  width: number
  thickness: number
  lengthAxis: Axis
  widthAxis: Axis
  /** The panel's left, lower, rear corner, from the same corner of the cabinet body. */
  position: Vec3
}
