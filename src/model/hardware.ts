import type { Range } from './templates'
import type { HardwareValue, HardwareValueId, Panel, Settings } from './types'

interface HardwareValueInfo {
  label: string
  /** The plan's assumption, used until the owner enters a measured value. */
  assumed: number
  range: Range
  whyUnconfirmed: string
}

/** Hardware measurements to check against the real items before drilling (plan section 3). */
export const HARDWARE_VALUES: Record<HardwareValueId, HardwareValueInfo> = {
  plateHeight: {
    label: 'Samet mounting plate height',
    assumed: 5,
    range: { min: 0, max: 20 },
    whyUnconfirmed: 'The hinge table is given for 5, but no plate listing was found.',
  },
  plateSetback: {
    label: 'Plate setback from the side’s front edge',
    assumed: 37,
    range: { min: 10, max: 100 },
    whyUnconfirmed: 'This is Blum’s figure.',
  },
  plateHoleSpacing: {
    label: 'Plate hole spacing, vertical',
    assumed: 32,
    range: { min: 10, max: 100 },
    whyUnconfirmed: 'This is Blum’s figure.',
  },
  hingeCupDepth: {
    label: 'Hinge cup drilling depth',
    assumed: 13,
    range: { min: 5, max: 16 },
    whyUnconfirmed: 'The cup is 12.5 deep, but the hole depth is not stated.',
  },
  cupScrewHoleDiameter: {
    label: 'Hinge cup screw hole diameter',
    assumed: 2.5,
    range: { min: 1, max: 10 },
    whyUnconfirmed: 'Not stated. This is a small pilot hole for a 3.5 mm chipboard screw.',
  },
  cupScrewHoleDepth: {
    label: 'Hinge cup screw hole depth',
    assumed: 10,
    range: { min: 3, max: 16 },
    whyUnconfirmed: 'Not stated. It has to be shorter than the screw.',
  },
  plateScrewHoleDiameter: {
    label: 'Mounting plate screw hole diameter',
    assumed: 2.5,
    range: { min: 1, max: 10 },
    whyUnconfirmed: 'Not stated. This is a small pilot hole for a 3.5 mm chipboard screw.',
  },
  plateScrewHoleDepth: {
    label: 'Mounting plate screw hole depth',
    assumed: 10,
    range: { min: 3, max: 16 },
    whyUnconfirmed: 'Not stated. It has to be shorter than the screw.',
  },
  runnerClearance: {
    label: 'Runner clearance, each side',
    assumed: 13,
    range: { min: 5, max: 30 },
    whyUnconfirmed: 'The supplier does not state it.',
  },
  boltHoleDepth: {
    label: 'Minifix bolt hole depth in the facing panel',
    assumed: 11,
    range: { min: 5, max: 16 },
    whyUnconfirmed: 'The Ø5 thread is stated, but the depth is not.',
  },
}

export const HARDWARE_VALUE_IDS = Object.keys(HARDWARE_VALUES) as HardwareValueId[]

export const DEFAULT_HARDWARE_VALUES = Object.fromEntries(
  HARDWARE_VALUE_IDS.map((id) => [id, { value: HARDWARE_VALUES[id].assumed, confirmed: false }]),
) as Record<HardwareValueId, HardwareValue>

/** The values the panel's holes depend on that the owner has not confirmed yet. */
export function unconfirmedValues(panel: Panel, settings: Settings): HardwareValueId[] {
  const used = new Set(panel.holes.flatMap((hole) => hole.dependsOn))
  return HARDWARE_VALUE_IDS.filter((id) => used.has(id) && !settings.hardwareValues[id].confirmed)
}