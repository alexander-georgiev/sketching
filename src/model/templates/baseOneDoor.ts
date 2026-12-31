import { oneDoor } from '../buildingBlocks'
import { cabinetOption } from '../cabinetOptions'
import { buildBase } from './base'
import type { Template } from './template'

export const baseOneDoor: Template = {
  label: 'Base, one door',
  onLegs: true,
  isBaseCabinet: true,
  defaults: { name: 'Base 500', heightAboveFloor: 0, width: 500, height: 720, depth: 560 },
  limits: {
    width: { min: 200, max: 1200 },
    // The same body as the two-door base, with the same limits.
    height: { min: 200, max: 2500 },
    depth: { min: 200, max: 1200 },
  },
  options: ['hingeSide', 'handleSpacing'],
  buildPanels: (cabinet, settings) =>
    buildBase(cabinet, settings, [oneDoor(cabinet, settings, cabinetOption(cabinet, 'hingeSide'))]),
}
