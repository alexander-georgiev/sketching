import { bodySides, bottomPanel, joinToSides, thinBack, topRails } from '../buildingBlocks'
import { buildDrawers, drawerSizes } from '../drawers'
import { withHoles, withProblems } from '../holes'
import type { Template } from './template'

export const drawerBase: Template = {
  label: 'Drawer base',
  onLegs: true,
  isBaseCabinet: true,
  defaults: { name: 'Drawers 600', heightAboveFloor: 0, width: 600, height: 720, depth: 560 },
  limits: {
    // The narrowest box front that takes the smallest handle.
    width: { min: 300, max: 1200 },
    // The same body as the base cabinets, with the same limits.
    height: { min: 200, max: 1200 },
    depth: { min: 200, max: 1200 },
  },
  options: ['drawerCount', 'drawerBottom', 'handleSpacing'],
  buildPanels: (cabinet, settings) => {
    const sides = bodySides(cabinet, settings)
    const bottom = bottomPanel(cabinet, settings)
    const rails = topRails(cabinet, settings)
    const drawers = buildDrawers(cabinet, settings, sides)
    const panels = [
      sides.left,
      sides.right,
      bottom,
      rails.front,
      rails.rear,
      ...drawers.panels,
      thinBack(cabinet, settings),
    ]
    return withProblems(
      withHoles(panels, [
        ...joinToSides(bottom, 'panel', 'bottom', sides, settings),
        ...joinToSides(rails.front, 'rail', 'top', sides, settings),
        ...joinToSides(rails.rear, 'rail', 'top', sides, settings),
        ...drawers.holes,
      ]),
      drawers.problems,
    )
  },
  extraHardware: (cabinet, settings) => {
    const { count, box } = drawerSizes(cabinet, settings)
    return box ? [{ name: `Drawer runners, ${box.length} mm, pair`, quantity: count }] : []
  },
}
