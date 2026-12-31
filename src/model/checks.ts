import { cutSize } from './cutList'
import { formatMm, surfaceCoordinate, thicknessAxis } from './geometry'
import { findHoleErrors } from './holeChecks'
import { cabinetArea, findOverlaps, TOUCH_TOLERANCE, type Overlap } from './layout'
import { generatePanels } from './panels'
import type { Cabinet, Panel, PanelProblem, Project, Settings, Severity } from './types'

/**
 * Something wrong with the design, for the list of errors and warnings (plan section 5). It is
 * about a panel, about a whole cabinet, or about a cabinet and what it overlaps.
 */
export interface Problem extends PanelProblem {
  cabinetId: string
  /** The cabinet or obstacle that the cabinet overlaps. */
  otherId?: string
}

/** The back board's sheet size is not confirmed, so thin backs are not checked. */
const MAIN_BOARD_SHEET = { length: 2800, width: 2070 }
/** The hinge limits assume doors up to this wide. */
const WIDEST_DOOR = 600
const TOLERANCE = 1e-6

/** The problems found while drilling a cabinet's panels. Each is listed once. */
export function findPanelProblems(cabinet: Cabinet, settings: Settings): Problem[] {
  return listOnce(generatePanels(cabinet, settings)).map((problem) => ({
    ...problem,
    cabinetId: cabinet.id,
  }))
}

/** The same problem is recorded on every panel whose drawing it affects. */
function listOnce(panels: Panel[]): PanelProblem[] {
  const problems = new Map<string, PanelProblem>()
  for (const problem of panels.flatMap((panel) => panel.problems)) {
    problems.set(JSON.stringify([problem.severity, problem.panelId, problem.message]), problem)
  }
  return [...problems.values()]
}

function findSizeProblems(panel: Panel, settings: Settings): PanelProblem[] {
  const problems: PanelProblem[] = []
  const { length, width } = cutSize(panel, settings)
  const sheet = MAIN_BOARD_SHEET
  // The board has no grain, so a panel may be turned either way.
  const fits =
    Math.max(length, width) <= sheet.length && Math.min(length, width) <= sheet.width
  if (panel.material === 'main-board' && !fits) {
    problems.push({
      severity: 'error',
      message: `${panel.fullName} is larger than the sheet. Its cut size is ${length} × ${width} mm, and the sheet is ${sheet.length} × ${sheet.width} mm.`,
      panelId: panel.id,
    })
  }
  if (panel.kind === 'door' && panel.width > WIDEST_DOOR + TOLERANCE) {
    problems.push({
      severity: 'warning',
      message: `${panel.fullName} is ${formatMm(panel.width)} mm wide. The hinge limits are for doors up to ${WIDEST_DOOR} mm wide.`,
      panelId: panel.id,
    })
  }
  return problems
}

/**
 * The lengths of a shelf between its supports. Its ends are supported, and so is any place where an
 * upright panel, such as a divider, touches its underside.
 */
export function shelfSpans(shelf: Panel, panels: Panel[]): number[] {
  const left = surfaceCoordinate(shelf, 'left')
  const right = surfaceCoordinate(shelf, 'right')
  const uprights = panels
    .filter(
      (panel) =>
        thicknessAxis(panel) === 'x' &&
        Math.abs(surfaceCoordinate(panel, 'top') - surfaceCoordinate(shelf, 'bottom')) < TOLERANCE,
    )
    .map((panel) => ({ from: surfaceCoordinate(panel, 'left'), to: surfaceCoordinate(panel, 'right') }))
    .filter(({ from, to }) => from > left && to < right)
    .sort((a, b) => a.from - b.from)

  return [...uprights, { from: right, to: right }].map(
    ({ from }, index) => from - (uprights[index - 1]?.to ?? left),
  )
}

function findSpanProblems(panels: Panel[], { shelfSpanLimit }: Settings): PanelProblem[] {
  return panels
    .filter((panel) => panel.kind.endsWith('shelf'))
    .flatMap((shelf) => {
      const longest = Math.max(...shelfSpans(shelf, panels))
      if (longest <= shelfSpanLimit + TOLERANCE) return []
      return {
        severity: 'warning',
        message: `${shelf.fullName} spans ${formatMm(longest)} mm without support, over the limit of ${formatMm(shelfSpanLimit)} mm.`,
        panelId: shelf.id,
      } as const
    })
}

/** Emptied when full. It only has to outlast a drag or some typing. */
const CACHE_SIZE = 200
const cabinetProblems = new WeakMap<Settings, Map<string, readonly PanelProblem[]>>()

/**
 * Every problem of the cabinet itself, wherever it is along the wall. Results are kept, so moving a
 * cabinet, or changing another one, does not check its holes again.
 */
export function findCabinetProblems(cabinet: Cabinet, settings: Settings): Problem[] {
  const { id: cabinetId, x: _, ...design } = cabinet
  let known = cabinetProblems.get(settings)
  if (!known) cabinetProblems.set(settings, (known = new Map()))

  const key = JSON.stringify(design)
  let problems = known.get(key)
  if (!problems) {
    const panels = generatePanels(cabinet, settings)
    problems = [
      ...listOnce(panels),
      ...panels.flatMap((panel) => [...findHoleErrors(panel), ...findSizeProblems(panel, settings)]),
      ...findSpanProblems(panels, settings),
    ]
    if (known.size >= CACHE_SIZE) known.clear()
    known.set(key, problems)
  }
  return problems.map((problem) => ({ ...problem, cabinetId }))
}

/**
 * Where a cabinet's body and legs reach past the wall. Doors and handles do not count: closed fronts
 * are narrower than the body, and what sticks out into the room takes up no wall.
 */
function findPastWall(cabinet: Cabinet, { wall, settings }: Project): Problem[] {
  const { x, y } = cabinetArea(cabinet, settings)
  return (
    [
      [-x.from, 'left end'],
      [x.to - wall.width, 'right end'],
      [y.to - wall.height, 'top'],
    ] as const
  )
    .filter(([distance]) => distance > TOUCH_TOLERANCE)
    .map(([distance, where]) => ({
      severity: 'error',
      message: `Extends ${distance < 0.1 ? 'less than 0.1' : formatMm(distance)} mm past the wall’s ${where}.`,
      cabinetId: cabinet.id,
    }))
}

const overlapProblem = ({ severity, cabinet, other }: Overlap): Problem => ({
  severity,
  message: `Overlaps ${other.name}.`,
  cabinetId: cabinet.id,
  otherId: other.id,
})

const projectProblems = new WeakMap<Project, readonly Problem[]>()

/** Every error and warning in the project, errors first. */
export function findProblems(project: Project): readonly Problem[] {
  const known = projectProblems.get(project)
  if (known) return known

  const all = [
    ...findOverlaps(project).map(overlapProblem),
    ...project.cabinets.flatMap((cabinet) => [
      ...findPastWall(cabinet, project),
      ...findCabinetProblems(cabinet, project.settings),
    ]),
  ]
  const problems = (['error', 'warning'] as const).flatMap((severity) =>
    all.filter((problem) => problem.severity === severity),
  )
  projectProblems.set(project, problems)
  return problems
}

/** Whether a problem is about this cabinet or obstacle. */
const isAbout = (id: string) => (problem: Problem) =>
  problem.cabinetId === id || problem.otherId === id

/** The severity of the worst problem of a cabinet or an obstacle. */
export function worstSeverity(problems: readonly Problem[], id: string): Severity | undefined {
  // Errors come first.
  return problems.find(isAbout(id))?.severity
}

/**
 * What to print on the drawing of a panel: what was found while drilling it, and every error of its
 * cabinet, because a design with errors is not to be drilled.
 */
export function findDrawingProblems(
  project: Project,
  cabinetId: string,
  panel: Panel,
): PanelProblem[] {
  const further = findProblems(project)
    .filter(isAbout(cabinetId))
    .filter(
      ({ severity, message }) =>
        severity === 'error' && !panel.problems.some((known) => known.message === message),
    )
  const ofPanel = further.filter((problem) => problem.panelId === panel.id)
  const elsewhere: PanelProblem = {
    severity: 'error',
    message: 'This cabinet has errors that are not about this panel. They are in the list of problems.',
  }
  return [...panel.problems, ...ofPanel, ...(further.length > ofPanel.length ? [elsewhere] : [])]
}

/**
 * Why the project may not be exported, written for the user, or undefined if it may. Every export
 * has to ask this first. Warnings never block.
 */
export function exportBlockedReason(project: Project): string | undefined {
  const errors = findProblems(project).filter((problem) => problem.severity === 'error').length
  if (!errors) return undefined
  return `Export blocked by ${errors} ${errors === 1 ? 'error' : 'errors'}. See Problems.`
}
