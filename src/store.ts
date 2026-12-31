import { create } from 'zustand'
import { newProject } from './model/projectFile'
import { TEMPLATES } from './model/templates'
import type { Cabinet, Project, TemplateId, Wall } from './model/types'
import { persistProjects, withoutCurrent, type PersistedState } from './persistProjects'

interface ProjectStore extends PersistedState {
  updateWall: (change: Partial<Wall>) => void
  addCabinet: (template: TemplateId) => void
  updateCabinet: (
    id: string,
    change: Partial<Pick<Cabinet, 'name' | 'width' | 'height' | 'depth'>>,
  ) => void
  createProject: () => void
  /** Adds a project from outside the browser and opens it. */
  addProject: (project: Project) => void
  openProject: (id: string) => void
  renameProject: (name: string) => void
  duplicateProject: () => void
  deleteProject: (id: string) => void
  setNotice: (notice: string | undefined) => void
}

export const useProjectStore = create<ProjectStore>()(
  persistProjects(
    (set) => ({
      project: newProject('Project 1'),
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