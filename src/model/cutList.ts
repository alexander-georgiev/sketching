import { DEFAULT_SETTINGS } from './templates'
import type { Axis, Material, Panel, PanelEdge, Settings } from './types'

export interface PanelSize {
  length: number
  width: number
}

/** Identical panels, which are cut and banded the same way. */
export interface PanelGroup {
  name: string
  material: Material
  thickness: number
  finished: PanelSize
  cut: PanelSize
  quantity: number
  /** Number of banded edges running along the length. */
  bandedLong: number
  /** Number of banded edges running along the width. */
  bandedShort: number
}

const MATERIAL_NAMES: Record<Material, string> = { 'main-board': 'White', 'back-board': 'Back' }

const EDGE_AXIS: Record<PanelEdge, Axis> = {
  left: 'x',
  right: 'x',
  bottom: 'y',
  top: 'y',
  rear: 'z',
  front: 'z',
}

export function materialLabel({ material, thickness }: Pick<Panel, 'material' | 'thickness'>) {
  return `${MATERIAL_NAMES[material]} ${thickness}`
}

export function countBandedEdges(panel: Panel): { long: number; short: number } {
  const facing = (axis: Axis) => panel.bandedEdges.filter((edge) => EDGE_AXIS[edge] === axis).length
  // An edge that faces along the width runs along the length.
  return { long: facing(panel.widthAxis), short: facing(panel.lengthAxis) }
}

/** The panel's size as sawn, before edge banding is applied (plan section 4.1). */
export function cutSize(panel: Panel, settings: Settings): PanelSize {
  const { bandingThickness } = { ...DEFAULT_SETTINGS, ...settings }
  const { long, short } = countBandedEdges(panel)
  return {
    length: Math.round(panel.length - short * bandingThickness),
    width: Math.round(panel.width - long * bandingThickness),
  }
}

/** Groups one cabinet's identical panels, in the order they first appear. */
export function groupPanels(panels: Panel[], settings: Settings): PanelGroup[] {
  const groups = new Map<string, PanelGroup>()
  for (const panel of panels) {
    const { name, material, thickness, length, width } = panel
    const { long, short } = countBandedEdges(panel)
    const key = JSON.stringify([name, material, thickness, length, width, long, short])
    const group = groups.get(key)
    if (group) {
      group.quantity += 1
    } else {
      groups.set(key, {
        name,
        material,
        thickness,
        finished: { length, width },
        cut: cutSize(panel, settings),
        quantity: 1,
        bandedLong: long,
        bandedShort: short,
      })
    }
  }
  return [...groups.values()]
}
