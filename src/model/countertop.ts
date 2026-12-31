import { cabinetArea, TOUCH_TOLERANCE, type Span } from './layout'
import { TEMPLATES } from './templates'
import type { Project } from './types'

export interface CountertopRun {
  x: Span
  /** Height of the cabinets' top above the floor, which the countertop lies on. */
  underside: number
}

/**
 * The unbroken runs of base cabinets, from left to right (plan section 4.9). Cabinets that touch
 * share a run. One countertop cannot lie at two heights, so another height starts a new run too.
 */
export function countertopRuns({
  cabinets,
  settings,
}: Pick<Project, 'cabinets' | 'settings'>): CountertopRun[] {
  const areas = cabinets
    .filter((cabinet) => TEMPLATES[cabinet.template].isBaseCabinet)
    .map((cabinet) => cabinetArea(cabinet, settings))
    .sort((a, b) => a.x.from - b.x.from)

  const runs: CountertopRun[] = []
  for (const { x, y } of areas) {
    const run = runs.find(
      (r) =>
        Math.abs(r.underside - y.to) <= TOUCH_TOLERANCE && x.from <= r.x.to + TOUCH_TOLERANCE,
    )
    if (run) run.x.to = Math.max(run.x.to, x.to)
    else runs.push({ x: { ...x }, underside: y.to })
  }
  return runs
}
