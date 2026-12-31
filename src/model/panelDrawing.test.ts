import { describe, expect, it } from 'vitest'
import {
  boundingBox,
  boxesOverlap,
  primitives,
  spreadLabels,
  textBox,
  type Box,
  type Drawing,
  type TextShape,
} from './drawing'
import { isFace, panelDatums } from './geometry'
import { drillHole, withHoles } from './holes'
import { drawPanel } from './panelDrawing'
import { generatePanels } from './panels'
import { DEFAULT_SETTINGS, TEMPLATE_IDS, TEMPLATES } from './templates'
import type { Cabinet, Panel, Settings } from './types'

const base: Cabinet = {
  id: 'c1',
  template: 'base-two-doors',
  x: 0,
  ...TEMPLATES['base-two-doors'].defaults,
}
const panels = generatePanels(base, DEFAULT_SETTINGS)
const find = (id: string) => panels.find((p) => p.id === id)!
const draw = (panel: Panel, settings = DEFAULT_SETTINGS) => drawPanel('Base 800', panel, settings)

const texts = (drawing: Drawing) =>
  primitives(drawing.shapes).filter((s): s is TextShape => s.type === 'text')
const content = (drawing: Drawing) => texts(drawing).map((t) => t.text).join('\n')

/** Whether a label is inside a hole, where it is easy to read. */
const isInside = (label: Box, { left, right, top, bottom }: Box) =>
  Math.hypot(
    Math.max(right - label.left, label.right - left) - (right - left) / 2,
    Math.max(bottom - label.top, label.bottom - top) - (bottom - top) / 2,
  ) <=
  (right - left) / 2

/** Pairs of labels that overlap, and labels that cover part of a hole. */
function overlaps(drawing: Drawing) {
  const labels = texts(drawing).map((t) => ({ name: t.text, box: textBox(t) }))
  const holes = drawing.shapes
    .filter((s) => s.type === 'circle')
    .map((s) => ({ name: 'hole', box: boundingBox([s]) }))
  return labels.flatMap((label, index) =>
    [...labels.slice(index + 1), ...holes]
      .filter((other) => boxesOverlap(label.box, other.box))
      .filter((other) => other.name !== 'hole' || !isInside(label.box, other.box))
      .map((other) => `${label.name} / ${other.name}`),
  )
}

/** Holes without a dimension from both datums, in the view of the surface they are drilled into. */
function undimensioned(panel: Panel) {
  const dimensions = draw(panel).shapes.filter((s) => s.type === 'dimension')
  const { length, width, thickness } = panelDatums(panel)
  return panel.holes.filter(({ surface, position }) => {
    const has = (from: string, value: number) =>
      dimensions.some((d) => d.view === surface && d.from === from && d.value === value)
    return !(
      has(width, position.width) &&
      (!isFace(panel, surface)
        ? has(thickness, position.thickness)
        : has(length, position.length))
    )
  })
}

describe('panel drawings', () => {
  it.each([
    ['default', {}],
    ['smallest', { width: 200, height: 200, depth: 200 }],
    ['longest', { width: 2800, height: 1200, depth: 300 }],
    ['largest', { width: 2800, height: 1200, depth: 1200 }],
  ])('dimension every hole, with no overlapping labels: %s cabinet', (_, size) => {
    for (const panel of generatePanels({ ...base, ...size }, DEFAULT_SETTINGS)) {
      const drawing = draw(panel)
      expect(overlaps(drawing), panel.id).toEqual([])
      expect(undimensioned(panel), panel.id).toEqual([])
      // A handle hole goes straight through, so it is in both views.
      const handleHoles = panel.holes.filter((h) => h.purpose === 'handle').length
      expect(drawing.shapes.filter((s) => s.type === 'circle')).toHaveLength(
        panel.holes.length + handleHoles,
      )

      const { left, top, right, bottom } = boundingBox(drawing.shapes)
      expect(left >= 0 && top >= 0 && right <= 297 && bottom <= 210, panel.id).toBe(true)
    }
  })

  it.each(TEMPLATE_IDS)('fit from small to the largest size: %s', (template) => {
    const { defaults, limits } = TEMPLATES[template]
    const cabinet: Cabinet = { ...base, template, ...defaults }
    const cabinets = [
      cabinet,
      ...[300, limits.width.max].flatMap((width) =>
        [limits.height.min, 1201, limits.height.max].flatMap((height) =>
          [300, limits.depth.max].map((depth) => ({ ...cabinet, width, height, depth })),
        ),
      ),
    ]
    for (const cabinet of cabinets) {
      for (const panel of generatePanels(cabinet, DEFAULT_SETTINGS)) {
        const drawing = draw(panel)
        const name = `${panel.id} at ${cabinet.width} x ${cabinet.height} x ${cabinet.depth}`
        expect(overlaps(drawing), name).toEqual([])
        expect(undimensioned(panel), name).toEqual([])
        const { left, top, right, bottom } = boundingBox(drawing.shapes)
        expect(left >= 0 && top >= 0 && right <= 297 && bottom <= 210, name).toBe(true)
      }
    }
  }, 30_000)

  /** Where labels are on the sheet, to compare the directions of a view. */
  const at = (drawing: Drawing, label: string) => texts(drawing).find((t) => t.text === label)!

  it('shows each side as seen from inside the cabinet, so they are mirror images', () => {
    const left = draw(find('side-left'))
    const right = draw(find('side-right'))
    for (const drawing of [left, right]) {
      expect(content(drawing)).toContain('Inner face')
      expect(at(drawing, 'Front edge (banded)').y).toBeGreaterThan(at(drawing, 'Rear edge').y)
    }
    // Looking at the left side's inner face with its front edge towards you, its top is on the left.
    expect(at(left, 'Top end').x).toBeLessThan(at(left, 'Bottom end').x)
    expect(at(right, 'Top end').x).toBeGreaterThan(at(right, 'Bottom end').x)
  })

  it('names the drilled face and ends of the bottom, seen from below', () => {
    const drawing = draw(find('bottom'))
    expect(content(drawing)).toContain('Underside')
    const [end, strip] = texts(drawing).filter((t) => t.text === 'Left end')
    // Turned over with the front towards you, the left end is on the right, and so is its strip.
    expect(end!.x).toBeGreaterThan(at(drawing, 'Right end').x)
    expect(strip!.x).toBeGreaterThan(end!.x)
    expect(content(drawing)).toContain('4 × Ø15, 13.5 deep')
    expect(content(drawing)).toContain('4 × Ø8, 34 deep')
    expect(content(drawing)).toContain('4 × Ø8, 20 deep')
  })

  it('gives both sizes and the banded edges', () => {
    const facts = content(draw(find('bottom')))
    expect(facts).toContain('Finished size 764 × 560')
    expect(facts).toContain('Cut size 764 × 559')
    expect(facts).toContain('Banded: front edge')
  })

  it('shows a panel drilled on both faces, and in a long edge, in separate named views', () => {
    const shelf = find('shelf-1')
    const spec = { purpose: 'dowel', diameter: 8, depth: 10 } as const
    const drilled = withHoles(
      [shelf],
      [
        drillHole(shelf, 'top', { x: 119, y: 0, z: 440 }, spec),
        drillHole(shelf, 'bottom', { x: 219, y: 0, z: 340 }, spec),
        drillHole(shelf, 'rear', { x: 319, y: 360, z: 0 }, spec),
      ],
    )[0]!
    const drawing = draw(drilled)
    expect(content(drawing)).toContain('Top face')
    expect(content(drawing)).toContain('Underside')
    expect(texts(drawing).filter((t) => t.text === 'Rear edge')).toHaveLength(3)
    expect(overlaps(drawing)).toEqual([])
    const values = (view: string) =>
      drawing.shapes.flatMap((s) => (s.type === 'dimension' && s.view === view ? [s.value] : []))
    expect(values('top')).toEqual(expect.arrayContaining([100, 100]))
    expect(values('bottom')).toEqual(expect.arrayContaining([200]))
    expect(values('top')).not.toContain(200)
    expect(values('rear')).toEqual(expect.arrayContaining([300, 9]))
  })

  it('marks the bolt hole depth as unconfirmed until it is confirmed', () => {
    const confirmed: Settings = {
      ...DEFAULT_SETTINGS,
      hardwareValues: {
        ...DEFAULT_SETTINGS.hardwareValues,
        boltHoleDepth: { value: 12, confirmed: true },
      },
    }
    const side = find('side-left')
    expect(content(draw(side)).replaceAll('\n', ' ')).toMatch(
      /UNCONFIRMED: .*Minifix bolt hole depth in the facing panel, 11 mm\./,
    )
    expect(content(draw(find('bottom')))).not.toContain('UNCONFIRMED')

    const [changed] = generatePanels(base, confirmed)
    expect(content(draw(changed!, confirmed))).not.toContain('Minifix bolt hole depth')
    expect(content(draw(changed!, confirmed))).toContain('6 × Ø5, 12 deep')
  })
})

describe('door drawings', () => {
  const inView = (panel: Panel, view: string, from: string) =>
    draw(panel).shapes.flatMap((s) =>
      s.type === 'dimension' && s.view === view && s.from === from ? [s.value] : [],
    )

  it('show the rear face with everything, and the front face with the through holes', () => {
    const door = find('door-left')
    // From the bottom: handle holes at 717 - 60 and 128 lower. From the left: 397 - 45.
    expect(inView(door, 'front', 'bottom')).toEqual([717, 657, 529, 0])
    expect(inView(door, 'front', 'left')).toEqual([397, 352, 0])
    expect(inView(door, 'rear', 'bottom')).toEqual(
      expect.arrayContaining([76, 100, 124, 529, 593, 617, 641, 657]),
    )
    expect(inView(door, 'rear', 'left')).toEqual([397, 352, 27, 21, 0])

    const text = content(draw(door)).replaceAll('\n', ' ')
    expect(text).toContain('2 × Ø5, through')
    expect(text).toContain('Handle, drilled from the front face')
    expect(text).toContain('Hinge cup, rear face, 21 from the left edge')
    expect(text).toMatch(/UNCONFIRMED: .*plate height, 5 mm/)
  })

  it.each(['door-left', 'door-right'])('put each letter nearest to a hole of its kind: %s', (id) => {
    const drawing = draw(find(id))
    const circles = drawing.shapes.filter((s) => s.type === 'circle')
    // The letters come after the first circle, and the letters of the key after everything else.
    const letters = drawing.shapes
      .slice(drawing.shapes.indexOf(circles[0]!))
      .filter((s): s is TextShape => s.type === 'text' && /^[ABC]$/.test(s.text))
      .slice(0, circles.length)
    const nearest = letters.map((label) => {
      const { left, right, top, bottom } = textBox(label)
      const distance = (c: (typeof circles)[number]) =>
        Math.hypot((left + right) / 2 - c.x, (top + bottom) / 2 - c.y) - c.radius
      const hole = circles.reduce((a, b) => (distance(b) < distance(a) ? b : a))
      return { hole, letter: label.text }
    })
    expect(new Set(nearest.map((n) => n.hole)).size).toBe(circles.length)
    const kinds = new Set(nearest.map((n) => `${n.letter} ${n.hole.radius}`))
    expect([...kinds].map((kind) => kind[0]).sort()).toEqual(['A', 'B', 'C'])
  })

  it('give the distance from the hinged edge on a door hinged on the right', () => {
    const door = find('door-right')
    expect(inView(door, 'rear', 'left')).toEqual([397, 376, 370, 45, 0])
    expect(content(draw(door)).replaceAll('\n', ' ')).toContain(
      'Hinge cup, rear face, 21 from the right edge',
    )
  })

  it('say that they cannot be used when the hinges do not work', () => {
    const settings = { ...DEFAULT_SETTINGS, doorGap: 5 }
    const drawings = generatePanels(base, settings).map((p) => [
      p.id,
      content(drawPanel('Base 800', p, settings)).includes('ERROR'),
    ])
    expect(Object.fromEntries(drawings)).toMatchObject({
      'side-left': true,
      'side-right': true,
      bottom: false,
      'door-left': true,
      'door-right': true,
    })
  })

  it('fit for every handle and number of hinges', () => {
    const oneDoor: Cabinet = {
      ...base,
      template: 'base-one-door',
      ...TEMPLATES['base-one-door'].defaults,
      hingeSide: 'right',
    }
    for (const height of [260, 263, 320, 720, 760, 1200]) {
      for (const handleSpacing of [96, 224] as const) {
        for (const width of [200, 1200]) {
          for (const p of generatePanels({ ...oneDoor, height, width, handleSpacing }, DEFAULT_SETTINGS)) {
            const drawing = draw(p)
            const name = `${p.id} at ${width} x ${height}, ${handleSpacing}`
            expect(overlaps(drawing), name).toEqual([])
            const { left, top, right, bottom } = boundingBox(drawing.shapes)
            expect(left >= 0 && top >= 0 && right <= 297 && bottom <= 210, name).toBe(true)
          }
        }
      }
    }
  })
})

describe('drawer base drawings', () => {
  const drawers: Cabinet = {
    ...base,
    template: 'drawer-base',
    ...TEMPLATES['drawer-base'].defaults,
  }
  const drawerPanels = generatePanels(drawers, DEFAULT_SETTINGS)
  const textOf = (id: string, settings = DEFAULT_SETTINGS) =>
    content(draw(drawerPanels.find((p) => p.id === id)!, settings)).replaceAll('\n', ' ')

  it.each<[string, Partial<Cabinet>]>([
    ['default', {}],
    ['3 mm bottoms', { drawerBottom: 'thin' }],
    ['lowest boxes', { drawerCount: 4, height: 548 }],
    ['smallest', { drawerCount: 1, width: 300, height: 200, depth: 310, handleSpacing: 96 }],
    ['largest', { drawerCount: 4, width: 1200, height: 1200, depth: 1200, handleSpacing: 224 }],
    ['handle close to the fittings', { width: 330 }],
    ['wide and low boxes', { drawerCount: 1, width: 1200, height: 200 }],
    ['one high front', { drawerCount: 1 }],
    ['no boxes', { depth: 300 }],
  ])('dimension every hole, with no overlapping labels: %s', (_, change) => {
    for (const panel of generatePanels({ ...drawers, ...change }, DEFAULT_SETTINGS)) {
      const drawing = draw(panel)
      expect(overlaps(drawing), panel.id).toEqual([])
      expect(undimensioned(panel), panel.id).toEqual([])
      const { left, top, right, bottom } = boundingBox(drawing.shapes)
      expect(left >= 0 && top >= 0 && right <= 297 && bottom <= 210, panel.id).toBe(true)
    }
  })

  it('name the faces of a box side by where they are on the drawer', () => {
    expect(textOf('drawer-1-box-left')).toMatch(/Runner screw, outer face/)
    expect(textOf('drawer-1-box-right')).toMatch(/Runner screw, outer face/)
    expect(textOf('drawer-1-box-right')).toMatch(/Dowel, inner face/)
  })

  it('are unconfirmed when a size or a hole comes from the runner clearance', () => {
    const marked = (settings: Settings) =>
      drawerPanels
        .filter((p) => textOf(p.id, settings).includes('Runner clearance, each side, 13 mm'))
        .map((p) => p.id)
    const ofEachDrawer = [1, 2, 3].flatMap((n) =>
      ['front', 'box-front', 'box-back', 'box-bottom'].map((part) => `drawer-${n}-${part}`),
    )
    expect(marked(DEFAULT_SETTINGS)).toEqual(ofEachDrawer)
    expect(textOf('drawer-1-box-bottom')).toContain('Do not cut or drill until it is checked')
    expect(
      marked({
        ...DEFAULT_SETTINGS,
        hardwareValues: {
          ...DEFAULT_SETTINGS.hardwareValues,
          runnerClearance: { value: 13, confirmed: true },
        },
      }),
    ).toEqual([])
  })
})

it('spreads labels evenly around the positions they compete for', () => {
  expect(spreadLabels([0, 10, 11, 30], 4)).toEqual([0, 8.5, 12.5, 30])
  expect(spreadLabels([5, 5, 5], 4)).toEqual([1, 5, 9])
})
