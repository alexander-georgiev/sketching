import {
  adjustableShelf,
  bodySides,
  bottomPanel,
  fitDoors,
  joinToSides,
  pinShelves,
  thinBack,
  topRails,
} from '../buildingBlocks'
import { withHoles, withProblems } from '../holes'
import type { Cabinet, Panel, Settings } from '../types'

/** A base cabinet with one adjustable shelf behind its doors. */
export function buildBase(cabinet: Cabinet, settings: Settings, doors: Panel[]): Panel[] {
  const { boardThickness: T } = settings
  const sides = bodySides(cabinet, settings)
  const bottom = bottomPanel(cabinet, settings)
  const rails = topRails(cabinet, settings)
  // Halfway up the clear space between the bottom and the top rails.
  const shelf = adjustableShelf(cabinet, settings, 'shelf-1', (cabinet.height - T) / 2)
  const panels = [
    sides.left,
    sides.right,
    bottom,
    rails.front,
    rails.rear,
    shelf,
    ...doors,
    thinBack(cabinet, settings),
  ]

  const fitted = fitDoors({ doors, sides, shelves: [shelf], handleAt: 'top' }, cabinet, settings)
  return withProblems(
    withHoles(panels, [
      ...joinToSides(bottom, 'panel', 'bottom', sides, settings),
      ...joinToSides(rails.front, 'rail', 'top', sides, settings),
      ...joinToSides(rails.rear, 'rail', 'top', sides, settings),
      ...pinShelves([shelf], sides, { from: T, to: cabinet.height - T }),
      ...fitted.holes,
    ]),
    fitted.problems,
  )
}
