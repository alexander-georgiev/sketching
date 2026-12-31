import fontkit from '@pdf-lib/fontkit'
import {
  appendBezierCurve,
  beginText,
  closePath,
  concatTransformationMatrix,
  endText,
  fillAndStroke,
  lineTo,
  moveTo,
  PDFDocument,
  PrintScaling,
  rectangle,
  setFillingRgbColor,
  setFontAndSize,
  setLineWidth,
  setStrokingRgbColor,
  setTextMatrix,
  showText,
  stroke,
  type PDFFont,
  type PDFName,
  type PDFOperator,
} from 'pdf-lib'
import { primitives, type Drawing, type Primitive } from '../model/drawing'

export interface FontFiles {
  regular: ArrayBuffer | Uint8Array
  bold: ArrayBuffer | Uint8Array
}

const POINTS_PER_MM = 72 / 25.4
/** How far a Bézier curve's control points are along the tangents to make a quarter circle. */
const QUARTER_CIRCLE = 0.5523

interface Typeface {
  font: PDFFont
  characters: Set<number>
}

type Typefaces = Record<'regular' | 'bold', Typeface>

/** The text with what cannot be printed replaced, so that no name can make the export fail. */
function printable(text: string, characters: Set<number>): string {
  return [...text.normalize('NFC')]
    .map((character) => {
      if (/[\p{Cc}\p{Zl}\p{Zp}]/u.test(character)) return ' '
      // Invisible marks, such as those that join emoji.
      if (/\p{Cf}|\p{Variation_Selector}/u.test(character)) return ''
      return characters.has(character.codePointAt(0)!) ? character : '?'
    })
    .join('')
}

function rgb(color: string): [number, number, number] {
  const channel = (index: number) => parseInt(color.slice(index, index + 2), 16) / 255
  return [channel(1), channel(3), channel(5)]
}

/** Fills or outlines the path before it. */
function paint(shape: { fill: string }): PDFOperator {
  return shape.fill === 'none' ? stroke() : fillAndStroke()
}

function penFor(shape: { strokeWidth: number; color: string; fill?: string }): PDFOperator[] {
  return [
    setLineWidth(shape.strokeWidth),
    setStrokingRgbColor(...rgb(shape.color)),
    ...(shape.fill && shape.fill !== 'none' ? [setFillingRgbColor(...rgb(shape.fill))] : []),
  ]
}

function circlePath(x: number, y: number, r: number): PDFOperator[] {
  const c = r * QUARTER_CIRCLE
  return [
    moveTo(x + r, y),
    appendBezierCurve(x + r, y + c, x + c, y + r, x, y + r),
    appendBezierCurve(x - c, y + r, x - r, y + c, x - r, y),
    appendBezierCurve(x - r, y - c, x - c, y - r, x, y - r),
    appendBezierCurve(x + c, y - r, x + r, y - c, x + r, y),
    closePath(),
  ]
}

function operatorsFor(
  shape: Primitive,
  typefaces: Typefaces,
  fontKeys: Record<'regular' | 'bold', PDFName>,
): PDFOperator[] {
  switch (shape.type) {
    case 'line':
      return [...penFor(shape), moveTo(shape.x1, shape.y1), lineTo(shape.x2, shape.y2), stroke()]
    case 'rect':
      return [
        ...penFor(shape),
        rectangle(shape.x, shape.y, shape.width, shape.height),
        paint(shape),
      ]
    case 'circle':
      return [...penFor(shape), ...circlePath(shape.x, shape.y, shape.radius), paint(shape)]
    case 'text': {
      const { x, y, size, anchor, vertical, bold, color } = shape
      const weight = bold ? 'bold' : 'regular'
      const { font, characters } = typefaces[weight]
      const text = printable(shape.text, characters)
      const before = font.widthOfTextAtSize(text, size) * { start: 0, middle: 0.5, end: 1 }[anchor]
      return [
        beginText(),
        setFillingRgbColor(...rgb(color)),
        setFontAndSize(fontKeys[weight], size),
        // The page's y axis points down, so the letters are flipped back upright. Vertical text
        // reads up the page.
        vertical
          ? setTextMatrix(0, -1, -1, 0, x, y + before)
          : setTextMatrix(1, 0, 0, -1, x - before, y),
        showText(font.encodeText(text)),
        endText(),
      ]
    }
  }
}

function addPage(doc: PDFDocument, drawing: Drawing, typefaces: Typefaces) {
  const page = doc.addPage([drawing.width * POINTS_PER_MM, drawing.height * POINTS_PER_MM])
  const { regular, bold } = typefaces
  const fontKeys = {
    regular: page.node.newFontDictionary(regular.font.name, regular.font.ref),
    bold: page.node.newFontDictionary(bold.font.name, bold.font.ref),
  }
  page.pushOperators(
    // From here on, coordinates are those of the drawing: in mm, with y down from the top.
    concatTransformationMatrix(POINTS_PER_MM, 0, 0, -POINTS_PER_MM, 0, page.getHeight()),
    ...primitives(drawing.shapes).flatMap((shape) => operatorsFor(shape, typefaces, fontKeys)),
  )
}

/** Writes the drawings as a PDF, one to a page at their real size. */
export async function writePdf(
  drawings: Drawing[],
  title: string,
  files: FontFiles,
  afterPage: () => Promise<void> = async () => {},
): Promise<Uint8Array<ArrayBuffer>> {
  const doc = await PDFDocument.create()
  doc.registerFontkit(fontkit)
  doc.setTitle(title)
  doc.setCreator('Cabinet Planner')
  doc.catalog.getOrCreateViewerPreferences().setPrintScaling(PrintScaling.None)

  const embed = async (file: ArrayBuffer | Uint8Array): Promise<Typeface> => {
    const font = await doc.embedFont(file, { subset: true, features: { liga: false } })
    return { font, characters: new Set(font.getCharacterSet()) }
  }
  const typefaces = { regular: await embed(files.regular), bold: await embed(files.bold) }

  for (const drawing of drawings) {
    addPage(doc, drawing, typefaces)
    await afterPage()
  }
  return (await doc.save()) as Uint8Array<ArrayBuffer>
}
