import { CABINET_OPTIONS, cabinetOption } from '../model/cabinetOptions'
import { TEMPLATES } from '../model/templates'
import type { Cabinet } from '../model/types'
import { useProjectStore } from '../store'
import { SelectField } from './Field'

/** The choices that the cabinet's template lists in `options`. */
export function CabinetOptionFields({ cabinet }: { cabinet: Cabinet }) {
  const updateCabinet = useProjectStore((s) => s.updateCabinet)

  const { options, isOptionUnused } = TEMPLATES[cabinet.template]

  return options.filter((id) => !isOptionUnused?.(id, cabinet)).map((id) => (
    <SelectField<string | number>
      key={id}
      label={CABINET_OPTIONS[id].label}
      value={cabinetOption(cabinet, id)}
      choices={CABINET_OPTIONS[id].choices}
      onChange={(value) => updateCabinet(cabinet.id, { [id]: value })}
    />
  ))
}
