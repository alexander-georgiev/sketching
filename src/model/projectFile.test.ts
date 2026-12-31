import { describe, expect, it } from 'vitest'
import { CABINET_OPTION_IDS, CABINET_OPTIONS } from './cabinetOptions'
import { HANDLE_SPACINGS } from './handles'
import { normalizeProject, parseProject, projectFileName, serializeProject } from './projectFile'
import { DEFAULT_SETTINGS } from './templates'

const cabinet = {
  id: 'c1',
  template: 'base-two-doors',
  name: 'Мивка',
  onLegs: true,
  x: 250,
  heightAboveFloor: 0,
  width: 901,
  height: 800,
  depth: 500,
}
const content = {
  name: 'Гараж "1"',
  wall: { width: 3210, height: 2450 },
  settings: { ...DEFAULT_SETTINGS, doorGap: 4 },
  cabinets: [cabinet, { ...cabinet, id: 'c2', x: 1151 }],
  obstacles: [{ id: 'o1', name: 'Прозорец', x: 900, heightAboveFloor: 1100, width: 800, height: 700 }],
}

const fileWith = (project: unknown, envelope = {}) =>
  JSON.stringify({ format: 'cabinet-planner-project', formatVersion: 1, project, ...envelope })

describe('project file', () => {
  it('opens as the project that was saved, including fields this version does not know', () => {
    const project = normalizeProject(
      {
        ...content,
        future: [1],
        wall: { ...content.wall, future: 'a' },
        settings: { ...content.settings, future: null },
        cabinets: [{ ...cabinet, future: { b: 2 } }],
      },
      'p1',
    )
    expect(project).toMatchObject({ future: [1], wall: { future: 'a' }, cabinets: [{ future: { b: 2 } }] })
    expect(parseProject(serializeProject(project), 'p1')).toEqual(project)
  })

  it('fills missing fields with defaults', () => {
    const project = parseProject(
      fileWith({ wall: {}, settings: { doorGap: 4 }, cabinets: [{ id: 'c1', template: 'base-two-doors' }] }),
    )
    expect(project).toMatchObject({
      name: 'Project 1',
      wall: { width: 4000, height: 2600 },
      settings: { ...DEFAULT_SETTINGS, doorGap: 4 },
      obstacles: [],
      cabinets: [{ name: 'Base 800', x: 0, heightAboveFloor: 0, width: 800, height: 720, depth: 560 }],
    })
  })

  it('gives cabinets saved before legs were a choice the legs of their template', () => {
    const cabinets = ['base-two-doors', 'wardrobe'].map((template) => ({ id: template, template }))
    const project = parseProject(fileWith({ ...content, cabinets }))
    expect(project.cabinets.map((c) => c.onLegs)).toEqual([true, false])
  })

  it('makes columns as high as the wall', () => {
    const column = { ...content.obstacles[0], columnDepth: 400 }
    const { obstacles } = parseProject(fileWith({ ...content, obstacles: [column] }))
    expect(obstacles).toEqual([{ ...column, heightAboveFloor: 0, height: 2450 }])
  })

  const hardwareFrom = (hardwareValues: unknown) =>
    parseProject(fileWith({ ...content, settings: { hardwareValues } })).settings.hardwareValues

  it('keeps confirmed values, and opens projects saved before there were any', () => {
    const boltHoleDepth = { value: 12.5, confirmed: true }
    const { hardwareValues: _, ...earlierSettings } = DEFAULT_SETTINGS
    expect(parseProject(fileWith({ ...content, settings: earlierSettings })).settings).toEqual(
      DEFAULT_SETTINGS,
    )
    expect(hardwareFrom({ boltHoleDepth })).toEqual({
      ...DEFAULT_SETTINGS.hardwareValues,
      boltHoleDepth,
    })
  })

  it('does not take a confirmation without its value as confirming the default', () => {
    expect(hardwareFrom({ boltHoleDepth: { confirmed: true } }).boltHoleDepth).toEqual({
      value: 11,
      confirmed: false,
    })
  })

  it('keeps every option that the sidebar offers', () => {
    for (const id of CABINET_OPTION_IDS) {
      for (const { value } of CABINET_OPTIONS[id].choices) {
        const [opened] = parseProject(withCabinet({ template: 'base-one-door', [id]: value })).cabinets
        expect(opened![id]).toBe(value)
      }
    }
    for (const handleSpacing of HANDLE_SPACINGS) {
      const { settings } = parseProject(fileWith({ ...content, settings: { handleSpacing } }))
      expect(settings.handleSpacing).toBe(handleSpacing)
    }
  })

  const withCabinet = (change: object) => fileWith({ ...content, cabinets: [{ ...cabinet, ...change }] })

  it.each([
    ['text that is not JSON', '{"format": "cabinet-pl', /not valid JSON/],
    ['unrelated JSON', '{"name": "left-pad"}', /not a Cabinet Planner project/],
    ['JSON without an object', 'null', /not a Cabinet Planner project/],
    ['a newer format', fileWith(content, { formatVersion: 2 }), /newer version/],
    ['a damaged format version', fileWith(content, { formatVersion: '1' }), /format version/],
    ['no project', fileWith(undefined), /project is missing/],
    ['cabinets that are not a list', fileWith({ ...content, cabinets: {} }), /list of cabinets/],
    ['a name that is not text', fileWith({ ...content, name: 5 }), /project name/],
    ['NaN, which JSON stores as null', withCabinet({ width: NaN }), /width of cabinet 1 must be a number/],
    ['an infinite number', withCabinet({}).replace('"x":250', '"x":1e999'), /position of cabinet 1/],
    ['a number stored as text', withCabinet({ depth: '500' }), /depth of cabinet 1/],
    ['an absurd cabinet', withCabinet({ height: -720 }), /height of cabinet 1/],
    ['an absurd wall', fileWith({ ...content, wall: { width: 1e9, height: 2600 } }), /wall width/],
    ['an absurd setting', fileWith({ ...content, settings: { boardThickness: 900 } }), /boardThickness/],
    ['hardware values that are not a list', fileWith({ ...content, settings: { hardwareValues: null } }), /hardware values/],
    ['a damaged hardware value', fileWith({ ...content, settings: { hardwareValues: { boltHoleDepth: 11 } } }), /boltHoleDepth/],
    ['an absurd hardware value', fileWith({ ...content, settings: { hardwareValues: { boltHoleDepth: { value: 18 } } } }), /boltHoleDepth” must be a number from 5 to 16/],
    ['a confirmation that is not true or false', fileWith({ ...content, settings: { hardwareValues: { boltHoleDepth: { value: 11, confirmed: 'no' } } } }), /boltHoleDepth/],
    ['a handle size that does not exist', fileWith({ ...content, settings: { handleSpacing: 100 } }), /handleSpacing” must be one of: 96, 128/],
    ['a damaged option', withCabinet({ hingeSide: null }), /“Hinges” of cabinet 1 must be one of: left, right/],
    ['an unknown template', withCabinet({ template: 'constructor' }), /“constructor”, does not exist/],
    ['a damaged choice of legs', withCabinet({ onLegs: 'yes' }), /cabinet 1 is on legs/],
    ['a damaged column', fileWith({ ...content, obstacles: [{ ...content.obstacles[0], columnDepth: null }] }), /depth of obstacle 1/],
    ['a damaged obstacle', fileWith({ ...content, obstacles: [{ ...content.obstacles[0], width: null }] }), /width of obstacle 1/],
    ['duplicate cabinet ids', fileWith({ ...content, cabinets: [cabinet, cabinet] }), /same id, “c1”/],
  ])('rejects %s', (_, text, message) => {
    expect(() => parseProject(text)).toThrow(message)
  })

  it.each([
    ['Гаражна кухня', 'Гаражна кухня.json'],
    ['a/b\\c: "d"?', 'a-b-c- -d--.json'],
    ['con', '_con.json'],
    ['LPT1.old', '_LPT1.old.json'],
    ['Console', 'Console.json'],
    [' .. ', 'project.json'],
    ['Кухня. ', 'Кухня.json'],
  ])('names the file for %j safely on Windows', (name, fileName) => {
    expect(projectFileName(name)).toBe(fileName)
  })
})