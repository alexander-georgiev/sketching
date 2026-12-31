import { describe, expect, it } from 'vitest'
import { findPanelProblems } from './checks'
import { generatePanels } from './panels'
import { placeShelves } from './shelves'
import { DEFAULT_SETTINGS, TEMPLATE_IDS, TEMPLATES } from './templates'
import { findHingeClashes, findHoleCollisions, findPanelOverlaps } from './testing/clashes'
import { findHoleProblems } from './testing/holeProblems'
import type { Cabinet, TemplateId } from './types'

const cabinetOf = (template: TemplateId, change: Partial<Cabinet> = {}): Cabinet => ({
  id: 'c1',
  template,
  x: 0,
  ...TEMPLATES[template].defaults,
  ...change,
})
const panelsOf = (...args: Parameters<typeof cabinetOf>) =>
  generatePanels(cabinetOf(...args), DEFAULT_SETTINGS)

const undersides = (...args: Parameters<typeof cabinetOf>) =>
  Object.fromEntries(
    panelsOf(...args)
      .filter((p) => p.kind.endsWith('shelf'))
      .map((p) => [p.id, p.position.y]),
  )

const pinHeights = (...args: Parameters<typeof cabinetOf>) => {
  const pins = panelsOf(...args)[0]!.holes.filter((h) => h.purpose === 'shelf-pin')
  return [...new Set(pins.map((h) => h.position.length))].sort((a, b) => a - b)
}

describe('shelf heights', () => {
  it('stay evenly spaced where no hinge is in the way', () => {
    expect(undersides('base-two-doors')).toEqual({ 'shelf-1': 351 })
    expect(pinHeights('base-two-doors')).toEqual([316.5, 348.5, 380.5])
    // Clear from 18 to 702, less two shelves, is three openings of 216.
    expect(undersides('wall-cabinet')).toEqual({ 'shelf-1': 234, 'shelf-2': 468 })
  })

  it('move by the smallest distance that clears the hinge at mid-height', () => {
    // The hinge is at 1.5 + 376 = 377.5 and needs 342.5-412.5. The even height is 368. Below the
    // hinge, the shelf raised to its upper spare pins has to end at 342.5: 342.5 - 18 - 32 = 292.5.
    // Above it, the lower spare pins would need 412.5 + 5 + 32 = 449.5, which is further away.
    expect(undersides('base-one-door', { height: 754 })).toEqual({ 'shelf-1': 292.5 })
    expect(pinHeights('base-one-door', { height: 754 })).toEqual([258, 290, 322])
  })

  it('move up when that is nearer', () => {
    // Even is (400 - 18) / 2 = 191. Down is 150 - 18 - 32 = 100, and up is 200 + 5 + 32 = 237.
    expect(
      placeShelves('adjustable', 1, { from: 0, to: 400 }, [{ from: 150, to: 200 }], 18),
    ).toEqual([{ underside: 237, clearSpace: { from: 0, to: 400 }, clear: true }])
  })

  it('give up a spare height only when there is no room for it', () => {
    // Hinges need up to 136.5 and from 193.5. The shelf, its pins and one spare height take 55 of
    // those 57. The nearest to the even 156 is with the upper spare: 193.5 - 50 = 143.5.
    expect(undersides('base-one-door', { height: 330 })).toEqual({ 'shelf-1': 143.5 })
    expect(pinHeights('base-one-door', { height: 330 })).toEqual([141, 173])
  })

  it('stay even when the hinges leave no room', () => {
    // Even is 128.5, between hinges that need up to 136.5 and from 138.5.
    expect(undersides('base-one-door', { height: 275 })).toEqual({ 'shelf-1': 128.5 })
    expect(pinHeights('base-one-door', { height: 275 })).toEqual([126])
  })

  it('do not depend on the height of the other shelves', () => {
    const [low, high] = placeShelves('adjustable', 2, { from: 0, to: 636 }, [{ from: 180, to: 250 }], 18)
    // Three openings of 200, so even is 200 and 418. The lower one goes down to 180 - 50 = 130,
    // because up would be 250 + 37 = 287.
    expect([low!.underside, high!.underside]).toEqual([130, 418])
    // They share the opening between them, 218-418.
    expect([low!.clearSpace, high!.clearSpace]).toEqual([{ from: 0, to: 318 }, { from: 318, to: 636 }])
  })
})

describe('the fixed shelf of a tall cabinet', () => {
  // These have fixed shelves at any height.
  const always: TemplateId[] = ['open-shelf-unit', 'wardrobe']
  const canBeTall = (id: TemplateId) => !always.includes(id) && TEMPLATES[id].limits.height.max > 1200
  it.each(TEMPLATE_IDS.filter(canBeTall))('is there from 1201 high: %s', (template) => {
    const count = (height: number) => {
      const kinds = panelsOf(template, { height }).map((p) => p.kind)
      return [
        kinds.filter((kind) => kind === 'fixed-shelf').length,
        kinds.filter((kind) => kind === 'adjustable-shelf').length,
      ]
    }
    const adjustable = { 'sink-base': 0, 'wall-cabinet': 2 }[template as string] ?? 1
    expect(count(1200)).toEqual([0, adjustable])
    expect(count(1201)).toEqual([1, adjustable])
  })

  it('moves clear of the middle hinge, and the adjustable shelf goes above it', () => {
    // The door is 1297 high, with its middle hinge at 1.5 + 649 = 650.5, which needs 615.5-685.5.
    // Even is (1300 - 18) / 2 = 641. Down to 615.5 - 18 = 597.5 is 43.5, and up to 685.5 is 44.5.
    // Above it, 615.5-1282 is clear. (666.5 - 18) / 2 = 324.25 up is 939.75, to the nearest 0.5.
    expect(undersides('base-two-doors', { height: 1300 })).toEqual({
      'fixed-shelf': 597.5,
      'shelf-1': 940,
    })
  })

  it('has one of the two shelves of a wall cabinet on each side', () => {
    // A door of 1997 has four hinges, far from the middle: 991 is even. The openings are
    // (973 - 18) / 2 = 477.5 below. The hinge at 1.5 + round(100 + 1797 / 3 = 699) = 700.5 is clear
    // of 495.5 + 50.
    const shelves = undersides('wall-cabinet', { height: 2000 })
    expect(shelves).toMatchObject({ 'fixed-shelf': 991, 'shelf-1': 495.5 })
    expect(shelves['shelf-2']).toBeGreaterThan(1009)
  })
})

describe('at the heights that a template allows', () => {
  const cases: [TemplateId, 1 | 2][] = [
    ...TEMPLATE_IDS.map((template): [TemplateId, 2] => [template, 2]),
    ['wall-cabinet', 1],
  ]

  it.each(cases)('nothing clashes, or it is reported: %s, doors option %i', (template, doorCount) => {
    const { defaults, limits } = TEMPLATES[template]
    const unreported: string[] = []
    const reported: number[] = []
    // A wide door is heavier and can get more hinges.
    for (const [width, doorGap] of [[defaults.width, 3], [1200, 4]] as const) {
      const settings = { ...DEFAULT_SETTINGS, doorGap }
      for (let height = limits.height.min; height <= limits.height.max; height += height < 800 ? 1 : 7) {
        const panels = generatePanels(cabinetOf(template, { width, height, doorCount }), settings)
        const name = `${width} x ${height}: `
        unreported.push(...findPanelOverlaps(panels).map((p) => name + p))
        // Slow, and joints do not depend on the exact height.
        if (height % 50 < 2) unreported.push(...findHoleProblems(panels).map((p) => name + p))

        const clashes = [...findHoleCollisions(panels), ...findHingeClashes(panels)]
        if (!clashes.length) continue
        reported.push(height)
        if (!panels.some((p) => p.problems.length)) unreported.push(...clashes.map((c) => name + c))
      }
    }
    expect(unreported).toEqual([])
    // Only very low cabinets with two hinges close together have no room for a shelf.
    expect(Math.max(0, ...reported)).toBeLessThan(330)
  }, 60_000)
})

it('reports no problem for the default cabinets', () => {
  for (const template of TEMPLATE_IDS) {
    expect(findPanelProblems(cabinetOf(template), DEFAULT_SETTINGS)).toEqual([])
  }
})
