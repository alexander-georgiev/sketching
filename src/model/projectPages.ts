import { findDrawingProblems, findProblems } from './checks'
import { countertopRuns } from './countertop'
import { groupPanels, materialLabel, type PanelGroup, type PanelSize } from './cutList'
import {
  boundingBox,
  boxesOverlap,
  moveShapes,
  type Box,
  type Drawing,
  type Shape,
} from './drawing'
import { drawCabinetViews, drawFront, hiddenPanels, labelAreas } from './frontView'
import { formatMm } from './geometry'
import { HARDWARE_VALUE_IDS, unconfirmedValues } from './hardware'
import { cabinetArea, legHeight, obstacleArea } from './layout'
import {
  centredText,
  DATUM,
  drawPanel,
  letterFor,
  line,
  overallDimension,
  rect,
  THIN,
  unconfirmedWarning,
} from './panelDrawing'
import { bodyOrigin, generatePanels } from './panels'
import { PAGE_WIDTH, placeLabel, Sheets, withFooter, type Column, type LabelStyle } from './sheets'
import { shoppingList, type ShoppingItem } from './shoppingList'
import { TEMPLATES } from './templates'
import type { Cabinet, HardwareValueId, Panel, Project, Settings, Severity } from './types'

/** What the pages are about, with each cabinet's number and panels worked out once. */
interface NumberedCabinet {
  number: number
  cabinet: Cabinet
  panels: Panel[]
}

interface Page {
  drawing: Drawing
  /** The number of the cabinet that the page is about. */
  cabinetNumber?: number
}

const SHADE = '#e7e5e4'
const OBSTACLE = '#57534e'

function messages(project: Project, { id }: Cabinet, severity: Severity): string[] {
  const problems = findProblems(project).filter(
    (p) => p.severity === severity && (p.cabinetId === id || p.otherId === id),
  )
  return [...new Set(problems.map((p) => p.message))]
}

function unconfirmedIn(panels: Panel[], settings: Settings): HardwareValueId[] {
  const used = new Set(panels.flatMap((panel) => unconfirmedValues(panel, settings)))
  return HARDWARE_VALUE_IDS.filter((id) => used.has(id))
}

const cabinetNumbers = (cabinets: NumberedCabinet[]) =>
  `${cabinets.length === 1 ? 'Cabinet' : 'Cabinets'} ${cabinets.map((c) => c.number).join(', ')}`

const withErrors = (project: Project, cabinets: NumberedCabinet[]) =>
  cabinets.filter(({ cabinet }) => messages(project, cabinet, 'error').length)

const edgesOf = (box: Box): Box[] => [
  { ...box, right: box.left },
  { ...box, left: box.right },
  { ...box, bottom: box.top },
  { ...box, top: box.bottom },
]

/** The wall from the front, with its top left corner at the origin unless something is past it. */
function drawElevation(
  project: Project,
  cabinets: NumberedCabinet[],
  size: { width: number; height: number },
): Shape[] {
  const { wall, settings, obstacles } = project
  const { countertopThickness } = settings
  const runs = countertopRuns(project)
  const areas = [
    ...cabinets.map(({ cabinet }) => cabinetArea(cabinet, settings)),
    ...obstacles.map(obstacleArea),
  ]
  const left = Math.min(0, ...areas.map(({ x }) => x.from))
  const right = Math.max(wall.width, ...areas.map(({ x }) => x.to))
  const highest = Math.max(
    wall.height,
    ...areas.map(({ y }) => y.to),
    ...runs.map((run) => run.underside + countertopThickness),
  )
  const scale = Math.max((right - left) / size.width, highest / size.height)
  const x = (mm: number) => mm / scale
  const y = (mm: number) => (wall.height - mm) / scale
  const area = (from: { x: number; y: number }, to: { x: number; y: number }): Box => ({
    left: x(from.x),
    right: x(to.x),
    top: y(to.y),
    bottom: y(from.y),
  })
  const boxRect = (box: Box, style: { color?: string; fill?: string }) =>
    rect(box.left, box.top, box.right - box.left, box.bottom - box.top, style)

  const obstacleBoxes = obstacles.map((obstacle) => {
    const { x, y } = obstacleArea(obstacle)
    return area({ x: x.from, y: y.from }, { x: x.to, y: y.to })
  })
  const views = cabinets.map(({ cabinet, panels, number }) => {
    const origin = bodyOrigin(cabinet, settings)
    return { cabinet, panels, number, projection: { x: x(origin.x), y: y(origin.y), scale } }
  })

  const surfaces = { view: 'front', from: 'left' } as const
  const wallHeight = wall.height / scale
  const shapes: Shape[] = [
    rect(0, 0, x(wall.width), wallHeight),
    ...obstacleBoxes.map((box) => boxRect(box, { fill: SHADE })),
    ...runs.map((run) =>
      boxRect(
        area(
          { x: run.x.from, y: run.underside },
          { x: run.x.to, y: run.underside + countertopThickness },
        ),
        { fill: SHADE },
      ),
    ),
    ...views.flatMap(({ cabinet, panels, projection }) =>
      drawFront(cabinet, panels, settings, projection),
    ),
    // Again, because a cabinet can hide them.
    ...obstacleBoxes.map((box) => boxRect(box, { color: OBSTACLE, fill: 'none' })),
    line(0, wallHeight, x(wall.width), wallHeight, DATUM),
    overallDimension(wall.width, x(wall.width), 'x', wallHeight, 1, surfaces),
    overallDimension(wall.height, wallHeight, 'y', x(left), -1, { ...surfaces, from: 'bottom' }),
  ]

  const edges = obstacleBoxes.flatMap(edgesOf)
  const labels: Box[] = []
  for (const { cabinet, panels, number, projection } of views) {
    const { areas, handles } = labelAreas(cabinet, panels, projection)
    const digits = { text: String(number), bold: true }
    const name = { text: cabinet.name, size: 3.2 }
    const styles: LabelStyle[] = [
      { lines: [{ ...digits, size: 4.5 }, name] },
      ...[4.5, 3.2, 2.4, 1.6].flatMap((size) => [
        { lines: [{ ...digits, size }] },
        { lines: [{ ...digits, size }], vertical: true },
      ]),
    ]
    const taken = [...handles, ...labels]
    let label = placeLabel(styles, areas, [...taken, ...edges]) ?? placeLabel(styles, areas, taken)
    if (!label) {
      // No panel has room for the number, so it goes over them, on white.
      const { left, right, top, bottom } = boundingBox(
        drawFront(cabinet, panels, settings, projection),
      )
      const size = 3.2
      label = [
        centredText((left + right) / 2, (top + bottom) / 2, digits.text, {
          anchor: 'middle',
          bold: true,
          size,
        }),
      ]
      const box = boundingBox(label)
      shapes.push({ ...boxRect(box, {}), strokeWidth: THIN })
    }
    shapes.push(...label)
    labels.push(boundingBox(label))
  }

  const frontEdges = views.flatMap(({ cabinet, panels, projection }) => {
    const { areas, handles } = labelAreas(cabinet, panels, projection)
    return [...handles, ...areas.flatMap(edgesOf)]
  })
  obstacleBoxes.forEach((box, index) => {
    const letter = { text: letterFor(index), bold: true }
    const styles = [4.5, 3.2].map((size) => ({ lines: [{ ...letter, size }] }))
    const inside =
      placeLabel(styles, [box], [...labels, ...frontEdges]) ?? placeLabel(styles, [box], labels)
    if (inside) {
      shapes.push(...inside)
      labels.push(boundingBox(inside))
      return
    }
    // Too small to write in, so the letter goes beside it, with a line to it.
    const centre = { x: (box.left + box.right) / 2, y: (box.top + box.bottom) / 2 }
    const others = obstacleBoxes.filter((other) => other !== box)
    const outside = [2, 4, 7, 10, 14, 18, 24, 30].flatMap((distance) =>
      [
        [1, -1],
        [-1, -1],
        [1, 1],
        [-1, 1],
      ].map(([right, down]) => {
        const at = {
          x: (right! > 0 ? box.right : box.left) + right! * distance,
          y: (down! > 0 ? box.bottom : box.top) + down! * distance,
        }
        const label = centredText(at.x, at.y, letter.text, { anchor: 'middle', bold: true })
        return { at, label, box: boundingBox([label]) }
      }),
    )
    const free = outside.filter(
      (o) =>
        o.box.left > 0 &&
        o.box.right < x(wall.width) &&
        o.box.top > 0 &&
        o.box.bottom < wallHeight &&
        ![...labels, ...others].some((other) => boxesOverlap(o.box, other)),
    )
    const spot =
      free.find((o) => !frontEdges.some((edge) => boxesOverlap(o.box, edge))) ??
      free[0] ??
      outside[0]!
    const reach = 2 / Math.hypot(spot.at.x - centre.x, spot.at.y - centre.y)
    shapes.push(
      line(
        centre.x,
        centre.y,
        spot.at.x + (centre.x - spot.at.x) * reach,
        spot.at.y + (centre.y - spot.at.y) * reach,
        0.2,
        OBSTACLE,
      ),
      spot.label,
    )
    labels.push(spot.box)
  })
  return shapes
}

const CABINET_COLUMNS: Column[] = [
  { label: 'No.', width: 12 },
  { label: 'Cabinet', width: 73 },
  { label: 'Template', width: 50 },
  { label: 'From the left', width: 36, anchor: 'end' },
  { label: 'From the floor', width: 39, anchor: 'end' },
  { label: 'Body: W × H × D', width: 42, anchor: 'end' },
  { label: 'Top at', width: 25, anchor: 'end' },
]

const OBSTACLE_COLUMNS: Column[] = [
  { label: 'Letter', width: 20 },
  { label: 'Obstacle', width: 103 },
  { label: 'From the left', width: 36, anchor: 'end' },
  { label: 'From the floor', width: 39, anchor: 'end' },
  { label: 'W × H × D', width: 54, anchor: 'end' },
  { label: 'Top at', width: 25, anchor: 'end' },
]

const ELEVATION_HEIGHT = 105

function overview(project: Project, cabinets: NumberedCabinet[]): Drawing[] {
  const { wall, settings, obstacles } = project
  const sheets = new Sheets(`${project.name}: overview`)
  const failed = withErrors(project, cabinets)
  if (failed.length) {
    sheets.addWarning(
      `ERROR: ${cabinetNumbers(failed)} cannot be built as designed. The cabinet pages say why. Do not drill from drawings with an error.`,
    )
  }
  const panels = cabinets.flatMap((c) => c.panels)
  const unconfirmed = unconfirmedIn(panels, settings)
  if (unconfirmed.length) sheets.addWarning(unconfirmedWarning(unconfirmed, panels, settings))

  sheets.addText(`Wall ${formatMm(wall.width)} wide × ${formatMm(wall.height)} high. Measurements are in mm.`)
  sheets.addSpace(1)
  const elevation = drawElevation(project, cabinets, {
    // Leaves room for the dimensions.
    width: PAGE_WIDTH - 20,
    height: ELEVATION_HEIGHT - 10,
  })
  const box = boundingBox(elevation)
  sheets.add(
    moveShapes(elevation, (PAGE_WIDTH - box.left - box.right) / 2, -box.top),
    box.bottom - box.top + 3,
  )

  const base = cabinets.some(({ cabinet }) => TEMPLATES[cabinet.template].isBaseCabinet)
  sheets.addTable(
    'Cabinets',
    CABINET_COLUMNS,
    cabinets.map(({ number, cabinet }) => {
      const { label, isBaseCabinet } = TEMPLATES[cabinet.template]
      const top =
        cabinetArea(cabinet, settings).y.to + (isBaseCabinet ? settings.countertopThickness : 0)
      return [
        { text: String(number), bold: true },
        { text: cabinet.name },
        { text: label },
        { text: formatMm(cabinet.x) },
        { text: formatMm(cabinet.heightAboveFloor) },
        { text: [cabinet.width, cabinet.height, cabinet.depth].map(formatMm).join(' × ') },
        { text: formatMm(top) },
      ]
    }),
  )
  if (cabinets.length) {
    sheets.addText(
      `Body sizes are without legs and fronts.${base ? ` The top of a base cabinet includes the ${formatMm(settings.countertopThickness)} mm countertop.` : ''}`,
    )
  }
  if (obstacles.length) {
    sheets.addSpace(3)
    sheets.addTable(
      'Obstacles',
      OBSTACLE_COLUMNS,
      obstacles.map((obstacle, index) => [
        { text: letterFor(index), bold: true },
        { text: obstacle.name },
        { text: formatMm(obstacle.x) },
        { text: formatMm(obstacle.heightAboveFloor) },
        {
          text: [obstacle.width, obstacle.height, obstacle.columnDepth ?? []]
            .flat()
            .map(formatMm)
            .join(' × '),
        },
        { text: formatMm(obstacle.heightAboveFloor + obstacle.height) },
      ]),
    )
  }
  return sheets.drawings()
}

const SHOPPING_COLUMNS: Column[] = [
  { label: 'Item', width: 85 },
  { label: 'Quantity', width: 28, anchor: 'end' },
  { label: 'Notes', width: 164, maxLines: 6 },
]

const quantityText = ({ quantity, unit }: ShoppingItem) =>
  unit ? `${quantity.toFixed(2)} ${unit}` : String(quantity)

function shoppingPages(project: Project, cabinets: NumberedCabinet[]): Drawing[] {
  const { settings } = project
  const items = shoppingList(project)
  const isUnconfirmed = (id: HardwareValueId) => !settings.hardwareValues[id].confirmed
  const used = new Set(items.flatMap((item) => item.dependsOn ?? []))
  const unconfirmed = HARDWARE_VALUE_IDS.filter((id) => used.has(id) && isUnconfirmed(id))

  const sheets = new Sheets(`${project.name}: shopping list`)
  const failed = withErrors(project, cabinets)
  if (failed.length) {
    sheets.addWarning(
      `ERROR: This list is incomplete. ${cabinetNumbers(failed)} cannot be built as designed, so holes are left out and their hardware is not counted.`,
    )
  }
  if (unconfirmed.length) sheets.addWarning(unconfirmedWarning(unconfirmed, [], settings))
  sheets.addTable(
    'Shopping list',
    SHOPPING_COLUMNS,
    items.map((item) => {
      const marked = item.dependsOn?.some(isUnconfirmed) ?? false
      return [
        { text: item.name },
        { text: quantityText(item), bold: true },
        { text: (item.note ?? '') + (marked ? ' (UNCONFIRMED)' : ''), bold: marked, warning: marked },
      ]
    }),
  )
  sheets.addSpace(1)
  sheets.addText('Screws, and whatever fixes the thin backs, are not on this list.')
  return sheets.drawings()
}

const PANEL_COLUMNS: Column[] = [
  { label: 'Panel', width: 80 },
  { label: 'Material', width: 35 },
  { label: 'Finished size', width: 40, anchor: 'end' },
  { label: 'Cut size', width: 40, anchor: 'end' },
  { label: 'Quantity', width: 27, anchor: 'end' },
  { label: 'Banded edges', width: 45, anchor: 'end' },
]

/** The views leave room for the table if they can be at least the first height. */
const VIEWS_HEIGHT = { withTable: 85, usual: 118, fullPage: 180 }

const sizeText = ({ length, width }: PanelSize) => `${formatMm(length)} × ${formatMm(width)}`

function bandingText({ bandedLong, bandedShort }: PanelGroup): string {
  const counts = [bandedLong && `${bandedLong} long`, bandedShort && `${bandedShort} short`]
  return counts.filter(Boolean).join(', ') || 'None'
}

function cabinetPages(project: Project, { number, cabinet, panels }: NumberedCabinet): Drawing[] {
  const { settings } = project
  const { label } = TEMPLATES[cabinet.template]
  const legs = legHeight(cabinet, settings)
  const sheets = new Sheets(`Cabinet ${number}: ${cabinet.name}`)

  const errors = messages(project, cabinet, 'error')
  if (errors.length) {
    sheets.addWarning(`ERROR: ${errors.join(' ')} Do not drill from the drawings this affects.`)
  }
  const warnings = messages(project, cabinet, 'warning')
  if (warnings.length) {
    sheets.addWarning(`WARNING: ${warnings.join(' ')} Check this before cutting or drilling.`)
  }
  const unconfirmed = unconfirmedIn(panels, settings)
  if (unconfirmed.length) sheets.addWarning(unconfirmedWarning(unconfirmed, panels, settings))
  sheets.addText(
    [
      label,
      `Body ${[cabinet.width, cabinet.height, cabinet.depth].map(formatMm).join(' × ')} (width × height × depth)`,
      ...(legs > 0 ? [`On ${formatMm(legs)} mm legs`] : []),
      'Measurements are in mm',
    ].join(' · '),
  )

  const groups = groupPanels(panels, settings)
  const tableHeight = 12 + groups.length * 5.2 + 12
  const besideTable = Math.min(VIEWS_HEIGHT.usual, sheets.room - tableHeight)
  const heights = [
    ...(besideTable >= VIEWS_HEIGHT.withTable ? [besideTable] : []),
    Math.min(VIEWS_HEIGHT.usual, sheets.room),
    sheets.room,
    VIEWS_HEIGHT.fullPage,
  ]
  let views: Shape[] | undefined
  for (const height of heights) {
    const area = { left: 0, top: 2, right: PAGE_WIDTH, bottom: height - 2 }
    views = drawCabinetViews(cabinet, panels, settings, area)
    if (views) {
      sheets.add(views, height)
      break
    }
  }
  if (!views) throw new Error(`The front view of ${cabinet.name} does not fit on a sheet.`)
  const hidden = hiddenPanels(cabinet, panels)
  if (hidden.length) {
    sheets.addText(`Hidden behind other panels: ${hidden.map((p) => p.fullName).join(', ')}.`)
    sheets.addSpace(1)
  }
  sheets.addTable(
    'Panels',
    PANEL_COLUMNS,
    groups.map((group) => [
      { text: group.name },
      { text: materialLabel(group) },
      { text: sizeText(group.finished) },
      { text: sizeText(group.cut), bold: true },
      { text: String(group.quantity), bold: true },
      { text: bandingText(group) },
    ]),
  )
  sheets.addText('Sizes are length × width. The cut size is before edge banding.')
  return sheets.drawings()
}

/** A drawing is also needed when a problem kept the holes out, because it says not to drill. */
const needsDrawing = ({ holes, problems }: Panel) => holes.length > 0 || problems.length > 0

/**
 * The PDF's pages in order (plan section 7), as steps that each draw one or a few of them. The
 * caller can do something else between steps.
 */
export function projectPageSteps(project: Project): (() => Page[])[] {
  const { settings } = project
  const cabinets = project.cabinets.map((cabinet, index) => ({
    number: index + 1,
    cabinet,
    panels: generatePanels(cabinet, settings),
  }))
  return [
    () =>
      [...overview(project, cabinets), ...shoppingPages(project, cabinets)].map((drawing) => ({
        drawing,
      })),
    ...cabinets.flatMap((numbered) => {
      const { number: cabinetNumber, cabinet, panels } = numbered
      return [
        () =>
          cabinetPages(project, numbered).map((drawing) => ({ drawing, cabinetNumber })),
        ...panels
          .filter(needsDrawing)
          .map((panel) => () => [
            {
              drawing: drawPanel(
                cabinet.name,
                panel,
                settings,
                findDrawingProblems(project, cabinet.id, panel),
              ),
              cabinetNumber,
            },
          ]),
      ]
    }),
  ]
}

/** Puts the project, the cabinet's number and the page number at the bottom of every page. */
export function numberPages(project: Project, pages: Page[]): Drawing[] {
  return pages.map(({ drawing, cabinetNumber }, index) =>
    withFooter(
      drawing,
      (cabinetNumber ? `Cabinet ${cabinetNumber} · ` : '') + project.name,
      { number: index + 1, count: pages.length },
    ),
  )
}
