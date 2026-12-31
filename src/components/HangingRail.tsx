import { hangingRail } from '../model/templates/wardrobe'
import type { Cabinet, Settings } from '../model/types'

/** Only for the picture. No rail is chosen yet. */
const RADIUS = 12.5

/** The hanging rail of a wardrobe. It is bought, so it is not a panel. */
export function HangingRail({ cabinet, settings }: { cabinet: Cabinet; settings: Settings }) {
  const { x, y, z } = hangingRail(cabinet, settings)
  return (
    <mesh position={[(x.from + x.to) / 2, y, z]} rotation={[0, 0, Math.PI / 2]}>
      <cylinderGeometry args={[RADIUS, RADIUS, x.to - x.from, 24]} />
      <meshStandardMaterial color="#64748b" />
    </mesh>
  )
}
