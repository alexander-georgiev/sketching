import {
  backRail,
  bodySides,
  bottomPanel,
  fitDoors,
  joinToSides,
  topRails,
  twoDoors,
} from '../buildingBlocks'
import { withHoles, withProblems } from '../holes'
import { fitShelves } from '../shelves'
import type { Cabinet, Panel, Settings } from '../types'
import type { Template } from './template'

export const sinkBase: Template = {
  label: 'Sink base',
  onLegs: true,
  isBaseCabinet: true,
  defaults: { name: 'Sink 800', heightAboveFloor: 0, width: 800, height: 720, depth: 560 },
  limits: {
    width: { min: 200, max: 2800 },
    // Hinges carry doors up to 2500 high (plan section 4.4).
    height: { min: 200, max: 2500 },
    // Two 100 mm top rails have to fit front to back.
    depth: { min: 200, max: 1200 },
  },
  options: ['handleSpacing'],
  buildPanels: buildSinkBase,
}

/** Open at the back for the pipes, with a back rail standing on the bottom instead. */
function buildSinkBase(cabinet: Cabinet, settings: Settings): Panel[] {
  const sides = bodySides(cabinet, settings)
  const bottom = bottomPanel(cabinet, settings)
  const rails = topRails(cabinet, settings)
  const lowerRail = backRail(cabinet, settings, 'on the bottom')
  const doors = twoDoors(cabinet, settings)
  // Only a tall one has a shelf, the fixed one.
  const shelving = fitShelves({ adjustable: 0, sides, doors, hasBackRail: true }, cabinet, settings)
  const { shelves } = shelving
  const panels = [
    sides.left,
    sides.right,
    bottom,
    rails.front,
    rails.rear,
    lowerRail,
    ...shelves,
    ...doors,
  ]

  const fitted = fitDoors({ doors, sides, shelves, handleAt: 'top' }, cabinet, settings)
  return withProblems(
    withHoles(panels, [
      ...joinToSides(bottom, 'panel', 'bottom', sides, settings),
      ...joinToSides(rails.front, 'rail', 'top', sides, settings),
      ...joinToSides(rails.rear, 'rail', 'top', sides, settings),
      ...joinToSides(lowerRail, 'rail', 'rear', sides, settings),
      ...shelving.holes,
      ...fitted.holes,
    ]),
    [...shelving.problems, ...fitted.problems],
  )
}
