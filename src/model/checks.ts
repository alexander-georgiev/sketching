import { generatePanels } from './panels'
import type { Cabinet, PanelProblem, Project, Settings } from './types'

/** Something wrong with the design, for the list of errors and warnings (plan section 5). */
export interface Problem extends PanelProblem {
  cabinetId: string
}

/** The problems found while drilling a cabinet's panels. Each is listed once. */
export function findPanelProblems(cabinet: Cabinet, settings: Settings): Problem[] {
  const problems = new Map<string, Problem>()
  for (const problem of generatePanels(cabinet, settings).flatMap((panel) => panel.problems)) {
    // The same problem is recorded on every panel whose drawing it affects.
    const key = JSON.stringify([problem.severity, problem.panelId, problem.message])
    problems.set(key, { ...problem, cabinetId: cabinet.id })
  }
  return [...problems.values()]
}

export function findProblems({
  cabinets,
  settings,
}: Pick<Project, 'cabinets' | 'settings'>): Problem[] {
  return cabinets.flatMap((cabinet) => findPanelProblems(cabinet, settings))
}
