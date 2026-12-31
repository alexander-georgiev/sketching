import { create } from 'zustand'
import type { CabinetOptionId } from './model/cabinetOptions'
import { findFreeColumnX, findFreeX, fitColumns } from './model/layout'
import { newProject } from './model/projectFile'
import { DEFAULT_COLUMN, DEFAULT_OBSTACLE, TEMPLATES } from './model/templates'
import type {
  Cabinet,
  HardwareValue,
  HardwareValueId,
  Obstacle,
  Project,
  Settings,
  TemplateId,
  Wall,
} from './model/types'
import { persistProjects, withoutCurrent, type PersistedState } from './persistProjects'

interface ProjectStore extends PersistedState {
  updateWall: (change: Partial<Wall>) => void
  updateSettings: (
    change: Partial<
      Pick<Settings, 'doorGap' | 'handleSpacing' | 'shelfSpanLimit' | 'countertopThickness'>
    >,
  ) => void
  updateHardwareValue: (id: HardwareValueId, value: HardwareValue) => void
  /** Returns the new cabinet's id. */
  addCabinet: (template: TemplateId) => string
  updateCabinet: (
    id: string,
    change: Partial<
      Pick<
        Cabinet,
        | 'name'
        | 'x'
        | 'onLegs'
        | 'heightAboveFloor'
        | 'width'
        | 'height'
        | 'depth'
        | CabinetOptionId
      >
    >,
  ) => void
  /** Returns the copy's id. */
  duplicateCabinet: (id: string) => string
  deleteCabinet: (id: string) => void
  /** Returns the new obstacle's id. */
  addObstacle: () => string
  /** Returns the new column's id. */
  addColumn: () => string
  updateObstacle: (id: string, change: Partial<Omit<Obstacle, 'id'>>) => void
  deleteObstacle: (id: string) => void
  createProject: () => void
  /** Adds a project from outside the browser and opens it. */
  addProject: (project: Project) => void
  openProject: (id: string) => void
  renameProject: (name: string) => void
  duplicateProject: () => void
  deleteProject: (id: string) => void
  setNotice: (notice: string | undefined) => void
}

/** Adds a number to a name that is taken, because overlap messages identify items by name. */
function uniqueName(name: string, items: { name: string }[]) {
  const taken = new Set(items.map((item) => item.name))
  const stem = name.replace(/ \(\d+\)$/, '')
  let result = name
  for (let n = 2; taken.has(result); n++) result = `${stem} (${n})`
  return result
}

function withNewCabinet(project: Project, cabinet: Cabinet): Project {
  const placed = {
    ...cabinet,
    name: uniqueName(cabinet.name, project.cabinets),
    x: findFreeX(cabinet, project),
  }
  return { ...project, cabinets: [...project.cabinets, placed] }
}

export const useProjectStore = create<ProjectStore>()(
  persistProjects(
    (set) => ({
      project: newProject('Project 1'),
      updateWall: (change) =>
        set(({ project }) => {
          const wall = { ...project.wall, ...change }
          return { project: { ...project, wall, obstacles: fitColumns(project.obstacles, wall) } }
        }),
      updateSettings: (change) =>
        set(({ project }) => ({
          project: { ...project, settings: { ...project.settings, ...change } },
        })),
      updateHardwareValue: (id, value) =>
        set(({ project }) => {
          const { settings } = project
          const hardwareValues = { ...settings.hardwareValues, [id]: value }
          return { project: { ...project, settings: { ...settings, hardwareValues } } }
        }),
      addCabinet: (template) => {
        const id = crypto.randomUUID()
        set(({ project }) => ({
          project: withNewCabinet(project, { id, template, x: 0, ...TEMPLATES[template].defaults }),
        }))
        return id
      },
      updateCabinet: (id, change) =>
        set(({ project }) => ({
          project: {
            ...project,
            cabinets: project.cabinets.map((c) => (c.id === id ? { ...c, ...change } : c)),
          },
        })),
      duplicateCabinet: (id) => {
        const copyId = crypto.randomUUID()
        set(({ project }) => {
          const source = project.cabinets.find((c) => c.id === id)
          return source ? { project: withNewCabinet(project, { ...source, id: copyId }) } : {}
        })
        return copyId
      },
      deleteCabinet: (id) =>
        set(({ project }) => ({
          project: { ...project, cabinets: project.cabinets.filter((c) => c.id !== id) },
        })),
      addObstacle: () => {
        const id = crypto.randomUUID()
        set(({ project }) => {
          const { wall, obstacles } = project
          const { name, height, heightAboveFloor } = DEFAULT_OBSTACLE
          const obstacle: Obstacle = {
            ...DEFAULT_OBSTACLE,
            id,
            name: uniqueName(name, obstacles),
            heightAboveFloor: Math.min(heightAboveFloor, wall.height - height),
          }
          return { project: { ...project, obstacles: [...obstacles, obstacle] } }
        })
        return id
      },
      addColumn: () => {
        const id = crypto.randomUUID()
        set(({ project }) => {
          const { wall, obstacles } = project
          const column: Obstacle = {
            ...DEFAULT_COLUMN,
            id,
            name: uniqueName(DEFAULT_COLUMN.name, obstacles),
            x: findFreeColumnX(DEFAULT_COLUMN.width, project),
            heightAboveFloor: 0,
            height: wall.height,
          }
          return { project: { ...project, obstacles: [...obstacles, column] } }
        })
        return id
      },
      updateObstacle: (id, change) =>
        set(({ project }) => ({
          project: {
            ...project,
            obstacles: project.obstacles.map((o) => (o.id === id ? { ...o, ...change } : o)),
          },
        })),
      deleteObstacle: (id) =>
        set(({ project }) => ({
          project: { ...project, obstacles: project.obstacles.filter((o) => o.id !== id) },
        })),

      otherProjects: [],
      saveError: undefined,
      notice: undefined,
      createProject: () => set((state) => switchTo(state, newProject(freeName(state, 'Project', 1)))),
      addProject: (project) => set((state) => switchTo(state, project)),
      openProject: (id) =>
        set((state) => {
          const project = state.otherProjects.find((p) => p.id === id)
          return project ? switchTo(state, project) : state
        }),
      renameProject: (name) => set(({ project }) => ({ project: { ...project, name } })),
      duplicateProject: () =>
        set((state) =>
          switchTo(state, {
            ...structuredClone(state.project),
            id: crypto.randomUUID(),
            name: freeName(state, `${state.project.name} copy`),
          }),
        ),
      deleteProject: (id) =>
        set(({ project, otherProjects }) =>
          project.id === id
            ? withoutCurrent(otherProjects)
            : { otherProjects: otherProjects.filter((p) => p.id !== id) },
        ),
      setNotice: (notice) => set({ notice }),
    }),
  ),
)

function switchTo({ project, otherProjects }: PersistedState, next: Project) {
  return {
    project: next,
    otherProjects: [...otherProjects.filter((p) => p.id !== next.id), project],
    notice: undefined,
  }
}

/** Adds a number to the name when it is taken, or always when `first` is given. */
function freeName({ project, otherProjects }: PersistedState, base: string, first?: number) {
  const taken = new Set([project, ...otherProjects].map((p) => p.name))
  let name = first === undefined ? base : `${base} ${first}`
  for (let number = (first ?? 1) + 1; taken.has(name); number++) name = `${base} ${number}`
  return name
}