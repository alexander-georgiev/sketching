import {
  bodySides,
  bottomPanel,
  fitDoors,
  joinToSides,
  thinBack,
  topRails,
} from '../buildingBlocks'
import { withHoles, withProblems } from '../holes'
import { fitShelves } from '../shelves'
import type { Cabinet, Panel, Settings } from '../types'

/** A base cabinet with one adjustable shelf behind its doors. */
export function buildBase(cabinet: Cabinet, settings: Settings, doors: Panel[]): Panel[] {
  const sides = bodySides(cabinet, settings)
  const bottom = bottomPanel(cabinet, settings)
  const rails = topRails(cabinet, settings)
  const shelving = fitShelves({ adjustable: 1, sides, doors }, cabinet, settings)
  const { shelves } = shelving
  const panels = [
    sides.left,
    sides.right,
    bottom,
    rails.front,
    rails.rear,
    ...shelves,
    ...doors,
    thinBack(cabinet, settings),
  ]

  const fitted = fitDoors({ doors, sides, shelves, handleAt: 'top' }, cabinet, settings)
  return withProblems(
    withHoles(panels, [
      ...joinToSides(bottom, 'panel', 'bottom', sides, settings),
      ...joinToSides(rails.front, 'rail', 'top', sides, settings),
      ...joinToSides(rails.rear, 'rail', 'top', sides, settings),
      ...shelving.holes,
      ...fitted.holes,
    ]),
    [...shelving.problems, ...fitted.problems],
  )
}
