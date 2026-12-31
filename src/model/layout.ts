import type { Cabinet, Obstacle, Project, Settings, Severity, Wall } from './types'

export interface Span {
  from: number
  to: number
}

/** A rectangle on the wall, seen from the front. */
export interface WallArea {
  x: Span
  y: Span
}

export interface Overlap {
  severity: Severity
  cabinet: Cabinet
  other: Cabinet | Obstacle
}

/** Areas sharing less than this only touch. It absorbs rounding in fractional positions. */
export const TOUCH_TOLERANCE = 0.001

export function legHeight(cabinet: Cabinet, settings: Settings): number {
  return cabinet.onLegs ? settings.legHeight : 0
}

/** The area a cabinet takes up on the wall, including its legs. */
export function cabinetArea(cabinet: Cabinet, settings: Settings): WallArea {
  const { x, width, height, heightAboveFloor } = cabinet
  return {
    x: { from: x, to: x + width },
    y: { from: heightAboveFloor, to: heightAboveFloor + legHeight(cabinet, settings) + height },
  }
}

export function obstacleArea({ x, heightAboveFloor, width, height }: Obstacle): WallArea {
  return {
    x: { from: x, to: x + width },
    y: { from: heightAboveFloor, to: heightAboveFloor + height },
  }
}

/** A column is solid, so unlike a socket or a window it cannot be behind a cabinet. */
export function isColumn(obstacle: Obstacle): boolean {
  return obstacle.columnDepth !== undefined
}

/** Columns always reach from the floor to the top of the wall. */
export function fitColumns(obstacles: Obstacle[], wall: Wall): Obstacle[] {
  return obstacles.map((obstacle) =>
    isColumn(obstacle) ? { ...obstacle, heightAboveFloor: 0, height: wall.height } : obstacle,
  )
}

/** What a cabinet cannot share its place with: the other cabinets, and columns. */
function solidAreas({ cabinets, obstacles, settings }: Project, except?: Cabinet): WallArea[] {
  return [
    ...cabinets
      .filter((other) => other.id !== except?.id)
      .map((other) => cabinetArea(other, settings)),
    ...obstacles.filter(isColumn).map(obstacleArea),
  ]
}

function spansOverlap(a: Span, b: Span): boolean {
  return Math.min(a.to, b.to) - Math.max(a.from, b.from) > TOUCH_TOLERANCE
}

export function areasOverlap(a: WallArea, b: WallArea): boolean {
  return spansOverlap(a.x, b.x) && spansOverlap(a.y, b.y)
}

/** Every overlap on the wall. Each pair is listed once. */
export function findOverlaps({ cabinets, obstacles, settings }: Project): Overlap[] {
  return cabinets.flatMap((cabinet, index) => {
    const area = cabinetArea(cabinet, settings)
    return [
      ...cabinets
        .slice(index + 1)
        .filter((other) => areasOverlap(area, cabinetArea(other, settings)))
        .map((other): Overlap => ({ severity: 'error', cabinet, other })),
      ...obstacles
        .filter((other) => areasOverlap(area, obstacleArea(other)))
        .map((other): Overlap => ({
          severity: isColumn(other) ? 'error' : 'warning',
          cabinet,
          other,
        })),
    ]
  })
}

/** The furthest position at which something of this size still fits on the wall. */
export function maxPosition(size: number, wallSize: number): number {
  return Math.max(0, wallSize - size)
}

/**
 * Where a cabinet dragged to its `x` should go: kept on the wall, and moved to touch a wall end or
 * the side of a neighbour or a column if that is within `distance`. Cabinets at another height are
 * not neighbours, so a base cabinet passes under a wall cabinet freely. A snap that would cause an
 * overlap is skipped.
 */
export function snapCabinetX(cabinet: Cabinet, project: Project, distance: number): number {
  const { wall, settings } = project
  const { width } = cabinet
  const area = cabinetArea(cabinet, settings)
  const neighbours = solidAreas(project, cabinet).filter((other) => spansOverlap(area.y, other.y))

  const max = maxPosition(width, wall.width)
  const x = Math.min(Math.max(cabinet.x, 0), max)
  const [nearest] = [0, max, ...neighbours.flatMap((n) => [n.x.from - width, n.x.to])]
    .filter((snap) => snap >= 0 && snap <= max && Math.abs(snap - x) <= distance)
    .filter((snap) => !neighbours.some((n) => spansOverlap({ from: snap, to: snap + width }, n.x)))
    .sort((a, b) => Math.abs(a - x) - Math.abs(b - x))

  return nearest ?? Math.min(Math.round(x), max)
}

/** The first position from the left where the area overlaps none of the taken ones. */
function firstFreeX(area: WallArea, taken: WallArea[], wall: Wall): number | undefined {
  const width = area.x.to - area.x.from
  return [0, ...taken.map((other) => other.x.to)]
    .sort((a, b) => a - b)
    .find(
      (x) =>
        x + width <= wall.width &&
        !taken.some((other) => areasOverlap({ x: { from: x, to: x + width }, y: area.y }, other)),
    )
}

/**
 * The first position from the left where the cabinet overlaps nothing. If obstacles leave no such
 * position they are ignored, except for columns, and if the cabinet fits nowhere the result is 0.
 */
export function findFreeX(cabinet: Cabinet, project: Project): number {
  const { wall, settings, obstacles } = project
  const area = cabinetArea(cabinet, settings)
  const solid = solidAreas(project)
  return (
    firstFreeX(area, [...solid, ...obstacles.map(obstacleArea)], wall) ??
    firstFreeX(area, solid, wall) ??
    0
  )
}

/** Where a new column does not run into anything, or 0 if there is no such place. */
export function findFreeColumnX(width: number, project: Project): number {
  const { wall, obstacles } = project
  const area = { x: { from: 0, to: width }, y: { from: 0, to: wall.height } }
  return firstFreeX(area, [...solidAreas(project), ...obstacles.map(obstacleArea)], wall) ?? 0
}

/**
 * The wall width with no cabinet at any height and no column. Cabinets above one another count
 * once, and other obstacles are not subtracted.
 */
export function freeWallLength(project: Project): number {
  const { wall } = project
  const spans = solidAreas(project)
    .map((area) => area.x)
    .sort((a, b) => a.from - b.from)

  let free = 0
  let reached = 0
  for (const { from, to } of spans) {
    free += Math.max(0, Math.min(from, wall.width) - reached)
    reached = Math.max(reached, to)
  }
  return free + Math.max(0, wall.width - reached)
}
