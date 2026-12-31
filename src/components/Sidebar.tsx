import { useEffect, useRef } from 'react'
import { findProblems, worstSeverity, type Problem } from '../model/checks'
import { freeWallLength, isColumn, legHeight, maxPosition } from '../model/layout'
import { COLUMN_MAX_DEPTH, OBSTACLE_MIN_SIZE, TEMPLATES, WALL_LIMITS } from '../model/templates'
import type { Cabinet, Obstacle, Settings, Wall } from '../model/types'
import { useSelectionStore } from '../selection'
import { useProjectStore } from '../store'
import { AddCabinet } from './AddCabinet'
import { Button } from './Button'
import { CabinetOptionFields } from './CabinetOptionFields'
import { CountertopSettings } from './CountertopSettings'
import { DoorSettings } from './DoorSettings'
import { CheckboxField, DimensionField, NameField } from './Field'
import { HardwareValues } from './HardwareValues'
import { SeverityLabel } from './SeverityLabel'
import { ShelfSettings } from './ShelfSettings'

export function Sidebar() {
  const project = useProjectStore((s) => s.project)
  const updateWall = useProjectStore((s) => s.updateWall)
  const duplicateCabinet = useProjectStore((s) => s.duplicateCabinet)
  const deleteCabinet = useProjectStore((s) => s.deleteCabinet)
  const addObstacle = useProjectStore((s) => s.addObstacle)
  const addColumn = useProjectStore((s) => s.addColumn)
  const deleteObstacle = useProjectStore((s) => s.deleteObstacle)
  const selectedId = useSelectionStore((s) => s.selectedId)
  const select = useSelectionStore((s) => s.select)
  const cabinetsHeading = useRef<HTMLHeadingElement>(null)
  const obstaclesHeading = useRef<HTMLHeadingElement>(null)

  const { wall, settings, cabinets, obstacles } = project
  const problems = findProblems(project)
  const cabinet = cabinets.find((c) => c.id === selectedId)
  const obstacle = obstacles.find((o) => o.id === selectedId)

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
        <div className="text-sm">
          <p>
            Free wall length: <strong className="font-medium">{freeWallLength(project)} mm</strong>
          </p>
          <p className="text-stone-600">
            Wall width with no cabinet at any height and no column. Other obstacles are not subtracted.
          </p>
        </div>
      </section>

      <section className="space-y-3">
        <h2 ref={cabinetsHeading} tabIndex={-1} className="font-medium">
          Cabinets
        </h2>
        <ItemList items={cabinets} problems={problems} />
        <AddCabinet />
        {cabinet && (
          <Editor item={cabinet}>
            <CabinetFields key={cabinet.id} cabinet={cabinet} wall={wall} settings={settings} />
            <div className="grid grid-cols-2 gap-3">
              <Button onClick={() => select(duplicateCabinet(cabinet.id))}>Duplicate</Button>
              <Button
                onClick={() => {
                  // The button is about to disappear, which would lose the keyboard's place.
                  cabinetsHeading.current?.focus()
                  deleteCabinet(cabinet.id)
                }}
              >
                Delete
              </Button>
            </div>
          </Editor>
        )}
      </section>

      <section className="space-y-3">
        <h2 ref={obstaclesHeading} tabIndex={-1} className="font-medium">
          Obstacles
        </h2>
        <ItemList items={obstacles} problems={problems} />
        <Button onClick={() => select(addObstacle())}>Add obstacle</Button>
        <Button onClick={() => select(addColumn())}>Add concrete column</Button>
        {obstacle && (
          <Editor item={obstacle}>
            <ObstacleFields key={obstacle.id} obstacle={obstacle} wall={wall} />
            <Button
              onClick={() => {
                obstaclesHeading.current?.focus()
                deleteObstacle(obstacle.id)
              }}
            >
              Delete
            </Button>
          </Editor>
        )}
      </section>

      <DoorSettings />
      <ShelfSettings />
      <CountertopSettings />
      <HardwareValues />
    </aside>
  )
}

interface ItemListProps {
  items: (Cabinet | Obstacle)[]
  problems: readonly Problem[]
}

function ItemList({ items, problems }: ItemListProps) {
  const selectedId = useSelectionStore((s) => s.selectedId)
  const select = useSelectionStore((s) => s.select)
  if (items.length === 0) return null

  return (
    <ul className="space-y-2">
      {items.map((item) => (
        <li key={item.id}>
          <button
            type="button"
            aria-current={item.id === selectedId}
            onClick={() => select(item.id)}
            className={`flex w-full items-center gap-2 rounded border px-3 py-1.5 text-left outline-offset-1 focus-visible:outline-2 focus-visible:outline-sky-700 ${
              item.id === selectedId
                ? 'border-sky-800 bg-sky-100 font-medium'
                : 'border-stone-300 bg-white hover:bg-stone-100'
            }`}
          >
            <span className="min-w-0 flex-1 wrap-break-word">{item.name}</span>
            <SeverityLabel severity={worstSeverity(problems, item.id)} />
          </button>
        </li>
      ))}
    </ul>
  )
}

/** Stays mounted when the selection moves on, so that "Duplicate" keeps the focus. */
function Editor({ item, children }: { item: Cabinet | Obstacle; children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)

  // An item selected in the 3D view may have its fields scrolled out of sight.
  useEffect(() => {
    ref.current?.scrollIntoView({ block: 'nearest' })
  }, [item.id])

  return (
    <div
      ref={ref}
      role="group"
      aria-label={item.name}
      className="space-y-3 rounded border border-stone-300 p-3"
    >
      {children}
    </div>
  )
}

function CabinetFields({
  cabinet,
  wall,
  settings,
}: {
  cabinet: Cabinet
  wall: Wall
  settings: Settings
}) {
  const updateCabinet = useProjectStore((s) => s.updateCabinet)
  const { onLegs } = cabinet
  const { label, limits } = TEMPLATES[cabinet.template]
  const totalHeight = cabinet.height + legHeight(cabinet, settings)

  return (
    <>
      <p className="text-sm text-stone-600">{label}</p>
      <NameField
        label="Name"
        value={cabinet.name}
        onChange={(name) => updateCabinet(cabinet.id, { name })}
      />
      <DimensionField
        label="Position from the left"
        value={cabinet.x}
        range={{ min: 0, max: maxPosition(cabinet.width, wall.width) }}
        onChange={(x) => updateCabinet(cabinet.id, { x })}
      />
      <CheckboxField
        label={`On legs, ${settings.legHeight} mm`}
        value={onLegs}
        onChange={(checked) => updateCabinet(cabinet.id, { onLegs: checked })}
      />
      <DimensionField
        label={onLegs ? 'Height above the floor, to the feet' : 'Height above the floor'}
        value={cabinet.heightAboveFloor}
        range={{ min: 0, max: maxPosition(totalHeight, wall.height) }}
        onChange={(heightAboveFloor) => updateCabinet(cabinet.id, { heightAboveFloor })}
      />
      <DimensionField
        label="Width"
        value={cabinet.width}
        range={limits.width}
        onChange={(width) => updateCabinet(cabinet.id, { width })}
      />
      <DimensionField
        label={onLegs ? 'Height, without legs' : 'Height'}
        value={cabinet.height}
        range={limits.height}
        onChange={(height) => updateCabinet(cabinet.id, { height })}
      />
      <DimensionField
        label="Depth, without fronts"
        value={cabinet.depth}
        range={limits.depth}
        onChange={(depth) => updateCabinet(cabinet.id, { depth })}
      />
      <CabinetOptionFields cabinet={cabinet} />
    </>
  )
}

function ObstacleFields({ obstacle, wall }: { obstacle: Obstacle; wall: Wall }) {
  const updateObstacle = useProjectStore((s) => s.updateObstacle)

  return (
    <>
      <NameField
        label="Name"
        value={obstacle.name}
        onChange={(name) => updateObstacle(obstacle.id, { name })}
      />
      <DimensionField
        label="Position from the left"
        value={obstacle.x}
        range={{ min: 0, max: maxPosition(obstacle.width, wall.width) }}
        onChange={(x) => updateObstacle(obstacle.id, { x })}
      />
      {isColumn(obstacle) ? (
        <ColumnSize column={obstacle} wall={wall} />
      ) : (
        <FlatObstacleSize obstacle={obstacle} wall={wall} />
      )}
    </>
  )
}

function ColumnSize({ column, wall }: { column: Obstacle; wall: Wall }) {
  const updateObstacle = useProjectStore((s) => s.updateObstacle)

  return (
    <>
      <div className="grid grid-cols-2 gap-3">
        <DimensionField
          label="Width"
          value={column.width}
          range={{ min: OBSTACLE_MIN_SIZE, max: wall.width }}
          onChange={(width) => updateObstacle(column.id, { width })}
        />
        <DimensionField
          label="Depth"
          value={column.columnDepth!}
          range={{ min: OBSTACLE_MIN_SIZE, max: COLUMN_MAX_DEPTH }}
          onChange={(columnDepth) => updateObstacle(column.id, { columnDepth })}
        />
      </div>
      <p className="text-sm text-stone-600">
        Solid, and as high as the wall. A cabinet cannot be in the same place.
      </p>
    </>
  )
}

function FlatObstacleSize({ obstacle, wall }: { obstacle: Obstacle; wall: Wall }) {
  const updateObstacle = useProjectStore((s) => s.updateObstacle)

  return (
    <>
      <DimensionField
        label="Height above the floor"
        value={obstacle.heightAboveFloor}
        range={{ min: 0, max: maxPosition(obstacle.height, wall.height) }}
        onChange={(heightAboveFloor) => updateObstacle(obstacle.id, { heightAboveFloor })}
      />
      <div className="grid grid-cols-2 gap-3">
        <DimensionField
          label="Width"
          value={obstacle.width}
          range={{ min: OBSTACLE_MIN_SIZE, max: wall.width }}
          onChange={(width) => updateObstacle(obstacle.id, { width })}
        />
        <DimensionField
          label="Height"
          value={obstacle.height}
          range={{ min: OBSTACLE_MIN_SIZE, max: wall.height }}
          onChange={(height) => updateObstacle(obstacle.id, { height })}
        />
      </div>
    </>
  )
}
