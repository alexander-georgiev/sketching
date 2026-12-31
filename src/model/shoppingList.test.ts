import { afterEach, describe, expect, it } from 'vitest'
import { countertopRuns } from './countertop'
import { shoppingList } from './shoppingList'
import { DEFAULT_SETTINGS, TEMPLATES } from './templates'
import type { Cabinet, TemplateId } from './types'

const cabinet = (id: string, template: TemplateId, x: number, change: Partial<Cabinet> = {}) => ({
  id,
  template,
  x,
  ...TEMPLATES[template].defaults,
  ...change,
})

/** Rounded only to hide floating-point noise. */
const quantities = (...cabinets: Cabinet[]) =>
  Object.fromEntries(
    shoppingList({ cabinets, settings: DEFAULT_SETTINGS }).map((item) => [
      item.name,
      Math.round(item.quantity * 1e6) / 1e6,
    ]),
  )

const original = { ...TEMPLATES['base-one-door'] }
afterEach(() => {
  delete TEMPLATES['base-one-door'].extraHardware
  Object.assign(TEMPLATES['base-one-door'], original)
})

describe('shopping list', () => {
  it('is right for the default two-door base cabinet', () => {
    expect(quantities(cabinet('a', 'base-two-doors', 0))).toEqual({
      // Cut sizes: 2 sides 720 × 559, bottom 764 × 559, rails 764 × 99 and 764 × 100,
      // shelf 762 × 539, 2 doors 715 × 395.
      'Main board, White 18': 2.35964,
      'Back board, Back 3': 0.572964, // 798 × 718
      // 2 × 720 + 764 + 764 + 762 + 4 × (717 + 397)
      'Edge banding': 8.186,
      'Hinge, Samet Master 110°': 4,
      'Mounting plate for the hinge': 4,
      Minifix: 12, // 2 at each end of the bottom and of both rails.
      Dowel: 4, // 2 at each end of the bottom.
      'Shelf pin': 4, // Of the 12 holes.
      'Handle, 128 mm hole spacing': 2,
      Leg: 4,
      Countertop: 0.8,
    })
  })

  it('adds up several cabinets, and keeps handles of different sizes apart', () => {
    // One 500 cabinet has 1.759615 m² of main board, 498 × 718 of back board and 5.258 m of banding.
    expect(
      quantities(
        cabinet('a', 'base-two-doors', 0),
        cabinet('b', 'base-one-door', 800),
        cabinet('c', 'base-one-door', 1500, { handleSpacing: 192 }),
      ),
    ).toEqual({
      'Main board, White 18': 5.87887,
      'Back board, Back 3': 1.288092,
      'Edge banding': 18.702,
      'Hinge, Samet Master 110°': 8,
      'Mounting plate for the hinge': 8,
      Minifix: 36,
      Dowel: 12,
      'Shelf pin': 12,
      'Handle, 128 mm hole spacing': 3,
      'Handle, 192 mm hole spacing': 1,
      Leg: 12,
      Countertop: 1.8,
    })
  })

  it('adds the hardware that templates list themselves', () => {
    TEMPLATES['base-one-door'].extraHardware = () => [{ name: 'Runner pair, 550 mm', quantity: 3 }]
    const list = quantities(cabinet('a', 'base-one-door', 0), cabinet('b', 'base-one-door', 500))
    expect(list['Runner pair, 550 mm']).toBe(6)
  })
})

describe('countertop runs', () => {
  const runs = (...cabinets: Cabinet[]) =>
    countertopRuns({ cabinets, settings: DEFAULT_SETTINGS }).map(({ x }) => [x.from, x.to])

  it('join cabinets that touch, in any order, and start again after a gap', () => {
    expect(
      runs(
        cabinet('c', 'base-one-door', 1301),
        cabinet('b', 'base-one-door', 800),
        cabinet('a', 'base-two-doors', 0),
      ),
    ).toEqual([
      [0, 1300],
      [1301, 1801],
    ])
  })

  it('do not count an overlap twice', () => {
    expect(runs(cabinet('a', 'base-two-doors', 0), cabinet('b', 'base-one-door', 200))).toEqual([
      [0, 800],
    ])
  })

  it('start again at another height, and leave out other kinds of cabinet', () => {
    const low = cabinet('b', 'base-two-doors', 800, { height: 600 })
    const next = cabinet('c', 'base-one-door', 1600)
    expect(runs(cabinet('a', 'base-two-doors', 0), low, next)).toEqual([
      [0, 800],
      [800, 1600],
      [1600, 2100],
    ])
    TEMPLATES['base-one-door'].isBaseCabinet = false
    expect(runs(low, next)).toEqual([[800, 1600]])
  })
})
