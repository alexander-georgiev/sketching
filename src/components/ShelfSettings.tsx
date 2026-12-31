import { useProjectStore } from '../store'
import { DimensionField } from './Field'

const SPAN_LIMIT_RANGE = { min: 100, max: 3000 }

export function ShelfSettings() {
  const shelfSpanLimit = useProjectStore((s) => s.project.settings.shelfSpanLimit)
  const updateSettings = useProjectStore((s) => s.updateSettings)

  return (
    <section className="space-y-3">
      <h2 className="font-medium">Shelves</h2>
      <DimensionField
        label="Longest span without a warning"
        value={shelfSpanLimit}
        range={SPAN_LIMIT_RANGE}
        onChange={(value) => updateSettings({ shelfSpanLimit: value })}
      />
      <p className="text-sm text-stone-600">
        The length of a shelf between its supports. A rule of thumb, not a load calculation.
      </p>
    </section>
  )
}
