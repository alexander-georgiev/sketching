import {
  bodySides,
  bottomPanel,
  divider,
  fitDoors,
  fixedShelf,
  joinToSides,
  thinBack,
  topPanel,
  twoDoors,
  type Sides,
} from '../buildingBlocks'
import { cabinetOption } from '../cabinetOptions'
import { formatMm, surfaceCoordinate } from '../geometry'
import { drillJoint, withHoles, withProblems } from '../holes'
import type { Span } from '../layout'
import { bodyOrigin } from '../panels'
import { fitShelves } from '../shelves'
import type { Cabinet, Panel, Settings } from '../types'
import type { Template } from './template'

/** The clear height between the top and the fixed shelf below it (plan section 6). */
const SPACE_UNDER_TOP = 300
/** Two above and two below the fixed middle shelf. The plan gives no number. */
const ADJUSTABLE_SHELVES = 4
/** Plan section 4.8. */
const HANDLE_ABOVE_FLOOR = 1050
/** From the top shelf's underside to the hanging rail's centre. Not in the plan: a usual distance. */
const RAIL_BELOW_SHELF = 60

export const wardrobe: Template = {
  label: 'Wardrobe',
  // The plan does not say. Without legs its doors would be 1.5 above the floor.
  onLegs: true,
  hasDivider: true,
  isBaseCabinet: false,
  defaults: { name: 'Wardrobe 1200', heightAboveFloor: 0, width: 1200, height: 2100, depth: 600 },
  limits: {
    // From two usable compartments to the widest doors that hinges carry at the default height.
    width: { min: 600, max: 1700 },
    // From room for a shirt under the hanging rail. Hinges carry doors up to 2500 high.
    height: { min: 1400, max: 2500 },
    // From room for a clothes hanger.
    depth: { min: 500, max: 1200 },
  },
  options: ['hangingRailSide', 'handleSpacing'],
  buildPanels: buildWardrobe,
  extraHardware: (cabinet, settings) => {
    const { x, y } = hangingRail(cabinet, settings)
    const shelf = topShelfUnderside(cabinet, settings)
    return [
      {
        name: `Hanging rail, ${formatMm(x.to - x.from)} mm`,
        quantity: 1,
        note: `With two end supports, to cut to fit between the side and the divider. Suggested height: its centre ${formatMm(shelf - y)} mm below the top shelf. Its diameter and supports are not chosen yet, so the drawings leave out their screw holes.`,
      },
    ]
  },
}

const topShelfUnderside = ({ height }: Cabinet, { boardThickness: T }: Settings) =>
  height - T - SPACE_UNDER_TOP - T

interface Uprights {
  sides: Sides
  divider: Panel
  /** What the compartment with the shelves is between, and the one with the hanging rail. */
  shelfSides: Sides
  railSides: Sides
}

function uprights(cabinet: Cabinet, settings: Settings): Uprights {
  const { boardThickness: T } = settings
  const sides = bodySides(cabinet, settings)
  // Whole mm, so that the cut size of the shelves is exact. At an odd width the compartment with the
  // hanging rail is the wider one.
  const shelfWidth = Math.floor((cabinet.width - 3 * T) / 2)
  const railOnLeft = cabinetOption(cabinet, 'hangingRailSide') === 'left'
  const upright = divider(cabinet, settings, {
    x: railOnLeft ? cabinet.width - T - shelfWidth - T : T + shelfWidth,
    to: topShelfUnderside(cabinet, settings),
  })
  const left = { left: sides.left, right: upright }
  const right = { left: upright, right: sides.right }
  return {
    sides,
    divider: upright,
    shelfSides: railOnLeft ? right : left,
    railSides: railOnLeft ? left : right,
  }
}

/** Where the hanging rail's centre line is, in the cabinet body's coordinates. */
export function hangingRail(
  cabinet: Cabinet,
  settings: Settings,
): { x: Span; y: number; z: number } {
  const { left, right } = uprights(cabinet, settings).railSides
  return {
    x: { from: surfaceCoordinate(left, 'right'), to: surfaceCoordinate(right, 'left') },
    y: topShelfUnderside(cabinet, settings) - RAIL_BELOW_SHELF,
    z: cabinet.depth / 2,
  }
}

/**
 * A full-width top shelf on a divider (plan section 6). All the holes in the divider's faces are on
 * the side of the shelves, which hide them, so holes from its two faces cannot meet.
 */
function buildWardrobe(cabinet: Cabinet, settings: Settings): Panel[] {
  const { sides, divider, shelfSides } = uprights(cabinet, settings)
  const bottom = bottomPanel(cabinet, settings)
  const top = topPanel(cabinet, settings)
  const topShelf = fixedShelf(cabinet, settings, {
    id: 'top-shelf',
    name: 'Fixed shelf (top)',
    sides,
    underside: topShelfUnderside(cabinet, settings),
  })
  const doors = twoDoors(cabinet, settings)
  const shelvesOnLeft = shelfSides.left === sides.left
  const isAtShelves = (door: Panel) => door.hingeSide === (shelvesOnLeft ? 'left' : 'right')
  const { shelves, holes, problems } = fitShelves(
    {
      adjustable: ADJUSTABLE_SHELVES,
      alwaysFixed: true,
      fixedShelfName: 'Fixed shelf (middle)',
      sides: shelfSides,
      clearSpace: {
        from: surfaceCoordinate(bottom, 'top'),
        to: surfaceCoordinate(topShelf, 'bottom'),
      },
      doors: doors.filter(isAtShelves),
    },
    cabinet,
    settings,
  )
  const panels = [
    sides.left,
    sides.right,
    bottom,
    top,
    topShelf,
    divider,
    ...shelves,
    ...doors,
    thinBack(cabinet, settings),
  ]

  const handleAt = { centre: HANDLE_ABOVE_FLOOR - bodyOrigin(cabinet, settings).y }
  const fitted = doors.map((door) =>
    fitDoors(
      {
        doors: [door],
        sides,
        shelves: isAtShelves(door) ? [topShelf, ...shelves] : [topShelf],
        handleAt,
      },
      cabinet,
      settings,
    ),
  )
  const dividerJoint = { kind: 'panel', panel: divider, camFace: shelvesOnLeft ? 'left' : 'right' } as const
  return withProblems(
    withHoles(panels, [
      ...joinToSides(bottom, 'panel', 'bottom', sides, settings),
      ...joinToSides(top, 'panel', 'top', sides, settings),
      ...joinToSides(topShelf, 'panel', 'bottom', sides, settings),
      ...drillJoint({ ...dividerJoint, end: 'bottom', facing: bottom }, settings),
      ...drillJoint({ ...dividerJoint, end: 'top', facing: topShelf }, settings),
      ...holes,
      ...fitted.flatMap((f) => f.holes),
    ]),
    [...problems, ...fitted.flatMap((f) => f.problems)],
  )
}
