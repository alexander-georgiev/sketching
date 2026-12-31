import { TEMPLATES } from './templates'
import type { Cabinet, Obstacle, Project, Settings } from './types'

export interface Span {
  from: number
  to: number
}

/** A rectangle on the wall, seen from the front. */
export interface WallArea {
  x: Span
  y: Span
}

export type Overlap =
  | { severity: 'error'; cabinet: Cabinet; other: Cabinet }
  | { severity: 'warning'; cabinet: Cabinet; other: Obstacle }

/** Areas sharing less than this only touch. It absorbs rounding in fractional positions. */
const TOUCH_TOLERANCE = 0.001

export function legHeight(cabinet: Cabinet, settings: Settings): number {
  return TEMPLATES[cabinet.template].onLegs ? settings.legHeight : 0
}

/** The area a cabinet takes up on the wall, including its legs. */
export function cabinetArea(cabinet: Cabinet, settings: Settings): WallArea {
  const { x, width, height, heightAboveFloor = 0 } = cabinet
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

function spansOverlap(a: Span, b: Span): boolean {
  return Math.min(a.to, b.to) - Math.max(a.from, b.from) > TOUCH_TOLERANCE
}

export function areasOverlap(a: WallArea, b: WallArea): boolean {
  return spansOverlap(a.x, b.x) && spansOverlap(a.y, b.y)
}

/** Every overlap on the wall. Each pair is listed once. */
export function findOverlaps({ cabinets, obstacles = [], settings }: Project): Overlap[] {
  return cabinets.flatMap((cabinet, index) => {
    const area = cabinetArea(cabinet, settings)
    return [
      ...cabinets
        .slice(index + 1)
        .filter((other) => areasOverlap(area, cabinetArea(other, settings)))
        .map((other): Overlap => ({ severity: 'error', cabinet, other })),
      ...obstacles
        .filter((other) => areasOverlap(area, obstacleArea(other)))
        .map((other): Overlap => ({ severity: 'warning', cabinet, other })),
    ]
  })
}

/** The furthest position at which something of this size still fits on the wall. */
export function maxPosition(size: number, wallSize: number): number {
  return Math.max(0, wallSize - size)
}

/**
 * Where a cabinet dragged to its `x` should go: kept on the wall, and moved to touch a wall end or
 * a neighbour's side if that is within `distance`. Cabinets at another height are not neighbours,
 * so a base cabinet passes under a wall cabinet freely. A snap that would cause an overlap is
 * skipped.
 */
export function snapCabinetX(cabinet: Cabinet, project: Project, distance: number): number {
  const { wall, settings, cabinets } = project
  const { width } = cabinet
  const area = cabinetArea(cabinet, settings)
  const neighbours = cabinets
    .filter((other) => other.id !== cabinet.id)
    .map((other) => cabinetArea(other, settings))
    .filter((other) => spansOverlap(area.y, other.y))

  const max = maxPosition(width, wall.width)
  const x = Math.min(Math.max(cabinet.x, 0), max)
  const [nearest] = [0, max, ...neighbours.flatMap((n) => [n.x.from - width, n.x.to])]
    .filter((snap) => snap >= 0 && snap <= max && Math.abs(snap - x) <= distance)
    .filter((snap) => !neighbours.some((n) => spansOverlap({ from: snap, to: snap + width }, n.x)))
    .sort((a, b) => Math.abs(a - x) - Math.abs(b - x))

  return nearest ?? Math.min(Math.round(x), max)
}

/**
 * The first position from the left where the cabinet overlaps nothing. If obstacles leave no such
 * position they are ignored, and if the cabinet fits nowhere the result is 0.
 */
export function findFreeX(cabinet: Cabinet, project: Project): number {
  const { wall, settings, cabinets, obstacles = [] } = project
  const cabinetAreas = cabinets.map((other) => cabinetArea(other, settings))

  for (const taken of [[...cabinetAreas, ...obstacles.map(obstacleArea)], cabinetAreas]) {
    const free = [0, ...taken.map((area) => area.x.to)]
      .sort((a, b) => a - b)
      .find(
        (x) =>
          x + cabinet.width <= wall.width &&
          !taken.some((area) => areasOverlap(cabinetArea({ ...cabinet, x }, settings), area)),
      )
    if (free !== undefined) return free
  }
  return 0
}

/**
 * The wall width with no cabinet at any height. Cabinets above one another count once, and
 * obstacles are not subtracted.
 */
export function freeWallLength({ wall, settings, cabinets }: Project): number {
  const spans = cabinets
    .map((cabinet) => cabinetArea(cabinet, settings).x)
    .sort((a, b) => a.from - b.from)

  let free = 0
  let reached = 0
  for (const { from, to } of spans) {
    free += Math.max(0, Math.min(from, wall.width) - reached)
    reached = Math.max(reached, to)
  }
  return free + Math.max(0, wall.width - reached)
}
