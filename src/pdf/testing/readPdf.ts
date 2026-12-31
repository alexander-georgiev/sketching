import {
  decodePDFRawStream,
  PDFArray,
  PDFDict,
  PDFDocument,
  PDFName,
  PDFRawStream,
  type PDFPage,
} from 'pdf-lib'

// Reads back what a PDF from writePdf shows, as a PDF viewer would work it out.

type Matrix = [number, number, number, number, number, number]
type Point = { x: number; y: number }

export interface PdfText {
  text: string
  /** Where the text starts, in mm from the paper's top left corner. */
  start: Point
  /** The directions of reading and of the letters' tops on the paper, where y points down. */
  reads: Point
  up: Point
  size: number
}

export interface PdfPageContent {
  width: number
  height: number
  texts: PdfText[]
  /** Where every line, rectangle and circle starts, in mm from the top left corner. */
  pathStarts: Point[]
}

const MM = 25.4 / 72

function multiply(a: Matrix, b: Matrix): Matrix {
  return [
    a[0] * b[0] + a[1] * b[2],
    a[0] * b[1] + a[1] * b[3],
    a[2] * b[0] + a[3] * b[2],
    a[2] * b[1] + a[3] * b[3],
    a[4] * b[0] + a[5] * b[2] + b[4],
    a[4] * b[1] + a[5] * b[3] + b[5],
  ]
}

const decode = (stream: PDFRawStream) =>
  new TextDecoder('latin1').decode(decodePDFRawStream(stream).decode())

/** For each font of the page, the characters that its glyph numbers stand for. */
function readFonts(page: PDFPage): Map<string, Map<string, string>> {
  const fonts = page.node.Resources()!.lookup(PDFName.of('Font'), PDFDict)
  return new Map(
    fonts.keys().map((key) => {
      const cmap = decode(
        fonts.lookup(key, PDFDict).lookup(PDFName.of('ToUnicode')) as PDFRawStream,
      )
      const characters = [...cmap.matchAll(/<([0-9A-F]{4})> <([0-9A-F]+)>/gi)].map(
        ([, glyph, codes]) => {
          const units = codes!.match(/.{4}/g)!.map((code) => parseInt(code, 16))
          return [glyph!.toUpperCase(), String.fromCharCode(...units)] as const
        },
      )
      return [key.asString(), new Map(characters)]
    }),
  )
}

function readPage(page: PDFPage): PdfPageContent {
  const contents = page.node.Contents()!
  const streams =
    contents instanceof PDFArray
      ? contents.asArray().map((ref) => page.doc.context.lookup(ref) as PDFRawStream)
      : [contents as unknown as PDFRawStream]
  const fonts = readFonts(page)

  const height = page.getHeight()
  const onPaper = (m: Matrix): Point => ({ x: m[4] * MM, y: (height - m[5]) * MM })
  const result: PdfPageContent = {
    width: page.getWidth() * MM,
    height: height * MM,
    texts: [],
    pathStarts: [],
  }

  let ctm: Matrix = [1, 0, 0, 1, 0, 0]
  let textMatrix = ctm
  let font = ''
  let size = 0
  let operands: string[] = []
  const saved: Matrix[] = []
  for (const token of streams.map(decode).join('\n').split(/\s+/)) {
    const numbers = operands.map(Number)
    switch (token) {
      case 'q':
        saved.push(ctm)
        break
      case 'Q':
        ctm = saved.pop()!
        break
      case 'cm':
        ctm = multiply(numbers as Matrix, ctm)
        break
      case 'Tm':
        textMatrix = numbers as Matrix
        break
      case 'Tf':
        font = operands[0]!
        size = numbers[1]!
        break
      case 'm':
      case 're':
        result.pathStarts.push(onPaper(multiply([1, 0, 0, 1, numbers[0]!, numbers[1]!], ctm)))
        break
      case 'Tj': {
        const m = multiply(textMatrix, ctm)
        const scale = Math.hypot(m[0], m[1])
        const glyphs = operands[0]!.slice(1, -1).match(/.{4}/g) ?? []
        result.texts.push({
          text: glyphs.map((glyph) => fonts.get(font)!.get(glyph.toUpperCase())).join(''),
          start: onPaper(m),
          reads: { x: m[0] / scale, y: -m[1] / scale },
          up: { x: m[2] / scale, y: -m[3] / scale },
          size: size * scale * MM,
        })
        break
      }
    }
    if (/^[A-Za-z]+\*?$/.test(token)) operands = []
    else operands.push(token)
  }
  return result
}

export async function readPdf(bytes: Uint8Array): Promise<PdfPageContent[]> {
  return (await PDFDocument.load(bytes)).getPages().map(readPage)
}
