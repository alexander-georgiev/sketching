import { describe, expect, it } from 'vitest'
import { drillJoint, fittingPositions, withHoles } from './holes'
import { generatePanels } from './panels'
import { DEFAULT_SETTINGS, TEMPLATES } from './templates'
import { findHoleProblems, placeHoles } from './testing/holeProblems'
import type { Cabinet, Hole, Panel, Settings } from './types'

const base: Cabinet = {
  id: 'c1',
  template: 'base-two-doors',
  x: 0,
  ...TEMPLATES['base-two-doors'].defaults,
}

const panelsOf = (change: Partial<Cabinet> = {}, settings: Settings = DEFAULT_SETTINGS) =>
  generatePanels({ ...base, ...change }, settings)
const find = (panels: Panel[], id: string) => panels.find((p) => p.id === id)!

/** "purpose surface diameter x depth" to the [length, width] positions, in ascending order. */
function drilling(panel: Panel) {
  const result: Record<string, number[][]> = {}
  for (const { purpose, surface, diameter, depth, position } of panel.holes) {
    const list = (result[`${purpose} ${surface} ${diameter} x ${depth}`] ??= [])
    list.push([position.length, position.width])
  }
  for (const list of Object.values(result)) list.sort((a, b) => a[0]! - b[0]! || a[1]! - b[1]!)
  return result
}

describe('drilling of the default two-door base cabinet', () => {
  // The bottom is 0-18 high and the rails 702-720, so their middles are 9 and 711 up. The rails
  // cover 0-100 and 460-560 from the front, with fittings 25 from each of their edges.
  // The shelf's underside is at (720 - 18) / 2 = 351, so its Ø5 pins are centred at 348.5. Its rear
  // edge is 560 from the front, less 50.
  const SIDE_POSITIONS = {
    bolts: [[9, 50], [9, 510], [711, 25], [711, 75], [711, 485], [711, 535]],
    dowels: [[9, 82], [9, 478]],
    pins: [[316.5, 37], [316.5, 510], [348.5, 37], [348.5, 510], [380.5, 37], [380.5, 510]],
    // The hinges are 100 from the ends of a 717 door that starts 1.5 up, so at 101.5 and 618.5.
    // The plate's holes are 16 above and below that.
    plates: [[85.5, 37], [117.5, 37], [602.5, 37], [634.5, 37]],
  }

  it('drills the sides on their inner faces, as mirror images', () => {
    expect(drilling(find(panelsOf(), 'side-left'))).toEqual({
      'bolt right 5 x 11': SIDE_POSITIONS.bolts,
      'dowel right 8 x 12': SIDE_POSITIONS.dowels,
      'shelf-pin right 5 x 12': SIDE_POSITIONS.pins,
      'plate-screw right 2.5 x 10': SIDE_POSITIONS.plates,
    })
    expect(drilling(find(panelsOf(), 'side-right'))).toEqual({
      'bolt left 5 x 11': SIDE_POSITIONS.bolts,
      'dowel left 8 x 12': SIDE_POSITIONS.dowels,
      'shelf-pin left 5 x 12': SIDE_POSITIONS.pins,
      'plate-screw left 2.5 x 10': SIDE_POSITIONS.plates,
    })
  })

  it('drills the bottom in both ends and its underside', () => {
    const bottom = find(panelsOf(), 'bottom')
    expect(drilling(bottom)).toEqual({
      'cam bottom 15 x 13.5': [[34, 50], [34, 510], [730, 50], [730, 510]],
      'bolt left 8 x 34': [[0, 50], [0, 510]],
      'bolt right 8 x 34': [[764, 50], [764, 510]],
      'dowel left 8 x 20': [[0, 82], [0, 478]],
      'dowel right 8 x 20': [[764, 82], [764, 478]],
    })
    const inEnds = bottom.holes.filter((h) => h.surface === 'left' || h.surface === 'right')
    expect(inEnds.map((h) => h.position.thickness)).toEqual(Array(8).fill(9))
  })

  it('drills the rails with two Minifix per end, cams on top', () => {
    for (const id of ['top-rail-front', 'top-rail-rear']) {
      expect(drilling(find(panelsOf(), id))).toEqual({
        'cam top 15 x 13.5': [[34, 25], [34, 75], [730, 25], [730, 75]],
        'bolt left 8 x 34': [[0, 25], [0, 75]],
        'bolt right 8 x 34': [[764, 25], [764, 75]],
      })
    }
  })

  it('drills nothing else', () => {
    const drilled = panelsOf().filter((p) => p.holes.length > 0)
    expect(drilled.map((p) => p.id)).toEqual([
      'side-left',
      'side-right',
      'bottom',
      'top-rail-front',
      'top-rail-rear',
      'door-left',
      'door-right',
    ])
  })
})

describe('assembled cabinets', () => {
  it('places a hole in 3D from its panel', () => {
    const [bolt] = placeHoles([find(panelsOf(), 'side-right')])
    // On the inner face of the right side, 782 from the left, and drilled to the right.
    expect(bolt).toMatchObject({
      opening: { x: 782, y: 9, z: 510 },
      direction: { x: 1, y: 0, z: 0 },
      tip: { x: 793, y: 9, z: 510 },
    })
  })

  it.each([
    ['the default', {}, 2],
    ['an odd size', { width: 901, height: 733, depth: 333 }, 2],
    ['fittings of a joint under 250', { width: 733, height: 501, depth: 249 }, 2],
    // Too low for hinges and handles.
    ['the smallest', { width: 200, height: 200, depth: 200 }, 0],
    ['the largest', { width: 2800, height: 1200, depth: 1200 }, 5],
    ['fractions from a file', { width: 800.3, height: 720.7, depth: 560.1 }, 2],
  ])('have matching joint and hinge holes, within their panels: %s', (_, size, hinges) => {
    const panels = panelsOf(size)
    expect(findHoleProblems(panels)).toEqual([])
    // Four panel-joint and eight rail Minifix, each with three holes; four dowels with two; 12 pins.
    // On each of the two doors, hinges with five holes each and a handle with two.
    const doorHoles = hinges ? 2 * (hinges * 5 + 2) : 0
    expect(placeHoles(panels)).toHaveLength(12 * 3 + 4 * 2 + 12 + doorHoles)
  })

  const change = (id: string, index: number, edit: (hole: Hole) => Hole) =>
    panelsOf().map((p) =>
      p.id === id ? { ...p, holes: p.holes.map((h, i) => (i === index ? edit(h) : h)) } : p,
    )
  const moveWidth = (by: number) => (hole: Hole) => ({
    ...hole,
    position: { ...hole.position, width: hole.position.width + by },
  })

  it('are reported when a hole is out of place', () => {
    const boltInFace = findHoleProblems(change('side-left', 0, moveWidth(1)))
    expect(boltInFace).toHaveLength(2)
    expect(boltInFace[0]).toMatch(/^side-left: bolt .* has 0 counterparts/)

    const camIndex = find(panelsOf(), 'bottom').holes.findIndex((h) => h.purpose === 'cam')
    expect(findHoleProblems(change('bottom', camIndex, moveWidth(1)))).toEqual([
      expect.stringMatching(/bolt hole in left .* does not end in one cam hole/),
      expect.stringMatching(/cam hole in bottom .* is not reached/),
    ])
    expect(findHoleProblems(change('side-left', 0, (h) => ({ ...h, surface: 'left' })))).not.toEqual([])
    expect(findHoleProblems(change('side-left', 8, moveWidth(-36)))).toEqual([
      expect.stringMatching(/shelf-pin .* not within its panel/),
    ])
  })
})

describe('joint fittings', () => {
  it.each([
    ['rail', 100, [25, 75], []],
    ['rail', 101, [25, 76], []],
    ['panel', 249, [50, 199], [100, 149]],
    ['panel', 200, [40, 160], [80, 120]],
    ['panel', 250, [50, 200], [82, 168]],
  ] as const)('of a %s joint %i long', (kind, length, minifix, dowels) => {
    expect(fittingPositions(kind, length)).toEqual({ minifix, dowels })
  })

  it('join panels in other directions, like a divider standing on the bottom', () => {
    const bottom = { ...find(panelsOf(), 'bottom'), holes: [] }
    const divider: Panel = {
      ...bottom,
      id: 'divider',
      length: 500,
      width: 540,
      lengthAxis: 'y',
      position: { x: 300, y: 18, z: 0 },
    }
    const joint = { kind: 'panel', panel: divider, end: 'bottom', camFace: 'right', facing: bottom } as const
    const panels = withHoles([bottom, divider], drillJoint(joint, DEFAULT_SETTINGS))

    expect(findHoleProblems(panels)).toEqual([])
    // The divider is 291 + 18 / 2 from the bottom's left end, and set back 20 from its front edge.
    expect(drilling(panels[0]!)).toEqual({
      'bolt top 5 x 11': [[291, 70], [291, 510]],
      'dowel top 8 x 12': [[291, 102], [291, 478]],
    })
  })
})

describe('shelf pins', () => {
  const pinHeights = (panels: Panel[]) => [
    ...new Set(
      find(panels, 'side-left')
        .holes.filter((h) => h.purpose === 'shelf-pin')
        .map((h) => h.position.length),
    ),
  ]

  it('touch the underside of the shelf', () => {
    const panels = panelsOf({ height: 733 })
    const pin = placeHoles(panels).find((h) => h.hole.purpose === 'shelf-pin')!
    expect(pin.opening.y + pin.hole.diameter / 2).toBe(find(panels, 'shelf-1').position.y)
  })

  it('keep the spare sets clear of the joints in the lowest cabinet', () => {
    // The shelf's underside is at (200 - 18) / 2 = 91.
    expect(pinHeights(panelsOf({ height: 200 }))).toEqual([88.5, 56.5, 120.5])
  })

  it('have no spare set where the shelf would not fit', () => {
    // With 40 mm boards the clear space is 40-160 and the shelf 80-120: raised by 32 it still fits,
    // with 8 to spare. With 50 mm boards, 50-150 and 75-125 leave no room either way.
    const withBoards = (boardThickness: number) =>
      pinHeights(panelsOf({ height: 200 }, { ...DEFAULT_SETTINGS, boardThickness }))
    expect(withBoards(40)).toEqual([77.5, 45.5, 109.5])
    expect(withBoards(50)).toEqual([72.5])
  })
})

it('uses the measured bolt hole depth in the facing panel only', () => {
  const settings: Settings = {
    ...DEFAULT_SETTINGS,
    hardwareValues: {
      ...DEFAULT_SETTINGS.hardwareValues,
      boltHoleDepth: { value: 12.5, confirmed: true },
    },
  }
  const panels = panelsOf({}, settings)
  expect(drilling(find(panels, 'side-left'))).toHaveProperty('bolt right 5 x 12.5')
  expect(drilling(find(panels, 'bottom'))).toHaveProperty('bolt left 8 x 34')
})
