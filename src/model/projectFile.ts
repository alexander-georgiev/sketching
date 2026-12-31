import { CABINET_OPTION_IDS, CABINET_OPTIONS } from './cabinetOptions'
import { HANDLE_SPACINGS } from './handles'
import { DEFAULT_HARDWARE_VALUES, HARDWARE_VALUE_IDS, HARDWARE_VALUES } from './hardware'
import { fitColumns } from './layout'
import {
  COLUMN_MAX_DEPTH,
  DEFAULT_SETTINGS,
  DEFAULT_WALL,
  OBSTACLE_MIN_SIZE,
  TEMPLATES,
  WALL_LIMITS,
  type Range,
} from './templates'
import type { Cabinet, Obstacle, Project, Settings, TemplateId, Wall } from './types'

const FORMAT = 'cabinet-planner-project'
const FORMAT_VERSION = 1

/** The message is written for the user. */
export class ProjectDataError extends Error {}

type Data = Record<string, unknown>

const SETTINGS_LIMITS: Partial<Record<string, Range>> = {
  boardThickness: { min: 3, max: 50 },
  thinBackThickness: { min: 1, max: 50 },
  doorGap: { min: 0, max: 50 },
  legHeight: { min: 0, max: 1000 },
  countertopThickness: { min: 10, max: 100 },
}
const OTHER_SETTING_LIMITS: Range = { min: 0, max: 10000 }

const POSITION_LIMITS: Range = { min: -WALL_LIMITS.width.max, max: WALL_LIMITS.width.max }
const HEIGHT_LIMITS: Range = { min: 0, max: WALL_LIMITS.height.max }

function readObject(value: unknown, what: string): Data {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new ProjectDataError(`${what} is missing or damaged.`)
  }
  return value as Data
}

function readList(value: unknown, what: string): unknown[] {
  if (!Array.isArray(value)) throw new ProjectDataError(`${what} is missing or damaged.`)
  return value
}

function readText(value: unknown, what: string): string {
  if (typeof value !== 'string' || !value.trim()) {
    throw new ProjectDataError(`${what} is missing or is not text.`)
  }
  return value
}

function readNumber(value: unknown, { min, max }: Range, what: string): number {
  if (typeof value !== 'number' || !(value >= min && value <= max)) {
    throw new ProjectDataError(`${what} must be a number from ${min} to ${max}.`)
  }
  return value
}

function readChoice<T>(value: unknown, choices: readonly T[], what: string): T {
  if (!choices.includes(value as T)) {
    throw new ProjectDataError(`${what} must be one of: ${choices.join(', ')}.`)
  }
  return value as T
}

/**
 * The only way for saved data, from the browser or a file, to become a project.
 *
 * Missing fields get their defaults, wrong ones throw a ProjectDataError, and fields this version
 * does not know are kept. To add a field, put its default before the spread of the saved data and
 * read it after, so that `null` or a wrong type is rejected rather than replaced.
 */
export function normalizeProject(raw: unknown, id: string): Project {
  const data: Data = {
    name: 'Project 1',
    settings: {},
    obstacles: [],
    ...readObject(raw, 'The project'),
  }
  const cabinets = readList(data.cabinets, 'The list of cabinets').map(normalizeCabinet)

  const wall = normalizeWall(data.wall)
  const obstacles = fitColumns(
    readList(data.obstacles, 'The list of obstacles').map(normalizeObstacle),
    wall,
  )
  rejectSharedIds(cabinets, 'cabinets')
  rejectSharedIds(obstacles, 'obstacles')

  return {
    ...data,
    id,
    name: readText(data.name, 'The project name'),
    wall,
    settings: normalizeSettings(data.settings),
    cabinets,
    obstacles,
  }
}

function rejectSharedIds(items: { id: string }[], what: string) {
  const ids = new Set<string>()
  for (const { id } of items) {
    if (ids.has(id)) throw new ProjectDataError(`Two ${what} have the same id, “${id}”.`)
    ids.add(id)
  }
}

function normalizeWall(raw: unknown): Wall {
  const data: Data = { ...DEFAULT_WALL, ...readObject(raw, 'The wall') }
  return {
    ...data,
    width: readNumber(data.width, WALL_LIMITS.width, 'The wall width'),
    height: readNumber(data.height, WALL_LIMITS.height, 'The wall height'),
  }
}

/** Covers every setting in DEFAULT_SETTINGS. One that is not a plain value needs its own check. */
function normalizeSettings(raw: unknown): Settings {
  const data: Data = { ...DEFAULT_SETTINGS, ...readObject(raw, 'The list of settings') }
  for (const [key, defaultValue] of Object.entries<unknown>({ ...DEFAULT_SETTINGS })) {
    const what = `The setting “${key}”`
    if (typeof defaultValue === 'number') {
      readNumber(data[key], SETTINGS_LIMITS[key] ?? OTHER_SETTING_LIMITS, what)
    } else if (typeof data[key] !== typeof defaultValue) {
      throw new ProjectDataError(`${what} is damaged.`)
    }
  }
  readChoice(data.handleSpacing, HANDLE_SPACINGS, 'The setting “handleSpacing”')
  const hardwareValues = normalizeHardwareValues(data.hardwareValues)
  return { ...data, hardwareValues } as unknown as Settings
}

function normalizeHardwareValues(raw: unknown): Settings['hardwareValues'] {
  const values: Data = {
    ...DEFAULT_HARDWARE_VALUES,
    ...readObject(raw, 'The list of hardware values'),
  }
  for (const id of HARDWARE_VALUE_IDS) {
    const what = `The hardware value “${id}”`
    const saved = readObject(values[id], what)
    const data: Data = { ...DEFAULT_HARDWARE_VALUES[id], ...saved }
    if (typeof data.confirmed !== 'boolean') throw new ProjectDataError(`${what} is damaged.`)
    values[id] = {
      ...data,
      value: readNumber(data.value, HARDWARE_VALUES[id].range, what),
      // A confirmation without its value says nothing about the default.
      confirmed: data.confirmed && 'value' in saved,
    }
  }
  return values as Settings['hardwareValues']
}

function normalizeCabinet(raw: unknown, index: number): Cabinet {
  const what = `cabinet ${index + 1}`
  const saved = readObject(raw, `The data of ${what}`)
  const template = readText(saved.template, `The template of ${what}`)
  if (!isTemplateId(template)) {
    throw new ProjectDataError(
      `The template of ${what}, “${template}”, does not exist in this version of Cabinet Planner.`,
    )
  }
  const { defaults, limits } = TEMPLATES[template]
  const data: Data = { x: 0, ...defaults, ...saved }
  if (typeof data.onLegs !== 'boolean') {
    throw new ProjectDataError(`Whether ${what} is on legs is damaged.`)
  }
  // A missing option stays missing, which means its default.
  for (const id of CABINET_OPTION_IDS.filter((option) => option in saved)) {
    const { label, choices } = CABINET_OPTIONS[id]
    readChoice<unknown>(
      saved[id],
      choices.map((choice) => choice.value),
      `The option “${label}” of ${what}`,
    )
  }

  return {
    ...data,
    id: readText(data.id, `The id of ${what}`),
    template,
    name: readText(data.name, `The name of ${what}`),
    onLegs: data.onLegs,
    x: readNumber(data.x, POSITION_LIMITS, `The position of ${what}`),
    heightAboveFloor: readNumber(
      data.heightAboveFloor,
      HEIGHT_LIMITS,
      `The height above the floor of ${what}`,
    ),
    width: readNumber(data.width, limits.width, `The width of ${what}`),
    height: readNumber(data.height, limits.height, `The height of ${what}`),
    depth: readNumber(data.depth, limits.depth, `The depth of ${what}`),
  }
}

function normalizeObstacle(raw: unknown, index: number): Obstacle {
  const what = `obstacle ${index + 1}`
  const data = readObject(raw, `The data of ${what}`)
  const sizeUpTo = (max: number): Range => ({ min: OBSTACLE_MIN_SIZE, max })
  return {
    ...data,
    id: readText(data.id, `The id of ${what}`),
    name: readText(data.name, `The name of ${what}`),
    x: readNumber(data.x, POSITION_LIMITS, `The position of ${what}`),
    heightAboveFloor: readNumber(
      data.heightAboveFloor,
      HEIGHT_LIMITS,
      `The height above the floor of ${what}`,
    ),
    width: readNumber(data.width, sizeUpTo(WALL_LIMITS.width.max), `The width of ${what}`),
    height: readNumber(data.height, sizeUpTo(WALL_LIMITS.height.max), `The height of ${what}`),
    ...('columnDepth' in data && {
      columnDepth: readNumber(data.columnDepth, sizeUpTo(COLUMN_MAX_DEPTH), `The depth of ${what}`),
    }),
  }
}

function isTemplateId(value: string): value is TemplateId {
  return Object.hasOwn(TEMPLATES, value)
}

export function newProject(name: string): Project {
  return normalizeProject({ name, wall: {}, cabinets: [] }, crypto.randomUUID())
}

export function parseJson(text: string): unknown {
  try {
    return JSON.parse(text)
  } catch {
    throw new ProjectDataError('It is not valid JSON, so it is damaged or not a project file.')
  }
}

/** The id is left out, because it only identifies the project within one browser. */
export function serializeProject({ id: _, ...project }: Project): string {
  return JSON.stringify({ format: FORMAT, formatVersion: FORMAT_VERSION, project }, null, 2)
}

/** Throws a ProjectDataError when the text is not a usable project. */
export function parseProject(text: string, id: string = crypto.randomUUID()): Project {
  const file = parseJson(text) as Partial<Data> | null
  if (file?.format !== FORMAT) {
    throw new ProjectDataError('It is not a Cabinet Planner project.')
  }
  const version = file.formatVersion
  if (typeof version !== 'number' || !Number.isInteger(version) || version < 1) {
    throw new ProjectDataError('Its format version is missing or damaged.')
  }
  if (version > FORMAT_VERSION) {
    throw new ProjectDataError(
      `It was saved by a newer version of Cabinet Planner (format ${version}; this version reads up to ${FORMAT_VERSION}).`,
    )
  }
  return normalizeProject(file.project, id)
}

const RESERVED_ON_WINDOWS = /^(con|prn|aux|nul|conin\$|conout\$|(com|lpt)[0-9¹²³])\s*(\.|$)/i

export function projectFileName(name: string, extension: 'json' | 'pdf' = 'json'): string {
  const safe = [...name.normalize('NFC').replace(/[<>:"/\\|?*]|\p{C}/gu, '-')]
    // Keeps Cyrillic names under the 255-byte limit of other systems too.
    .slice(0, 60)
    .join('')
    .replace(/^[\s.]+|[\s.]+$/g, '')
  return `${RESERVED_ON_WINDOWS.test(safe) ? '_' : ''}${safe || 'project'}.${extension}`
}