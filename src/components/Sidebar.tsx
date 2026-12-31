import { TEMPLATES, WALL_LIMITS } from '../model/templates'
import type { Cabinet } from '../model/types'
import { useProjectStore } from '../store'
import { DimensionField, NameField } from './Field'

export function Sidebar() {
  const { wall, cabinets } = useProjectStore((s) => s.project)
  const updateWall = useProjectStore((s) => s.updateWall)
  const addCabinet = useProjectStore((s) => s.addCabinet)

  return (
    <aside className="flex max-h-[50vh] shrink-0 flex-col gap-6 overflow-y-auto border-stone-300 bg-stone-50 p-4 max-md:border-b md:max-h-none md:w-72 md:border-r">
      <h1 className="text-lg font-semibold">Cabinet Planner</h1>

      <section className="space-y-3">
        <h2 className="font-medium">Wall</h2>
        <div className="grid grid-cols-2 gap-3">
          <DimensionField
            label="Width"
            value={wall.width}
            range={WALL_LIMITS.width}
            onChange={(width) => updateWall({ width })}
          />
          <DimensionField
            label="Height"
            value={wall.height}
            range={WALL_LIMITS.height}
            onChange={(height) => updateWall({ height })}
          />
        </div>
      </section>

      {cabinets.length === 0 ? (
        <section className="space-y-3">
          <h2 className="font-medium">Cabinet</h2>
          <button
            type="button"
            onClick={() => addCabinet('base-two-doors')}
            className="w-full rounded bg-sky-800 px-3 py-2 text-white outline-offset-2 hover:bg-sky-900 focus-visible:outline-2 focus-visible:outline-sky-700"
          >
            Add base cabinet, two doors
          </button>
        </section>
      ) : (
        cabinets.map((cabinet) => <CabinetEditor key={cabinet.id} cabinet={cabinet} />)
      )}
    </aside>
  )
}

function CabinetEditor({ cabinet }: { cabinet: Cabinet }) {
  const updateCabinet = useProjectStore((s) => s.updateCabinet)
  const { label, limits } = TEMPLATES[cabinet.template]

  return (
    <section className="space-y-3">
      <div>
        <h2 className="font-medium">Cabinet</h2>
        <p className="text-sm text-stone-600">{label}</p>
      </div>
      <NameField
        label="Name"
        value={cabinet.name}
        onChange={(name) => updateCabinet(cabinet.id, { name })}
      />
      <DimensionField
        label="Width"
        value={cabinet.width}
        range={limits.width}
        onChange={(width) => updateCabinet(cabinet.id, { width })}
      />
      <DimensionField
        label="Height, without legs"
        value={cabinet.height}
        range={limits.height}
        onChange={(height) => updateCabinet(cabinet.id, { height })}
      />
      <DimensionField
        label="Depth, without doors"
        value={cabinet.depth}
        range={limits.depth}
        onChange={(depth) => updateCabinet(cabinet.id, { depth })}
      />
    </section>
  )
}
