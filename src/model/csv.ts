import { groupPanels, materialLabel } from './cutList'
import { generatePanels } from './panels'
import type { Project } from './types'

const BYTE_ORDER_MARK = '\uFEFF'

const HEADER = [
  'Cabinet',
  'Panel',
  'Material',
  'Thickness',
  'Finished_Length',
  'Finished_Width',
  'Cut_Length',
  'Cut_Width',
  'Qty',
  'Banded_Long',
  'Banded_Short',
]

function csvField(value: string | number): string {
  if (typeof value === 'number') return String(value).replace('.', ',')
  // Spreadsheets run text that starts like this as a formula. A leading apostrophe prevents it.
  const text = /^\s*[=+\-@]/.test(value) ? `'${value}` : value
  return /[";\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text
}

/**
 * The cut list for all the project's cabinets (plan section 7). With semicolons and decimal commas,
 * as spreadsheets expect in countries that write 3,15.
 */
export function cutListCsv({ cabinets, settings }: Pick<Project, 'cabinets' | 'settings'>): string {
  const rows = cabinets.flatMap((cabinet) =>
    groupPanels(generatePanels(cabinet, settings), settings).map((group) => [
      cabinet.name,
      group.name,
      materialLabel(group),
      group.thickness,
      group.finished.length,
      group.finished.width,
      group.cut.length,
      group.cut.width,
      group.quantity,
      group.bandedLong,
      group.bandedShort,
    ]),
  )
  return BYTE_ORDER_MARK + [HEADER, ...rows].map((row) => `${row.map(csvField).join(';')}\r\n`).join('')
}
