import { DEFAULT_HARDWARE_VALUES } from './hardware'
import type { Cabinet, Obstacle, Settings, TemplateId, Wall } from './types'

export interface Range {
  min: number
  max: number
}

export interface Template {
  label: string
  /** Whether legs of the project's leg height carry the body. */
  onLegs: boolean
  defaults: Pick<Cabinet, 'name' | 'heightAboveFloor' | 'width' | 'height' | 'depth'>
  limits: Record<'width' | 'height' | 'depth', Range>
}

export const DEFAULT_SETTINGS: Settings = {
  boardThickness: 18,
  thinBackThickness: 3,
  bandingThickness: 0.8,
  doorGap: 3,
  legHeight: 100,
  hardwareValues: DEFAULT_HARDWARE_VALUES,
}

export const DEFAULT_WALL: Wall = { width: 4000, height: 2600 }

export const WALL_LIMITS: Record<keyof Wall, Range> = {
  width: { min: 500, max: 20000 },
  height: { min: 500, max: 6000 },
}

export const DEFAULT_OBSTACLE: Omit<Obstacle, 'id'> = {
  name: 'Obstacle',
  x: 0,
  heightAboveFloor: 1000,
  width: 400,
  height: 400,
}

export const OBSTACLE_MIN_SIZE = 10

export const TEMPLATES: Record<TemplateId, Template> = {
  'base-two-doors': {
    label: 'Base, two doors',
    onLegs: true,
    defaults: { name: 'Base 800', heightAboveFloor: 0, width: 800, height: 720, depth: 560 },
    limits: {
      width: { min: 200, max: 2800 },
      // Above 1200 a cabinet needs a fixed shelf (plan section 4.6), which this template does not have.
      height: { min: 200, max: 1200 },
      // Two 100 mm top rails have to fit front to back.
      depth: { min: 200, max: 1200 },
    },
  },
}
