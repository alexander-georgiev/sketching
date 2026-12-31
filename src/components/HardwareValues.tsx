import { HARDWARE_VALUE_IDS, HARDWARE_VALUES } from '../model/hardware'
import { useProjectStore } from '../store'
import { DimensionField } from './Field'

export function HardwareValues() {
  const values = useProjectStore((s) => s.project.settings.hardwareValues)
  const updateHardwareValue = useProjectStore((s) => s.updateHardwareValue)
  const unconfirmed = HARDWARE_VALUE_IDS.filter((id) => !values[id].confirmed).length

  return (
    <details>
      <summary className="cursor-pointer rounded font-medium outline-offset-2 focus-visible:outline-2 focus-visible:outline-sky-700">
        Unconfirmed values ({unconfirmed} of {HARDWARE_VALUE_IDS.length})
      </summary>
      <p className="mt-2 text-sm text-stone-600">
        Measure the real item, correct the value if it differs, then confirm it. Changing a value
        makes it unconfirmed again.
      </p>
      <ul className="mt-3 space-y-3">
        {HARDWARE_VALUE_IDS.map((id) => {
          const { label, range, assumed, whyUnconfirmed } = HARDWARE_VALUES[id]
          const { value, confirmed } = values[id]
          return (
            <li key={id} className="space-y-2 rounded border border-stone-300 p-3">
              <DimensionField
                label={label}
                value={value}
                range={range}
                decimals
                onChange={(changed) => {
                  if (changed !== value) {
                    updateHardwareValue(id, { value: changed, confirmed: false })
                  }
                }}
              />
              <p className="text-sm text-stone-600">
                Assumed {assumed} mm. {whyUnconfirmed}
              </p>
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={confirmed}
                  aria-label={`Confirmed: ${label}`}
                  onChange={(event) =>
                    updateHardwareValue(id, { value, confirmed: event.target.checked })
                  }
                />
                Confirmed
              </label>
            </li>
          )
        })}
      </ul>
    </details>
  )
}
