import {
  backRail,
  bodySides,
  bottomPanel,
  fitDoors,
  joinToSides,
  oneDoor,
  thinBack,
  topPanel,
  twoDoors,
} from '../buildingBlocks'
import { cabinetOption } from '../cabinetOptions'
import { withHoles, withProblems } from '../holes'
import { fitShelves } from '../shelves'
import type { Cabinet, Panel, Settings } from '../types'
import type { Template } from './template'

export const wallCabinet: Template = {
  label: 'Wall cabinet',
  onLegs: false,
  isBaseCabinet: false,
  defaults: { name: 'Wall 800', heightAboveFloor: 1400, width: 800, height: 720, depth: 320 },
  limits: {
    width: { min: 200, max: 2800 },
    // Hinges carry doors up to 2500 high (plan section 4.4).
    height: { min: 200, max: 2500 },
    depth: { min: 200, max: 1200 },
  },
  options: ['doorCount', 'hingeSide', 'handleSpacing'],
  isOptionUnused: (id, cabinet) => id === 'hingeSide' && cabinetOption(cabinet, 'doorCount') === 2,
  buildPanels: buildWallCabinet,
}

/** Hangs from a back rail under its solid top. The shelves stop short of that rail. */
function buildWallCabinet(cabinet: Cabinet, settings: Settings): Panel[] {
  const sides = bodySides(cabinet, settings)
  const bottom = bottomPanel(cabinet, settings)
  const top = topPanel(cabinet, settings)
  const hangingRail = backRail(cabinet, settings, 'under the top')
  const doors =
    cabinetOption(cabinet, 'doorCount') === 1
      ? [oneDoor(cabinet, settings, cabinetOption(cabinet, 'hingeSide'))]
      : twoDoors(cabinet, settings)
  const shelving = fitShelves({ adjustable: 2, sides, doors, hasBackRail: true }, cabinet, settings)
  const { shelves } = shelving
  const panels = [
    sides.left,
    sides.right,
    bottom,
    top,
    hangingRail,
    ...shelves,
    ...doors,
    thinBack(cabinet, settings),
  ]

  const fitted = fitDoors({ doors, sides, shelves, handleAt: 'bottom' }, cabinet, settings)
  return withProblems(
    withHoles(panels, [
      ...joinToSides(bottom, 'panel', 'bottom', sides, settings),
      ...joinToSides(top, 'panel', 'top', sides, settings),
      ...joinToSides(hangingRail, 'rail', 'rear', sides, settings),
      ...shelving.holes,
      ...fitted.holes,
    ]),
    [...shelving.problems, ...fitted.problems],
  )
}
