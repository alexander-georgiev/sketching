import { cutSize, materialLabel } from './cutList'
import {
  boundingBox,
  boxesOverlap,
  moveShapes,
  primitives,
  shortenText,
  spreadLabels,
  textBox,
  textWidth,
  wrapText,
  type Box,
  type CircleShape,
  type DimensionShape,
  type Drawing,
  type LineShape,
  type RectShape,
  type Shape,
  type TextShape,
} from './drawing'
import {
  formatMm,
  isFace,
  isThrough,
  oppositeSurface,
  outwardSign,
  panelDatums,
  surfaceAxis,
} from './geometry'
import { HARDWARE_VALUES, unconfirmedValues } from './hardware'
import type {
  Axis,
  HardwareValueId,
  Hole,
  HolePurpose,
  Panel,
  PanelPoint,
  PanelProblem,
  PanelSurface,
  Settings,
  Severity,
  Vec3,
} from './types'

/** A4 landscape. */
export const SHEET = { width: 297, height: 210 }
export const MARGIN = 10

export const TEXT_SIZE = 3.2
export const TITLE_SIZE = 5
export const LINE_HEIGHT = 4.6
/** Smallest distance between the centres of neighbouring labels. */
const LABEL_PITCH = 3.8
/** How far the 0 of a row of labels may be moved past the corner, where it would meet the other row. */
const ZERO_REACH = 3
const VIEW_GAP = 5
const LEGEND_COLUMNS = 4

/** The largest of these at which everything fits is used. */
export const SCALES = [1, 1.5, 2, 2.5, 3, 4, 5, 6, 7.5, 10, 12.5, 15, 20, 25, 30, 40]

export const INK = '#1c1917'
const PALE = '#a8a29e'
export const WARNING = '#b91c1c'
export const WHITE = '#ffffff'

export const THIN = 0.15
export const OUTLINE = 0.3
export const DATUM = 0.9

export const PURPOSES: Record<HolePurpose, string> = {
  cam: 'Minifix cam',
  bolt: 'Minifix bolt',
  dowel: 'Dowel',
  'shelf-pin': 'Shelf pin',
  'hinge-cup': 'Hinge cup',
  'cup-screw': 'Hinge cup screw',
  'plate-screw': 'Mounting plate screw',
  handle: 'Handle',
  'handle-clearance': 'Clearance for a handle screw head',
  'runner-screw': 'Runner screw',
  'front-screw': 'Screw from the drawer box',
  'front-screw-clearance': 'Clearance for a drawer front screw',
}

const FACE_NAMES: Record<PanelSurface, string> = {
  left: 'Left face',
  right: 'Right face',
  bottom: 'Underside',
  top: 'Top face',
  rear: 'Rear face',
  front: 'Front face',
}

export function surfaceName(panel: Panel, surface: PanelSurface): string {
  if (isFace(panel, surface)) {
    if (panel.kind !== 'side' && !panel.outerFace) return FACE_NAMES[surface]
    const outer = panel.outerFace ?? (panel.position.x === 0 ? 'left' : 'right')
    return surface === outer ? 'Outer face' : 'Inner face'
  }
  const name = surface[0]!.toUpperCase() + surface.slice(1)
  return `${name} ${surfaceAxis(surface) === panel.lengthAxis ? 'end' : 'edge'}`
}

/** Holes that are drilled the same way share a letter. */
interface HoleGroup {
  letter: string
  holes: Hole[]
}

function groupHoles(panel: Panel): HoleGroup[] {
  const groups = new Map<string, HoleGroup>()
  for (const hole of panel.holes) {
    const { purpose, diameter, depth, dependsOn, surface, position } = hole
    const inEdge = !isFace(panel, surface) && formatMm(position.thickness)
    const key = JSON.stringify([purpose, diameter, depth, dependsOn, inEdge])
    const group = groups.get(key)
    if (group) group.holes.push(hole)
    else groups.set(key, { letter: letterFor(groups.size), holes: [hole] })
  }
  return [...groups.values()]
}

/** A to Z, then A2 to Z2 and so on. */
export function letterFor(index: number): string {
  const round = Math.floor(index / 26)
  return String.fromCharCode(65 + (index % 26)) + (round ? round + 1 : '')
}

export const line = (
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  strokeWidth: number,
  color = INK,
): LineShape => ({ type: 'line', x1, y1, x2, y2, strokeWidth, color })

export const rect = (
  x: number,
  y: number,
  width: number,
  height: number,
  { color = INK, fill = WHITE } = {},
): RectShape => ({ type: 'rect', x, y, width, height, strokeWidth: OUTLINE, color, fill })

export const text = (x: number, y: number, content: string, style: Partial<TextShape> = {}): TextShape => ({
  type: 'text',
  x,
  y,
  text: content,
  size: TEXT_SIZE,
  anchor: 'start',
  vertical: false,
  bold: false,
  color: INK,
  ...style,
})

/** Text whose letters are centred on the point, across its reading direction. */
export function centredText(x: number, y: number, content: string, style: Partial<TextShape> = {}) {
  const shift = (style.size ?? TEXT_SIZE) * 0.35
  return style.vertical
    ? text(x + shift, y, content, style)
    : text(x, y + shift, content, style)
}

const holeCircle = (x: number, y: number, hole: Hole, scale: number): CircleShape => ({
  type: 'circle',
  x,
  y,
  radius: Math.max(hole.diameter / 2 / scale, 0.5),
  strokeWidth: 0.25,
  color: INK,
  fill: WHITE,
})

interface Tick {
  value: number
  /** Where the value lies on the sheet, along the row of labels. */
  at: number
  /** Where its line starts, across the row. */
  start: number
}

/**
 * Running dimensions: a row of labels beside the panel, each the distance from the same datum. A
 * line leads from each label to the hole furthest from it. The row runs along the sheet's `along`
 * axis, on the side of `edge` that `outward` points to.
 */
function runningDimensions(
  ticks: Tick[],
  along: 'x' | 'y',
  edge: number,
  outward: 1 | -1,
  surfaces: Pick<DimensionShape, 'view' | 'from'>,
): DimensionShape[] {
  const straight = edge + outward * 2
  const bend = edge + outward * 5
  const labelStart = edge + outward * 5.8

  const furthest = new Map<string, Tick>()
  for (const tick of ticks) {
    const known = furthest.get(formatMm(tick.value))
    if (!known || (known.start - tick.start) * outward > 0) {
      furthest.set(formatMm(tick.value), tick)
    }
  }
  const sorted = [...furthest.values()].sort((a, b) => a.at - b.at)
  const labels = spreadLabels(
    sorted.map((tick) => tick.at),
    LABEL_PITCH,
  )
  // The other labels make room for the 0, which is at one end of the row.
  if (sorted[0]!.value === 0) {
    let lowest = sorted[0]!.at - ZERO_REACH
    for (let i = 0; i < labels.length; i++, lowest += LABEL_PITCH) {
      labels[i] = Math.max(labels[i]!, lowest)
    }
  } else {
    let highest = sorted.at(-1)!.at + ZERO_REACH
    for (let i = labels.length - 1; i >= 0; i--, highest -= LABEL_PITCH) {
      labels[i] = Math.min(labels[i]!, highest)
    }
  }

  return sorted.map(({ value, at, start }, index) => {
    const labelAt = labels[index]!
    const segment = (a1: number, c1: number, a2: number, c2: number) =>
      along === 'x' ? line(a1, c1, a2, c2, THIN, PALE) : line(c1, a1, c2, a2, THIN, PALE)
    const content = formatMm(value)
    return {
      type: 'dimension',
      ...surfaces,
      value,
      lines: [segment(at, start, at, straight), segment(at, straight, labelAt, bend)],
      label:
        along === 'y'
          ? centredText(labelStart, labelAt, content, { anchor: outward > 0 ? 'start' : 'end' })
          : content.length > 1
            ? centredText(labelAt, labelStart, content, {
                vertical: true,
                anchor: outward > 0 ? 'end' : 'start',
              })
            : // Upright, because a single 9 on its side can be read as a 6.
              text(labelAt, labelStart + TEXT_SIZE * (outward > 0 ? 0.75 : -0.2), content, {
                anchor: 'middle',
              }),
    }
  })
}

/**
 * Places a letter inside each hole that is large enough, and diagonally next to the others: clear
 * of other holes, letters, numbers and lines, and nearer to its own hole than to one of another kind.
 */
function placeLetters(holes: { circle: CircleShape; letter: string }[], shapes: Shape[]) {
  const taken: Box[] = [
    ...holes.map(({ circle }) => boundingBox([circle])),
    ...primitives(shapes).flatMap((s) => (s.type === 'text' ? [textBox(s)] : [])),
  ]
  const lines = primitives(shapes).flatMap((s) => {
    // A letter is still easy to read on a pale line, and better there than far from its hole.
    if (s.type === 'line') return [{ box: boundingBox([s]), cost: s.color === PALE ? 1.5 : 5 }]
    if (s.type !== 'rect') return []
    const { x, y, width, height } = s
    const edges: Box[] = [
      { left: x, right: x + width, top: y, bottom: y },
      { left: x, right: x + width, top: y + height, bottom: y + height },
      { left: x, right: x, top: y, bottom: y + height },
      { left: x + width, right: x + width, top: y, bottom: y + height },
    ]
    return edges.map((box) => ({ box, cost: 5 }))
  })

  /** From the centre of the label to the hole's edge. */
  const distanceTo = (circle: CircleShape, { left, right, top, bottom }: Box) =>
    Math.hypot((left + right) / 2 - circle.x, (top + bottom) / 2 - circle.y) - circle.radius

  return holes.map(({ circle, letter }): TextShape => {
    const inside = centredText(circle.x, circle.y, letter, { anchor: 'middle', bold: true })
    const { left, right, top, bottom } = textBox(inside)
    const furthestCorner = Math.hypot(
      Math.max(circle.x - left, right - circle.x),
      Math.max(circle.y - top, bottom - circle.y),
    )
    if (furthestCorner < circle.radius) return inside

    const candidates = [0, 0.5, 1, 1.5, 2, 3, 4].flatMap((further) =>
      [
        [1, -1],
        [-1, -1],
        [1, 1],
        [-1, 1],
      ].map(([right, down]) => {
        const distance = circle.radius + further + 0.1
        const label = text(
          circle.x + right! * distance,
          circle.y + (down! > 0 ? distance + TEXT_SIZE * 0.75 : -distance - TEXT_SIZE * 0.2),
          letter,
          { anchor: right! > 0 ? 'start' : 'end', bold: true },
        )
        const box = textBox(label)
        const own = distanceTo(circle, box)
        const cost =
          further +
          20 * holes.filter((h) => h.letter !== letter && distanceTo(h.circle, box) <= own).length +
          100 * taken.filter((other) => boxesOverlap(box, other)).length +
          lines.reduce((sum, line) => sum + (boxesOverlap(box, line.box) ? line.cost : 0), 0)
        return { label, box, cost }
      }),
    )
    const best = candidates.reduce((a, b) => (b.cost < a.cost ? b : a))
    taken.push(best.box)
    return best.label
  })
}

/** How a panel lies on the sheet when one of its faces is looked at squarely. */
interface Projection {
  face: PanelSurface
  scale: number
  width: number
  height: number
  datums: Record<keyof PanelPoint, PanelSurface>
  lengthDatumAt: 'left' | 'right'
  x: (length: number) => number
  y: (width: number) => number
  /** The panel's edges on each side of the view. */
  edges: Record<'left' | 'right' | 'top' | 'bottom', PanelSurface>
}

function cross(a: Vec3, b: Vec3): Vec3 {
  return { x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x }
}

function outwardVector(surface: PanelSurface): Vec3 {
  return { x: 0, y: 0, z: 0, [surfaceAxis(surface)]: outwardSign(surface) }
}

/**
 * The length runs across the sheet and the width datum, usually the front edge, is at the bottom.
 * The view is never mirrored, so depending on the face the length datum is on the left or right.
 */
function project(panel: Panel, face: PanelSurface, scale: number): Projection {
  const datums = panelDatums(panel)
  const up = outwardVector(oppositeSurface(datums.width))
  const right = cross(up, outwardVector(face))
  const axis: Axis = panel.lengthAxis
  const lengthDatumAt = right[axis] === outwardSign(datums.length) ? 'right' : 'left'
  const width = panel.length / scale
  const height = panel.width / scale
  const farEnd = oppositeSurface(datums.length)
  return {
    face,
    scale,
    width,
    height,
    datums,
    lengthDatumAt,
    x: (length) => (lengthDatumAt === 'left' ? length / scale : width - length / scale),
    y: (across) => height - across / scale,
    edges: {
      left: lengthDatumAt === 'left' ? datums.length : farEnd,
      right: lengthDatumAt === 'left' ? farEnd : datums.length,
      bottom: datums.width,
      top: oppositeSurface(datums.width),
    },
  }
}

export function overallDimension(
  value: number,
  size: number,
  along: 'x' | 'y',
  edge: number,
  outward: 1 | -1,
  surfaces: Pick<DimensionShape, 'view' | 'from'>,
): DimensionShape {
  const at = edge + outward * 4
  const end = edge + outward * 5
  const place = (a1: number, c1: number, a2: number, c2: number, strokeWidth = THIN) =>
    along === 'x' ? line(a1, c1, a2, c2, strokeWidth) : line(c1, a1, c2, a2, strokeWidth)
  const tick = (a: number) => place(a - 0.8, at + 0.8, a + 0.8, at - 0.8, OUTLINE)
  const labelAt = at + outward * 2.6
  const style = { anchor: 'middle', bold: true } as const
  return {
    type: 'dimension',
    ...surfaces,
    value,
    lines: [
      place(0, edge + outward, 0, end),
      place(size, edge + outward, size, end),
      place(0, at, size, at),
      tick(0),
      tick(size),
    ],
    label:
      along === 'x'
        ? centredText(size / 2, labelAt, formatMm(value), style)
        : centredText(labelAt, size / 2, formatMm(value), { ...style, vertical: true }),
  }
}

/** One face, with the holes that open into it. Its top left corner is at the origin. */
function faceView(panel: Panel, view: Projection, letters: Map<Hole, string>): Shape[] {
  const { face, width, height, scale, datums, x, y, edges, lengthDatumAt } = view
  const holes = holesIn(panel, face)
  const datumX = x(0)
  const datumSide = lengthDatumAt === 'left' ? -1 : 1

  const outline: Shape[] = [
    rect(0, 0, width, height),
    line(0, height, width, height, DATUM),
    line(datumX, 0, datumX, height, DATUM),
  ]
  const circles = holes.map((hole) =>
    holeCircle(x(hole.position.length), y(hole.position.width), hole, scale),
  )
  const dimensions: Shape[] = [
    overallDimension(panel.length, width, 'x', 0, -1, { view: face, from: datums.length }),
    overallDimension(panel.width, height, 'y', width - datumX, datumSide === 1 ? -1 : 1, {
      view: face,
      from: datums.width,
    }),
  ]
  if (holes.length) {
    dimensions.push(
      ...runningDimensions(
        [
          { value: 0, at: datumX, start: height },
          ...holes.map(({ position }) => ({
            value: position.length,
            at: x(position.length),
            start: y(position.width),
          })),
        ],
        'x',
        height,
        1,
        { view: face, from: datums.length },
      ),
      ...runningDimensions(
        [
          { value: 0, at: height, start: datumX },
          ...holes.map(({ position }) => ({
            value: position.width,
            at: y(position.width),
            start: x(position.length),
          })),
        ],
        'y',
        datumX,
        datumSide,
        { view: face, from: datums.width },
      ),
    )
  }

  // The names go outside the dimensions, where no line crosses them.
  const outer = boundingBox([...outline, ...dimensions])
  const edgeName = (surface: PanelSurface) =>
    surfaceName(panel, surface) + (panel.bandedEdges.includes(surface) ? ' (banded)' : '')
  const name = { anchor: 'middle' } as const
  const names = [
    centredText(width / 2, outer.top - 2.4, edgeName(edges.top), name),
    centredText(width / 2, outer.bottom + 2.8, edgeName(edges.bottom), name),
    centredText(outer.left - 2.4, height / 2, edgeName(edges.left), { ...name, vertical: true }),
    centredText(outer.right + 2.4, height / 2, edgeName(edges.right), { ...name, vertical: true }),
  ]
  const title = text(0, outer.top - 7, surfaceName(panel, face), { bold: true, size: 4 })

  return [
    ...outline,
    ...dimensions,
    ...names,
    title,
    ...circles,
    ...placeLetters(
      holes.map((hole, index) => ({ circle: circles[index]!, letter: letters.get(hole)! })),
      [...outline, ...dimensions],
    ),
  ]
}

/**
 * A strip beside the face view for an edge with holes, seen from outside. The strip's side nearest
 * to the face view is the face shown there.
 */
function edgeView(
  panel: Panel,
  view: Projection,
  side: keyof Projection['edges'],
  letters: Map<Hole, string>,
): Shape[] {
  const { face, width, height, scale, datums, x, y, lengthDatumAt } = view
  const surface = view.edges[side]
  const holes = panel.holes.filter((hole) => hole.surface === surface)
  if (!holes.length) return []

  const upright = side === 'left' || side === 'right'
  const outward = side === 'right' || side === 'bottom' ? 1 : -1
  const thickness = panel.thickness / scale
  const alongKey = upright ? 'width' : 'length'
  const along = upright ? y : x
  // Distance across the strip, starting from the face view's side.
  const across = (fromDatum: number) =>
    outward * (face === datums.thickness ? fromDatum / scale : thickness - fromDatum / scale)

  const size = upright ? height : width
  const far = outward * thickness
  const near = Math.min(0, far)
  const segment = (a1: number, c1: number, a2: number, c2: number) =>
    upright ? line(c1, a1, c2, a2, DATUM) : line(a1, c1, a2, c2, DATUM)
  const outline: Shape[] = [
    upright ? rect(near, 0, thickness, size) : rect(0, near, size, thickness),
    segment(along(0), 0, along(0), far),
    segment(0, across(0), size, across(0)),
  ]
  const circles = holes.map(({ position }, index) => {
    const a = along(position[alongKey])
    const c = across(position.thickness)
    return holeCircle(upright ? c : a, upright ? a : c, holes[index]!, scale)
  })

  const dimensions = [
    ...runningDimensions(
      [
        { value: 0, at: along(0), start: far },
        ...holes.map(({ position }) => ({
          value: position[alongKey],
          at: along(position[alongKey]),
          start: across(position.thickness),
        })),
      ],
      upright ? 'y' : 'x',
      far,
      outward,
      { view: surface, from: datums[alongKey] },
    ),
    ...runningDimensions(
      [
        { value: 0, at: across(0), start: along(0) },
        ...holes.map(({ position }) => ({
          value: position.thickness,
          at: across(position.thickness),
          start: along(position[alongKey]),
        })),
      ],
      upright ? 'x' : 'y',
      along(0),
      upright || lengthDatumAt === 'right' ? 1 : -1,
      { view: surface, from: datums.thickness },
    ),
  ]

  const order = holes
    .map((hole) => ({ at: along(hole.position[alongKey]), letter: letters.get(hole)! }))
    .sort((a, b) => a.at - b.at)
  const letterPositions = spreadLabels(
    order.map(({ at }) => at),
    LABEL_PITCH,
  )
  const labels = order.map(({ letter }, index) => {
    const a = letterPositions[index]!
    const c = -outward * 2.2
    return centredText(upright ? c : a, upright ? a : c, letter, { anchor: 'middle', bold: true })
  })

  // On a short strip the labels can reach past its end.
  const labelsTop = boundingBox([...dimensions, ...labels]).top
  const title = upright
    ? text(far / 2, Math.min(-2.5, labelsTop - 1), surfaceName(panel, surface), {
        anchor: 'middle',
        bold: true,
      })
    : centredText(
        lengthDatumAt === 'left' ? width + 2 : -2,
        far / 2,
        surfaceName(panel, surface),
        { anchor: lengthDatumAt === 'left' ? 'start' : 'end', bold: true },
      )
  return [...outline, ...dimensions, ...circles, ...labels, title]
}

/** The holes that can be seen in a face. One that goes straight through is in both. */
function holesIn(panel: Panel, face: PanelSurface): Hole[] {
  return panel.holes.filter((hole) => hole.surface === face || isThrough(panel, hole))
}

/** The views of the panel, each block to be kept together. */
function viewBlocks(panel: Panel, scale: number, letters: Map<Hole, string>): Shape[][] {
  const { thickness } = panelDatums(panel)
  const faces = [thickness, oppositeSurface(thickness)]
  const drilled = faces.filter((face) => holesIn(panel, face).length > 0)
  // Without holes, the face that shows is the more useful one.
  const shown = drilled.length ? drilled : [thickness === 'bottom' ? 'top' : thickness]

  return shown.map((face, index) => {
    const view = project(panel, face, scale)
    const block = faceView(panel, view, letters)
    if (index > 0) return block

    const main = boundingBox(block)
    for (const side of ['left', 'right', 'top', 'bottom'] as const) {
      const strip = edgeView(panel, view, side, letters)
      if (!strip.length) continue
      const box = boundingBox(strip)
      const [dx, dy] = {
        left: [main.left - VIEW_GAP - box.right, 0],
        right: [main.right + VIEW_GAP - box.left, 0],
        top: [0, main.top - VIEW_GAP - box.bottom],
        bottom: [0, main.bottom + VIEW_GAP - box.top],
      }[side] as [number, number]
      block.push(...moveShapes(strip, dx, dy))
    }
    return block
  })
}

/** Puts blocks in a row or a column, centred in the area. Returns undefined if they do not fit. */
export function arrange(blocks: Shape[][], area: Box, direction: 'row' | 'column'): Shape[] | undefined {
  const placed: Shape[] = []
  let next = 0
  for (const block of blocks) {
    const { left, top, right, bottom } = boundingBox(block)
    if (direction === 'row') {
      placed.push(...moveShapes(block, next - left, 0))
      next += right - left + VIEW_GAP
    } else {
      placed.push(...moveShapes(block, 0, next - top))
      next += bottom - top + VIEW_GAP
    }
  }
  const box = boundingBox(placed)
  const spareWidth = area.right - area.left - (box.right - box.left)
  const spareHeight = area.bottom - area.top - (box.bottom - box.top)
  if (spareWidth < 0 || spareHeight < 0) return undefined
  return moveShapes(
    placed,
    area.left + spareWidth / 2 - box.left,
    area.top + spareHeight / 2 - box.top,
  )
}

/** A framed warning across the sheet, and where the next text after it goes. */
export function warningBox(warning: string, top: number): { shapes: Shape[]; next: number } {
  const width = SHEET.width - 2 * MARGIN
  const lines = wrapText(warning, width - 4, TEXT_SIZE, true)
  return {
    shapes: [
      rect(MARGIN, top, width, lines.length * LINE_HEIGHT + 2, { color: WARNING }),
      ...lines.map((content, index) =>
        text(MARGIN + 2, top + 4.2 + index * LINE_HEIGHT, content, { bold: true, color: WARNING }),
      ),
    ],
    next: top + lines.length * LINE_HEIGHT + 5,
  }
}

export function unconfirmedWarning(
  unconfirmed: HardwareValueId[],
  panels: Panel[],
  settings: Settings,
): string {
  const values = unconfirmed.map(
    (id) => `${HARDWARE_VALUES[id].label}, ${formatMm(settings.hardwareValues[id].value)} mm`,
  )
  const them = values.length > 1 ? 'they are' : 'it is'
  const affectsSize = panels.some((p) => p.sizeDependsOn?.some((id) => unconfirmed.includes(id)))
  const cutOrDrill = affectsSize ? 'cut or drill' : 'drill'
  return `UNCONFIRMED: ${values.join('; ')}. Do not ${cutOrDrill} until ${them} checked against the real item.`
}

function header(
  cabinetName: string,
  panel: Panel,
  settings: Settings,
  unconfirmed: HardwareValueId[],
  problems: readonly PanelProblem[],
): Shape[] {
  const width = SHEET.width - 2 * MARGIN
  const titleEnd = `: ${panel.fullName}`
  const nameWidth = width - textWidth(titleEnd, TITLE_SIZE, true)
  const name = shortenText(cabinetName, nameWidth, TITLE_SIZE, true)
  const cut = cutSize(panel, settings)
  const banded = panel.bandedEdges.map((edge) => surfaceName(panel, edge).toLowerCase())
  const facts = [
    `Finished size ${formatMm(panel.length)} × ${formatMm(panel.width)}`,
    `Cut size ${cut.length} × ${cut.width}`,
    `Thickness ${formatMm(panel.thickness)}`,
    materialLabel(panel),
    `Banded: ${banded.join(', ') || 'none'}`,
  ]

  const shapes: Shape[] = [
    text(MARGIN, MARGIN + 4, name + titleEnd, { size: TITLE_SIZE, bold: true }),
  ]
  let y = MARGIN + 11
  for (const content of wrapText(facts.join(' · '), width, TEXT_SIZE)) {
    shapes.push(text(MARGIN, y, content))
    y += LINE_HEIGHT
  }

  const addWarning = (warning: string) => {
    const box = warningBox(warning, y - 1.5)
    shapes.push(...box.shapes)
    y = box.next
  }

  const messages = (severity: Severity) =>
    problems.filter((p) => p.severity === severity).map((p) => p.message)
  const errors = messages('error')
  if (errors.length) addWarning(`ERROR: ${errors.join(' ')} Do not drill from this drawing.`)
  const warnings = messages('warning')
  if (warnings.length) {
    const advice = panel.holes.length ? ' Solve this before drilling.' : ''
    addWarning(`WARNING: ${warnings.join(' ')}${advice}`)
  }
  if (unconfirmed.length) addWarning(unconfirmedWarning(unconfirmed, [panel], settings))
  return shapes
}

/**
 * Hinge cups have to be right from the hinged edge, which is not always the edge that the views
 * measure from.
 */
function fromHingeEdge(panel: Panel, { purpose, position }: Hole): string {
  if (!panel.hingeSide || (purpose !== 'hinge-cup' && purpose !== 'cup-screw')) return ''
  const distance = panel.hingeSide === 'left' ? position.width : panel.width - position.width
  return `, ${formatMm(distance)} from the ${surfaceName(panel, panel.hingeSide).toLowerCase()}`
}

/** The key to the hole letters. Its top left corner is at the origin. */
function legend(panel: Panel, groups: HoleGroup[], unconfirmed: HardwareValueId[]): Shape[] {
  const columnWidth = (SHEET.width - 2 * MARGIN) / LEGEND_COLUMNS
  const shapes: Shape[] = []
  let top = 0
  for (let row = 0; row < groups.length; row += LEGEND_COLUMNS) {
    let height = 0
    groups.slice(row, row + LEGEND_COLUMNS).forEach(({ letter, holes }, column) => {
      const { purpose, diameter, depth, surface, position, dependsOn } = holes[0]!
      const surfaces = [...new Set(holes.map((hole) => surfaceName(panel, hole.surface)))]
      const where = surfaces.join(' and ').toLowerCase()
      const { thickness } = panelDatums(panel)
      const inEdge = isFace(panel, surface)
        ? ''
        : `, ${formatMm(position.thickness)} from the ${surfaceName(panel, thickness).toLowerCase()}`
      const through = isThrough(panel, holes[0]!)
      const isUnconfirmed = dependsOn.some((id) => unconfirmed.includes(id))
      const wrap = (content: string, style: Partial<TextShape> = {}) =>
        wrapText(content, columnWidth - 9, TEXT_SIZE, style.bold).map(
          (part) => [part, style] as const,
        )
      const lines = [
        ...wrap(
          `${holes.length} × Ø${formatMm(diameter)}, ${through ? 'through' : `${formatMm(depth)} deep`}`,
          { bold: true },
        ),
        ...wrap(
          `${PURPOSES[purpose]}, ${through ? 'drilled from the ' : ''}${where}${inEdge}${fromHingeEdge(panel, holes[0]!)}`,
        ),
        ...(isUnconfirmed ? wrap('UNCONFIRMED', { bold: true, color: WARNING }) : []),
      ]
      const x = column * columnWidth
      const baseline = (index: number) => top + TEXT_SIZE + index * LINE_HEIGHT
      shapes.push(text(x, baseline(0), letter, { bold: true }))
      lines.forEach(([content, style], index) =>
        shapes.push(text(x + 6, baseline(index), content, style)),
      )
      height = Math.max(height, lines.length * LINE_HEIGHT)
    })
    top += height + 1
  }
  const hasThrough = panel.holes.some((hole) => isThrough(panel, hole))
  const note = groups.length
    ? `Measurements are in mm, from the thick edges, after edge banding. Each view shows the named surface as you look at it.${hasThrough ? ' Through holes are in both views.' : ''}`
    : `${panel.problems.length ? '' : 'No holes to drill. '}Measurements are in mm, after edge banding.`
  wrapText(note, SHEET.width - 2 * MARGIN, TEXT_SIZE).forEach((content, index) =>
    shapes.push(text(0, top + TEXT_SIZE + index * LINE_HEIGHT, content)),
  )
  return shapes
}

/**
 * The drilling drawing of one panel on an A4 sheet (plan section 7).
 *
 * Every drilled face gets its own view, so nothing is ever shown through the panel, and every
 * drilled edge gets a strip next to it. `problems` are printed at the top: in the app, those from
 * findDrawingProblems, which also cover what is wrong with the rest of the cabinet.
 */
export function drawPanel(
  cabinetName: string,
  panel: Panel,
  settings: Settings,
  problems: readonly PanelProblem[] = panel.problems,
): Drawing {
  const groups = groupHoles(panel)
  const letters = new Map(
    groups.flatMap(({ letter, holes }) => holes.map((hole) => [hole, letter] as const)),
  )
  const unconfirmed = unconfirmedValues(panel, settings)

  const head = header(cabinetName, panel, settings, unconfirmed, problems)
  const key = legend(panel, groups, unconfirmed)
  const keyBox = boundingBox(key)
  const keyTop = SHEET.height - MARGIN - keyBox.bottom
  const area: Box = {
    left: MARGIN,
    right: SHEET.width - MARGIN,
    top: boundingBox(head).bottom + 4,
    bottom: keyTop + keyBox.top - 4,
  }

  let views: Shape[] | undefined
  for (const scale of SCALES) {
    const blocks = viewBlocks(panel, scale, letters)
    views = arrange(blocks, area, 'column') ?? arrange(blocks, area, 'row')
    if (views) break
  }
  if (!views) throw new Error(`The drawing of ${panel.fullName} does not fit on a sheet.`)

  return { ...SHEET, shapes: [...head, ...views, ...moveShapes(key, MARGIN, keyTop)] }
}
