import { surfaceCoordinate } from './geometry'
import { drillHole, type HoleSpec, type PanelHole } from './holes'
import type { HardwareValueId, Panel, Settings } from './types'

const SPACE_BEHIND = 10

/**
 * Screws of each runner length in the cabinet's side, from its front edge. The supplier's drawing
 * of 12SR.9515 puts the runner 2 behind that edge and gives more holes than these three. It does
 * not cover the 300 mm runner, whose rear screw is an unconfirmed value.
 */
const CABINET_SCREWS: Record<number, number[]> = {
  300: [37, 101],
  350: [37, 229, 345.5],
  400: [37, 261, 395.5],
  450: [37, 261, 445.5],
  500: [37, 261, 495.5],
  550: [37, 261, 545.5],
  600: [37, 261, 595.5],
}

export const RUNNER_LENGTHS = Object.keys(CABINET_SCREWS).map(Number)
export const SHORTEST_RUNNER_DEPTH = Math.min(...RUNNER_LENGTHS) + SPACE_BEHIND

/** The longest runner that fits in the cabinet's depth (plan section 4.7). */
export function runnerLength(depth: number): number | undefined {
  return RUNNER_LENGTHS.findLast((length) => length <= depth - SPACE_BEHIND)
}

interface RunnerPosition {
  cabinetSide: Panel
  boxSide: Panel
  /** Which side of the drawer it is on. */
  at: 'left' | 'right'
  length: number
  /** Height of the runner's centre line, in the cabinet body's coordinates. */
  y: number
}

/** The screw holes of one runner, in the cabinet's side and in the drawer box. */
export function drillRunner(
  { cabinetSide, boxSide, at, length, y }: RunnerPosition,
  { hardwareValues }: Settings,
): PanelHole[] {
  const screw = (dependsOn: HardwareValueId[]): HoleSpec => ({
    purpose: 'runner-screw',
    diameter: hardwareValues.runnerScrewHoleDiameter.value,
    depth: hardwareValues.runnerScrewHoleDepth.value,
    dependsOn: ['runnerScrewHoleDiameter', 'runnerScrewHoleDepth', ...dependsOn],
  })
  const isShortest = length === 300
  const cabinetScrews = [
    ...CABINET_SCREWS[length]!,
    ...(isShortest ? [hardwareValues.runner300RearScrew.value] : []),
  ]
  const cabinetFront = surfaceCoordinate(cabinetSide, 'front')
  const boxFront = surfaceCoordinate(boxSide, 'front')
  const boxRear = surfaceCoordinate(boxSide, 'rear')

  return [
    ...cabinetScrews.map((distance) =>
      drillHole(
        cabinetSide,
        at === 'left' ? 'right' : 'left',
        { x: 0, y, z: cabinetFront - distance },
        screw(isShortest ? ['runner300RearScrew'] : []),
      ),
    ),
    ...[
      boxFront - hardwareValues.boxFrontRunnerScrew.value,
      boxRear + hardwareValues.boxRearRunnerScrew.value,
    ].map((z) =>
      // Both values on both holes, so that the drawing gives the two holes one letter.
      drillHole(boxSide, at, { x: 0, y, z }, screw(['boxFrontRunnerScrew', 'boxRearRunnerScrew'])),
    ),
  ]
}
