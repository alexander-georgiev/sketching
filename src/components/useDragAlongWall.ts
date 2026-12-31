import { useThree, type ThreeEvent } from '@react-three/fiber'
import { useEffect, useRef } from 'react'
import { Plane, Raycaster, Vector2, Vector3 } from 'three'
import { snapCabinetX } from '../model/layout'
import type { Cabinet } from '../model/types'
import { useSelectionStore } from '../selection'
import { useProjectStore } from '../store'

/** Pointer movement below this is a click. */
const DRAG_THRESHOLD_PX = 4
/** In pixels, so that zooming in allows finer placement next to a neighbour. */
const SNAP_DISTANCE_PX = 12

/**
 * Returns a pointer-down handler that selects the cabinet and lets it be dragged along the wall.
 * It listens on the window, because the pointer can leave the cabinet or the canvas while dragging.
 *
 * `isSecondClick` tells, in a click handler, whether the cabinet was already selected and not moved.
 */
export function useDragAlongWall(cabinet: Cabinet) {
  const get = useThree((state) => state.get)
  const stopDrag = useRef<() => void>(undefined)
  const secondClick = useRef(false)

  useEffect(() => () => stopDrag.current?.(), [])

  const startDrag = (event: ThreeEvent<PointerEvent>) => {
    event.stopPropagation()
    if (event.button !== 0 || stopDrag.current) return
    secondClick.current = useSelectionStore.getState().selectedId === cabinet.id
    useSelectionStore.getState().select(cabinet.id)

    const { camera, gl, viewport } = get()
    const controls = get().controls as { enabled: boolean } | null
    const { pointerId, clientX, clientY } = event.nativeEvent
    const start = event.point.clone()
    const snapDistance = SNAP_DISTANCE_PX / viewport.getCurrentViewport(camera, start).factor

    // Contains the grabbed point and the wall's direction, and faces the camera as far as possible,
    // so the cabinet follows the pointer from any viewing angle.
    const { direction } = event.ray
    const plane = new Plane().setFromNormalAndCoplanarPoint(
      new Vector3(0, direction.y, direction.z).normalize(),
      start,
    )
    const raycaster = new Raycaster()
    const point = new Vector3()
    let moved = false

    const onMove = (move: PointerEvent) => {
      if (move.pointerId !== pointerId) return
      // The release can be missed, for example when a system dialog opens.
      if (move.buttons === 0) return stop()
      if (Math.hypot(move.clientX - clientX, move.clientY - clientY) >= DRAG_THRESHOLD_PX) {
        moved = true
        secondClick.current = false
      }
      if (!moved) return

      const canvas = gl.domElement.getBoundingClientRect()
      const pointer = new Vector2(
        ((move.clientX - canvas.left) / canvas.width) * 2 - 1,
        1 - ((move.clientY - canvas.top) / canvas.height) * 2,
      )
      raycaster.setFromCamera(pointer, camera)
      if (!raycaster.ray.intersectPlane(plane, point)) return

      const { project, updateCabinet } = useProjectStore.getState()
      const current = project.cabinets.find((c) => c.id === cabinet.id)
      if (!current) return
      const dragged = { ...current, x: cabinet.x + point.x - start.x }
      const x = snapCabinetX(dragged, project, snapDistance)
      if (x !== current.x) updateCabinet(cabinet.id, { x })
    }
    const onEnd = (end: PointerEvent) => {
      if (end.pointerId === pointerId) stop()
    }
    const stop = () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onEnd)
      window.removeEventListener('pointercancel', onEnd)
      if (controls) controls.enabled = true
      stopDrag.current = undefined
    }

    if (controls) controls.enabled = false
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onEnd)
    window.addEventListener('pointercancel', onEnd)
    stopDrag.current = stop
  }

  return { startDrag, isSecondClick: () => secondClick.current }
}
