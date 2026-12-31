import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { DEFAULT_SETTINGS, DEFAULT_WALL, TEMPLATES } from './model/templates'
import type { Cabinet, Project, TemplateId, Wall } from './model/types'

interface ProjectStore {
  project: Project
  updateWall: (change: Partial<Wall>) => void
  addCabinet: (template: TemplateId) => void
  updateCabinet: (
    id: string,
    change: Partial<Pick<Cabinet, 'name' | 'width' | 'height' | 'depth'>>,
  ) => void
}

export const useProjectStore = create<ProjectStore>()(
  persist(
    (set) => ({
      project: { wall: DEFAULT_WALL, settings: DEFAULT_SETTINGS, cabinets: [] },
      updateWall: (change) =>
        set(({ project }) => ({ project: { ...project, wall: { ...project.wall, ...change } } })),
      addCabinet: (template) =>
        set(({ project }) => ({
          project: {
            ...project,
            cabinets: [
              ...project.cabinets,
              { id: crypto.randomUUID(), template, x: 0, ...TEMPLATES[template].defaults },
            ],
          },
        })),
      updateCabinet: (id, change) =>
        set(({ project }) => ({
          project: {
            ...project,
            cabinets: project.cabinets.map((c) => (c.id === id ? { ...c, ...change } : c)),
          },
        })),
    }),
    {
      name: 'cabinet-planner:project',
      version: 1,
      partialize: ({ project }) => ({ project }),
    },
  ),
)
