import { twoDoors } from '../buildingBlocks'
import { buildBase } from './base'
import type { Template } from './template'

export const baseTwoDoors: Template = {
  label: 'Base, two doors',
  onLegs: true,
  isBaseCabinet: true,
  defaults: { name: 'Base 800', heightAboveFloor: 0, width: 800, height: 720, depth: 560 },
  limits: {
    width: { min: 200, max: 2800 },
    // Above 1200 a cabinet needs a fixed shelf (plan section 4.6), which this template does not have.
    height: { min: 200, max: 1200 },
    // Two 100 mm top rails have to fit front to back.
    depth: { min: 200, max: 1200 },
  },
  options: ['handleSpacing'],
  buildPanels: (cabinet, settings) => buildBase(cabinet, settings, twoDoors(cabinet, settings)),
}
