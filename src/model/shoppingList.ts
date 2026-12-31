import { countertopRuns } from './countertop'
import { countBandedEdges, cutSize, materialLabel } from './cutList'
import { handlesOn, isFront } from './fronts'
import { formatMm } from './geometry'
import { SAMET_MASTER_110 } from './hinges'
import { legPositions } from './legs'
import { generatePanels } from './panels'
import { TEMPLATES, type HardwareItem } from './templates'
import type { HardwareValueId, HolePurpose, Material, Project } from './types'

export interface ShoppingItem {
  name: string
  quantity: number
  /** Left out for things that are counted. */
  unit?: 'm²' | 'm'
  note?: string
  /** The hardware values that the item's description contains. */
  dependsOn?: readonly HardwareValueId[]
}

const BOARD_NAMES: Record<Material, string> = {
  'main-board': 'Main board',
  'back-board': 'Back board',
}
const PINS_PER_SHELF = 4

function addTo(totals: Map<string, number>, name: string, amount: number) {
  totals.set(name, (totals.get(name) ?? 0) + amount)
}

/** Everything to buy for the project (plan section 7), counted from its panels and their holes. */
export function shoppingList(project: Pick<Project, 'cabinets' | 'settings'>): ShoppingItem[] {
  const { cabinets, settings } = project
  const boards = new Map<string, number>()
  const holes = new Map<HolePurpose, number>()
  const handles = new Map<string, number>()
  const extra = new Map<string, HardwareItem>()
  let shelves = 0
  let banding = 0
  let legs = 0

  for (const cabinet of cabinets) {
    for (const panel of generatePanels(cabinet, settings)) {
      const cut = cutSize(panel, settings)
      const board = `${BOARD_NAMES[panel.material]}, ${materialLabel(panel)}`
      addTo(boards, board, (cut.length * cut.width) / 1e6)

      const banded = countBandedEdges(panel)
      banding += (banded.long * panel.length + banded.short * panel.width) / 1000

      for (const { purpose } of panel.holes) holes.set(purpose, (holes.get(purpose) ?? 0) + 1)
      if (panel.kind === 'adjustable-shelf') shelves += 1
      if (isFront(panel, cabinet)) {
        for (const [a, b] of handlesOn(panel)) {
          addTo(handles, formatMm(Math.hypot(b.x - a.x, b.y - a.y)), 1)
        }
      }
    }
    legs += legPositions(cabinet, settings).length
    for (const item of TEMPLATES[cabinet.template].extraHardware?.(cabinet, settings) ?? []) {
      const quantity = item.quantity + (extra.get(item.name)?.quantity ?? 0)
      extra.set(item.name, { ...item, quantity })
    }
  }

  const count = (purpose: HolePurpose) => holes.get(purpose) ?? 0
  const runs = countertopRuns(project).map(({ x }) => x.to - x.from)
  const items: ShoppingItem[] = [
    ...[...boards].map(([name, quantity]) => ({
      name,
      quantity,
      unit: 'm²' as const,
      note: 'Net area of the cut sizes. Saw cuts and waste are not included.',
    })),
    {
      name: 'Edge banding',
      quantity: banding,
      unit: 'm',
      note: `${formatMm(settings.bandingThickness)} mm thick. Net length of the banded edges, with no allowance added.`,
    },
    { name: `Hinge, ${SAMET_MASTER_110.label}`, quantity: count('hinge-cup') },
    {
      name: 'Mounting plate for the hinge',
      // Each is fixed with two screws.
      quantity: count('plate-screw') / 2,
      note: `${formatMm(settings.hardwareValues.plateHeight.value)} mm high`,
      dependsOn: ['plateHeight'],
    },
    {
      name: 'Minifix',
      quantity: count('cam'),
      note: `Direct mounting, for ${formatMm(settings.boardThickness)} mm board. Cam and bolt.`,
    },
    // Each dowel sits in two holes.
    { name: 'Dowel', quantity: count('dowel') / 2, note: 'Wood, Ø8 × 30' },
    {
      name: 'Shelf pin',
      quantity: PINS_PER_SHELF * shelves,
      note: `Ø5. ${PINS_PER_SHELF} per adjustable shelf. The spare holes are not counted.`,
    },
    ...[...handles]
      .sort(([a], [b]) => Number(a) - Number(b))
      .map(([spacing, quantity]) => ({ name: `Handle, ${spacing} mm hole spacing`, quantity })),
    ...extra.values(),
    {
      name: 'Leg',
      quantity: legs,
      note: `Adjustable, ${formatMm(settings.legHeight)} mm. 4 for each cabinet on legs, and 2 more under a divider.`,
    },
    {
      name: 'Countertop',
      quantity: runs.reduce((sum, length) => sum + length, 0) / 1000,
      unit: 'm',
      note: `${formatMm(settings.countertopThickness)} mm thick. ${runs.length === 1 ? '1 run' : `${runs.length} runs`} of base cabinets: ${runs.map(formatMm).join(', ')} mm. Overhang and waste are not included.`,
    },
  ]
  return items.filter((item) => item.quantity > 0)
}
