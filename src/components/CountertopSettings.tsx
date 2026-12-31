import { useProjectStore } from '../store'
import { DimensionField } from './Field'

const THICKNESS_RANGE = { min: 10, max: 100 }

export function CountertopSettings() {
  const thickness = useProjectStore((s) => s.project.settings.countertopThickness)
  const updateSettings = useProjectStore((s) => s.updateSettings)

  return (
    <section className="space-y-3">
      <h2 className="font-medium">Countertop</h2>
      <DimensionField
        label="Thickness"
        value={thickness}
        range={THICKNESS_RANGE}
        onChange={(countertopThickness) => updateSettings({ countertopThickness })}
      />
    </section>
  )
}
