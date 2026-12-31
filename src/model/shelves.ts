import { adjustableShelf, fixedShelf, joinToSides, pinShelves, type Sides } from './buildingBlocks'
import { surfaceCoordinate } from './geometry'
import { hingeSpans } from './hinges'
import {
  isClear,
  shelfOnPins,
  SPARE_PIN_OFFSETS,
  type PanelHole,
  type ProblemOnPanels,
} from './holes'
import type { Span } from './layout'
import type { Cabinet, Panel, Settings } from './types'

/** Above this height a cabinet gets a fixed shelf (plan section 4.6). */
const TALLEST_WITHOUT_FIXED_SHELF = 1200
/** Shelf heights are multiples of this. */
const STEP = 0.5

const roundToStep = (height: number) => Math.round(height / STEP) * STEP

export interface ShelfPlace {
  /** The height of the shelf's underside. */
  underside: number
  /** The part of the clear space that this shelf, its pins and its spare pins may use. */
  clearSpace: Span
  /** False when the hinges leave no room nearby. The shelf is then where even spacing puts it. */
  clear: boolean
}

/**
 * The shared rule for shelf heights (plan section 4.6), from the lowest shelf up.
 *
 * Shelves start evenly spaced. Each then moves the smallest distance, and at most half an opening,
 * that takes it clear of the hinges. For an adjustable shelf that includes its pins, and the shelf
 * and pins at each spare height that fits. If that is impossible, it gives up spare heights before
 * its own. Shelves share each opening equally, so they cannot run into each other.
 */
export function placeShelves(
  kind: 'fixed' | 'adjustable',
  count: number,
  clearSpace: Span,
  hinges: Span[],
  thickness: number,
): ShelfPlace[] {
  const { from, to } = clearSpace
  const opening = (to - from - count * thickness) / (count + 1)

  return Array.from({ length: count }, (_, index) => {
    const exact = from + opening + index * (opening + thickness)
    const even = roundToStep(exact)
    const own: Span = {
      from: index === 0 ? from : exact - opening / 2,
      to: index === count - 1 ? to : exact + thickness + opening / 2,
    }
    const fits = (underside: number, avoid: Span[]) =>
      isClear(
        kind === 'fixed'
          ? { from: underside, to: underside + thickness }
          : shelfOnPins(underside, thickness),
        own,
        avoid,
      )
    const spareHeights = (underside: number, avoid: Span[]) =>
      kind === 'fixed'
        ? 0
        : SPARE_PIN_OFFSETS.filter((offset) => fits(underside + offset, avoid)).length

    for (let spares = spareHeights(even, []); spares >= 0; spares--) {
      for (let move = 0; move <= opening / 2; move += STEP) {
        const underside = [even - move, even + move].find(
          (height) => fits(height, hinges) && spareHeights(height, hinges) >= spares,
        )
        if (underside !== undefined) return { underside, clearSpace: own, clear: true }
      }
    }
    return { underside: even, clearSpace: own, clear: false }
  })
}

interface ShelfFittings {
  /** How many adjustable shelves the cabinet has in all. */
  adjustable: number
  /** Whether it has a fixed shelf at any height, and not only when it is taller than 1200. */
  alwaysFixed?: boolean
  /** The name of the fixed shelf, if the cabinet has others. */
  fixedShelfName?: string
  sides: Sides
  /** The heights between which the shelves go. From the bottom to the top, if left out. */
  clearSpace?: Span
  /** The doors that hang on `sides`. */
  doors: Panel[]
  hasBackRail?: boolean
}

/**
 * All the shelves of a cabinet, or of one of its compartments, with their holes. A fixed shelf
 * near mid-height divides the adjustable ones equally. An odd one goes above it, which leaves the
 * higher openings at the bottom.
 */
export function fitShelves(
  {
    adjustable,
    alwaysFixed = false,
    fixedShelfName,
    sides,
    clearSpace,
    doors,
    hasBackRail = false,
  }: ShelfFittings,
  cabinet: Cabinet,
  settings: Settings,
): { shelves: Panel[]; holes: PanelHole[]; problems: ProblemOnPanels[] } {
  const { boardThickness: T } = settings
  const rear = hasBackRail ? T : 0
  const hinges = doors.flatMap((door) => hingeSpans(door, settings))
  const body: Span = clearSpace ?? { from: T, to: cabinet.height - T }

  const shelves: Panel[] = []
  const holes: PanelHole[] = []
  const problems: ProblemOnPanels[] = []
  /** The hinges' own warning covers a shelf that is level with one, but not its pins. */
  const add = (shelf: Panel, { clear }: ShelfPlace) => {
    shelves.push(shelf)
    const board = { from: surfaceCoordinate(shelf, 'bottom'), to: surfaceCoordinate(shelf, 'top') }
    if (clear || !isClear(board, body, hinges)) return
    problems.push({
      panelIds: [sides.left.id, sides.right.id],
      problem: {
        severity: 'warning',
        message: `The pins of ${shelf.fullName} are too close to a hinge, and there is no better height for it nearby.`,
        panelId: shelf.id,
      },
    })
  }

  let spaces = [{ clearSpace: body, count: adjustable }]
  if (alwaysFixed || cabinet.height > TALLEST_WITHOUT_FIXED_SHELF) {
    const [place] = placeShelves('fixed', 1, body, hinges, T)
    const shelf = fixedShelf(cabinet, settings, {
      id: 'fixed-shelf',
      name: fixedShelfName,
      sides,
      underside: place!.underside,
      rear,
    })
    add(shelf, place!)
    holes.push(...joinToSides(shelf, 'panel', 'bottom', sides, settings))
    const below = Math.floor(adjustable / 2)
    spaces = [
      { clearSpace: { from: body.from, to: place!.underside }, count: below },
      { clearSpace: { from: place!.underside + T, to: body.to }, count: adjustable - below },
    ]
  }

  const places = spaces.flatMap(({ clearSpace, count }) =>
    placeShelves('adjustable', count, clearSpace, hinges, T),
  )
  places.forEach((place, index) => {
    const number = index + 1
    const shelf = adjustableShelf(cabinet, settings, {
      id: `shelf-${number}`,
      fullName: places.length > 1 ? `Adjustable shelf ${number}` : undefined,
      sides,
      underside: place.underside,
      rear,
    })
    add(shelf, place)
    holes.push(...pinShelves([shelf], sides, place.clearSpace, hinges))
  })
  return { shelves, holes, problems }
}
