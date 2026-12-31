import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { findFreeX } from './model/layout'
import { DEFAULT_OBSTACLE, DEFAULT_SETTINGS, DEFAULT_WALL, TEMPLATES } from './model/templates'
import type { Cabinet, Obstacle, Project, TemplateId, Wall } from './model/types'

interface ProjectStore {
  project: Project
  updateWall: (change: Partial<Wall>) => void
  /** Returns the new cabinet's id. */
  addCabinet: (template: TemplateId) => string
  updateCabinet: (
    id: string,
    change: Partial<
      Pick<Cabinet, 'name' | 'x' | 'heightAboveFloor' | 'width' | 'height' | 'depth'>
    >,
  ) => void
  /** Returns the copy's id. */
  duplicateCabinet: (id: string) => string
  deleteCabinet: (id: string) => void
  /** Returns the new obstacle's id. */
  addObstacle: () => string
  updateObstacle: (id: string, change: Partial<Omit<Obstacle, 'id'>>) => void
  deleteObstacle: (id: string) => void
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
  persist(
    (set) => ({
      project: { wall: DEFAULT_WALL, settings: DEFAULT_SETTINGS, cabinets: [] },
      updateWall: (change) =>
        set(({ project }) => ({ project: { ...project, wall: { ...project.wall, ...change } } })),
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
          const { wall, obstacles = [] } = project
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
      updateObstacle: (id, change) =>
        set(({ project }) => ({
          project: {
            ...project,
            obstacles: project.obstacles?.map((o) => (o.id === id ? { ...o, ...change } : o)),
          },
        })),
      deleteObstacle: (id) =>
        set(({ project }) => ({
          project: { ...project, obstacles: project.obstacles?.filter((o) => o.id !== id) },
        })),
    }),
    {
      name: 'cabinet-planner:project',
      version: 1,
      partialize: ({ project }) => ({ project }),
    },
  ),
)
