import { describe, expect, it } from 'vitest'
import { cutListCsv } from './csv'
import { panelExtent } from './geometry'
import { generatePanels } from './panels'
import { DEFAULT_SETTINGS, TEMPLATES } from './templates'
import { findHoleCollisions } from './testing/clashes'
import { findHoleProblems, placeHoles } from './testing/holeProblems'
import type { Cabinet, Hole, Panel, TemplateId } from './types'

const cabinetOf = (template: TemplateId, change: Partial<Cabinet> = {}): Cabinet => ({
  id: 'c1',
  template,
  x: 0,
  ...TEMPLATES[template].defaults,
  ...change,
})
const panelsOf = (...args: Parameters<typeof cabinetOf>) =>
  generatePanels(cabinetOf(...args), DEFAULT_SETTINGS)

/** Each panel as [from, to] along x, y and z. */
const boxes = (panels: Panel[]) =>
  Object.fromEntries(
    panels.map((p) => {
      const extent = panelExtent(p)
      return [p.id, (['x', 'y', 'z'] as const).map((a) => [p.position[a], p.position[a] + extent[a]])]
    }),
  )

/** The [length, width] positions of the holes with one purpose, in ascending order. */
const positions = (panels: Panel[], id: string, purpose: Hole['purpose']) =>
  panels
    .find((p) => p.id === id)!
    .holes.filter((h) => h.purpose === purpose)
    .map(({ position }) => [position.length, position.width] as const)
    .sort((a, b) => a[0] - b[0] || a[1] - b[1])

const csvRows = (template: TemplateId) =>
  cutListCsv({ cabinets: [cabinetOf(template)], settings: DEFAULT_SETTINGS }).trim().split('\r\n').slice(1)

describe('sink base', () => {
  const panels = panelsOf('sink-base')

  it('has no shelf, no thin back and no sink in the cut list', () => {
    expect(csvRows('sink-base')).toEqual([
      'Sink 800,Side,White 18,18,720,560,720,559,2,1,0',
      'Sink 800,Bottom,White 18,18,764,560,764,559,1,1,0',
      'Sink 800,Top rail (front),White 18,18,764,100,764,99,1,1,0',
      'Sink 800,Top rail (rear),White 18,18,764,100,764,100,1,0,0',
      'Sink 800,Back rail,White 18,18,764,100,764,100,1,0,0',
      'Sink 800,Door,White 18,18,717,397,715,395,2,2,2',
    ])
  })

  it('has its back rail standing on the bottom, flush with the rear edges, cams to the rear', () => {
    expect(boxes(panels)['back-rail']).toEqual([[18, 782], [18, 118], [0, 18]])
    expect(positions(panels, 'back-rail', 'cam')).toEqual([[34, 25], [34, 75], [730, 25], [730, 75]])
    const cams = panels.find((p) => p.id === 'back-rail')!.holes.filter((h) => h.purpose === 'cam')
    expect(new Set(cams.map((h) => h.surface))).toEqual(new Set(['rear']))
    // In the sides: the bottom at 9 up, the rail at 18 + 25 and 18 + 75, 560 - 9 from the front.
    expect(positions(panels, 'side-left', 'bolt')).toEqual([
      [9, 50], [9, 510], [43, 551], [93, 551], [711, 25], [711, 75], [711, 485], [711, 535],
    ])
    expect(findHoleProblems(panels)).toEqual([])
  })
})

describe('wall cabinet', () => {
  const panels = panelsOf('wall-cabinet')

  it('has the panels from the plan, with shelves that stop short of the back rail', () => {
    expect(csvRows('wall-cabinet')).toEqual([
      'Wall 800,Side,White 18,18,720,320,720,319,2,1,0',
      'Wall 800,Bottom,White 18,18,764,320,764,319,1,1,0',
      'Wall 800,Top,White 18,18,764,320,764,319,1,1,0',
      'Wall 800,Back rail,White 18,18,764,100,764,100,1,0,0',
      'Wall 800,Adjustable shelf,White 18,18,762,282,762,281,2,1,0',
      'Wall 800,Door,White 18,18,717,397,715,395,2,2,2',
      'Wall 800,Thin back,Back 3,3,798,718,798,718,1,0,0',
    ])
    expect(boxes(panels)).toMatchObject({
      top: [[18, 782], [702, 720], [0, 320]],
      'back-rail': [[18, 782], [602, 702], [0, 18]],
      'shelf-1': [[19, 781], [234, 252], [18, 300]],
      'shelf-2': [[19, 781], [468, 486], [18, 300]],
    })
  })

  it('has matching holes, with the cams of the top on its top face', () => {
    // The top at 711 up, and the rail at 602 + 25 and 602 + 75, 320 - 9 from the front.
    expect(positions(panels, 'side-right', 'bolt')).toEqual([
      [9, 50], [9, 270], [627, 311], [677, 311], [711, 50], [711, 270],
    ])
    // Pins are 2.5 below the shelves, with spares 32 away: 37 from the front, and 50 forward of the
    // shelf's rear edge, which is 18 + 50 from the rear and so 252 from the front.
    expect(positions(panels, 'side-right', 'shelf-pin')).toEqual(
      [199.5, 231.5, 263.5, 433.5, 465.5, 497.5].flatMap((height) => [[height, 37], [height, 252]]),
    )
    const surfaces = panels.find((p) => p.id === 'top')!.holes.filter((h) => h.purpose === 'cam')
    expect(surfaces.map((h) => h.surface)).toEqual(['top', 'top', 'top', 'top'])
    expect(findHoleProblems(panels)).toEqual([])
  })

  it('has its handles near the bottom', () => {
    expect(positions(panels, 'door-left', 'handle')).toEqual([[60, 352], [188, 352]])
    expect(positions(panels, 'door-right', 'handle')).toEqual([[60, 45], [188, 45]])
  })

  it('can have one door, hinged on either side', () => {
    const oneDoor = panelsOf('wall-cabinet', { doorCount: 1 })
    const [door, ...others] = oneDoor.filter((p) => p.kind === 'door')
    expect([door!.length, door!.width, door!.hingeSide, others.length]).toEqual([717, 797, 'left', 0])
    const right = panelsOf('wall-cabinet', { doorCount: 1, hingeSide: 'right' })
    // It weighs 7 kg, so it has a third hinge: 100 + 517 / 2 = 358.5 up, rounded to 359.
    expect(positions(right, 'door', 'hinge-cup')).toEqual([[100, 776], [359, 776], [617, 776]])
    expect(positions(right, 'door', 'handle')).toEqual([[60, 45], [188, 45]])
    expect([...findHoleProblems(oneDoor), ...findHoleProblems(right)]).toEqual([])
  })

  it('offers the hinge side only when there is one door', () => {
    const { isOptionUnused } = TEMPLATES['wall-cabinet']
    expect(isOptionUnused!('hingeSide', cabinetOf('wall-cabinet'))).toBe(true)
    expect(isOptionUnused!('hingeSide', cabinetOf('wall-cabinet', { doorCount: 1 }))).toBe(false)
    expect(isOptionUnused!('doorCount', cabinetOf('wall-cabinet'))).toBe(false)
  })
})

describe('open shelf unit', () => {
  const panels = panelsOf('open-shelf-unit')

  it('has the panels from the plan', () => {
    expect(csvRows('open-shelf-unit')).toEqual([
      'Shelves 800,Side,White 18,18,1800,400,1800,399,2,1,0',
      'Shelves 800,Bottom,White 18,18,764,400,764,399,1,1,0',
      'Shelves 800,Top,White 18,18,764,400,764,399,1,1,0',
      'Shelves 800,Fixed shelf,White 18,18,764,380,764,379,1,1,0',
      'Shelves 800,Adjustable shelf,White 18,18,762,380,762,379,3,1,0',
      'Shelves 800,Thin back,Back 3,3,798,1798,798,1798,1,0,0',
    ])
  })

  it('has its fixed shelf at mid-height, with one shelf below it and two above', () => {
    // Below, 18-891 is clear, so (873 - 18) / 2 = 427.5 up. Above, 909-1782 is clear, less two
    // shelves: three openings of 279.
    expect(boxes(panels)).toMatchObject({
      'fixed-shelf': [[18, 782], [891, 909], [0, 380]],
      'shelf-1': [[19, 781], [445.5, 463.5], [0, 380]],
      'shelf-2': [[19, 781], [1188, 1206], [0, 380]],
      'shelf-3': [[19, 781], [1485, 1503], [0, 380]],
    })
  })

  it('has holes in the fixed shelf that line up with its sides', () => {
    // The shelf's own positions are 50 and 82 from its edges, and its front is 20 behind the sides'.
    const inEnds = (purpose: 'bolt' | 'dowel') =>
      positions(panels, 'fixed-shelf', purpose).filter(([length]) => length === 0)
    expect(inEnds('bolt')).toEqual([[0, 50], [0, 330]])
    expect(inEnds('dowel')).toEqual([[0, 82], [0, 298]])
    for (const side of ['side-left', 'side-right']) {
      const atShelf = (purpose: 'bolt' | 'dowel') =>
        positions(panels, side, purpose).filter(([length]) => length === 900)
      expect(atShelf('bolt')).toEqual([[900, 70], [900, 350]])
      expect(atShelf('dowel')).toEqual([[900, 102], [900, 318]])
    }
    const cams = placeHoles(panels).filter((h) => h.panel.id === 'fixed-shelf' && h.hole.purpose === 'cam')
    expect(cams.map((h) => h.opening.y)).toEqual([891, 891, 891, 891])
    expect(findHoleProblems(panels)).toEqual([])
  })
})

it('drills no two holes into each other in panels drilled from both faces', () => {
  const drilledTwice = (['base-one-door', 'sink-base', 'wall-cabinet'] as const).flatMap((template) =>
    [200, 300, 1200].flatMap((width) =>
      ([1, 2] as const).flatMap((doorCount) =>
        panelsOf(template, { width, doorCount }).filter((panel) => {
          const faces = panel.holes.filter((h) => h.purpose !== 'bolt' && h.purpose !== 'dowel')
          return new Set(faces.map((h) => h.surface)).size > 1
        }),
      ),
    ),
  )
  // Only doors are: hinges from the rear and handles from the front.
  expect(new Set(drilledTwice.map((p) => p.kind))).toEqual(new Set(['door']))
  expect(findHoleCollisions(drilledTwice)).toEqual([])
})
