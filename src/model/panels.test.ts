import { describe, expect, it } from 'vitest'
import { panelExtent } from './geometry'
import { bodyOrigin, generatePanels } from './panels'
import { DEFAULT_SETTINGS, TEMPLATES } from './templates'
import type { Cabinet } from './types'

const base: Cabinet = {
  id: 'c1',
  template: 'base-two-doors',
  x: 0,
  ...TEMPLATES['base-two-doors'].defaults,
}

const finishedSizes = (cabinet: Cabinet) =>
  generatePanels(cabinet, DEFAULT_SETTINGS).map((p) => [p.name, p.length, p.width, p.thickness])

/** Each panel as [from, to] along x, y and z. */
const boxes = (cabinet: Cabinet) =>
  Object.fromEntries(
    generatePanels(cabinet, DEFAULT_SETTINGS).map((p) => {
      const extent = panelExtent(p)
      return [p.id, (['x', 'y', 'z'] as const).map((a) => [p.position[a], p.position[a] + extent[a]])]
    }),
  )

describe('two-door base cabinet', () => {
  it('has the finished sizes from the plan at 800 x 720 x 560', () => {
    expect(finishedSizes(base)).toEqual([
      ['Side', 720, 560, 18],
      ['Side', 720, 560, 18],
      ['Bottom', 764, 560, 18],
      ['Top rail (front)', 764, 100, 18],
      ['Top rail (rear)', 764, 100, 18],
      ['Adjustable shelf', 762, 540, 18],
      ['Door', 717, 397, 18],
      ['Door', 717, 397, 18],
      ['Thin back', 798, 718, 3],
    ])
  })

  it('places every panel within the body, with doors in front and the thin back behind', () => {
    expect(boxes(base)).toEqual({
      'side-left': [[0, 18], [0, 720], [0, 560]],
      'side-right': [[782, 800], [0, 720], [0, 560]],
      bottom: [[18, 782], [0, 18], [0, 560]],
      'top-rail-front': [[18, 782], [702, 720], [460, 560]],
      'top-rail-rear': [[18, 782], [702, 720], [0, 100]],
      'shelf-1': [[19, 781], [351, 369], [0, 540]],
      'door-left': [[1.5, 398.5], [1.5, 718.5], [560, 578]],
      'door-right': [[401.5, 798.5], [1.5, 718.5], [560, 578]],
      'thin-back': [[1, 799], [1, 719], [-3, 0]],
    })
  })

  it('follows changed dimensions', () => {
    expect(finishedSizes({ ...base, width: 901, height: 800, depth: 500 })).toEqual([
      ['Side', 800, 500, 18],
      ['Side', 800, 500, 18],
      ['Bottom', 865, 500, 18],
      ['Top rail (front)', 865, 100, 18],
      ['Top rail (rear)', 865, 100, 18],
      ['Adjustable shelf', 863, 480, 18],
      ['Door', 797, 447.5, 18],
      ['Door', 797, 447.5, 18],
      ['Thin back', 899, 798, 3],
    ])
  })

  it('bands every door edge, and only the front edge of other visible panels', () => {
    const banded = generatePanels(base, DEFAULT_SETTINGS).map((p) => [p.id, p.bandedEdges.join(' ')])
    expect(Object.fromEntries(banded)).toEqual({
      'side-left': 'front',
      'side-right': 'front',
      bottom: 'front',
      'top-rail-front': 'front',
      'top-rail-rear': '',
      'shelf-1': 'front',
      'door-left': 'left right bottom top',
      'door-right': 'left right bottom top',
      'thin-back': '',
    })
  })

  it('stands on its legs with the thin back against the wall', () => {
    expect(bodyOrigin({ ...base, x: 250 }, DEFAULT_SETTINGS)).toEqual({ x: 250, y: 100, z: 3 })
  })

  it('lines up with a sink base, which has no thin back', () => {
    const sink: Cabinet = { ...base, template: 'sink-base' }
    expect(bodyOrigin(sink, DEFAULT_SETTINGS)).toEqual(bodyOrigin(base, DEFAULT_SETTINGS))
  })

  it('is raised by its height above the floor', () => {
    expect(bodyOrigin({ ...base, heightAboveFloor: 50 }, DEFAULT_SETTINGS).y).toBe(150)
  })
})
