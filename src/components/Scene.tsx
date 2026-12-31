import { OrbitControls } from '@react-three/drei'
import { Canvas } from '@react-three/fiber'
import { useState } from 'react'
import { BoxGeometry, EdgesGeometry } from 'three'
import { bodyOrigin, generatePanels, panelExtent } from '../model/panels'
import type { Cabinet, Settings, Vec3, Wall } from '../model/types'
import { useProjectStore } from '../store'

const FLOOR_DEPTH = 1800
const LEG_RADIUS = 20
const LEG_INSET = 60

const CAMERA = { fov: 45, near: 50, far: 100000 }

/** How far back the camera must be to see the whole wall, with some room around it. */
function distanceToFit(wall: Wall, aspect: number) {
  const visibleHeight = Math.max(wall.height, wall.width / aspect) * 1.25
  return visibleHeight / (2 * Math.tan((CAMERA.fov * Math.PI) / 360))
}

const unitBox = new BoxGeometry()
const unitBoxEdges = new EdgesGeometry(unitBox)

export function Scene({ showDoors }: { showDoors: boolean }) {
  const { wall, settings, cabinets } = useProjectStore((s) => s.project)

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
    >
      <color attach="background" args={['#d6d3d1']} />
      <ambientLight intensity={2.2} />
      <directionalLight position={[3000, 5000, 6000]} intensity={1.4} />
      <OrbitControls makeDefault zoomToCursor target={target} maxDistance={80000} />
      <WallAndFloor wall={wall} />
      {cabinets.map((cabinet) => (
        <CabinetModel
          key={cabinet.id}
          cabinet={cabinet}
          settings={settings}
          showDoors={showDoors}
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

interface CabinetModelProps {
  cabinet: Cabinet
  settings: Settings
  showDoors: boolean
}

function CabinetModel({ cabinet, settings, showDoors }: CabinetModelProps) {
  const origin = bodyOrigin(cabinet, settings)
  const panels = generatePanels(cabinet, settings).filter((p) => showDoors || p.kind !== 'door')

  return (
    <group position={[origin.x, origin.y, origin.z]}>
      {panels.map((panel) => (
        <Board key={panel.id} position={panel.position} extent={panelExtent(panel)} />
      ))}
      {[LEG_INSET, cabinet.width - LEG_INSET].flatMap((x) =>
        [LEG_INSET, cabinet.depth - LEG_INSET].map((z) => (
          <mesh
            key={`${x}-${z}`}
            position={[x, -settings.legHeight / 2, z]}
            scale={[LEG_RADIUS, settings.legHeight, LEG_RADIUS]}
          >
            <cylinderGeometry args={[1, 1, 1, 24]} />
            <meshStandardMaterial color="#44403c" />
          </mesh>
        )),
      )}
    </group>
  )
}

function Board({ position, extent }: { position: Vec3; extent: Vec3 }) {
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
        <meshStandardMaterial color="#ffffff" polygonOffset polygonOffsetFactor={1} polygonOffsetUnits={1} />
      </mesh>
      <lineSegments geometry={unitBoxEdges}>
        <lineBasicMaterial color="#1c1917" />
      </lineSegments>
    </group>
  )
}
