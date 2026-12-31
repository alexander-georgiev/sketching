import { describe, expect, it } from 'vitest'
import {
  boundingBox,
  boxesOverlap,
  primitives,
  spreadLabels,
  textBox,
  type Drawing,
  type TextShape,
} from './drawing'
import { panelDatums } from './geometry'
import { drillHole, withHoles } from './holes'
import { drawPanel } from './panelDrawing'
import { generatePanels } from './panels'
import { DEFAULT_SETTINGS, TEMPLATES } from './templates'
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

/** Pairs of labels that overlap, and labels that cover a hole. */
function overlaps(drawing: Drawing) {
  const labels = texts(drawing).map((t) => ({ name: t.text, box: textBox(t) }))
  const holes = drawing.shapes
    .filter((s) => s.type === 'circle')
    .map((s) => ({ name: 'hole', box: boundingBox([s]) }))
  return labels.flatMap((label, index) =>
    [...labels.slice(index + 1), ...holes]
      .filter((other) => boxesOverlap(label.box, other.box))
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
    const inEnd = surface === 'left' || surface === 'right'
    return !(
      has(width, position.width) &&
      (inEnd && panel.kind !== 'side'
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
      expect(drawing.shapes.filter((s) => s.type === 'circle')).toHaveLength(panel.holes.length)

      const { left, top, right, bottom } = boundingBox(drawing.shapes)
      expect(left >= 0 && top >= 0 && right <= 297 && bottom <= 210, panel.id).toBe(true)
    }
  })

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
    expect(content(draw(side))).toMatch(/UNCONFIRMED: Minifix bolt hole depth .*, 11 mm\./)
    expect(content(draw(find('bottom')))).not.toContain('UNCONFIRMED')

    const [changed] = generatePanels(base, confirmed)
    expect(content(draw(changed!, confirmed))).not.toContain('UNCONFIRMED')
    expect(content(draw(changed!, confirmed))).toContain('6 × Ø5, 12 deep')
  })
})

it('spreads labels evenly around the positions they compete for', () => {
  expect(spreadLabels([0, 10, 11, 30], 4)).toEqual([0, 8.5, 12.5, 30])
  expect(spreadLabels([5, 5, 5], 4)).toEqual([1, 5, 9])
})
