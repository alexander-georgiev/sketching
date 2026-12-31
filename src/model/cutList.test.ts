import { describe, expect, it } from 'vitest'
import { cutListCsv } from './csv'
import { groupPanels } from './cutList'
import { generatePanels } from './panels'
import { DEFAULT_SETTINGS, TEMPLATES } from './templates'
import type { Cabinet, Settings } from './types'

const base: Cabinet = {
  id: 'c1',
  template: 'base-two-doors',
  x: 0,
  ...TEMPLATES['base-two-doors'].defaults,
}

const csv = (...cabinets: Cabinet[]) => cutListCsv({ cabinets, settings: DEFAULT_SETTINGS })

const PLAN_CSV = [
  '\uFEFFCabinet,Panel,Material,Thickness,Finished_Length,Finished_Width,Cut_Length,Cut_Width,Qty,Banded_Long,Banded_Short',
  'Base 800,Side,White 18,18,720,560,720,559,2,1,0',
  'Base 800,Bottom,White 18,18,764,560,764,559,1,1,0',
  'Base 800,Top rail (front),White 18,18,764,100,764,99,1,1,0',
  'Base 800,Top rail (rear),White 18,18,764,100,764,100,1,0,0',
  'Base 800,Adjustable shelf,White 18,18,762,540,762,539,1,1,0',
  'Base 800,Door,White 18,18,717,397,715,395,2,2,2',
  'Base 800,Thin back,Back 3,3,798,718,798,718,1,0,0',
  '',
].join('\r\n')

describe('panel groups', () => {
  it('keeps panels of the same size with different banding separate', () => {
    const panels = generatePanels(base, DEFAULT_SETTINGS)
      .filter((p) => p.kind === 'door')
      .map((p) => (p.id === 'door-left' ? { ...p, bandedEdges: ['left' as const] } : p))

    expect(groupPanels(panels, DEFAULT_SETTINGS)).toMatchObject([
      { quantity: 1, bandedLong: 1, bandedShort: 0, cut: { length: 717, width: 396 } },
      { quantity: 1, bandedLong: 2, bandedShort: 2, cut: { length: 715, width: 395 } },
    ])
  })
})

describe('CSV cut list', () => {
  it('matches the plan for the default two-door base cabinet', () => {
    expect(csv(base)).toBe(PLAN_CSV)
  })

  it('works for a project saved before the banding thickness was a setting', () => {
    const { bandingThickness: _, ...saved } = DEFAULT_SETTINGS
    expect(cutListCsv({ cabinets: [base], settings: saved as Settings })).toBe(PLAN_CSV)
  })

  it('does not merge cabinets that share a name', () => {
    const sides = csv(base, { ...base, id: 'c2' })
      .split('\r\n')
      .filter((row) => row.includes(',Side,'))
    expect(sides).toEqual(Array(2).fill('Base 800,Side,White 18,18,720,560,720,559,2,1,0'))
  })

  it.each([
    ['Долен шкаф - 800', 'Долен шкаф - 800'],
    ['Sink, left', '"Sink, left"'],
    ['The "big" one', '"The ""big"" one"'],
    ['Two\nlines', '"Two\nlines"'],
    ['=1+1', "'=1+1"],
    ['+1', "'+1"],
    ['-1', "'-1"],
    ['@SUM(A1)', "'@SUM(A1)"],
    ['=HYPERLINK("x","y")', `"'=HYPERLINK(""x"",""y"")"`],
  ])('writes the cabinet name %j as %s', (name, field) => {
    expect(csv({ ...base, name })).toContain(`\r\n${field},Side,`)
  })
})
