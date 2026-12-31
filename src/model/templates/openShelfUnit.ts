import { bodySides, bottomPanel, joinToSides, thinBack, topPanel } from '../buildingBlocks'
import { withHoles, withProblems } from '../holes'
import { fitShelves } from '../shelves'
import type { Cabinet, Panel, Settings } from '../types'
import type { Template } from './template'

export const openShelfUnit: Template = {
  label: 'Open shelf unit',
  onLegs: false,
  isBaseCabinet: false,
  defaults: { name: 'Shelves 800', heightAboveFloor: 0, width: 800, height: 1800, depth: 400 },
  limits: {
    width: { min: 200, max: 2800 },
    // From where its four shelves still have spare pin holes, to the length of a sheet.
    height: { min: 600, max: 2800 },
    depth: { min: 200, max: 1200 },
  },
  options: [],
  buildPanels: buildOpenShelfUnit,
}

function buildOpenShelfUnit(cabinet: Cabinet, settings: Settings): Panel[] {
  const sides = bodySides(cabinet, settings)
  const bottom = bottomPanel(cabinet, settings)
  const top = topPanel(cabinet, settings)
  const { shelves, holes, problems } = fitShelves(
    { adjustable: 3, alwaysFixed: true, sides, doors: [] },
    cabinet,
    settings,
  )
  const panels = [
    sides.left,
    sides.right,
    bottom,
    top,
    ...shelves,
    thinBack(cabinet, settings),
  ]

  return withProblems(
    withHoles(panels, [
      ...joinToSides(bottom, 'panel', 'bottom', sides, settings),
      ...joinToSides(top, 'panel', 'top', sides, settings),
      ...holes,
    ]),
    problems,
  )
}
