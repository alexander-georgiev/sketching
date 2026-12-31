import fontkit from '@pdf-lib/fontkit'
import { describe, expect, it } from 'vitest'
import {
  boundingBox,
  boxesOverlap,
  primitives,
  textBox,
  textWidth,
  type Drawing,
  type TextShape,
} from '../model/drawing'
import { drawPanel } from '../model/panelDrawing'
import { generatePanels } from '../model/panels'
import { projectPageSteps } from '../model/projectPages'
import { DEFAULT_SETTINGS, TEMPLATE_IDS, TEMPLATES } from '../model/templates'
import type { Cabinet, Project } from '../model/types'
import { makePdf } from './exportPdf'
import boldFont from './fonts/LiberationSans-Bold.ttf?inline'
import regularFont from './fonts/LiberationSans-Regular.ttf?inline'
import { readPdf, type PdfPageContent } from './testing/readPdf'
import { writePdf } from './writePdf'

const bytesOf = async (dataUrl: string) => new Uint8Array(await (await fetch(dataUrl)).arrayBuffer())
const fonts = { regular: await bytesOf(regularFont), bold: await bytesOf(boldFont) }

const twoDoors: Cabinet = {
  id: 'a',
  template: 'base-two-doors',
  x: 0,
  ...TEMPLATES['base-two-doors'].defaults,
}
const oneDoor: Cabinet = {
  id: 'b',
  template: 'base-one-door',
  x: 800,
  ...TEMPLATES['base-one-door'].defaults,
}

const project = (change: Partial<Project> = {}): Project => ({
  id: 'p',
  name: 'Project 1',
  wall: { width: 4000, height: 2600 },
  settings: DEFAULT_SETTINGS,
  cabinets: [twoDoors],
  obstacles: [],
  ...change,
})

const read = async (p: Project) => readPdf(await makePdf(p, fonts))
const content = (page: PdfPageContent) => page.texts.map((t) => t.text).join(' ')
const textsOf = (drawing: Drawing) =>
  primitives(drawing.shapes).filter((s): s is TextShape => s.type === 'text')

describe('writing a drawing as a PDF page', () => {
  it.each(['side-left', 'side-right', 'bottom', 'door-left', 'door-right'])(
    'puts everything where the drawing has it, not mirrored: %s',
    async (id) => {
      const panel = generatePanels(twoDoors, DEFAULT_SETTINGS).find((p) => p.id === id)!
      const drawing = drawPanel('Base 800', panel, DEFAULT_SETTINGS)
      const [page] = await readPdf(await writePdf([drawing], 'Test', fonts))
      expect(page!.width).toBeCloseTo(297, 6)
      expect(page!.height).toBeCloseTo(210, 6)

      const expected = textsOf(drawing)
      expect(page!.texts.map((t) => t.text)).toEqual(expected.map((t) => t.text))
      const typefaces = {
        regular: fontkit.create(fonts.regular),
        bold: fontkit.create(fonts.bold),
      }
      expected.forEach((shape, index) => {
        const { start, reads, up, size } = page!.texts[index]!
        const { glyphs } = typefaces[shape.bold ? 'bold' : 'regular'].layout(shape.text)
        const width = glyphs.reduce((sum, g) => sum + g.advanceWidth, 0) * (shape.size / 2048)
        const before = width * { start: 0, middle: 0.5, end: 1 }[shape.anchor]
        expect(size).toBeCloseTo(shape.size, 6)
        // Upright, or turned anticlockwise so that it reads up the page.
        expect(reads.x).toBeCloseTo(shape.vertical ? 0 : 1, 6)
        expect(reads.y).toBeCloseTo(shape.vertical ? -1 : 0, 6)
        expect(up.x).toBeCloseTo(shape.vertical ? -1 : 0, 6)
        expect(up.y).toBeCloseTo(shape.vertical ? 0 : -1, 6)
        expect(start.x).toBeCloseTo(shape.x - (shape.vertical ? 0 : before), 3)
        expect(start.y).toBeCloseTo(shape.y + (shape.vertical ? before : 0), 3)
      })

      const starts = primitives(drawing.shapes).flatMap((s) => {
        if (s.type === 'line') return [{ x: s.x1, y: s.y1 }]
        if (s.type === 'circle') return [{ x: s.x + s.radius, y: s.y }]
        return s.type === 'rect' ? [{ x: s.x, y: s.y }] : []
      })
      expect(page!.pathStarts).toHaveLength(starts.length)
      starts.forEach((start, index) => {
        expect(page!.pathStarts[index]!.x).toBeCloseTo(start.x, 6)
        expect(page!.pathStarts[index]!.y).toBeCloseTo(start.y, 6)
      })
    },
  )

  it('replaces what the font lacks instead of failing', async () => {
    const pages = await read(
      project({ name: 'Кухня 😀 漢\n字', cabinets: [{ ...twoDoors, name: 'и\u0306 👩‍🔧' }] }),
    )
    expect(content(pages[0]!)).toContain('Кухня ? ? ?: overview')
    expect(content(pages[2]!)).toContain('Cabinet 1: й ??')
  })
})

describe('the project PDF', () => {
  it('has the pages of the plan, numbered, with Cyrillic names', async () => {
    const pages = await read(
      project({ name: 'Гаражна кухня', cabinets: [{ ...twoDoors, name: 'Долен шкаф' }] }),
    )
    expect(pages.map((page) => page.texts[0]!.text)).toEqual([
      'Гаражна кухня: overview',
      'Гаражна кухня: shopping list',
      'Cabinet 1: Долен шкаф',
      'Долен шкаф: Side (left)',
      'Долен шкаф: Side (right)',
      'Долен шкаф: Bottom',
      'Долен шкаф: Top rail (front)',
      'Долен шкаф: Top rail (rear)',
      'Долен шкаф: Door (left)',
      'Долен шкаф: Door (right)',
    ])
    pages.forEach((page, index) => {
      expect(page.texts.at(-1)!.text).toBe(`Page ${index + 1} of 10`)
    })
  })

  it('marks unconfirmed values on every page that uses them, until they are confirmed', async () => {
    const marked = async (settings = DEFAULT_SETTINGS) =>
      (await read(project({ settings }))).map((page) => content(page).includes('UNCONFIRMED'))
    // The bottom and the rails use none.
    expect(await marked()).toEqual([
      true, true, true, true, true, false, false, false, true, true,
    ])

    const hardwareValues = Object.fromEntries(
      Object.entries(DEFAULT_SETTINGS.hardwareValues).map(([id, { value }]) => [
        id,
        { value, confirmed: true },
      ]),
    ) as typeof DEFAULT_SETTINGS.hardwareValues
    expect(await marked({ ...DEFAULT_SETTINGS, hardwareValues })).toEqual(Array(10).fill(false))
  })

  it('says not to drill on every page of a cabinet with an error', async () => {
    const pages = await read(project({ settings: { ...DEFAULT_SETTINGS, doorGap: 5 } }))
    const warned = pages.filter((page) => /ERROR: .*Do not drill/.test(content(page)))
    expect(warned.map((page) => page.texts[0]!.text)).toEqual([
      'Project 1: overview',
      'Cabinet 1: Base 800',
      'Base 800: Side (left)',
      'Base 800: Side (right)',
      'Base 800: Bottom',
      'Base 800: Top rail (front)',
      'Base 800: Top rail (rear)',
      'Base 800: Door (left)',
      'Base 800: Door (right)',
    ])
    expect(content(pages[1]!)).toContain('ERROR: This list is incomplete.')
  })

  it('prints the warnings of the design checks on the page of the cabinet', async () => {
    const pages = await read(project({ cabinets: [{ ...twoDoors, width: 1000 }] }))
    expect(content(pages[2]!)).toMatch(/WARNING: Adjustable shelf spans 962 mm/)
  })
})

describe('page layout', () => {
  const wide = 'Ш'.repeat(200)
  const cases: [string, Project][] = [
    ...TEMPLATE_IDS.map((template): [string, Project] => [
      template,
      project({ cabinets: [{ id: 'a', template, x: 0, ...TEMPLATES[template].defaults }] }),
    ]),
    [
      'long names and small obstacles',
      project({
        name: wide,
        cabinets: [
          { ...twoDoors, name: wide },
          { ...oneDoor, name: 'Долен шкаф '.repeat(20) },
          { ...oneDoor, id: 'c', x: 1300, width: 200 },
          { ...twoDoors, id: 'd', x: 1500, width: 2400, height: 200 },
        ],
        obstacles: [
          { id: 'o1', name: wide, x: 900, heightAboveFloor: 0, width: 50, height: 900 },
          { id: 'o2', name: 'Socket', x: 1500, heightAboveFloor: 1100, width: 80, height: 80 },
          { id: 'o3', name: 'Socket', x: 1600, heightAboveFloor: 1100, width: 80, height: 80 },
        ],
      }),
    ],
    [
      'a full wall',
      project({
        wall: { width: 20000, height: 2600 },
        cabinets: Array.from({ length: 100 }, (_, index) => ({
          ...oneDoor,
          id: String(index),
          x: index * 200,
          width: 200,
        })),
      }),
    ],
  ]

  it.each(cases)('has no overlapping texts and stays on the sheet: %s', (_, p) => {
    const steps = projectPageSteps(p)
    const pages = [steps[0]!, ...steps.filter((_, index) => index > 0 && index < 40)]
      .flatMap((step) => step())
      .map((page) => page.drawing)
    for (const drawing of pages) {
      const labels = textsOf(drawing).map((t) => ({ text: t.text, box: textBox(t) }))
      const overlaps = labels.flatMap((a, index) =>
        labels
          .slice(index + 1)
          .filter((b) => boxesOverlap(a.box, b.box))
          .map((b) => `${a.text} / ${b.text}`),
      )
      expect(overlaps).toEqual([])
      const { left, top, right, bottom } = boundingBox(drawing.shapes)
      expect(left).toBeGreaterThanOrEqual(5)
      expect(top).toBeGreaterThanOrEqual(5)
      expect(right).toBeLessThanOrEqual(292)
      expect(bottom).toBeLessThanOrEqual(200.001)
    }
  })

  it('numbers every cabinet in the elevation, however narrow', () => {
    const [, full] = cases.at(-1)!
    const first = projectPageSteps(full)[0]!()[0]!.drawing
    const texts = textsOf(first).map((t) => t.text)
    for (let number = 1; number <= 100; number++) expect(texts).toContain(String(number))
  })

  it('never estimates a text to be narrower than it is in the PDF or in Arial', () => {
    // Liberation Sans has the widths of Arial, which the on-screen drawings use.
    for (const bold of [false, true]) {
      const font = fontkit.create(bold ? fonts.bold : fonts.regular)
      const tooWide = font.characterSet
        .map((code) => String.fromCodePoint(code))
        .filter((character) => {
          const width = font.glyphForCodePoint(character.codePointAt(0)!).advanceWidth
          return width / font.unitsPerEm > textWidth(character, 1, bold)
        })
      expect(tooWide).toEqual([])
    }
  })
})
