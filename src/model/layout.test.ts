import { describe, expect, it } from 'vitest'
import { findFreeX, findOverlaps, freeWallLength, snapCabinetX } from './layout'
import { DEFAULT_SETTINGS, TEMPLATES } from './templates'
import type { Cabinet, Obstacle, Project } from './types'

/** 800 wide, and 820 high including its legs. */
const cabinet = (id: string, x: number, change: Partial<Cabinet> = {}): Cabinet => ({
  id,
  template: 'base-two-doors',
  x,
  ...TEMPLATES['base-two-doors'].defaults,
  ...change,
})

const obstacle = (change: Partial<Obstacle> = {}): Obstacle => ({
  id: 'o',
  name: 'Pipe',
  x: 0,
  heightAboveFloor: 0,
  width: 100,
  height: 300,
  ...change,
})

const column = (x: number): Obstacle => ({
  id: 'column',
  name: 'Concrete column',
  x,
  heightAboveFloor: 0,
  width: 400,
  height: 2600,
  columnDepth: 400,
})

const project = (cabinets: Cabinet[], obstacles: Obstacle[] = []): Project => ({
  id: 'p1',
  name: 'Project 1',
  wall: { width: 4000, height: 2600 },
  settings: DEFAULT_SETTINGS,
  cabinets,
  obstacles,
})

const overlaps = (...args: Parameters<typeof project>) =>
  findOverlaps(project(...args)).map((o) => [o.severity, o.cabinet.id, o.other.id])

describe('overlaps', () => {
  it('reports each overlapping pair of cabinets once, as an error', () => {
    expect(overlaps([cabinet('a', 0), cabinet('b', 799), cabinet('c', 3000)])).toEqual([
      ['error', 'a', 'b'],
    ])
  })

  it('does not count cabinets that touch side by side or one above the other', () => {
    const above = cabinet('c', 0, { heightAboveFloor: 820 })
    expect(overlaps([cabinet('a', 0), cabinet('b', 800), above])).toEqual([])
  })

  it('does not count fractional positions that touch apart from rounding', () => {
    const x = 0.1 + 0.2
    expect(overlaps([cabinet('a', x - 800), cabinet('b', 0.3)])).toEqual([])
  })

  it('counts the legs as part of a cabinet', () => {
    expect(overlaps([cabinet('a', 0), cabinet('b', 0, { heightAboveFloor: 819 })])).toHaveLength(1)
    expect(overlaps([cabinet('a', 0)], [obstacle({ height: 50 })])).toHaveLength(1)
    const low = cabinet('a', 0, { onLegs: false })
    expect(overlaps([low, cabinet('b', 0, { heightAboveFloor: 720 })])).toEqual([])
  })

  it('reports a cabinet in the place of a column as an error, but not one that touches it', () => {
    const above = cabinet('b', 1100, { heightAboveFloor: 1400 })
    expect(overlaps([cabinet('a', 200), above], [column(1000)])).toEqual([['error', 'b', 'column']])
  })

  it('reports an obstacle behind a cabinet as a warning, but not a window above it', () => {
    const window = obstacle({ id: 'window', heightAboveFloor: 820 })
    expect(overlaps([cabinet('a', 0)], [obstacle(), window])).toEqual([['warning', 'a', 'o']])
  })
})

it('lets a real wall cabinet hang above a base cabinet, but not in front of a tall one', () => {
  const of = (template: Cabinet['template'], x: number): Cabinet => ({
    id: template,
    template,
    x,
    ...TEMPLATES[template].defaults,
  })
  const wall = of('wall-cabinet', 0)
  // The base is 820 high with its legs, and the wall cabinet starts at 1400.
  const above = project([of('sink-base', 0)])
  expect(findOverlaps({ ...above, cabinets: [...above.cabinets, wall] })).toEqual([])
  expect(findFreeX(wall, above)).toBe(0)
  expect(snapCabinetX({ ...wall, x: 760 }, above, 50)).toBe(760)

  // The open shelf unit is 1800 high.
  const beside = project([of('open-shelf-unit', 0)])
  expect(findOverlaps({ ...beside, cabinets: [...beside.cabinets, wall] })).toHaveLength(1)
  expect(findFreeX(wall, beside)).toBe(800)
  expect(snapCabinetX({ ...wall, x: 760 }, beside, 50)).toBe(800)
})

describe('snapping', () => {
  const snap = (
    x: number,
    others: Cabinet[],
    change?: Partial<Cabinet>,
    obstacles?: Obstacle[],
  ) => snapCabinetX(cabinet('moved', x, change), project(others, obstacles), 50)

  it('touches both sides of a column at any height, but passes other obstacles', () => {
    expect(snap(1180, [], {}, [column(2000)])).toBe(1200)
    expect(snap(2390, [], { heightAboveFloor: 1400 }, [column(2000)])).toBe(2400)
    expect(snap(1180, [], {}, [obstacle({ x: 2000 })])).toBe(1180)
  })

  it('touches the nearest side of a neighbour exactly, from both sides', () => {
    const neighbour = cabinet('a', 1501, { width: 733 })
    for (const [dragged, expected] of [
      [2280, 2234],
      [2190, 2234],
      [660, 701],
      [745, 701],
    ] as const) {
      expect(snap(dragged, [neighbour])).toBe(expected)
      expect(overlaps([neighbour, cabinet('moved', expected)])).toEqual([])
    }
  })

  it('snaps to the wall ends and never leaves the wall', () => {
    expect(snap(50, [])).toBe(0)
    expect(snap(-900, [])).toBe(0)
    expect(snap(3150, [])).toBe(3200)
    expect(snap(9000, [])).toBe(3200)
    expect(snap(300, [], { width: 4500 })).toBe(0)
  })

  it('leaves a cabinet out of reach where it is, at a whole millimetre', () => {
    expect(snap(51.4, [])).toBe(51)
  })

  it('ignores cabinets at another height', () => {
    expect(snap(1010, [cabinet('a', 200, { heightAboveFloor: 1400 })])).toBe(1010)
  })

  it('does not snap to a side where another cabinet is already in the way', () => {
    const run = [cabinet('a', 1000), cabinet('b', 1800)]
    expect(snap(1810, run)).toBe(1810)
    expect(snap(2610, run)).toBe(2600)
  })
})

describe('first free position', () => {
  const free = (...args: Parameters<typeof project>) =>
    findFreeX(cabinet('new', 0), project(...args))

  it('uses the first gap that is wide enough', () => {
    expect(free([])).toBe(0)
    expect(free([cabinet('a', 799), cabinet('b', 2399)])).toBe(1599)
    expect(free([cabinet('a', 799), cabinet('b', 2398)])).toBe(3198)
  })

  it('goes under a wall cabinet', () => {
    expect(free([cabinet('a', 0, { heightAboveFloor: 1400 })])).toBe(0)
  })

  it('avoids obstacles, unless that leaves no space', () => {
    expect(free([], [obstacle()])).toBe(100)
    expect(free([cabinet('a', 0, { width: 2800 })], [obstacle({ x: 3300 })])).toBe(2800)
  })

  it('never uses the place of a column', () => {
    expect(free([], [column(0)])).toBe(400)
    // Only 2400-4000 is free of cabinets and columns, and the pipe leaves 750 on each side.
    expect(free([cabinet('a', 0, { width: 2000 })], [column(2000), obstacle({ x: 3150 })])).toBe(2400)
  })

  it('falls back to the left end when the wall is full', () => {
    expect(free([cabinet('a', 0, { width: 2800 }), cabinet('b', 2800, { width: 500 })])).toBe(0)
  })
})

describe('free wall length', () => {
  it('counts cabinets above one another or overlapping once', () => {
    expect(freeWallLength(project([]))).toBe(4000)
    expect(
      freeWallLength(
        project([
          cabinet('a', 2000),
          cabinet('inside', 2100, { width: 300 }),
          cabinet('above', 2400, { heightAboveFloor: 1400 }),
        ]),
      ),
    ).toBe(2800)
  })

  it('leaves out columns, but not other obstacles', () => {
    const obstacles = [column(1000), obstacle({ x: 2000 })]
    expect(freeWallLength(project([cabinet('a', 0)], obstacles))).toBe(2800)
  })

  it('ignores whatever is past the end of the wall', () => {
    expect(freeWallLength(project([cabinet('a', 3900), cabinet('b', 4500)]))).toBe(3900)
  })
})
