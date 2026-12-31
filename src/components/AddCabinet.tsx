import { useId } from 'react'
import { TEMPLATE_IDS, TEMPLATES } from '../model/templates'
import { useSelectionStore } from '../selection'
import { useProjectStore } from '../store'
import { Button } from './Button'

export function AddCabinet() {
  const addCabinet = useProjectStore((s) => s.addCabinet)
  const select = useSelectionStore((s) => s.select)
  const id = useId()

  return (
    <div role="group" aria-labelledby={id} className="space-y-2">
      <p id={id} className="text-sm text-stone-600">
        Add a cabinet
      </p>
      {TEMPLATE_IDS.map((template) => (
        <Button key={template} primary onClick={() => select(addCabinet(template))}>
          {TEMPLATES[template].label}
        </Button>
      ))}
    </div>
  )
}
