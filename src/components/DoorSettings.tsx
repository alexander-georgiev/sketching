import { HANDLE_SPACINGS } from '../model/handles'
import { useProjectStore } from '../store'
import { DimensionField, SelectField } from './Field'

const DOOR_GAP_RANGE = { min: 0, max: 10 }
const HANDLE_CHOICES = HANDLE_SPACINGS.map((value) => ({ value, label: `${value} mm` }))

/** Settings that all the project's cabinets share. */
export function DoorSettings() {
  const { doorGap, handleSpacing } = useProjectStore((s) => s.project.settings)
  const updateSettings = useProjectStore((s) => s.updateSettings)

  return (
    <section className="space-y-3">
      <h2 className="font-medium">Doors and handles</h2>
      <DimensionField
        label="Door gap"
        value={doorGap}
        range={DOOR_GAP_RANGE}
        onChange={(value) => updateSettings({ doorGap: value })}
      />
      <SelectField
        label="Handle hole spacing"
        value={handleSpacing}
        choices={HANDLE_CHOICES}
        onChange={(value) => updateSettings({ handleSpacing: value })}
      />
    </section>
  )
}
