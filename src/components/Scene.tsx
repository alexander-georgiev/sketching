import { Line, OrbitControls } from '@react-three/drei'
import { Canvas, type ThreeEvent } from '@react-three/fiber'
import { memo, useMemo, useState } from 'react'
import { BoxGeometry, EdgesGeometry, PlaneGeometry } from 'three'
import { findProblems, worstSeverity } from '../model/checks'
import { doorSwing } from '../model/doorSwing'
import { panelExtent, toBodyPoint } from '../model/geometry'
import { LEG_RADIUS, legPositions } from '../model/legs'
import {
  cabinetArea,
  legHeight,
  obstacleArea,
  type WallArea,
} from '../model/layout'
import { bodyOrigin, generatePanels } from '../model/panels'
import type { Cabinet, Obstacle, Panel, Settings, Severity, Vec3, Wall } from '../model/types'
import { useSelectionStore } from '../selection'
import { useProjectStore } from '../store'
import { HangingRail } from './HangingRail'
import { Sink } from './Sink'
import { useDragAlongWall } from './useDragAlongWall'

const FLOOR_DEPTH = 1800

const HANDLE = { thickness: 10, standoff: 25, color: '#57534e' }

const SELECTION_COLOR = '#0369a1'
const SELECTION_MARGIN = 20
const ERROR = { outline: '#dc2626', board: '#fecaca' }
const WARNING = { outline: '#b45309', board: '#fef3c7' }

const COLUMN_COLOR = '#a3a3a3'

const CAMERA = { fov: 45, near: 50, far: 100000 }

/** How far back the camera must be to see the whole wall, with some room around it. */
function distanceToFit(wall: Wall, aspect: number) {
  const visibleHeight = Math.max(wall.height, wall.width / aspect) * 1.25
  return visibleHeight / (2 * Math.tan((CAMERA.fov * Math.PI) / 360))
}

const unitBox = new BoxGeometry()
const unitBoxEdges = new EdgesGeometry(unitBox)
const unitSquareEdges = new EdgesGeometry(new PlaneGeometry())

interface FrontView {
  /** Fronts are doors and drawer fronts. */
  showFronts: boolean
  /** Opens doors and drawers. */
  open: boolean
}

const isFront = ({ kind }: Panel) => kind === 'door' || kind === 'drawer-front'

export function Scene({ showFronts, open }: FrontView) {
  const project = useProjectStore((s) => s.project)
  const selectedId = useSelectionStore((s) => s.selectedId)
  const select = useSelectionStore((s) => s.select)
  const { wall, settings, cabinets, obstacles } = project
  const problems = findProblems(project)

  // Kept from the first render so that editing the wall does not move the camera.
  const [initialWall] = useState(wall)
  const [target] = useState(() => [wall.width / 2, wall.height * 0.4, 0] as const)

  return (
    <Canvas
      flat
      frameloop="demand"
      camera={CAMERA}
      onCreated={({ camera, size }) => {
        const distance = distanceToFit(initialWall, size.width / size.height)
        camera.position.set(target[0] + distance * 0.2, target[1] + distance * 0.25, distance)
      }}
      onPointerMissed={(event) => {
        if (event.type === 'click') select(undefined)
      }}
    >
      <color attach="background" args={['#d6d3d1']} />
      <ambientLight intensity={2.2} />
      <directionalLight position={[3000, 5000, 6000]} intensity={1.4} />
      <OrbitControls makeDefault zoomToCursor target={target} maxDistance={80000} />
      <WallAndFloor wall={wall} />
      {obstacles.map((obstacle) => (
        <ObstacleModel
          key={obstacle.id}
          obstacle={obstacle}
          selected={obstacle.id === selectedId}
          severity={worstSeverity(problems, obstacle.id)}
        />
      ))}
      {cabinets.map((cabinet) => (
        <CabinetModel
          key={cabinet.id}
          cabinet={cabinet}
          settings={settings}
          showFronts={showFronts}
          open={open}
          selected={cabinet.id === selectedId}
          severity={worstSeverity(problems, cabinet.id)}
        />
      ))}
    </Canvas>
  )
}

function WallAndFloor({ wall }: { wall: Wall }) {
  return (
    <>
      <mesh position={[wall.width / 2, wall.height / 2, 0]} scale={[wall.width, wall.height, 1]}>
        <planeGeometry />
        <meshBasicMaterial color="#c3cdd1" />
      </mesh>
      <mesh
        position={[wall.width / 2, 0, FLOOR_DEPTH / 2]}
        rotation={[-Math.PI / 2, 0, 0]}
        scale={[wall.width, FLOOR_DEPTH, 1]}
      >
        <planeGeometry />
        <meshBasicMaterial color="#a8a29e" />
      </mesh>
    </>
  )
}

/** A rectangle drawn over everything else, so that cabinets in front do not hide it. */
function Outline({
  area,
  z,
  color,
  margin = 0,
  dashed = false,
}: {
  area: WallArea
  z: number
  color: string
  margin?: number
  dashed?: boolean
}) {
  const left = area.x.from - margin
  const right = area.x.to + margin
  const bottom = area.y.from - margin
  const top = area.y.to + margin
  const points = useMemo(
    (): [number, number, number][] => [
      [left, bottom, z],
      [right, bottom, z],
      [right, top, z],
      [left, top, z],
      [left, bottom, z],
    ],
    [left, right, bottom, top, z],
  )
  return (
    <Line
      points={points}
      color={color}
      lineWidth={4}
      dashed={dashed}
      dashSize={50}
      gapSize={35}
      // Transparent objects are drawn after the solid boards.
      transparent
      depthTest={false}
      renderOrder={1}
      raycast={() => null}
    />
  )
}

function ObstacleModel({
  obstacle,
  selected,
  severity,
}: {
  obstacle: Obstacle
  selected: boolean
  severity: Severity | undefined
}) {
  const select = useSelectionStore((s) => s.select)
  const { x, heightAboveFloor, width, height, columnDepth } = obstacle
  const area = obstacleArea(obstacle)
  const front = columnDepth ?? 1
  const onClick = (event: ThreeEvent<MouseEvent>) => {
    event.stopPropagation()
    // A larger movement was orbiting.
    if (event.delta <= 2) select(obstacle.id)
  }

  return (
    <>
      {columnDepth === undefined ? (
        <FlatObstacle
          position={[x + width / 2, heightAboveFloor + height / 2, front]}
          scale={[width, height, 1]}
          onClick={onClick}
        />
      ) : (
        <group onClick={onClick}>
          <Board
            position={{ x, y: heightAboveFloor, z: 0 }}
            extent={{ x: width, y: height, z: columnDepth }}
            color={COLUMN_COLOR}
          />
        </group>
      )}
      {severity && (
        <Outline
          area={area}
          z={front}
          color={(severity === 'error' ? ERROR : WARNING).outline}
          dashed={severity === 'warning'}
        />
      )}
      {selected && (
        <Outline area={area} z={front} color={SELECTION_COLOR} margin={SELECTION_MARGIN} />
      )}
    </>
  )
}

interface FlatObstacleProps {
  position: [number, number, number]
  scale: [number, number, number]
  onClick: (event: ThreeEvent<MouseEvent>) => void
}

function FlatObstacle(props: FlatObstacleProps) {
  return (
    <group {...props}>
      <mesh>
        <planeGeometry />
        <meshBasicMaterial
          color="#7c8f97"
          polygonOffset
          polygonOffsetFactor={-1}
          polygonOffsetUnits={-1}
        />
      </mesh>
      <lineSegments geometry={unitSquareEdges} raycast={() => null}>
        <lineBasicMaterial color="#1c1917" />
      </lineSegments>
    </group>
  )
}

interface CabinetModelProps extends FrontView {
  cabinet: Cabinet
  settings: Settings
  selected: boolean
  severity: Severity | undefined
}

/** Memoized so that dragging one cabinet does not render the others. */
const CabinetModel = memo(function CabinetModel({
  cabinet,
  settings,
  showFronts,
  open,
  selected,
  severity,
}: CabinetModelProps) {
  const { startDrag, isSecondClick } = useDragAlongWall(cabinet)
  const selectPanel = useSelectionStore((s) => s.selectPanel)
  const area = cabinetArea(cabinet, settings)
  const legs = legHeight(cabinet, settings)
  const highlight = severity && (severity === 'error' ? ERROR : WARNING)
  const origin = bodyOrigin(cabinet, settings)
  const panels = generatePanels(cabinet, settings).filter((p) => showFronts || !isFront(p))

  const front = origin.z + cabinet.depth + settings.boardThickness

  return (
    <>
      <group
        position={[origin.x, origin.y, origin.z]}
        onPointerDown={startDrag}
        // Keeps the click from reaching an obstacle behind the cabinet.
        onClick={(event) => event.stopPropagation()}
      >
        {panels.map((panel) => (
          <PanelModel
            key={panel.id}
            panel={panel}
            open={open}
            color={highlight?.board ?? '#ffffff'}
            // The first click selects the cabinet, and one more shows a panel's drawing.
            onClick={() => {
              if (isSecondClick()) selectPanel({ cabinetId: cabinet.id, panelId: panel.id })
            }}
          />
        ))}
        {cabinet.template === 'sink-base' && <Sink cabinet={cabinet} />}
        {cabinet.template === 'wardrobe' && <HangingRail cabinet={cabinet} settings={settings} />}
        {legPositions(cabinet, settings).map(({ x, z }) => (
          <mesh
            key={`${x}-${z}`}
            position={[x, -legs / 2, z]}
            scale={[LEG_RADIUS, legs, LEG_RADIUS]}
          >
            <cylinderGeometry args={[1, 1, 1, 24]} />
            <meshStandardMaterial color="#44403c" />
          </mesh>
        ))}
      </group>
      {highlight && (
        <Outline area={area} z={front} color={highlight.outline} dashed={severity === 'warning'} />
      )}
      {selected && (
        <Outline area={area} z={front} color={SELECTION_COLOR} margin={SELECTION_MARGIN} />
      )}
    </>
  )
})

interface PanelModelProps {
  panel: Panel
  open: boolean
  color: string
  onClick: () => void
}

/** A panel with its handle. An open door is turned about its hinge line, and an open drawer slides out. */
function PanelModel({ panel, open, color, onClick }: PanelModelProps) {
  const swing = open && panel.hingeSide ? doorSwing(panel) : { x: 0, z: 0, angle: 0 }
  const slide = (open && panel.slideOut) || 0
  return (
    <group onClick={onClick} position={[swing.x, 0, swing.z + slide]} rotation={[0, swing.angle, 0]}>
      <group position={[-swing.x, 0, -swing.z]}>
        <Board position={panel.position} extent={panelExtent(panel)} color={color} />
        <Handle panel={panel} />
      </group>
    </group>
  )
}

function Handle({ panel }: { panel: Panel }) {
  const [first, second] = panel.holes
    .filter((hole) => hole.purpose === 'handle')
    .map((hole) => toBodyPoint(panel, hole.position))
  if (!first || !second) return null

  const { thickness, standoff } = HANDLE
  const block = (from: Vec3, to: Vec3, z: number, depth: number) => ({
    position: [(from.x + to.x) / 2, (from.y + to.y) / 2, z + depth / 2] as const,
    scale: [
      Math.abs(to.x - from.x) + thickness,
      Math.abs(to.y - from.y) + thickness,
      depth,
    ] as const,
  })
  return [
    block(first, first, first.z, standoff),
    block(second, second, second.z, standoff),
    block(first, second, first.z + standoff, thickness),
  ].map(({ position, scale }, index) => (
    <mesh key={index} geometry={unitBox} position={position} scale={scale}>
      <meshStandardMaterial color={HANDLE.color} />
    </mesh>
  ))
}

interface BoardProps {
  position: Vec3
  extent: Vec3
  color: string
}

function Board({ position, extent, color }: BoardProps) {
  return (
    <group
      position={[
        position.x + extent.x / 2,
        position.y + extent.y / 2,
        position.z + extent.z / 2,
      ]}
      scale={[extent.x, extent.y, extent.z]}
    >
      <mesh geometry={unitBox}>
        <meshStandardMaterial
          color={color}
          polygonOffset
          polygonOffsetFactor={1}
          polygonOffsetUnits={1}
        />
      </mesh>
      <lineSegments geometry={unitBoxEdges}>
        <lineBasicMaterial color="#1c1917" />
      </lineSegments>
    </group>
  )
}
