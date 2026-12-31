import { describe, expect, it } from 'vitest'
import { findPanelProblems } from './checks'
import { doorSwing } from './doorSwing'
import { panelExtent } from './geometry'
import { cupEdgeDistance, hingeCount, hingeHeights } from './hinges'
import { generatePanels } from './panels'
import { DEFAULT_SETTINGS, TEMPLATES } from './templates'
import { findHoleProblems, placeHoles } from './testing/holeProblems'
import type { Cabinet, HardwareValueId, Hole, Panel, Settings } from './types'

const oneDoor: Cabinet = {
  id: 'c1',
  template: 'base-one-door',
  x: 0,
  ...TEMPLATES['base-one-door'].defaults,
}
const twoDoors: Cabinet = {
  id: 'c2',
  template: 'base-two-doors',
  x: 0,
  ...TEMPLATES['base-two-doors'].defaults,
}

const find = (panels: Panel[], id: string) => panels.find((p) => p.id === id)!
const panelOf = (cabinet: Cabinet, id: string, settings = DEFAULT_SETTINGS) =>
  find(generatePanels(cabinet, settings), id)

const withValues = (values: Partial<Record<HardwareValueId, number>>): Settings => ({
  ...DEFAULT_SETTINGS,
  hardwareValues: {
    ...DEFAULT_SETTINGS.hardwareValues,
    ...Object.fromEntries(
      Object.entries(values).map(([id, value]) => [id, { value, confirmed: false }]),
    ),
  },
})

/** Positions of the holes with one purpose, as [from the bottom end, from the left or front edge]. */
const positions = (panel: Panel, purpose: Hole['purpose']) =>
  panel.holes
    .filter((h) => h.purpose === purpose)
    .map(({ position }) => [position.length, position.width])

describe('hinge cup distance', () => {
  // K = (T - G / 2) - 18 + P, and the cup's centre is half of Ø35 further.
  it('is 21 to the centre for a 3 mm door gap on 18 mm sides', () => {
    expect(cupEdgeDistance(DEFAULT_SETTINGS)).toBe(3.5)
    expect(positions(panelOf(twoDoors, 'door-left'), 'hinge-cup')).toEqual([[100, 21], [617, 21]])
    // 397 - 21, measured from the left edge.
    expect(positions(panelOf(twoDoors, 'door-right'), 'hinge-cup')).toEqual([[100, 376], [617, 376]])
  })

  it('follows the door gap and the plate height', () => {
    expect(cupEdgeDistance({ ...DEFAULT_SETTINGS, doorGap: 2 })).toBe(4)
    expect(cupEdgeDistance(withValues({ plateHeight: 7.5 }))).toBe(6)
    // The door gap decides how far the door covers the side, and that stays right.
    expect(
      findHoleProblems(generatePanels(twoDoors, withValues({ plateHeight: 7.5 })), 7.5),
    ).toEqual([])
  })
})

describe('hinge count', () => {
  // Weights at 680 kg/m3: 717 x 397 x 18 is 3.48 kg, and 2097 x 597 x 18 is 15.3 kg.
  it.each([
    [717, 3.48, 2],
    [2097, 15.32, 4],
    [750, 6, 2],
    [751, 1, 3],
    [100, 6.01, 3],
    [1500, 12, 3],
    [1501, 1, 4],
    [100, 12.01, 4],
    [2100, 17, 4],
    [2101, 1, 5],
    [100, 17.01, 5],
    [2500, 22, 5],
    [2501, 1, undefined],
    [100, 22.01, undefined],
    // The height alone asks for 2 and the weight for 4, and the other way round.
    [700, 13, 4],
    [2000, 5, 4],
  ])('for a door %i high that weighs %f kg is %s', (height, weight, count) => {
    expect(hingeCount(height, weight)).toBe(count)
  })

  it('uses the weight of the finished door', () => {
    // 717 x 697 x 18 is 6.12 kg, over the 6 kg for two hinges. 717 x 677 x 18 is 5.94 kg.
    expect(positions(panelOf({ ...oneDoor, width: 700 }, 'door'), 'hinge-cup')).toHaveLength(3)
    expect(positions(panelOf({ ...oneDoor, width: 680 }, 'door'), 'hinge-cup')).toHaveLength(2)
  })
})

it('spaces hinges evenly, at whole mm between the first and the last', () => {
  expect(hingeHeights(717, 2)).toEqual([100, 617])
  // The step is 1897 / 3 = 632.33.
  expect(hingeHeights(2097, 4)).toEqual([100, 732, 1365, 1997])
  expect(hingeHeights(717.7, 2)[1]).toBeCloseTo(617.7)
})

describe('one-door base cabinet', () => {
  it('has the size and contents from the plan', () => {
    const sizes = generatePanels(oneDoor, DEFAULT_SETTINGS).map((p) => [p.name, p.length, p.width])
    expect(sizes).toEqual([
      ['Side', 720, 560],
      ['Side', 720, 560],
      ['Bottom', 464, 560],
      ['Top rail (front)', 464, 100],
      ['Top rail (rear)', 464, 100],
      ['Adjustable shelf', 462, 540],
      ['Door', 717, 497],
      ['Thin back', 498, 718],
    ])
  })

  // The door is 497 wide. The nearest handle hole is 717 - 60 = 657 up and the other 128 lower.
  const PLATE_HOLES = [[85.5, 37], [117.5, 37], [602.5, 37], [634.5, 37]]

  it('has its hinges on the left and its handle on the right by default', () => {
    const panels = generatePanels(oneDoor, DEFAULT_SETTINGS)
    const door = find(panels, 'door')
    expect(positions(door, 'hinge-cup')).toEqual([[100, 21], [617, 21]])
    expect(positions(door, 'cup-screw')).toEqual([[76, 27], [124, 27], [593, 27], [641, 27]])
    expect(positions(door, 'handle')).toEqual([[657, 452], [529, 452]])
    expect(positions(find(panels, 'side-left'), 'plate-screw')).toEqual(PLATE_HOLES)
    expect(positions(find(panels, 'side-right'), 'plate-screw')).toEqual([])
    expect(door.holes.map((h) => [h.purpose, h.surface, h.diameter, h.depth])).toEqual(
      expect.arrayContaining([
        ['hinge-cup', 'rear', 35, 13],
        ['cup-screw', 'rear', 2.5, 10],
        ['handle', 'front', 5, 18],
      ]),
    )
    expect(findHoleProblems(panels)).toEqual([])
  })

  it('moves the hinge, plate and handle holes when hinged on the right', () => {
    const panels = generatePanels({ ...oneDoor, hingeSide: 'right' }, DEFAULT_SETTINGS)
    const door = find(panels, 'door')
    expect(positions(door, 'hinge-cup')).toEqual([[100, 476], [617, 476]])
    expect(positions(door, 'cup-screw')).toEqual([[76, 470], [124, 470], [593, 470], [641, 470]])
    expect(positions(door, 'handle')).toEqual([[657, 45], [529, 45]])
    expect(positions(find(panels, 'side-left'), 'plate-screw')).toEqual([])
    expect(positions(find(panels, 'side-right'), 'plate-screw')).toEqual(PLATE_HOLES)
    expect(findHoleProblems(panels)).toEqual([])
  })
})

it('drills no two holes of a default cabinet into each other', () => {
  for (const cabinet of [oneDoor, { ...oneDoor, hingeSide: 'right' as const }, twoDoors]) {
    const drilled = generatePanels(cabinet, DEFAULT_SETTINGS).filter((p) => p.kind === 'side' || p.kind === 'door')
    for (const panel of drilled) {
      // All of these are drilled into a face, so holes on the same panel are parallel.
      const holes = placeHoles([panel])
      holes.forEach((a, index) => {
        for (const b of holes.slice(index + 1)) {
          const { x, y, z } = panel.lengthAxis === 'y' && panel.widthAxis === 'x'
            ? { x: a.opening.x - b.opening.x, y: a.opening.y - b.opening.y, z: 0 }
            : { x: 0, y: a.opening.y - b.opening.y, z: a.opening.z - b.opening.z }
          // At least 2 mm of board between them.
          expect(Math.hypot(x, y, z)).toBeGreaterThan((a.hole.diameter + b.hole.diameter) / 2 + 2)
        }
      })
    }
  }
})

describe('unconfirmed values', () => {
  it('are listed on every hole that they place or size', () => {
    const uses = (panel: Panel, purpose: Hole['purpose']) =>
      new Set(panel.holes.filter((h) => h.purpose === purpose).flatMap((h) => h.dependsOn))
    const door = panelOf(oneDoor, 'door')
    expect(uses(door, 'hinge-cup')).toEqual(new Set(['plateHeight', 'hingeCupDepth']))
    expect(uses(door, 'cup-screw')).toEqual(
      new Set(['plateHeight', 'cupScrewHoleDiameter', 'cupScrewHoleDepth']),
    )
    expect(uses(door, 'handle')).toEqual(new Set())
    expect(uses(panelOf(oneDoor, 'side-left'), 'plate-screw')).toEqual(
      new Set([
        'plateSetback',
        'plateHoleSpacing',
        'plateScrewHoleDiameter',
        'plateScrewHoleDepth',
      ]),
    )
  })

  it('change the holes when they are corrected', () => {
    const settings = withValues({ plateSetback: 40, plateHoleSpacing: 30, plateHeight: 6 })
    expect(positions(panelOf(oneDoor, 'side-left', settings), 'plate-screw')[0]).toEqual([86.5, 40])
    expect(positions(panelOf(oneDoor, 'door', settings), 'hinge-cup')[0]).toEqual([100, 22])
  })
})

describe('design problems', () => {
  const problems = (cabinet: Cabinet, settings = DEFAULT_SETTINGS) =>
    findPanelProblems(cabinet, settings)

  const expectUsablePanels = (cabinet: Cabinet, settings: Settings) => {
    const panels = generatePanels(cabinet, settings)
    expect(findHoleProblems(panels)).toEqual([])
    const numbers = panels.flatMap((p) => [
      p.length,
      p.width,
      ...p.holes.flatMap((h) => [h.diameter, h.depth, ...Object.values(h.position)]),
    ])
    expect(numbers.filter((n) => !Number.isFinite(n))).toEqual([])
    return panels
  }

  it('are none for the default cabinets', () => {
    expect([...problems(oneDoor), ...problems(twoDoors)]).toEqual([])
  })

  it.each([
    // K = 5 - G / 2 with the default plate, and P - 1.5 with the default gap.
    ['a gap of 4, for K = 3', { ...DEFAULT_SETTINGS, doorGap: 4 }, 0],
    ['a gap of 5, for K = 2.5', { ...DEFAULT_SETTINGS, doorGap: 5 }, 1],
    ['a plate of 8.5, for K = 7', withValues({ plateHeight: 8.5 }), 0],
    ['a plate of 8.6, for K = 7.1', withValues({ plateHeight: 8.6 }), 1],
    ['no plate height, for K = -1.5', withValues({ plateHeight: 0 }), 1],
  ])('report K outside 3 to 7 once per cabinet: %s', (_, settings, count) => {
    const found = problems(twoDoors, settings)
    expect(found).toHaveLength(count)
    const hinged = generatePanels(twoDoors, settings).flatMap((p) =>
      p.holes.filter((h) => h.purpose === 'hinge-cup' || h.purpose === 'plate-screw'),
    )
    expect(hinged).toHaveLength(count ? 0 : 12)
    if (count) {
      expect(found[0]).toMatchObject({ severity: 'error', cabinetId: 'c2' })
      expect(found[0]!.message).toMatch(/cannot achieve the door gap/)
      expectUsablePanels(twoDoors, settings)
    }
  })

  it('report a door beyond the hinge limits', () => {
    // The app's limits do not allow such doors yet, and a wardrobe's or a file's can.
    const cabinet = { ...oneDoor, height: 2504 }
    expect(problems(cabinet)).toContainEqual({
      severity: 'error',
      message: expect.stringMatching(/^Door is beyond the hinge limits\. It is 2501 mm high/),
      cabinetId: 'c1',
      panelId: 'door',
    })
    expectUsablePanels(cabinet, DEFAULT_SETTINGS)
    expect(problems({ ...oneDoor, height: 2503 }).filter((p) => p.severity === 'error')).toEqual([])
  })

  it('report a door that is too low for its hinges', () => {
    // Two hinges 60 long, 100 from the ends of the door, need a door 260 high.
    expect(problems({ ...oneDoor, height: 263 }).filter((p) => p.severity === 'error')).toEqual([])
    const [error] = problems({ ...oneDoor, height: 262 })
    expect(error).toMatchObject({ severity: 'error', panelId: 'door' })
    expect(error!.message).toMatch(/too low for its 2 hinges/)
    expectUsablePanels({ ...oneDoor, height: 200 }, DEFAULT_SETTINGS)
  })

  it('report a handle that does not fit, and leave its holes out', () => {
    // 60 + 224 + 15 = 299, and the door is 3 lower than the cabinet.
    const handles = (height: number) => {
      const cabinet: Cabinet = { ...oneDoor, height, handleSpacing: 224 }
      const [error] = problems(cabinet).filter((p) => p.message.includes('handle'))
      return [error?.severity, positions(panelOf(cabinet, 'door'), 'handle').length]
    }
    expect(handles(302)).toEqual([undefined, 2])
    expect(handles(301)).toEqual(['error', 0])
  })

  it('warn when a hinge is level with a shelf', () => {
    // The shelf would be 128.5-146.5 high, between hinges at 101.5 and 173.5 that reach 30 each way.
    expect(problems({ ...oneDoor, height: 275 })).toMatchObject([
      { severity: 'warning', panelId: 'door', message: expect.stringMatching(/at the height of a hinge/) },
    ])
    // The pins of a shelf at 137.5 are 132.5-137.5 high, too close to the end of a hinge at 131.5.
    expect(problems({ ...oneDoor, height: 293 })).toMatchObject([
      { severity: 'warning', panelId: 'shelf-1', message: expect.stringMatching(/pins .* too close to a hinge/) },
    ])
  })
})

it('uses the handle size of the project unless the cabinet has its own', () => {
  const settings = { ...DEFAULT_SETTINGS, handleSpacing: 192 } as const
  expect(positions(panelOf(oneDoor, 'door', settings), 'handle')).toEqual([[657, 452], [465, 452]])
  const own = { ...oneDoor, handleSpacing: 96 } as const
  expect(positions(panelOf(own, 'door', settings), 'handle')).toEqual([[657, 452], [561, 452]])
})

it.each(['left', 'right'] as const)('opens a door hinged on the %s clear of its cabinet', (hingeSide) => {
  const door = panelOf({ ...oneDoor, hingeSide }, 'door')
  const { x: hingeX, z: hingeZ, angle } = doorSwing(door)
  const extent = panelExtent(door)
  for (const part of [0.1, 0.5, 1]) {
    const turned = [0, 1].flatMap((i) =>
      [0, 1].map((j) => {
        const x = door.position.x + i * extent.x - hingeX
        const z = door.position.z + j * extent.z - hingeZ
        const [cos, sin] = [Math.cos(angle * part), Math.sin(angle * part)]
        return { x: hingeX + x * cos + z * sin, z: hingeZ - x * sin + z * cos }
      }),
    )
    // The body is 560 deep and 500 wide, and the closed door stays 1.5 inside its edges.
    for (const { x, z } of turned) {
      expect(z).toBeGreaterThanOrEqual(560)
      expect(x).toBeGreaterThanOrEqual(1.5 - 1e-9)
      expect(x).toBeLessThanOrEqual(498.5 + 1e-9)
    }
    if (part === 1) expect(Math.max(...turned.map((p) => p.z))).toBeGreaterThan(1000)
  }
})
