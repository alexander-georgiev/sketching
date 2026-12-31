import type { CabinetOptionId } from '../cabinetOptions'
import type { Cabinet, Panel, Settings } from '../types'

export interface Range {
  min: number
  max: number
}

/** A line of the shopping list. */
export interface HardwareItem {
  name: string
  quantity: number
  note?: string
}

/** A catalogue entry. Each has its own file here, and is listed in TEMPLATES. */
export interface Template {
  label: string
  /** Whether legs of the project's leg height carry the body. */
  onLegs: boolean
  /** Whether a divider stands in the middle of its bottom, which then needs legs there too. */
  hasDivider?: boolean
  /** Whether it counts as a base cabinet, which a countertop lies on (plan section 4.9). */
  isBaseCabinet: boolean
  defaults: Pick<Cabinet, 'name' | 'heightAboveFloor' | 'width' | 'height' | 'depth'>
  limits: Record<'width' | 'height' | 'depth', Range>
  /** What the sidebar lets the user choose, in this order. */
  options: readonly CabinetOptionId[]
  /** Tells which of those options make no difference to this cabinet, so that they are not shown. */
  isOptionUnused?: (id: CabinetOptionId, cabinet: Cabinet) => boolean
  /** The cabinet's drilled panels, in the order of the panel list. */
  buildPanels: (cabinet: Cabinet, settings: Settings) => Panel[]
  /** Hardware that cannot be counted from the holes, such as drawer runners and hanging rails. */
  extraHardware?: (cabinet: Cabinet, settings: Settings) => HardwareItem[]
}
