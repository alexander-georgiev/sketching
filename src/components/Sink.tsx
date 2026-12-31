import { RAIL_WIDTH } from '../model/buildingBlocks'
import type { Cabinet } from '../model/types'

const BOWL = { width: 500, height: 180, fromSide: 40, wall: 4 }
const RIM = { overlap: 20, thickness: 5 }
const TAP = { radius: 12, height: 220, reach: 140 }
const SMALLEST = 100

type Triple = [number, number, number]

/** Only a picture of a sink, between the top rails. It is bought, so it is not a panel. */
export function Sink({ cabinet: { width, height, depth } }: { cabinet: Cabinet }) {
  const bowlWidth = Math.min(BOWL.width, width - 2 * BOWL.fromSide)
  const bowlDepth = depth - 2 * RAIL_WIDTH
  if (bowlWidth < SMALLEST || bowlDepth < SMALLEST) return null

  const { wall } = BOWL
  const { overlap, thickness } = RIM
  const sideX = (bowlWidth - wall) / 2
  const sideZ = (bowlDepth - wall) / 2
  const rimX = (bowlWidth + overlap) / 2
  const rimZ = (bowlDepth + overlap) / 2
  const rimLength = bowlWidth + 2 * overlap
  const boxes: { position: Triple; size: Triple }[] = [
    { position: [0, -BOWL.height + wall / 2, 0], size: [bowlWidth, wall, bowlDepth] },
    ...[-1, 1].flatMap((side): { position: Triple; size: Triple }[] => [
      { position: [side * sideX, -BOWL.height / 2, 0], size: [wall, BOWL.height, bowlDepth] },
      { position: [0, -BOWL.height / 2, side * sideZ], size: [bowlWidth, BOWL.height, wall] },
      { position: [side * rimX, thickness / 2, 0], size: [overlap, thickness, bowlDepth] },
      { position: [0, thickness / 2, side * rimZ], size: [rimLength, thickness, overlap] },
    ]),
  ]

  const tapZ = -(bowlDepth + RAIL_WIDTH) / 2
  return (
    <group position={[width / 2, height, depth / 2]}>
      {boxes.map(({ position, size }, index) => (
        <mesh key={index} position={position}>
          <boxGeometry args={size} />
          <meshStandardMaterial color="#94a3b8" />
        </mesh>
      ))}
      <mesh position={[0, TAP.height / 2, tapZ]}>
        <cylinderGeometry args={[TAP.radius, TAP.radius, TAP.height, 24]} />
        <meshStandardMaterial color="#64748b" />
      </mesh>
      <mesh position={[0, TAP.height, tapZ + TAP.reach / 2]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[TAP.radius, TAP.radius, TAP.reach, 24]} />
        <meshStandardMaterial color="#64748b" />
      </mesh>
    </group>
  )
}
