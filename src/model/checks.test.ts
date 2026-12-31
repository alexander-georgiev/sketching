import { describe, expect, it, vi } from 'vitest'
import {
  exportBlockedReason,
  findCabinetProblems,
  findDrawingProblems,
  findProblems,
  shelfSpans,
  worstSeverity,
} from './checks'
import { primitives } from './drawing'
import { findHoleErrors } from './holeChecks'
import { drawPanel } from './panelDrawing'
import { generatePanels } from './panels'
import { DEFAULT_SETTINGS, DEFAULT_WALL, TEMPLATE_IDS, TEMPLATES } from './templates'
import type { Cabinet, Hole, Obstacle, Panel, Project, Settings, TemplateId } from './types'

const cabinetFrom = (template: TemplateId, change: Partial<Cabinet> = {}): Cabinet => ({
  id: 'c1',
  template,
  x: 0,
  ...TEMPLATES[template].defaults,
  ...change,
})
const twoDoors = (change?: Partial<Cabinet>) => cabinetFrom('base-two-doors', change)
const oneDoor = (change?: Partial<Cabinet>) => cabinetFrom('base-one-door', change)

const projectWith = (cabinets: Cabinet[], change: Partial<Project> = {}): Project => ({
  id: 'p1',
  name: 'Project 1',
  wall: DEFAULT_WALL,
  settings: DEFAULT_SETTINGS,
  cabinets,
  obstacles: [],
  ...change,
})

const lines = (project: Project) =>
  findProblems(project).map(({ severity, message }) => `${severity}: ${message}`)
const isBlocked = (project: Project) => exportBlockedReason(project) !== undefined

/** Mounting plate screw holes of Ø10, 10 apart, which leaves nothing between them. */
const TOUCHING_PLATE_HOLES: Settings = {
  ...DEFAULT_SETTINGS,
  hardwareValues: {
    ...DEFAULT_SETTINGS.hardwareValues,
    plateHoleSpacing: { value: 10, confirmed: true },
    plateScrewHoleDiameter: { value: 10, confirmed: true },
  },
}

it.each(TEMPLATE_IDS)('finds no errors in the default cabinet of the template %s', (template) => {
  const project = projectWith([cabinetFrom(template)])
  expect(lines(project).filter((line) => line.startsWith('error'))).toEqual([])
  expect(isBlocked(project)).toBe(false)
})

describe('holes', () => {
  // Measured from the panel's bottom end, its front edge and its left face.
  const side: Panel = {
    id: 'side-left',
    kind: 'side',
    name: 'Side',
    fullName: 'Side (left)',
    length: 720,
    width: 560,
    thickness: 18,
    material: 'main-board',
    bandedEdges: ['front'],
    lengthAxis: 'y',
    widthAxis: 'z',
    position: { x: 0, y: 0, z: 0 },
    holes: [],
    problems: [],
  }
  const hole = (
    purpose: Hole['purpose'],
    surface: 'left' | 'right' | 'bottom',
    [length, width]: [number, number],
    diameter: number,
    depth: number,
  ): Hole => ({
    purpose,
    surface,
    position: { length, width, thickness: { left: 0, right: 18, bottom: 9 }[surface] },
    diameter,
    depth,
    dependsOn: [],
  })
  const pin = (surface: 'left' | 'right', at: [number, number], depth = 12) =>
    hole('shelf-pin', surface, at, 5, depth)
  /** Ø8 along the length, in the middle of the thickness: 5 to 13 from the left face. */
  const endDowel = hole('dowel', 'bottom', [0, 82], 8, 20)

  const errorsFor = (...holes: Hole[]) =>
    findHoleErrors({ ...side, holes }).map((problem) => problem.message)
  const verdict = (...holes: Hole[]) =>
    errorsFor(...holes).map((message) =>
      message.includes('run into each other') ? 'meet' : message.includes('less than 1 mm') ? 'thin' : message,
    )

  it.each([
    // 12 + 12 is more than 18, so the bottoms pass each other.
    ['12 deep at the same place', [300, 37], 12, ['meet']],
    ['4.9 apart, for a radius of 2.5 each', [304.9, 37], 12, ['meet']],
    ['5.9 apart', [305.9, 37], 12, ['thin']],
    ['6 apart', [306, 37], 12, []],
    ['with 0.5 left between their bottoms', [300, 37], 5.5, ['thin']],
    ['with 1 left between their bottoms', [300, 37], 5, []],
  ] as [string, [number, number], number, string[]][])(
    'from opposite faces are checked against each other: %s',
    (_, at, depth, expected) => {
      const holes = [pin('left', [300, 37]), pin('right', at, depth)]
      expect(verdict(...holes)).toEqual(expected)
      expect(verdict(...holes.reverse())).toEqual(expected)
    },
  )

  it.each([
    ['above the end of the dowel hole, which is 20 deep', [22.4, 82], 12, ['meet']],
    ['0.5 above it', [23, 82], 12, ['thin']],
    ['1 above it', [23.5, 82], 12, []],
    ['0.5 beside it', [10, 89], 12, ['thin']],
    ['1 beside it', [10, 89.5], 12, []],
    // From the right face down to 13, where the dowel hole starts, is 5.
    ['drilled down to 0.5 from it', [10, 82], 4.5, ['thin']],
    ['drilled down to 1 from it', [10, 82], 4, []],
    // At a height of 22 the pin hole is only 2 x sqrt(2.5^2 - 2^2) = 3 wide where the dowel hole
    // ends, so they meet up to 4 + 1.5 = 5.5 sideways, not up to 6.5.
    ['past its corner, still meeting', [22, 87.4], 12, ['meet']],
    ['past its corner, not meeting', [22, 87.6], 12, ['thin']],
    ['past its corner, clear', [22, 89.2], 12, []],
  ] as [string, [number, number], number, string[]][])(
    'in a face are checked against one from an edge: %s',
    (_, at, depth, expected) => {
      expect(verdict(endDowel, pin('right', at, depth))).toEqual(expected)
      expect(verdict(pin('right', at, depth), endDowel)).toEqual(expected)
    },
  )

  it('straight through are checked along their whole length', () => {
    const through = hole('handle', 'left', [300, 37], 5, 18)
    expect(verdict(through)).toEqual([])
    expect(verdict(through, pin('right', [303, 37], 3))).toEqual(['meet'])
    expect(verdict(through, pin('right', [306, 37], 3))).toEqual([])
  })

  it('of a Minifix may meet only as an end bolt hole and its own cam hole', () => {
    const bolt = hole('bolt', 'bottom', [0, 50], 8, 34)
    const cam = hole('cam', 'right', [34, 50], 15, 13.5)
    expect(verdict(bolt, cam)).toEqual([])
    expect(verdict(cam, bolt)).toEqual([])
    expect(verdict(bolt, { ...cam, position: { ...cam.position, length: 33 } })).toEqual(['meet'])
    expect(verdict(bolt, { ...cam, position: { ...cam.position, width: 51 } })).toEqual(['meet'])
    expect(verdict({ ...bolt, purpose: 'dowel' }, cam)).toEqual(['meet'])
    // Too shallow for the bolt hole to end in it, with 0.5 of board between them.
    expect(verdict(bolt, { ...cam, depth: 4.5 })).toEqual(['thin'])
    // A second cam from the other face shares the bolt hole, but the two cams meet.
    expect(verdict(bolt, cam, { ...cam, surface: 'left', position: { ...cam.position, thickness: 0 } })).toEqual(['meet'])
    // A bolt hole in the face, as in a facing panel.
    expect(verdict(hole('bolt', 'left', [34, 50], 5, 11), cam)).toEqual(['meet'])
  })

  it.each([
    ['a pin hole with 1 left behind it', pin('left', [300, 37], 17), 0],
    ['a pin hole with 0.5 left behind it', pin('left', [300, 37], 17.5), 1],
    ['a pin hole as deep as the board', pin('left', [300, 37], 18), 1],
    ['a handle hole deeper than the board', hole('handle', 'left', [300, 37], 5, 19), 1],
    ['a dowel hole along the whole panel', hole('dowel', 'bottom', [0, 82], 8, 720), 1],
  ])('that break through are reported: %s', (_, drilled, count) => {
    const errors = errorsFor(drilled)
    expect(errors).toHaveLength(count)
    if (count) expect(errors[0]).toMatch(/^A hole breaks through the far side of Side \(left\)/)
  })

  it.each([
    ['1 from the front edge', pin('left', [300, 3.5]), 0],
    ['0.9 from the front edge', pin('left', [300, 3.4]), 1],
    ['0.9 from the rear edge', pin('left', [300, 556.6]), 1],
    ['past the top end', pin('left', [725, 37]), 1],
    ['1 from a face', { ...endDowel, position: { length: 0, width: 82, thickness: 5 } }, 0],
    ['0.9 from a face', { ...endDowel, position: { length: 0, width: 82, thickness: 13.1 } }, 1],
  ])('that leave the panel are reported: %s', (_, drilled, count) => {
    const errors = errorsFor(drilled)
    expect(errors).toHaveLength(count)
    if (count) expect(errors[0]).toMatch(/^A hole leaves Side \(left\) or comes within 1 mm/)
  })

  it('that go wrong the same way are one problem, which says where the first one is', () => {
    expect(
      errorsFor(
        pin('left', [300, 37]),
        pin('right', [300, 37]),
        pin('left', [300, 510]),
        pin('right', [300, 510]),
      ),
    ).toEqual([
      'Holes in Side (left) run into each other: Shelf pin (outer face, 300 mm from the bottom end, 37 mm from the front edge) and Shelf pin (inner face, 300 mm from the bottom end, 37 mm from the front edge). The same goes wrong in 2 places.',
    ])
  })

  it('that collide in a real cabinet block its export', () => {
    const project = projectWith([oneDoor()], { settings: TOUCHING_PLATE_HOLES })
    expect(findProblems(project)).toMatchObject([
      { severity: 'error', cabinetId: 'c1', panelId: 'side-left' },
    ])
    expect(lines(project)[0]).toMatch(/less than 1 mm of board between them: Mounting plate screw/)
    expect(isBlocked(project)).toBe(true)
  })
})

describe('the wall', () => {
  it('may not be shorter or lower than what stands on it', () => {
    // 820 high with its legs.
    expect(lines(projectWith([twoDoors({ x: 3300 })]))).toEqual([
      'error: Extends 100 mm past the wall’s right end.',
    ])
    expect(lines(projectWith([twoDoors({ x: -5 })]))).toEqual([
      'error: Extends 5 mm past the wall’s left end.',
    ])
    expect(lines(projectWith([twoDoors({ heightAboveFloor: 1800 })]))).toEqual([
      'error: Extends 20 mm past the wall’s top.',
    ])
  })

  it('may be filled exactly, apart from rounding', () => {
    const x = 0.1 + 0.2
    const wall = { width: 800.3, height: 820 }
    expect(x + 800).toBeGreaterThanOrEqual(wall.width)
    expect(lines(projectWith([twoDoors({ x })], { wall }))).toEqual([])
  })
})

describe('overlaps', () => {
  const pipe: Obstacle = { id: 'o1', name: 'Pipe', x: 0, heightAboveFloor: 0, width: 100, height: 300 }

  it('are an error between cabinets, listed once, and mark both', () => {
    const project = projectWith([twoDoors(), oneDoor({ id: 'c2', x: 799 })])
    expect(findProblems(project)).toEqual([
      { severity: 'error', message: 'Overlaps Base 500.', cabinetId: 'c1', otherId: 'c2' },
    ])
    expect(worstSeverity(findProblems(project), 'c2')).toBe('error')
    expect(isBlocked(project)).toBe(true)
  })

  it('are a warning with an obstacle', () => {
    const project = projectWith([twoDoors()], { obstacles: [pipe] })
    expect(findProblems(project)).toEqual([
      { severity: 'warning', message: 'Overlaps Pipe.', cabinetId: 'c1', otherId: 'o1' },
    ])
    expect(worstSeverity(findProblems(project), 'o1')).toBe('warning')
    expect(isBlocked(project)).toBe(false)
  })
})

describe('hinges and handles', () => {
  it.each([
    ['a door gap they cannot achieve', oneDoor(), { ...DEFAULT_SETTINGS, doorGap: 5 }, /cannot achieve the door gap/],
    // The app does not allow this height yet, but a wardrobe's door may get it.
    ['a door beyond their limits', oneDoor({ height: 2504 }), DEFAULT_SETTINGS, /beyond the hinge limits/],
    ['a door too low for them', oneDoor({ height: 262 }), DEFAULT_SETTINGS, /too low for its 2 hinges/],
    ['a handle that does not fit', oneDoor({ height: 301, handleSpacing: 224 }), DEFAULT_SETTINGS, /holes 224 mm apart does not fit Door/],
  ])('block the export for %s', (_, cabinet, settings, message) => {
    const project = projectWith([cabinet], { settings })
    expect(lines(project)).toContainEqual(expect.stringMatching(message))
    expect(isBlocked(project)).toBe(true)
  })
})

describe('the sheet', () => {
  const tooLarge = (change: Partial<Cabinet>) =>
    findCabinetProblems(twoDoors(change), DEFAULT_SETTINGS)
      .filter((problem) => problem.message.includes('larger than the sheet'))
      .map((problem) => [problem.severity, problem.panelId])

  // The app's limits keep panels within the sheet for now, so these sizes are beyond them.
  it('limits the length of a panel, but not of thin backs, whose sheet is not known', () => {
    // The bottom and the rails are 36 shorter than the cabinet is wide.
    expect(tooLarge({ width: 2836 })).toEqual([])
    expect(tooLarge({ width: 2837 })).toEqual([
      ['error', 'bottom'],
      ['error', 'top-rail-front'],
      ['error', 'top-rail-rear'],
    ])
  })

  it('limits the cut size, either way round', () => {
    const sides = [
      ['error', 'side-left'],
      ['error', 'side-right'],
    ]
    // The front edge is banded, so 2071 is cut at 2070 and 2072 at 2071.
    expect(tooLarge({ height: 2800, depth: 2071 })).toEqual([])
    expect(tooLarge({ height: 2800, depth: 2072 })).toEqual(sides)
    expect(tooLarge({ height: 2070, depth: 2801 })).toEqual([])
    expect(tooLarge({ height: 2070, depth: 2802 })).toEqual([...sides, ['error', 'bottom']])
  })
})

describe('warnings', () => {
  it('are given for a shelf that spans more than the project’s limit', () => {
    // The shelf is 38 shorter than the cabinet is wide.
    expect(lines(projectWith([twoDoors({ width: 838 })]))).toEqual([])
    const project = projectWith([twoDoors({ width: 839 })])
    expect(lines(project)).toEqual([
      'warning: Adjustable shelf spans 801 mm without support, over the limit of 800 mm.',
    ])
    expect(isBlocked(project)).toBe(false)
    const settings = { ...DEFAULT_SETTINGS, shelfSpanLimit: 801 }
    expect(lines({ ...project, settings })).toEqual([])
  })

  it('count a shelf on a divider as two spans', () => {
    const shelf = generatePanels(twoDoors({ width: 1202 }), DEFAULT_SETTINGS).find(
      (panel) => panel.kind === 'adjustable-shelf',
    )!
    // 1164 long from 19 on, with 573 on both sides of the divider.
    const divider: Panel = {
      ...shelf,
      id: 'divider',
      lengthAxis: 'y',
      length: shelf.position.y - 18,
      position: { x: 592, y: 18, z: 0 },
    }
    expect(shelfSpans(shelf, [shelf])).toEqual([1164])
    expect(shelfSpans(shelf, [shelf, divider])).toEqual([573, 573])
    expect(shelfSpans(shelf, [shelf, { ...divider, length: divider.length - 1 }])).toEqual([1164])
  })

  it('are given for a door wider than 600', () => {
    expect(lines(projectWith([oneDoor({ width: 603 })]))).toEqual([])
    const project = projectWith([oneDoor({ width: 604 })])
    expect(lines(project)).toEqual([expect.stringMatching(/^warning: Door is 601 mm wide/)])
    expect(isBlocked(project)).toBe(false)
  })
})

it('lists errors before warnings and counts only the errors that block', () => {
  const project = projectWith([twoDoors({ width: 900 }), twoDoors({ id: 'c2', x: 3300 })])
  expect(findProblems(project).map((p) => [p.severity, p.cabinetId])).toEqual([
    ['error', 'c2'],
    ['warning', 'c1'],
  ])
  expect(exportBlockedReason(project)).toBe('Export blocked by 1 error. See Problems.')
})

describe('drawings', () => {
  const textOf = (project: Project, panelId: string) => {
    const [cabinet] = project.cabinets
    const panel = generatePanels(cabinet!, project.settings).find((p) => p.id === panelId)!
    const problems = findDrawingProblems(project, cabinet!.id, panel)
    return primitives(drawPanel(cabinet!.name, panel, project.settings, problems).shapes)
      .flatMap((shape) => (shape.type === 'text' ? [shape.text] : []))
      .join(' ')
  }

  it('say not to drill when anything about the cabinet is an error', () => {
    const colliding = projectWith([oneDoor()], { settings: TOUCHING_PLATE_HOLES })
    expect(textOf(colliding, 'side-left')).toMatch(/ERROR: Holes in Side \(left\).*Do not drill/)
    expect(textOf(colliding, 'door')).toMatch(/ERROR: This cabinet has errors.*Do not drill/)

    const overlapped = projectWith([twoDoors(), oneDoor({ id: 'c2', x: 10 })])
    expect(textOf(overlapped, 'bottom')).toMatch(/Do not drill from this drawing/)
  })

  it('stay usable with a warning that is not about drilling', () => {
    expect(textOf(projectWith([oneDoor({ width: 604 })]), 'door')).not.toMatch(/ERROR|WARNING/)
  })
})

it('checks a cabinet again only when something other than its position changes', () => {
  const buildPanels = vi.spyOn(TEMPLATES['base-two-doors'], 'buildPanels')
  const settings = { ...DEFAULT_SETTINGS }
  const project = projectWith([twoDoors(), twoDoors({ id: 'c2', x: 800 })], { settings })
  const checksFor = (cabinets: Cabinet[], change: Partial<Project> = {}) => {
    buildPanels.mockClear()
    const found = lines({ ...project, cabinets, ...change })
    return [found.length, buildPanels.mock.calls.length]
  }
  const [first, second] = project.cabinets as [Cabinet, Cabinet]

  // Two cabinets of the same design share one check.
  expect(checksFor([first, second])).toEqual([0, 1])
  expect(checksFor([first, { ...second, x: 3300 }])).toEqual([1, 0])
  expect(checksFor([first, { ...second, width: 900 }])).toEqual([1, 1])
  expect(checksFor([first, second], { settings: { ...settings, doorGap: 5 } })).toEqual([2, 1])
  buildPanels.mockRestore()
})
