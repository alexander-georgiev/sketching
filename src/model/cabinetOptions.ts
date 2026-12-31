import { HANDLE_SPACINGS, type HandleSpacing } from './handles'
import type { Cabinet } from './types'

interface CabinetOption<V extends string | number> {
  label: string
  /** Used when the cabinet has no saved choice. */
  default: NoInfer<V>
  choices: readonly { value: V; label: string }[]
}

const option = <const V extends string | number>(definition: CabinetOption<V>) => definition

/**
 * Choices a cabinet can have besides its name, position and size. An entry here is enough to save,
 * load and check an option. The sidebar shows it for the templates that list it in `options`.
 */
export const CABINET_OPTIONS = {
  doorCount: option({
    label: 'Doors',
    default: 2,
    choices: [
      { value: 1, label: 'One' },
      { value: 2, label: 'Two' },
    ],
  }),
  hingeSide: option({
    label: 'Hinges',
    default: 'left',
    choices: [
      { value: 'left', label: 'On the left' },
      { value: 'right', label: 'On the right' },
    ],
  }),
  handleSpacing: option<HandleSpacing | 'project'>({
    label: 'Handle hole spacing',
    default: 'project',
    choices: [
      { value: 'project', label: 'As in the project' },
      ...HANDLE_SPACINGS.map((spacing) => ({ value: spacing, label: `${spacing} mm` })),
    ],
  }),
  drawerCount: option({
    label: 'Number of drawers',
    default: 3,
    choices: [
      { value: 1, label: '1' },
      { value: 2, label: '2' },
      { value: 3, label: '3' },
      { value: 4, label: '4' },
    ],
  }),
  hangingRailSide: option({
    label: 'Hanging rail',
    default: 'left',
    choices: [
      { value: 'left', label: 'On the left' },
      { value: 'right', label: 'On the right' },
    ],
  }),
  drawerBottom: option({
    label: 'Drawer bottoms',
    default: 'board',
    choices: [
      { value: 'board', label: '18 mm, between the sides' },
      { value: 'thin', label: '3 mm, fixed underneath' },
    ],
  }),
}

export type CabinetOptionId = keyof typeof CABINET_OPTIONS
export type CabinetOptions = {
  [Id in CabinetOptionId]: (typeof CABINET_OPTIONS)[Id]['choices'][number]['value']
}

export const CABINET_OPTION_IDS = Object.keys(CABINET_OPTIONS) as CabinetOptionId[]

export function cabinetOption<Id extends CabinetOptionId>(
  cabinet: Cabinet,
  id: Id,
): CabinetOptions[Id] {
  return (cabinet[id] ?? CABINET_OPTIONS[id].default) as CabinetOptions[Id]
}
