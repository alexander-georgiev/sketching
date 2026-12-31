import { DEFAULT_HARDWARE_VALUES } from '../hardware'
import type { Obstacle, Settings, TemplateId, Wall } from '../types'
import { baseOneDoor } from './baseOneDoor'
import { baseTwoDoors } from './baseTwoDoors'
import { openShelfUnit } from './openShelfUnit'
import { sinkBase } from './sinkBase'
import { drawerBase } from './drawerBase'
import type { HardwareItem, Range, Template } from './template'
import { wallCabinet } from './wallCabinet'
import { wardrobe } from './wardrobe'

export type { HardwareItem, Range, Template }

/** The catalogue, in the order in which the sidebar offers it. */
export const TEMPLATES: Record<TemplateId, Template> = {
  'base-two-doors': baseTwoDoors,
  'base-one-door': baseOneDoor,
  'sink-base': sinkBase,
  'drawer-base': drawerBase,
  'wall-cabinet': wallCabinet,
  'open-shelf-unit': openShelfUnit,
  wardrobe,
}

export const TEMPLATE_IDS = Object.keys(TEMPLATES) as TemplateId[]

export const DEFAULT_SETTINGS: Settings = {
  boardThickness: 18,
  thinBackThickness: 3,
  bandingThickness: 0.8,
  doorGap: 3,
  legHeight: 100,
  countertopThickness: 38,
  handleSpacing: 128,
  shelfSpanLimit: 800,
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

export const DEFAULT_COLUMN = { name: 'Concrete column', width: 400, columnDepth: 400 }

export const OBSTACLE_MIN_SIZE = 10
export const COLUMN_MAX_DEPTH = 2000
