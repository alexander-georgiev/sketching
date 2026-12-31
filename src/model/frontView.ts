import {
  boundingBox,
  spreadLabels,
  type Box,
  type LineShape,
  type Shape,
} from './drawing'
import { handlesOn, isFront } from './fronts'
import { panelExtent } from './geometry'
import { legHeight } from './layout'
import { LEG_RADIUS, legPositions } from './legs'
import {
  arrange,
  centredText,
  INK,
  line,
  overallDimension,
  rect,
  SCALES,
  text,
  TEXT_SIZE,
  THIN,
} from './panelDrawing'
import { placeLabel, type LabelStyle } from './sheets'
import type { Cabinet, Panel, Settings } from './types'

/** Where the cabinet body's left lower corner is on the sheet. */
export interface FrontProjection {
  x: number
  y: number
  scale: number
}

const LABEL_PITCH = 4.2
const HANDLE_WIDTH = 10
/** A panel of which less than this can be seen gets no label. */
const LEAST_VISIBLE = 2

const nearestLast = (panels: Panel[]) =>
  panels.toSorted(
    (a, b) => a.position.z + panelExtent(a).z - (b.position.z + panelExtent(b).z),
  )

/** The panel's outline on the sheet, seen from the front. */
function panelBox(panel: Panel, { x, y, scale }: FrontProjection): Box {
  const { position } = panel
  const extent = panelExtent(panel)
  return {
    left: x + position.x / scale,
    right: x + (position.x + extent.x) / scale,
    top: y - (position.y + extent.y) / scale,
    bottom: y - position.y / scale,
  }
}

const boxRect = ({ left, top, right, bottom }: Box) => rect(left, top, right - left, bottom - top)

/** The parts of a panel that no panel in front of it covers. The largest comes first. */
function visibleAreas(panel: Panel, panels: Panel[], projection: FrontProjection): Box[] {
  const own = panelBox(panel, projection)
  const ordered = nearestLast(panels)
  const covers = ordered
    .slice(ordered.indexOf(panel) + 1)
    .map((other) => panelBox(other, projection))
  const edges = (from: number, to: number, others: number[]) =>
    [from, ...others.filter((other) => other > from && other < to), to].sort((a, b) => a - b)
  const xs = edges(own.left, own.right, covers.flatMap((c) => [c.left, c.right]))
  const ys = edges(own.top, own.bottom, covers.flatMap((c) => [c.top, c.bottom]))
  const least = LEAST_VISIBLE / projection.scale

  const size = (box: Box) => (box.right - box.left) * (box.bottom - box.top)
  return xs
    .slice(1)
    .flatMap((right, column) =>
      ys.slice(1).map((bottom, row) => ({ left: xs[column]!, right, top: ys[row]!, bottom })),
    )
    .filter(({ left, right, top, bottom }) => {
      const x = (left + right) / 2
      const y = (top + bottom) / 2
      return (
        right - left >= least &&
        bottom - top >= least &&
        !covers.some((c) => x > c.left && x < c.right && y > c.top && y < c.bottom)
      )
    })
    .sort((a, b) => size(b) - size(a))
}

function handleLines(front: Panel, { x, y, scale }: FrontProjection): LineShape[] {
  return handlesOn(front).map(([a, b]) =>
    line(
      x + a.x / scale,
      y - a.y / scale,
      x + b.x / scale,
      y - b.y / scale,
      Math.max(HANDLE_WIDTH / scale, 0.5),
    ),
  )
}

/** The cabinet as it looks from the front, with its legs and handles. */
export function drawFront(
  cabinet: Cabinet,
  panels: Panel[],
  settings: Settings,
  projection: FrontProjection,
): Shape[] {
  const { x, y, scale } = projection
  const legs = legHeight(cabinet, settings) / scale
  const legWidth = (2 * LEG_RADIUS) / scale
  const legsAt = new Set(legPositions(cabinet, settings).map((leg) => leg.x))
  return [
    ...[...legsAt].map((leg) => rect(x + leg / scale - legWidth / 2, y, legWidth, legs)),
    ...nearestLast(panels).map((panel) => boxRect(panelBox(panel, projection))),
    ...panels
      .filter((panel) => isFront(panel, cabinet))
      .flatMap((panel) => handleLines(panel, projection)),
  ]
}

/**
 * Where a label can go on the cabinet: on its fronts, or if it has none, on whatever can be seen.
 * The handles are in the way.
 */
export function labelAreas(cabinet: Cabinet, panels: Panel[], projection: FrontProjection) {
  const fronts = panels.filter((panel) => isFront(panel, cabinet))
  const areas = fronts.length
    ? fronts.map((front) => panelBox(front, projection))
    : panels
        .flatMap((panel) => visibleAreas(panel, panels, projection))
        .sort((a, b) => (b.right - b.left) * (b.bottom - b.top) - (a.right - a.left) * (a.bottom - a.top))
  const handles = fronts
    .flatMap((front) => handleLines(front, projection))
    .map((handle): Box => {
      const { left, top, right, bottom } = boundingBox([handle])
      const around = handle.strokeWidth / 2 + 0.3
      return {
        left: left - around,
        top: top - around,
        right: right + around,
        bottom: bottom + around,
      }
    })
  return { areas, handles }
}

/** The panels that cannot be seen from the front once the fronts are off. */
export function hiddenPanels(cabinet: Cabinet, panels: Panel[]): Panel[] {
  const body = panels.filter((panel) => !isFront(panel, cabinet))
  const life = { x: 0, y: 0, scale: 1 }
  return body.filter((panel) => !visibleAreas(panel, body, life).length)
}

/** The body with its sizes, and the name of every panel that can be seen. */
function bodyView(cabinet: Cabinet, body: Panel[], settings: Settings, scale: number): Shape[] {
  const width = cabinet.width / scale
  const height = cabinet.height / scale
  const legs = legHeight(cabinet, settings) / scale
  const projection = { x: 0, y: height, scale }
  const surfaces = { view: 'front', from: 'left' } as const

  const shapes: Shape[] = [
    ...drawFront(cabinet, body, settings, projection),
    overallDimension(cabinet.width, width, 'x', height + legs, 1, surfaces),
    overallDimension(cabinet.height, height, 'y', 0, -1, { ...surfaces, from: 'bottom' }),
  ]
  if (legs > 0) {
    // Further out, so that the two numbers cannot meet however short the legs are.
    const legSize = overallDimension(legs * scale, legs, 'y', -7, -1, {
      ...surfaces,
      from: 'bottom',
    })
    shapes.push({
      ...legSize,
      lines: legSize.lines.map((l) => ({ ...l, y1: l.y1 + height, y2: l.y2 + height })),
      label: { ...legSize.label, y: legSize.label.y + height },
    })
  }

  const leader = (x1: number, y1: number, x2: number, y2: number) => line(x1, y1, x2, y2, THIN)
  const dot = (x: number, y: number): Shape => ({
    type: 'circle',
    x,
    y,
    radius: 0.45,
    strokeWidth: THIN,
    color: INK,
    fill: INK,
  })

  const targets: { name: string; x: number; y: number }[] = []
  const labelled = body
    .map((panel) => ({ panel, areas: visibleAreas(panel, body, projection) }))
    .filter(({ areas }) => areas.length)
  // The left side is named above the view, because a line from the right would cross all of it.
  const leftSide = labelled.find(
    ({ panel }) =>
      panel.position.x === 0 &&
      panel.position.y + panelExtent(panel).y >= cabinet.height - 1 &&
      panelExtent(panel).x < cabinet.width / 2,
  )
  if (leftSide) {
    const { left, right, top } = leftSide.areas[0]!
    const x = (left + right) / 2
    shapes.push(
      leader(x, -2.2, x, top + 2),
      dot(x, top + 2),
      text(0, -3, leftSide.panel.fullName),
    )
  }

  // Panels with the least choice go first. Each line leaves the view at a height of its own.
  const others = labelled
    .filter((entry) => entry !== leftSide)
    .sort((a, b) => a.areas[0]!.bottom - a.areas[0]!.top - (b.areas[0]!.bottom - b.areas[0]!.top))
  for (const { panel, areas } of others) {
    const candidates = areas.slice(0, 8).flatMap((area, rank) =>
      [0.5, 0.35, 0.65, 0.2, 0.8].map((part) => {
        const y = area.top + (area.bottom - area.top) * part
        const x = area.right - Math.min((area.right - area.left) / 2, 6)
        const clearance = Math.min(3, ...targets.map((other) => Math.abs(other.y - y)))
        return { name: panel.fullName, x, y, score: clearance - 0.1 * rank }
      }),
    )
    targets.push(candidates.reduce((a, b) => (b.score > a.score ? b : a)))
  }
  targets.sort((a, b) => a.y - b.y)
  const labelYs = spreadLabels(
    targets.map(({ y }) => y),
    LABEL_PITCH,
  )
  targets.forEach(({ name, x, y }, index) => {
    const labelY = labelYs[index]!
    shapes.push(
      dot(x, y),
      leader(x, y, width + 2, y),
      leader(width + 2, y, width + 7, labelY),
      centredText(width + 7.8, labelY, name),
    )
  })
  return shapes
}

/** The closed cabinet, with the name and hinge side of each front. */
function frontsView(cabinet: Cabinet, panels: Panel[], settings: Settings, scale: number): Shape[] {
  const projection = { x: 0, y: cabinet.height / scale, scale }
  const shapes = drawFront(cabinet, panels, settings, projection)
  const { handles } = labelAreas(cabinet, panels, projection)
  for (const front of panels.filter((panel) => isFront(panel, cabinet))) {
    const name = { text: front.fullName, bold: true }
    const hinges = front.hingeSide && `hinges ${front.hingeSide}`
    const written = (size: number, vertical: boolean): LabelStyle => ({
      lines: [{ ...name, size }, ...(hinges ? [{ text: hinges, size }] : [])],
      vertical,
    })
    const styles = [TEXT_SIZE, 2.4, 1.8].flatMap((size) => [
      written(size, false),
      written(size, true),
    ])
    shapes.push(...(placeLabel(styles, [panelBox(front, projection)], handles) ?? []))
  }
  return shapes
}

function titled(view: Shape[], title: string): Shape[] {
  const { left, top } = boundingBox(view)
  return [text(left, top - 3, title, { size: 4, bold: true }), ...view]
}

/**
 * The front views of a cabinet, as large as the area allows (plan section 7). Returns undefined if
 * the area is too small, which depends mostly on how many panels have to be named.
 */
export function drawCabinetViews(
  cabinet: Cabinet,
  panels: Panel[],
  settings: Settings,
  area: Box,
): Shape[] | undefined {
  const body = panels.filter((panel) => !isFront(panel, cabinet))
  const hasFronts = body.length < panels.length
  for (const scale of [...SCALES, 50, 60, 80, 100]) {
    const views = [
      titled(bodyView(cabinet, body, settings, scale), hasFronts ? 'Without the fronts' : 'Front'),
      ...(hasFronts
        ? [titled(frontsView(cabinet, panels, settings, scale), 'With the fronts')]
        : []),
    ]
    const placed = arrange(views, area, 'row')
    if (placed) return placed
  }
  return undefined
}
