import type { PanelSurface } from './types'

// A 2D drawing on a sheet, in mm on paper, independent of what displays it.
// x runs right and y runs down from the sheet's top left corner.

export interface LineShape {
  type: 'line'
  x1: number
  y1: number
  x2: number
  y2: number
  strokeWidth: number
  color: string
}

export interface RectShape {
  type: 'rect'
  x: number
  y: number
  width: number
  height: number
  strokeWidth: number
  color: string
  fill: string
}

export interface CircleShape {
  type: 'circle'
  x: number
  y: number
  radius: number
  strokeWidth: number
  color: string
  fill: string
}

/**
 * One line of sans-serif text. The point is on the baseline, at the start, middle or end of the
 * text. Vertical text is turned 90° anticlockwise around it, so it reads upwards.
 */
export interface TextShape {
  type: 'text'
  x: number
  y: number
  text: string
  /** The font size. */
  size: number
  anchor: 'start' | 'middle' | 'end'
  vertical: boolean
  bold: boolean
  color: string
}

export type Primitive = LineShape | RectShape | CircleShape | TextShape

/** A measurement on a panel, already laid out as lines and a label. */
export interface DimensionShape {
  type: 'dimension'
  /** The surface shown in the view that the dimension belongs to. */
  view: PanelSurface
  /** The surface it is measured from. */
  from: PanelSurface
  /** The distance on the real panel. */
  value: number
  lines: LineShape[]
  label: TextShape
}

export type Shape = Primitive | DimensionShape

export interface Drawing {
  width: number
  height: number
  shapes: Shape[]
}

export interface Box {
  left: number
  top: number
  right: number
  bottom: number
}

/** The drawing as lines, rectangles, circles and texts only, which is all a renderer needs. */
export function primitives(shapes: Shape[]): Primitive[] {
  return shapes.flatMap((s) => (s.type === 'dimension' ? [...s.lines, s.label] : [s]))
}

/** Characters by how wide they are at most in Arial and Liberation Sans, for a font size of 1. */
const CHARACTER_WIDTHS: [width: number, characters: string][] = [
  [0.34, " !'(),-./:;I[\\]`fijlt|¡¦¨²³´·¸¹ÌÍÎÏìíîïІЇіїј‘’"],
  [0.45, '*r{}ª°ºгѓґ'],
  [0.56, '"#$0123456789J_aceksvxyz¢£¤¥§«¯±¶»àáâãäåçèéêë÷ýÿЈаезкстухэѐёєѕќўҐ–“”„€'],
  [0.62, '+<=>?FLTZ^bdghnopqu~¬µ¿×ßðñòóôõöøùúûüþЃЌГКТбвийнопрцчьяђћѝџ'],
  [0.67, 'EPSVXYÈÉÊËÝÞЀЁЅЎЕЗРУХдл'],
  [0.73, '&ABCDHKNRUÀÁÂÃÄÅÇÐÑÙÚÛÜЄЍЏАБВДИЙЛНПСЧЬЭЯжъ'],
  [0.79, 'GOQw©®ÒÓÔÕÖØОЦм'],
  [0.86, 'M¼½¾МФшщыю'],
  [0.95, '%WmæЂЋЖЪфњ'],
  [1.01, 'ÆШЫљ—…'],
  [1.15, '@ЉЊЩЮ№'],
]
const OTHER_CHARACTER_WIDTH = 1.4
const widthOfCharacter = new Map(
  CHARACTER_WIDTHS.flatMap(([width, characters]) =>
    [...characters].map((character) => [character, width] as const),
  ),
)

/**
 * An upper estimate for common sans-serif fonts, so that every renderer gets the same layout. Bold
 * text allows for capitals.
 */
export function textWidth(text: string, size: number, bold = false): number {
  let widest = 0
  for (const character of text) {
    widest += widthOfCharacter.get(character) ?? OTHER_CHARACTER_WIDTH
  }
  return size * Math.max(widest, text.length * (bold ? 0.76 : 0.6))
}

/** The longest start of the text that fits. */
function startThatFits(text: string, width: number, size: number, bold: boolean): string {
  let start = ''
  for (const character of text) {
    if (textWidth(start + character, size, bold) > width) break
    start += character
  }
  return start
}

/** The text itself if it fits, or else as much of it as fits with an ellipsis. */
export function shortenText(text: string, width: number, size: number, bold = false): string {
  if (textWidth(text, size, bold) <= width) return text
  return `${startThatFits(text, width - textWidth('…', size, bold), size, bold).trimEnd()}…`
}

export function textBox({ x, y, text, size, anchor, vertical, bold }: TextShape): Box {
  const width = textWidth(text, size, bold)
  const before = { start: 0, middle: width / 2, end: width }[anchor]
  const ascent = size * 0.75
  const descent = size * 0.2
  return vertical
    ? { left: x - ascent, right: x + descent, top: y - width + before, bottom: y + before }
    : { left: x - before, right: x - before + width, top: y - ascent, bottom: y + descent }
}

function primitiveBox(shape: Primitive): Box {
  switch (shape.type) {
    case 'line':
      return {
        left: Math.min(shape.x1, shape.x2),
        right: Math.max(shape.x1, shape.x2),
        top: Math.min(shape.y1, shape.y2),
        bottom: Math.max(shape.y1, shape.y2),
      }
    case 'rect':
      return {
        left: shape.x,
        right: shape.x + shape.width,
        top: shape.y,
        bottom: shape.y + shape.height,
      }
    case 'circle':
      return {
        left: shape.x - shape.radius,
        right: shape.x + shape.radius,
        top: shape.y - shape.radius,
        bottom: shape.y + shape.radius,
      }
    case 'text':
      return textBox(shape)
  }
}

export function boundingBox(shapes: Shape[]): Box {
  const boxes = primitives(shapes).map(primitiveBox)
  return {
    left: Math.min(...boxes.map((b) => b.left)),
    top: Math.min(...boxes.map((b) => b.top)),
    right: Math.max(...boxes.map((b) => b.right)),
    bottom: Math.max(...boxes.map((b) => b.bottom)),
  }
}

export function boxesOverlap(a: Box, b: Box): boolean {
  return a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom
}

export function moveShapes<S extends Shape>(shapes: S[], dx: number, dy: number): S[] {
  const move = (shape: Shape): Shape => {
    switch (shape.type) {
      case 'line':
        return {
          ...shape,
          x1: shape.x1 + dx,
          x2: shape.x2 + dx,
          y1: shape.y1 + dy,
          y2: shape.y2 + dy,
        }
      case 'dimension':
        return {
          ...shape,
          lines: moveShapes(shape.lines, dx, dy),
          label: { ...shape.label, x: shape.label.x + dx, y: shape.label.y + dy },
        }
      default:
        return { ...shape, x: shape.x + dx, y: shape.y + dy }
    }
  }
  return shapes.map((shape) => move(shape) as S)
}

/** Splits text into lines of at most the given width. A word that is longer is broken. */
export function wrapText(text: string, width: number, size: number, bold = false): string[] {
  const lines: string[] = []
  const queue = text.split(' ').reverse()
  while (queue.length) {
    let word = queue.pop()!
    if (textWidth(word, size, bold) > width) {
      const start = startThatFits(word, width, size, bold) || [...word][0]!
      if (start !== word) queue.push(word.slice(start.length))
      word = start
    }
    const longer = lines.length ? `${lines.at(-1)} ${word}` : word
    if (lines.length && textWidth(longer, size, bold) <= width) lines[lines.length - 1] = longer
    else lines.push(word)
  }
  return lines
}

/**
 * Moves labels as little as possible so that their centres are at least `pitch` apart. The wanted
 * positions have to be in ascending order.
 */
export function spreadLabels(wanted: number[], pitch: number): number[] {
  // Labels that would collide form a block, which is centred on what its labels want.
  const blocks: { sum: number; count: number }[] = []
  const start = (block: { sum: number; count: number }) => block.sum / block.count
  wanted.forEach((position, index) => {
    let block = { sum: position - index * pitch, count: 1 }
    while (blocks.length && start(blocks.at(-1)!) > start(block)) {
      const previous = blocks.pop()!
      block = { sum: previous.sum + block.sum, count: previous.count + block.count }
    }
    blocks.push(block)
  })
  return blocks
    .flatMap((block) => Array<number>(block.count).fill(start(block)))
    .map((offset, index) => offset + index * pitch)
}
