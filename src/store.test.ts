import { beforeEach, expect, it, vi } from 'vitest'
import { CABINET_OPTIONS } from './model/cabinetOptions'
import { DEFAULT_SETTINGS, TEMPLATE_IDS, TEMPLATES } from './model/templates'

class FakeStorage {
  items = new Map<string, string>()
  full = false
  get length() {
    return this.items.size
  }
  key(index: number) {
    return [...this.items.keys()][index] ?? null
  }
  getItem(key: string) {
    return this.items.get(key) ?? null
  }
  setItem(key: string, value: string) {
    if (this.full) throw new DOMException('full', 'QuotaExceededError')
    this.items.set(key, value)
  }
  removeItem(key: string) {
    this.items.delete(key)
  }
}

const SINGLE_PROJECT_KEY = 'cabinet-planner:project'

let storage: FakeStorage

/** Starts the app in a new tab that shares the browser's storage. */
async function openTab() {
  vi.stubGlobal('sessionStorage', new FakeStorage())
  vi.resetModules()
  return (await import('./store')).useProjectStore
}

beforeEach(() => {
  storage = new FakeStorage()
  vi.stubGlobal('localStorage', storage)
})

it('keeps changes to one project out of the others, also after reloading', async () => {
  const store = await openTab()
  store.getState().addCabinet('base-two-doors')
  const original = store.getState().project

  store.getState().duplicateProject()
  const copyId = store.getState().project.id
  store.getState().updateWall({ width: 3000 })
  store.getState().updateCabinet(original.cabinets[0]!.id, { width: 600 })
  const copy = store.getState().project

  const reloaded = await openTab()
  expect(reloaded.getState().project).toEqual(copy)
  reloaded.getState().openProject(original.id)
  expect(reloaded.getState().project).toEqual(original)
  expect(copyId).not.toBe(original.id)
})

it('loads every template with every option and extreme size that the sidebar offers', async () => {
  const store = await openTab()
  const { addCabinet, updateCabinet } = store.getState()
  for (const template of TEMPLATE_IDS) {
    const { limits, options } = TEMPLATES[template]
    addCabinet(template)
    for (const end of ['min', 'max'] as const) {
      updateCabinet(addCabinet(template), {
        width: limits.width[end],
        height: limits.height[end],
        depth: limits.depth[end],
      })
    }
    for (const option of options) {
      for (const { value } of CABINET_OPTIONS[option].choices) {
        updateCabinet(addCabinet(template), { [option]: value })
      }
    }
  }
  const { project } = store.getState()
  const reloaded = (await openTab()).getState()
  expect(reloaded.notice).toBeUndefined()
  expect(reloaded.project).toEqual(project)
})

it('keeps the changes of two tabs with different projects', async () => {
  const first = await openTab()
  const firstId = first.getState().project.id
  const second = await openTab()
  second.getState().createProject()
  const secondId = second.getState().project.id

  first.getState().updateWall({ width: 1111 })
  second.getState().updateWall({ width: 2222 })
  first.getState().updateWall({ height: 2000 })

  const { project, otherProjects } = (await openTab()).getState()
  const walls = Object.fromEntries([project, ...otherProjects].map((p) => [p.id, p.wall]))
  expect(walls).toEqual({
    [firstId]: { width: 1111, height: 2000 },
    [secondId]: { width: 2222, height: 2600 },
  })
})

it('migrates the single project of the earlier version once', async () => {
  const project = {
    wall: { width: 3333, height: 2500 },
    settings: DEFAULT_SETTINGS,
    cabinets: [
      { id: 'c1', template: 'base-two-doors', x: 0, name: 'Base', width: 700, height: 720, depth: 560 },
    ],
    obstacles: [{ id: 'o1', name: 'Socket', x: 0, heightAboveFloor: 300, width: 80, height: 80 }],
  }
  storage.setItem(SINGLE_PROJECT_KEY, JSON.stringify({ state: { project }, version: 1 }))

  // Until the new copy is saved, the old one has to stay.
  storage.full = true
  expect((await openTab()).getState().project).toMatchObject(project)
  expect(storage.getItem(SINGLE_PROJECT_KEY)).not.toBeNull()

  storage.full = false
  await openTab()
  const { project: migrated, otherProjects } = (await openTab()).getState()
  expect(migrated).toMatchObject(project)
  expect(otherProjects).toEqual([])
  expect(storage.getItem(SINGLE_PROJECT_KEY)).toBeNull()
})

it('leaves saved data it cannot read untouched, and says so', async () => {
  const key = 'cabinet-planner:project:newer'
  const text = JSON.stringify({ format: 'cabinet-planner-project', formatVersion: 99, project: {} })
  storage.setItem(key, text)

  const store = await openTab()
  store.getState().updateWall({ width: 3000 })
  expect(store.getState().notice).toMatch(/newer version/)
  expect(storage.getItem(key)).toBe(text)
})

it('says when changes are not saved, keeps them, and saves them once there is room', async () => {
  const store = await openTab()
  storage.full = true
  store.getState().updateWall({ width: 3000 })
  const { id } = store.getState().project
  expect(store.getState().saveError).toMatch(/not being saved in “Project 1”/)

  store.getState().createProject()
  storage.full = false
  store.getState().updateWall({ width: 3500 })
  expect(store.getState().saveError).toBeUndefined()

  const reloaded = await openTab()
  reloaded.getState().openProject(id)
  expect(reloaded.getState().project.wall.width).toBe(3000)
})

it('works without browser storage', async () => {
  vi.stubGlobal('localStorage', undefined)
  const store = await openTab()
  expect(store.getState().saveError).toMatch(/not being saved/)
  store.getState().updateWall({ width: 3000 })
  expect(store.getState().project.wall.width).toBe(3000)
})

it('opens another project after deleting the current one, or a new one after the last', async () => {
  const store = await openTab()
  const first = store.getState().project
  store.getState().createProject()
  store.getState().updateWall({ width: 3000 })

  store.getState().deleteProject(store.getState().project.id)
  expect(store.getState().project).toBe(first)

  store.getState().deleteProject(first.id)
  const { project } = store.getState()
  expect(project.id).not.toBe(first.id)
  expect(project.cabinets).toEqual([])

  const { project: reloaded, otherProjects } = (await openTab()).getState()
  expect(reloaded).toEqual(project)
  expect(otherProjects).toEqual([])
})
it('keeps columns as high as the wall, and puts a new one where nothing is in its way', async () => {
  const store = await openTab()
  store.getState().addCabinet('base-two-doors')
  store.getState().addColumn()
  store.getState().updateWall({ height: 2400 })
  expect(store.getState().project.obstacles).toMatchObject([
    { x: 800, width: 400, columnDepth: 400, heightAboveFloor: 0, height: 2400 },
  ])
})
