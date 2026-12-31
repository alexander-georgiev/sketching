import { describe, expect, it } from 'vitest'
import { findCabinetProblems } from './checks'
import { cutListCsv } from './csv'
import { panelExtent } from './geometry'
import { legPositions } from './legs'
import { generatePanels } from './panels'
import { parseProject, serializeProject } from './projectFile'
import { shoppingList } from './shoppingList'
import { DEFAULT_SETTINGS, DEFAULT_WALL, TEMPLATES } from './templates'
import { hangingRail } from './templates/wardrobe'
import { findHingeClashes, findHoleCollisions, findPanelOverlaps } from './testing/clashes'
import { findHoleProblems } from './testing/holeProblems'
import type { Cabinet, Hole, Panel } from './types'

const wardrobe = (change: Partial<Cabinet> = {}): Cabinet => ({
  id: 'c1',
  template: 'wardrobe',
  x: 0,
  ...TEMPLATES.wardrobe.defaults,
  ...change,
})
const panelsOf = (change?: Partial<Cabinet>, settings = DEFAULT_SETTINGS) =>
  generatePanels(wardrobe(change), settings)
const find = (panels: Panel[], id: string) => panels.find((p) => p.id === id)!
const messages = (change?: Partial<Cabinet>, settings = DEFAULT_SETTINGS) =>
  findCabinetProblems(wardrobe(change), settings).map((p) => `${p.severity}: ${p.message}`)

/** Each panel as [from, to] along x, y and z. */
const boxes = (panels: Panel[]) =>
  Object.fromEntries(
    panels.map((p) => {
      const extent = panelExtent(p)
      return [p.id, (['x', 'y', 'z'] as const).map((a) => [p.position[a], p.position[a] + extent[a]])]
    }),
  )

/** The [length, width] positions of the holes of one kind in one surface, in ascending order. */
const positions = (panel: Panel, purpose: Hole['purpose'], surface: Hole['surface']) =>
  panel.holes
    .filter((h) => h.purpose === purpose && h.surface === surface)
    .map(({ position }) => [position.length, position.width] as const)
    .sort((a, b) => a[0] - b[0] || a[1] - b[1])
/** Every combination of a length and a width, in the same order. */
const grid = (lengths: number[], widths: number[]) =>
  lengths.flatMap((length) => widths.map((width) => [length, width]))

describe('default wardrobe', () => {
  const panels = panelsOf()

  it('has the panels from the plan in its cut list', () => {
    const csv = cutListCsv({ cabinets: [wardrobe()], settings: DEFAULT_SETTINGS })
    expect(csv.trim().split('\r\n').slice(1)).toEqual([
      'Wardrobe 1200;Side;White 18;18;2100;600;2100;599;2;1;0',
      'Wardrobe 1200;Bottom;White 18;18;1164;600;1164;599;1;1;0',
      'Wardrobe 1200;Top;White 18;18;1164;600;1164;599;1;1;0',
      'Wardrobe 1200;Fixed shelf (top);White 18;18;1164;580;1164;579;1;1;0',
      'Wardrobe 1200;Divider;White 18;18;1746;580;1746;579;1;1;0',
      'Wardrobe 1200;Fixed shelf (middle);White 18;18;573;580;573;579;1;1;0',
      'Wardrobe 1200;Adjustable shelf;White 18;18;571;580;571;579;4;1;0',
      'Wardrobe 1200;Door;White 18;18;2097;597;2095;595;2;2;2',
      'Wardrobe 1200;Thin back;Back 3;3;1198;2098;1198;2098;1;0;0',
    ])
  })

  it('has two compartments of 573, with the shelves on the right', () => {
    // 1764 - 18 is 1746 high. The middle shelf leaves (1746 - 18) / 2 = 864 on each side of it, and
    // two adjustable shelves split that into openings of (864 - 36) / 3 = 276.
    expect(boxes(panels)).toMatchObject({
      top: [[18, 1182], [2082, 2100], [0, 600]],
      'top-shelf': [[18, 1182], [1764, 1782], [0, 580]],
      divider: [[591, 609], [18, 1764], [0, 580]],
      'fixed-shelf': [[609, 1182], [882, 900], [0, 580]],
      'shelf-1': [[610, 1181], [294, 312], [0, 580]],
      'shelf-2': [[610, 1181], [588, 606], [0, 580]],
      'shelf-3': [[610, 1181], [1176, 1194], [0, 580]],
      'shelf-4': [[610, 1181], [1470, 1488], [0, 580]],
    })
  })

  // All from the divider's lower end, which is 18 up, and from its front edge.
  it('has all the holes in the divider’s faces on the side of the shelves', () => {
    const divider = find(panels, 'divider')
    expect(new Set(divider.holes.map((h) => h.surface))).toEqual(new Set(['bottom', 'top', 'right']))
    expect(positions(divider, 'cam', 'right')).toEqual(grid([34, 1712], [50, 530]))
    // The middle of the middle shelf is at 891.
    expect(positions(divider, 'bolt', 'right')).toEqual(grid([873], [50, 530]))
    expect(positions(divider, 'dowel', 'right')).toEqual(grid([873], [82, 498]))
    expect(positions(divider, 'bolt', 'bottom')).toEqual(grid([0], [50, 530]))
    expect(positions(divider, 'dowel', 'top')).toEqual(grid([1746], [82, 498]))
    // 2.5 below each shelf, with spares 32 away.
    expect(positions(divider, 'shelf-pin', 'right')).toEqual(
      grid(
        [241.5, 273.5, 305.5, 535.5, 567.5, 599.5, 1123.5, 1155.5, 1187.5, 1417.5, 1449.5, 1481.5],
        [17, 530],
      ),
    )
  })

  it('has matching holes in the panels around the divider', () => {
    // The divider's middle is at 600, which is 582 from the left end of the panels between the sides.
    const bottom = find(panels, 'bottom')
    expect(positions(bottom, 'bolt', 'top')).toEqual(grid([582], [70, 550]))
    expect(positions(bottom, 'dowel', 'top')).toEqual(grid([582], [102, 518]))
    const topShelf = find(panels, 'top-shelf')
    expect(positions(topShelf, 'bolt', 'bottom')).toEqual(grid([582], [50, 530]))
    expect(positions(topShelf, 'dowel', 'bottom')).toEqual(grid([582], [82, 498]))
    expect(positions(topShelf, 'cam', 'bottom')).toEqual(grid([34, 1130], [50, 530]))

    // The side is 20 deeper at the front than the divider, and the pins are level with it.
    const side = find(panels, 'side-right')
    expect(positions(side, 'bolt', 'left')).toEqual([
      ...grid([9], [50, 550]),
      ...grid([891, 1773], [70, 550]),
      ...grid([2091], [50, 550]),
    ])
    expect(new Set(positions(side, 'shelf-pin', 'left').map(([, width]) => width))).toEqual(
      new Set([37, 550]),
    )
    expect(positions(find(panels, 'side-left'), 'shelf-pin', 'right')).toEqual([])
    expect(findHoleProblems(panels)).toEqual([])
  })

  it('has four hinges on each door, clear of every shelf', () => {
    for (const door of ['door-left', 'door-right']) {
      const heights = positions(find(panels, door), 'hinge-cup', 'rear').map(([length]) => length)
      // 100 from the ends, and steps of 1897 / 3 = 632.33.
      expect(heights).toEqual([100, 732, 1365, 1997])
    }
    expect(findHingeClashes(panels)).toEqual([])
  })

  it('gets no warning, because the divider supports the top shelf', () => {
    expect(messages()).toEqual([])
  })
})

it('has everything the other way round with the hanging rail on the right', () => {
  const panels = panelsOf({ hangingRailSide: 'right' })
  expect(boxes(panels)).toMatchObject({
    divider: [[591, 609], [18, 1764], [0, 580]],
    'fixed-shelf': [[18, 591], [882, 900], [0, 580]],
    'shelf-1': [[19, 590], [294, 312], [0, 580]],
  })
  const divider = find(panels, 'divider')
  expect(new Set(divider.holes.map((h) => h.surface))).toEqual(new Set(['bottom', 'top', 'left']))
  expect(positions(find(panels, 'side-left'), 'shelf-pin', 'right')).toHaveLength(24)
  expect(positions(find(panels, 'side-right'), 'shelf-pin', 'left')).toEqual([])
  expect(findHoleProblems(panels)).toEqual([])
})

it('keeps the shelves whole at an odd width, and gives the rest to the hanging rail', () => {
  // 1201 less three boards is 1147: 573 and 574.
  expect(boxes(panelsOf({ width: 1201 }))).toMatchObject({
    divider: [[592, 610], [18, 1764], [0, 580]],
    'fixed-shelf': [[610, 1183], [882, 900], [0, 580]],
  })
  expect(hangingRail(wardrobe({ width: 1201 }), DEFAULT_SETTINGS).x).toEqual({ from: 18, to: 592 })
})

describe('handles', () => {
  const handleHeights = (change?: Partial<Cabinet>, settings = DEFAULT_SETTINGS) =>
    positions(find(panelsOf(change, settings), 'door-left'), 'handle', 'front')

  it('are centred 1050 above the floor, whatever the wardrobe stands on', () => {
    // The door starts 1.5 above the floor: 1050 - 1.5 = 1048.5, and 64 each way. The holes are
    // 597 - 45 from the left.
    expect(handleHeights()).toEqual([[984.5, 552], [1112.5, 552]])
    expect(handleHeights({ heightAboveFloor: 50 })).toEqual([[934.5, 552], [1062.5, 552]])
    expect(handleHeights({ height: 2400 })).toEqual([[984.5, 552], [1112.5, 552]])
    expect(handleHeights({ onLegs: true })).toEqual([[884.5, 552], [1012.5, 552]])
    expect(handleHeights({ onLegs: true }, { ...DEFAULT_SETTINGS, legHeight: 150 })).toEqual([
      [834.5, 552],
      [962.5, 552],
    ])
  })

  it('are left out and reported when the door does not reach that height', () => {
    // At 969 the lower hole is 1050 - 64 - 970.5 = 15.5 up the door, and it needs 15.
    expect(handleHeights({ heightAboveFloor: 969 })).toEqual([[15.5, 552], [143.5, 552]])
    expect(handleHeights({ heightAboveFloor: 970 })).toEqual([])
    expect(messages({ heightAboveFloor: 970 })).toEqual(
      ['left', 'right'].map(
        (side) =>
          `error: A handle with holes 128 mm apart does not fit Door (${side}) at its height above the floor. Its handle holes are left out.`,
      ),
    )
  })
})

describe('hardware', () => {
  it('has a hanging rail as long as its compartment, near the top shelf', () => {
    expect(hangingRail(wardrobe(), DEFAULT_SETTINGS)).toEqual({ x: { from: 18, to: 591 }, y: 1704, z: 300 })
    expect(hangingRail(wardrobe({ hangingRailSide: 'right' }), DEFAULT_SETTINGS).x).toEqual({ from: 609, to: 1182 })
  })

  it('is all on the shopping list', () => {
    const list = shoppingList({
      cabinets: [wardrobe(), wardrobe({ id: 'c2', x: 1200, onLegs: true, hangingRailSide: 'right' })],
      settings: DEFAULT_SETTINGS,
    })
    const quantities = Object.fromEntries(list.map((item) => [item.name, item.quantity]))
    expect(quantities).toMatchObject({
      'Hinge, Samet Master 110°': 16,
      'Mounting plate for the hinge': 16,
      // Ten panel ends each: bottom, top, top shelf, divider and middle shelf.
      Minifix: 40,
      Dowel: 40,
      'Shelf pin': 32,
      'Handle, 128 mm hole spacing': 4,
      'Hanging rail, 573 mm': 2,
      Leg: 6,
    })
    expect(list.find((item) => item.name.startsWith('Hanging rail'))!.note).toMatch(/not chosen yet/)
  })

  it('has no legs, or ones under the divider too', () => {
    expect(legPositions(wardrobe(), DEFAULT_SETTINGS)).toEqual([])
    const at = legPositions(wardrobe({ onLegs: true }), DEFAULT_SETTINGS).map(({ x, z }) => [x, z])
    expect(at).toEqual(grid([60, 600, 1140], [60, 540]))
  })
})

it('warns about its shelves only when a compartment is wider than the limit', () => {
  const spans = (width: number) => messages({ width }).filter((m) => m.includes('without support'))
  // 1654 less three boards is 2 x 800.
  expect(spans(1654)).toEqual([])
  // One more goes to the hanging rail, which only the top shelf spans.
  expect(spans(1655)).toEqual([
    'warning: Fixed shelf (top) spans 801 mm without support, over the limit of 800 mm.',
  ])
})

it('opens again as it was saved, at the limits and with every choice', () => {
  const { width, height, depth } = TEMPLATES.wardrobe.limits
  const cabinets = [
    wardrobe({ width: width.min, height: height.min, depth: depth.min, hangingRailSide: 'left' }),
    wardrobe({ id: 'c2', width: width.max, height: height.max, depth: depth.max, hangingRailSide: 'right' }),
  ]
  const project = {
    id: 'p1',
    name: 'Project 1',
    wall: DEFAULT_WALL,
    settings: DEFAULT_SETTINGS,
    cabinets,
    obstacles: [],
  }
  expect(parseProject(serializeProject(project), 'p1')).toEqual(project)
})

it.each(['left', 'right'] as const)(
  'has nothing in the way of anything at the sizes it allows, hanging rail on the %s',
  (hangingRailSide) => {
    const found: string[] = []
    for (const [width, depth] of [[600, 500], [913, 777], [1700, 1200]] as const) {
      for (let height = 1400; height <= 2500; height += 11) {
        const change = { width, height, depth, hangingRailSide }
        const panels = panelsOf(change)
        // Wide doors can be too heavy, and wide shelves too long. Both are reported.
        const problems = messages(change).filter(
          (m) => !/beyond the hinge limits|without support|mm wide/.test(m),
        )
        const all = [
          ...findPanelOverlaps(panels),
          ...findHoleCollisions(panels),
          ...findHingeClashes(panels),
          ...(height % 10 === 0 ? findHoleProblems(panels) : []),
          ...problems,
        ]
        found.push(...all.map((problem) => `${width} x ${height}: ${problem}`))
      }
    }
    expect(found).toEqual([])
  },
)

it('can have doors of the greatest width up to the default height', () => {
  // 2097 x 847 x 18 mm at 680 kg/m3 is 21.7 kg, and hinges carry 22.
  const { width, height } = TEMPLATES.wardrobe.limits
  const errors = (change: Partial<Cabinet>) =>
    messages(change).filter((message) => message.startsWith('error'))
  expect(errors({ width: width.max })).toEqual([])
  expect(errors({ height: height.max })).toEqual([])
})
