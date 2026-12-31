import type { StateCreator, StoreApi } from 'zustand'
import {
  newProject,
  normalizeProject,
  parseJson,
  parseProject,
  ProjectDataError,
  serializeProject,
} from './model/projectFile'
import type { Project } from './model/types'

/** Each project has its own key, so tabs with different projects never write to the same one. */
const PROJECT_KEY_PREFIX = 'cabinet-planner:project:'
/** In sessionStorage for reloading this tab, and in localStorage for the next new one. */
const CURRENT_KEY = 'cabinet-planner:current-project'
/** Where the app kept its only project before there could be several. */
const SINGLE_PROJECT_KEY = 'cabinet-planner:project'

export interface PersistedState {
  project: Project
  /** Every project except the current one, most recently used last. */
  otherProjects: Project[]
  /** Set for as long as some changes could not be saved in the browser. */
  saveError: string | undefined
  notice: string | undefined
}

/** Loads all projects when the store is created, then saves the ones that change. */
export function persistProjects<S extends PersistedState>(
  initializer: StateCreator<S>,
): StateCreator<S> {
  return (set, get, api) => {
    const store = api as unknown as StoreApi<PersistedState>
    /** The projects exactly as they are in localStorage. */
    const saved = new Map<string, Project>()
    let singleProjectId: string | undefined

    function load(): Partial<PersistedState> {
      const projects: Project[] = []
      const problems: string[] = []
      const read = (parse: () => Project) => {
        try {
          const project = parse()
          projects.push(project)
          return project
        } catch (error) {
          if (!(error instanceof ProjectDataError)) throw error
          problems.push(error.message)
        }
      }

      let currentIds: (string | null)[] = []
      try {
        const keys = Array.from({ length: localStorage.length }, (_, i) => localStorage.key(i)!)
        for (const key of keys.filter((k) => k.startsWith(PROJECT_KEY_PREFIX))) {
          const id = key.slice(PROJECT_KEY_PREFIX.length)
          const project = read(() => parseProject(localStorage.getItem(key)!, id))
          if (project) saved.set(id, project)
        }

        const single = localStorage.getItem(SINGLE_PROJECT_KEY)
        if (single !== null) {
          singleProjectId = read(() => {
            const data = parseJson(single) as { state?: { project?: unknown } } | null
            return normalizeProject(data?.state?.project, crypto.randomUUID())
          })?.id
        }

        currentIds = [sessionStorage.getItem(CURRENT_KEY), localStorage.getItem(CURRENT_KEY)]
      } catch {
        // Storage is unavailable. The first save fails too, and that tells the user.
      }

      projects.sort((a, b) => a.name.localeCompare(b.name))
      const project =
        currentIds.map((id) => projects.find((p) => p.id === id)).find(Boolean) ?? projects[0]
      return {
        ...(project && { project, otherProjects: projects.filter((p) => p !== project) }),
        notice: problems.length
          ? `Some saved data could not be read and was left as it is. ${problems.join(' ')}`
          : undefined,
      }
    }

    /** Returns the message for the user when something could not be saved. */
    function save({ project, otherProjects }: PersistedState): string | undefined {
      const projects = [project, ...otherProjects]
      const isGone = (id: string) => !projects.some((p) => p.id === id)
      const writeChanged = () =>
        projects.filter(
          (p) =>
            saved.get(p.id) !== p &&
            !succeeds(() => {
              localStorage.setItem(PROJECT_KEY_PREFIX + p.id, serializeProject(p))
              saved.set(p.id, p)
            }),
        )

      // Written before deleting, so that other tabs always have a project left to switch to.
      let unsaved = writeChanged()
      const deleted = [...saved.keys()].filter(isGone)
      for (const id of deleted) {
        succeeds(() => {
          localStorage.removeItem(PROJECT_KEY_PREFIX + id)
          saved.delete(id)
        })
      }
      if (unsaved.length && deleted.length) unsaved = writeChanged()

      if (singleProjectId && (saved.has(singleProjectId) || isGone(singleProjectId))) {
        succeeds(() => localStorage.removeItem(SINGLE_PROJECT_KEY))
        singleProjectId = undefined
      }
      succeeds(() => sessionStorage.setItem(CURRENT_KEY, project.id))
      succeeds(() => localStorage.setItem(CURRENT_KEY, project.id))

      if (!unsaved.length) return undefined
      const names = unsaved.map((p) => `“${p.name}”`).join(', ')
      return `Changes are not being saved in ${names}, because the browser's storage is full or unavailable. Save to a file before closing this page.`
    }

    function followOtherTab(key: string) {
      const id = key.slice(PROJECT_KEY_PREFIX.length)
      const { project, otherProjects } = store.getState()
      const text = localStorage.getItem(key)

      if (text === null) {
        saved.delete(id)
        const remaining = otherProjects.filter((p) => p.id !== id)
        store.setState(
          project.id === id
            ? {
                ...withoutCurrent(remaining),
                notice: `“${project.name}” was deleted in another tab.`,
              }
            : { otherProjects: remaining },
        )
        return
      }

      let changed: Project
      try {
        changed = parseProject(text, id)
      } catch {
        return
      }
      saved.set(id, changed)
      if (project.id === id) {
        store.setState({ project: changed })
      } else if (otherProjects.some((p) => p.id === id)) {
        store.setState({ otherProjects: otherProjects.map((p) => (p.id === id ? changed : p)) })
      } else {
        store.setState({ otherProjects: [changed, ...otherProjects] })
      }
    }

    store.subscribe((state, previous) => {
      if (state.project === previous.project && state.otherProjects === previous.otherProjects) {
        return
      }
      const saveError = save(state)
      if (saveError !== state.saveError) store.setState({ saveError })
    })
    if (typeof window !== 'undefined') {
      window.addEventListener('storage', ({ key }) => {
        if (key?.startsWith(PROJECT_KEY_PREFIX)) followOtherTab(key)
      })
    }

    const state = { ...initializer(set, get, api), ...load() }
    return { ...state, saveError: save(state) }
  }
}

/** The state after the current project is deleted: the last used one opens, or a new empty one. */
export function withoutCurrent(
  otherProjects: Project[],
): Pick<PersistedState, 'project' | 'otherProjects'> {
  return {
    project: otherProjects.at(-1) ?? newProject('Project 1'),
    otherProjects: otherProjects.slice(0, -1),
  }
}

function succeeds(action: () => void): boolean {
  try {
    action()
    return true
  } catch {
    return false
  }
}