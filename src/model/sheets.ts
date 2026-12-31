import {
  boundingBox,
  boxesOverlap,
  moveShapes,
  shortenText,
  textWidth,
  wrapText,
  type Box,
  type Drawing,
  type Shape,
  type TextShape,
} from './drawing'
import {
  INK,
  line,
  LINE_HEIGHT,
  MARGIN,
  SHEET,
  text,
  TEXT_SIZE,
  THIN,
  TITLE_SIZE,
  warningBox,
  WARNING,
} from './panelDrawing'

// What the PDF's overview and cabinet pages are put together from.

export const PAGE_WIDTH = SHEET.width - 2 * MARGIN
const PAGE_BOTTOM = SHEET.height - MARGIN
const CELL_PADDING = 4
const FOOTER_SIZE = 2.8
const FOOTER_BASELINE = SHEET.height - 5

export interface Column {
  label: string
  width: number
  anchor?: 'start' | 'end'
  /** A longer text is shortened. Two if left out. */
  maxLines?: number
}

export interface Cell {
  text: string
  bold?: boolean
  warning?: boolean
}

/** Splits text into at most the given number of lines, and shortens it if that is not enough. */
export function wrapUpTo(
  maxLines: number,
  content: string,
  width: number,
  size: number,
  bold = false,
): string[] {
  const lines = wrapText(content, width, size, bold)
  if (lines.length <= maxLines) return lines
  const rest = lines.slice(maxLines - 1).join(' ')
  return [...lines.slice(0, maxLines - 1), shortenText(rest, width, size, bold)]
}

/** A table row with its top left corner at the origin. */
function tableRow(columns: Column[], cells: Cell[]): { shapes: Shape[]; height: number } {
  let left = 0
  let lineCount = 1
  const shapes: Shape[] = columns.flatMap(({ width, anchor = 'start', maxLines = 2 }, index) => {
    const { text: content, bold = false, warning = false } = cells[index]!
    const lines = wrapUpTo(maxLines, content, width - CELL_PADDING, TEXT_SIZE, bold)
    lineCount = Math.max(lineCount, lines.length)
    const x = anchor === 'start' ? left : left + width - CELL_PADDING
    left += width
    return lines.map((part, row) =>
      text(x, 3.6 + row * LINE_HEIGHT, part, { anchor, bold, color: warning ? WARNING : INK }),
    )
  })
  return { shapes, height: lineCount * LINE_HEIGHT + 0.6 }
}

/** Fills sheets from the top down, and starts another when something does not fit. */
export class Sheets {
  private readonly pages: Shape[][] = []
  private y = 0
  private readonly title: string

  constructor(title: string) {
    this.title = title
    this.startPage()
  }

  private startPage() {
    const suffix = this.pages.length ? ' (continued)' : ''
    const width = PAGE_WIDTH - textWidth(suffix, TITLE_SIZE, true)
    const title = shortenText(this.title, width, TITLE_SIZE, true) + suffix
    this.pages.push([text(MARGIN, MARGIN + 4, title, { size: TITLE_SIZE, bold: true })])
    this.y = MARGIN + 7.5
  }

  /** The height that is left on the page. */
  get room(): number {
    return PAGE_BOTTOM - this.y
  }

  addSpace(height: number) {
    this.y += height
  }

  /** Adds shapes whose top left corner is at the origin. */
  add(shapes: Shape[], height: number) {
    if (height > this.room) this.startPage()
    this.pages.at(-1)!.push(...moveShapes(shapes, MARGIN, this.y))
    this.y += height
  }

  addText(content: string, style: Partial<TextShape> = {}) {
    for (const part of wrapText(content, PAGE_WIDTH, TEXT_SIZE, style.bold)) {
      this.add([text(0, 3.6, part, style)], LINE_HEIGHT)
    }
  }

  addWarning(warning: string) {
    const { shapes, next } = warningBox(warning, 0)
    this.add(moveShapes(shapes, -MARGIN, 0), next - 1.5)
  }

  /** The table's heading and column labels are repeated on every page that it continues on. */
  addTable(heading: string, columns: Column[], rows: Cell[][]) {
    const labels = tableRow(
      columns,
      columns.map(({ label }) => ({ text: label, bold: true })),
    )
    const width = columns.reduce((sum, column) => sum + column.width, 0)
    const addLabels = (continued: boolean) => {
      this.add([text(0, 4, heading + (continued ? ' (continued)' : ''), { size: 4, bold: true })], 6)
      this.add(labels.shapes, labels.height)
    }
    rows.forEach((cells, index) => {
      const { shapes, height } = tableRow(columns, cells)
      if (index === 0) {
        if (6 + labels.height + height > this.room) this.startPage()
        addLabels(false)
      } else if (height > this.room) {
        this.startPage()
        addLabels(true)
      }
      this.add([line(0, 0, width - CELL_PADDING, 0, THIN), ...shapes], height)
    })
  }

  drawings(): Drawing[] {
    return this.pages.map((shapes) => ({ ...SHEET, shapes }))
  }
}

/** Adds the line below the margin that tells the sheets apart once they are printed. */
export function withFooter(
  drawing: Drawing,
  left: string,
  page: { number: number; count: number },
): Drawing {
  const right = `Page ${page.number} of ${page.count}`
  const width = PAGE_WIDTH - textWidth(right, FOOTER_SIZE) - 5
  const style = { size: FOOTER_SIZE }
  return {
    ...drawing,
    shapes: [
      ...drawing.shapes,
      text(MARGIN, FOOTER_BASELINE, shortenText(left, width, FOOTER_SIZE), style),
      text(SHEET.width - MARGIN, FOOTER_BASELINE, right, { ...style, anchor: 'end' }),
    ],
  }
}

/** One way to write a label: lines of text around a common centre. */
export interface LabelStyle {
  lines: { text: string; size: number; bold?: boolean }[]
  vertical?: boolean
}

function labelShapes({ lines, vertical = false }: LabelStyle, x: number, y: number): TextShape[] {
  const height = lines.reduce((sum, { size }) => sum + size * 1.25, 0)
  let across = -height / 2
  return lines.map(({ text: content, size, bold = false }) => {
    const baseline = across + size * 0.97
    across += size * 1.25
    return text(vertical ? x + baseline : x, vertical ? y : y + baseline, content, {
      size,
      bold,
      vertical,
      anchor: 'middle',
    })
  })
}

const LABEL_POSITIONS = [0.5, 0.35, 0.65, 0.2, 0.8, 0.1, 0.9]
const LABEL_CLEARANCE = 0.25

/**
 * Writes a label in one of the areas, clear of everything in `taken`. The styles are tried in order,
 * each as near to an area's centre as possible. Returns undefined when none of them fits.
 */
export function placeLabel(
  styles: LabelStyle[],
  areas: Box[],
  taken: Box[],
): TextShape[] | undefined {
  const points = LABEL_POSITIONS.flatMap((x) => LABEL_POSITIONS.map((y) => ({ x, y }))).sort(
    (a, b) => Math.hypot(a.x - 0.5, a.y - 0.5) - Math.hypot(b.x - 0.5, b.y - 0.5),
  )
  for (const style of styles) {
    for (const area of areas) {
      for (const point of points) {
        const label = labelShapes(
          style,
          area.left + (area.right - area.left) * point.x,
          area.top + (area.bottom - area.top) * point.y,
        )
        const box = boundingBox(label)
        const fits =
          box.left >= area.left + LABEL_CLEARANCE &&
          box.right <= area.right - LABEL_CLEARANCE &&
          box.top >= area.top + LABEL_CLEARANCE &&
          box.bottom <= area.bottom - LABEL_CLEARANCE
        if (fits && !taken.some((other) => boxesOverlap(box, other))) return label
      }
    }
  }
  return undefined
}
