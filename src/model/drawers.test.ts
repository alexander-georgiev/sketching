import { describe, expect, it } from 'vitest'
import { CABINET_OPTIONS } from './cabinetOptions'
import { findPanelProblems } from './checks'
import { cutListCsv } from './csv'
import { panelExtent } from './geometry'
import { HARDWARE_VALUES } from './hardware'
import { generatePanels } from './panels'
import { normalizeProject, parseProject, serializeProject } from './projectFile'
import { runnerLength } from './runners'
import { DEFAULT_SETTINGS, TEMPLATES } from './templates'
import { findHoleCollisions, findPanelCollisions } from './testing/collisions'
import { findHoleProblems, placeHoles } from './testing/holeProblems'
import type { Cabinet, HardwareValueId, Panel, Settings } from './types'

const drawers: Cabinet = {
  id: 'c1',
  template: 'drawer-base',
  x: 0,
  ...TEMPLATES['drawer-base'].defaults,
}

const panelsOf = (change: Partial<Cabinet> = {}, settings = DEFAULT_SETTINGS) =>
  generatePanels({ ...drawers, ...change }, settings)
const find = (panels: Panel[], id: string) => panels.find((p) => p.id === id)!
const hasBoxes = (panels: Panel[]) => panels.some((p) => p.kind === 'box-side')
const errorsOf = (change: Partial<Cabinet>, settings = DEFAULT_SETTINGS) =>
  findPanelProblems({ ...drawers, ...change }, settings)
    .filter((p) => p.severity === 'error')
    .map((p) => p.message)
const hardwareOf = (change: Partial<Cabinet> = {}) =>
  TEMPLATES['drawer-base'].extraHardware!({ ...drawers, ...change }, DEFAULT_SETTINGS)

const withValues = (values: Partial<Record<HardwareValueId, number>>): Settings => ({
  ...DEFAULT_SETTINGS,
  hardwareValues: {
    ...DEFAULT_SETTINGS.hardwareValues,
    ...Object.fromEntries(
      Object.entries(values).map(([id, value]) => [id, { value, confirmed: false }]),
    ),
  },
})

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

/** Everything that would stop the cabinet from being built, or its drawers from opening. */
const findBuildProblems = (panels: Panel[], runnerClearance = 13) => [
  ...findHoleProblems(panels, 5, runnerClearance),
  ...findHoleCollisions(panels),
  ...findPanelCollisions(panels),
  ...findPanelCollisions(panels, 600),
]

describe('default drawer base', () => {
  // Fronts: (720 - 3 x 3) / 3 = 237 high and 600 - 3 = 597 wide.
  // Boxes: 600 - 36 - 26 = 538 wide, 237 - 54 = 183 high and as long as the 550 runner. Between the
  // sides: 538 - 36 = 502, and between front and back 550 - 36 = 514.
  it('has the panels from the plan, grouped in the CSV', () => {
    const rows = cutListCsv({ cabinets: [drawers], settings: DEFAULT_SETTINGS }).split('\r\n')
    expect(rows.slice(1, -1)).toEqual([
      'Drawers 600;Side;White 18;18;720;560;720;559;2;1;0',
      'Drawers 600;Bottom;White 18;18;564;560;564;559;1;1;0',
      'Drawers 600;Top rail (front);White 18;18;564;100;564;99;1;1;0',
      'Drawers 600;Top rail (rear);White 18;18;564;100;564;100;1;0;0',
      'Drawers 600;Drawer front;White 18;18;237;597;235;595;3;2;2',
      'Drawers 600;Drawer box side;White 18;18;550;183;550;182;6;1;0',
      'Drawers 600;Drawer box front;White 18;18;502;183;502;182;3;1;0',
      'Drawers 600;Drawer box back;White 18;18;502;183;502;182;3;1;0',
      'Drawers 600;Drawer box bottom;White 18;18;502;514;502;514;3;0;0',
      'Drawers 600;Thin back;Back 3;3;598;718;598;718;1;0;0',
    ])
  })

  const blocks = (panels: Panel[], drawer: number) =>
    Object.fromEntries(
      panels
        .filter((p) => p.id.startsWith(`drawer-${drawer}-`))
        .map((p) => {
          const extent = panelExtent(p)
          const ends = (['x', 'y', 'z'] as const).map((a) => [p.position[a], p.position[a] + extent[a]])
          return [p.id.replace(`drawer-${drawer}-`, ''), ends]
        }),
    )

  it('places each box behind its front, 27 above its lower edge', () => {
    const panels = panelsOf()
    // The lowest front starts at 1.5, the next ones 240 higher each.
    expect(blocks(panels, 3)).toEqual({
      front: [[1.5, 598.5], [1.5, 238.5], [560, 578]],
      'box-left': [[31, 49], [28.5, 211.5], [10, 560]],
      'box-right': [[551, 569], [28.5, 211.5], [10, 560]],
      'box-front': [[49, 551], [28.5, 211.5], [542, 560]],
      'box-back': [[49, 551], [28.5, 211.5], [10, 28]],
      'box-bottom': [[49, 551], [28.5, 46.5], [28, 542]],
    })
    // The highest box ends 10.5 below the top rails, which start at 702.
    expect(blocks(panels, 1)['box-left']).toEqual([[31, 49], [508.5, 691.5], [10, 560]])
    expect(findBuildProblems(panels)).toEqual([])
  })

  it('can have a 3 mm bottom underneath, 1 inside the edges of the box', () => {
    const panels = panelsOf({ drawerBottom: 'thin' })
    expect(blocks(panels, 3)['box-bottom']).toEqual([[32, 568], [25.5, 28.5], [11, 559]])
    expect(find(panels, 'drawer-3-box-bottom')).toMatchObject({
      length: 536,
      width: 548,
      material: 'back-board',
      holes: [],
    })
    expect(find(panels, 'drawer-3-box-left').width).toBe(183)
    expect(findBuildProblems(panels)).toEqual([])
  })

  it('needs a pair of runners for each drawer', () => {
    expect(hardwareOf()).toEqual([{ name: 'Drawer runners, 550 mm, pair', quantity: 3 }])
    expect(hardwareOf({ drawerCount: 1, depth: 359 })).toEqual([
      { name: 'Drawer runners, 300 mm, pair', quantity: 1 },
    ])
  })
})

describe('drilling of the default drawer base', () => {
  const panels = panelsOf()

  // The front and back are 183 high: Minifix at 183 / 5 = 37 and 146, dowels at 73 and 110, all 9
  // from the ends of the side. The bottom starts 18 from the front, so its fittings are at 50, 82,
  // 432 and 464 plus 18, and 9 up. The runner is halfway up, at 91.5.
  const JOINTS = {
    bolts: [[9, 37], [9, 146], [68, 9], [482, 9], [541, 37], [541, 146]],
    dowels: [[9, 73], [9, 110], [100, 9], [450, 9], [541, 73], [541, 110]],
  }

  it('drills the box sides as mirror images, with the runner screws outside', () => {
    expect(drilling(find(panels, 'drawer-1-box-left'))).toEqual({
      'bolt right 5 x 11': JOINTS.bolts,
      'dowel right 8 x 12': JOINTS.dowels,
      'runner-screw left 2.5 x 10': [[40, 91.5], [450, 91.5]],
    })
    expect(drilling(find(panels, 'drawer-1-box-right'))).toEqual({
      'bolt left 5 x 11': JOINTS.bolts,
      'dowel left 8 x 12': JOINTS.dowels,
      'runner-screw right 2.5 x 10': [[40, 91.5], [450, 91.5]],
    })
  })

  it('has no holes for the bottom in the box sides when it is 3 mm', () => {
    expect(drilling(find(panelsOf({ drawerBottom: 'thin' }), 'drawer-1-box-left'))).toEqual({
      'bolt right 5 x 11': [[9, 37], [9, 146], [541, 37], [541, 146]],
      'dowel right 8 x 12': [[9, 73], [9, 110], [541, 73], [541, 110]],
      'runner-screw left 2.5 x 10': [[40, 91.5], [450, 91.5]],
    })
  })

  it('drills the box front for its joints, the handle and the drawer front', () => {
    // The handle's screws are 64 to each side of the middle, 251.
    expect(drilling(find(panels, 'drawer-1-box-front'))).toEqual({
      'cam front 15 x 13.5': [[34, 37], [34, 146], [468, 37], [468, 146]],
      'bolt left 8 x 34': [[0, 37], [0, 146]],
      'bolt right 8 x 34': [[502, 37], [502, 146]],
      'dowel left 8 x 20': [[0, 73], [0, 110]],
      'dowel right 8 x 20': [[502, 73], [502, 110]],
      'handle-clearance rear 12 x 18': [[187, 91.5], [315, 91.5]],
      'front-screw-clearance rear 4.5 x 18': [[60, 40], [60, 163], [442, 40], [442, 163]],
    })
    expect(Object.keys(drilling(find(panels, 'drawer-1-box-back')))).toEqual([
      'bolt left 8 x 34',
      'cam rear 15 x 13.5',
      'dowel left 8 x 20',
      'bolt right 8 x 34',
      'dowel right 8 x 20',
    ])
  })

  it('drills the bottom in both ends and its underside', () => {
    expect(drilling(find(panels, 'drawer-1-box-bottom'))).toEqual({
      'cam bottom 15 x 13.5': [[34, 50], [34, 464], [468, 50], [468, 464]],
      'bolt left 8 x 34': [[0, 50], [0, 464]],
      'bolt right 8 x 34': [[502, 50], [502, 464]],
      'dowel left 8 x 20': [[0, 82], [0, 432]],
      'dowel right 8 x 20': [[502, 82], [502, 432]],
    })
  })

  it('drills the drawer front for a centred handle and four screws', () => {
    // The box front starts 49 from the cabinet's left, which is 47.5 from the drawer front's left
    // edge, and 27 above its lower edge.
    expect(drilling(find(panels, 'drawer-1-front'))).toEqual({
      'handle front 5 x 18': [[118.5, 234.5], [118.5, 362.5]],
      'front-screw rear 2.5 x 10': [[67, 107.5], [67, 489.5], [190, 107.5], [190, 489.5]],
    })
  })

  it('drills the cabinet sides at the middle of each box', () => {
    // The boxes start at 28.5, 268.5 and 508.5, and their middles are 91.5 higher.
    const screws = [120, 360, 600].flatMap((y) => [37, 261, 545.5].map((z) => [y, z]))
    expect(drilling(find(panels, 'side-left'))['runner-screw right 2.5 x 10']).toEqual(screws)
    expect(drilling(find(panels, 'side-right'))['runner-screw left 2.5 x 10']).toEqual(screws)
  })
})

describe('runner length', () => {
  it.each([
    [309, undefined],
    [310, 300],
    [359, 300],
    [360, 350],
    [559, 500],
    [560, 550],
    [610, 600],
    [1200, 600],
  ])('for a cabinet %i deep is %s', (depth, length) => {
    expect(runnerLength(depth)).toBe(length)
  })
})

describe('drawers of every size', () => {
  const COUNTS = CABINET_OPTIONS.drawerCount.choices.map((choice) => choice.value)

  it('clear the cabinet and each other, and have matching holes', () => {
    const DEPTHS = [310, 333, 360, 410, 460, 511, 560, 610, 1200]
    const failures: string[] = []
    let withBoxes = 0
    for (const drawerCount of COUNTS) {
      // Where the box appears, stops growing, and is at the height of the handle.
      const special = [133, 134, 303, 304, 305, 536, 566].map((front) => (front + 3) * drawerCount)
      const regular = Array.from({ length: 33 }, (_, index) => 200 + index * 31)
      for (const drawerBottom of ['board', 'thin'] as const) {
        for (const height of [...regular, ...special, 1200]) {
          if (height < 200 || height > 1200) continue
          const depth = DEPTHS[height % DEPTHS.length]!
          const panels = panelsOf({ drawerCount, drawerBottom, height, depth })
          const name = `${drawerCount} ${drawerBottom} ${height} x ${depth}`
          failures.push(...findBuildProblems(panels).map((problem) => `${name}: ${problem}`))
          if (panels.some((p) => !(p.length > 0 && p.width > 0))) failures.push(`${name}: size`)
          // A box needs a front at least 134 high.
          if (hasBoxes(panels) !== (height - 3 * drawerCount) / drawerCount >= 134) {
            failures.push(`${name}: boxes`)
          }
          if (hasBoxes(panels)) withBoxes += 1
        }
      }
    }
    expect(failures).toEqual([])
    expect(withBoxes).toBeGreaterThan(150)
  })

  it('clear each other at the ends of what the app lets the user enter', () => {
    const range = (id: HardwareValueId) => Object.values(HARDWARE_VALUES[id].range) as number[]
    const failures: string[] = []
    for (const doorGap of [0, 10]) {
      for (const runnerClearance of range('runnerClearance')) {
        for (const end of [0, 1]) {
          const settings = {
            ...withValues({
              runnerClearance,
              ...Object.fromEntries(
                (
                  [
                    'boxFrontRunnerScrew',
                    'boxRearRunnerScrew',
                    'runner300RearScrew',
                    'runnerScrewHoleDiameter',
                    'runnerScrewHoleDepth',
                    'frontScrewHoleDiameter',
                    'frontScrewHoleDepth',
                    'frontScrewClearance',
                    'handleScrewClearance',
                  ] as const
                ).map((id) => [id, range(id)[end]!]),
              ),
            }),
            doorGap,
          }
          for (const handleSpacing of [96, 128, 224] as const) {
            for (const width of [300, 371, 600]) {
              for (const [drawerCount, height, depth] of [
                [1, 200, 310],
                [1, 600, 560],
                [3, 720, 560],
                [4, 580, 310],
              ] as const) {
                const change = { drawerCount, height, depth, width, handleSpacing }
                const panels = panelsOf(change, settings)
                failures.push(
                  ...findBuildProblems(panels, runnerClearance).map(
                    (p) => `${JSON.stringify({ ...change, doorGap, runnerClearance, end })}: ${p}`,
                  ),
                )
              }
            }
          }
        }
      }
    }
    expect(failures).toEqual([])
  })
})

it('is checked by a helper that notices drawer holes out of place', () => {
  const problemsAfter = (id: string, purpose: string, by: Partial<Record<'length' | 'width', number>>) =>
    findHoleProblems(
      panelsOf().map((panel) =>
        panel.id !== id
          ? panel
          : {
              ...panel,
              holes: panel.holes.map((hole) => {
                const { length, width, thickness } = hole.position
                const position = {
                  length: length + (by.length ?? 0),
                  width: width + (by.width ?? 0),
                  thickness,
                }
                return hole.purpose === purpose ? { ...hole, position } : hole
              }),
            },
      ),
    )
  expect(problemsAfter('side-left', 'runner-screw', { length: 1 })).not.toEqual([])
  expect(problemsAfter('drawer-2-box-right', 'runner-screw', { width: 1 })).not.toEqual([])
  expect(problemsAfter('drawer-2-box-front', 'handle-clearance', { length: 1 })).not.toEqual([])
  expect(problemsAfter('drawer-2-front', 'front-screw', { width: 1 })).not.toEqual([])
  expect(findHoleProblems(panelsOf(), 5, 12)).not.toEqual([])

  // Moved 28 down, the runner screws outside a box side meet the 12 deep dowel holes inside it.
  const side = find(panelsOf(), 'drawer-1-box-left')
  const [screw] = placeHoles([side]).filter((h) => h.hole.purpose === 'runner-screw')
  const position = { ...screw!.hole.position, length: 100, width: 9 }
  expect(findHoleCollisions([{ ...side, holes: [...side.holes, { ...screw!.hole, position }] }])).toEqual([
    'drawer-1-box-left: dowel / runner-screw',
  ])
})

describe('drawers that cannot be made', () => {
  it('have no box when no runner fits the depth', () => {
    expect(errorsOf({ depth: 310 })).toEqual([])
    expect(errorsOf({ depth: 309 })).toEqual([
      expect.stringMatching(/^No runner fits the depth\. .* at least 310 mm deep/),
    ])
    const panels = panelsOf({ depth: 309 })
    expect(hasBoxes(panels)).toBe(false)
    expect(find(panels, 'side-left').holes.some((h) => h.purpose === 'runner-screw')).toBe(false)
    expect(hardwareOf({ depth: 309 })).toEqual([])
    expect(findBuildProblems(panels)).toEqual([])
  })

  it('have no box when the fronts are too low for one', () => {
    // Four fronts 134 high need 4 x 137 = 548.
    expect(errorsOf({ drawerCount: 4, height: 548 })).toEqual([])
    expect(errorsOf({ drawerCount: 4, height: 547 })).toEqual([
      expect.stringMatching(/too low for a drawer box\. They are 133\.8 mm high .* at least 134 mm/),
    ])
    // (200 - 12) / 4 = 47.
    const lowest = panelsOf({ drawerCount: 4, height: 200 })
    expect(find(lowest, 'drawer-1-front').length).toBe(47)
    expect(hasBoxes(lowest)).toBe(false)
  })

  it('have no box when a file gives boards too thick for the width', () => {
    const settings = { ...DEFAULT_SETTINGS, boardThickness: 50 }
    expect(errorsOf({ width: 300 }, settings)).toEqual(
      expect.arrayContaining([expect.stringMatching(/too narrow/)]),
    )
    expect(hasBoxes(panelsOf({ width: 300 }, settings))).toBe(false)
  })
})

describe('drawer handles', () => {
  const handleHoles = (change: Partial<Cabinet>) =>
    panelsOf(change)
      .flatMap((p) => p.holes)
      .filter((h) => h.purpose === 'handle' || h.purpose === 'handle-clearance').length

  it('need 50 to the ends of the box front, which is 98 narrower than the cabinet', () => {
    // 128 + 100 + 98 = 326, and for the smallest handle 294.
    expect(errorsOf({ width: 326 })).toEqual([])
    expect(errorsOf({ width: 325 })).toEqual([
      expect.stringMatching(/^A handle with holes 128 mm apart does not fit the drawers/),
    ])
    expect(handleHoles({ width: 326 })).toBe(12)
    expect(handleHoles({ width: 325 })).toBe(0)
    expect(errorsOf({ width: 300, handleSpacing: 96 })).toEqual([])
    expect(errorsOf({ width: 400, handleSpacing: 224 })).toHaveLength(1)
  })

  it('move the front screws aside when they would be in the same place', () => {
    // The box front is 232 long and the handle 52 from its ends, close to where the screws were.
    const screws = drilling(find(panelsOf({ width: 330 }), 'drawer-1-box-front'))
    expect(screws['handle-clearance rear 12 x 18']!.map(([x]) => x)).toEqual([52, 180])
    expect(screws['front-screw-clearance rear 4.5 x 18']!.map(([x]) => x)).toEqual([85, 85, 147, 147])
  })

  it('are above the box of a high front, without clearance holes', () => {
    // The front is 717 high, so its middle is 331.5 above the lower edge of a 250 high box.
    const change = { drawerCount: 1, height: 720 } as const
    expect(find(panelsOf(change), 'drawer-1-box-left').width).toBe(250)
    expect(errorsOf(change)).toEqual([])
    expect(handleHoles(change)).toBe(2)
  })

  it('are an error at the upper edge of the box', () => {
    // A 12 hole has to end 3 below the edge, so its middle is at most 241 above the box's lower
    // edge: a front of 2 x 268 = 536. From 2 x 283 = 566 the screw head is above the box.
    const at = (frontHeight: number) => errorsOf({ drawerCount: 1, height: frontHeight + 3 }).length
    expect([536, 537, 565, 566].map(at)).toEqual([0, 1, 1, 0])
  })
})

it('warns about 3 mm bottoms once per cabinet', () => {
  expect(findPanelProblems(drawers, DEFAULT_SETTINGS)).toEqual([])
  expect(findPanelProblems({ ...drawers, drawerBottom: 'thin' }, DEFAULT_SETTINGS)).toEqual([
    {
      severity: 'warning',
      message: 'Drawers with a 3 mm bottom are for light loads only.',
      cabinetId: 'c1',
    },
  ])
})

it('saves the choices, and opens a drawer base without them as three drawers', () => {
  const chosen: Cabinet = { ...drawers, drawerCount: 4, drawerBottom: 'thin', handleSpacing: 96 }
  const project = normalizeProject({ name: 'P', wall: {}, cabinets: [chosen] }, 'p1')
  expect(parseProject(serializeProject(project), 'p1').cabinets).toEqual([chosen])

  const [plain] = normalizeProject(
    { wall: {}, cabinets: [{ id: 'c1', template: 'drawer-base' }] },
    'p1',
  ).cabinets
  expect(generatePanels(plain!, DEFAULT_SETTINGS)).toEqual(panelsOf())
})
