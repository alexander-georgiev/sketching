import { useEffect, useId, useMemo, useRef } from 'react'
import { findDrawingProblems } from '../model/checks'
import { unconfirmedValues } from '../model/hardware'
import { drawPanel } from '../model/panelDrawing'
import { generatePanels } from '../model/panels'
import type { Cabinet, Panel, PanelProblem, Settings } from '../model/types'
import { useSelectionStore } from '../selection'
import { useProjectStore } from '../store'
import { DrawingSvg } from './DrawingSvg'

/** The drawing of the selected panel, over everything else. */
export function PanelDrawing() {
  const project = useProjectStore((s) => s.project)
  const { cabinets, settings } = project
  const selected = useSelectionStore((s) => s.selectedPanel)
  const cabinet = cabinets.find((c) => c.id === selected?.cabinetId)
  const panel =
    cabinet && generatePanels(cabinet, settings).find((p) => p.id === selected?.panelId)

  return (
    cabinet &&
    panel && (
      <DrawingDialog
        cabinet={cabinet}
        panel={panel}
        settings={settings}
        problems={findDrawingProblems(project, cabinet.id, panel)}
      />
    )
  )
}

interface DrawingDialogProps {
  cabinet: Cabinet
  panel: Panel
  settings: Settings
  problems: PanelProblem[]
}

function DrawingDialog({ cabinet, panel, settings, problems }: DrawingDialogProps) {
  const id = useId()
  const dialog = useRef<HTMLDialogElement>(null)
  const selectPanel = useSelectionStore((s) => s.selectPanel)
  const drawing = useMemo(
    () => drawPanel(cabinet.name, panel, settings, problems),
    [cabinet.name, panel, settings, problems],
  )

  useEffect(() => {
    if (!dialog.current?.open) dialog.current?.showModal()
  }, [])

  return (
    <dialog
      ref={dialog}
      onClose={() => selectPanel(undefined)}
      aria-labelledby={`${id}-title`}
      className="m-auto max-h-dvh w-full max-w-7xl flex-col bg-stone-50 text-stone-900 backdrop:bg-black/40 open:flex md:max-h-[calc(100dvh-2rem)] md:w-[calc(100vw-2rem)] md:rounded"
    >
      <div className="flex shrink-0 items-center justify-between gap-3 border-b border-stone-300 px-4 py-2">
        <h2 id={`${id}-title`} className="min-w-0 font-medium wrap-anywhere">
          {cabinet.name}: {panel.fullName}
        </h2>
        <button
          type="button"
          onClick={() => dialog.current?.close()}
          className="rounded border border-stone-300 bg-white px-3 py-1.5 text-sm outline-offset-2 hover:bg-stone-100 focus-visible:outline-2 focus-visible:outline-sky-700"
        >
          Close
        </button>
      </div>
      {problems.some((problem) => problem.severity === 'error') && (
        <p className="shrink-0 bg-red-100 px-4 py-2 text-sm text-red-900">
          Do not drill from this drawing. The cabinet has errors, which are in the list of problems.
        </p>
      )}
      {unconfirmedValues(panel, settings).length > 0 && (
        <p className="shrink-0 bg-amber-100 px-4 py-2 text-sm text-amber-950">
          This drawing uses unconfirmed values. Confirm them under “Unconfirmed values” in the
          sidebar.
        </p>
      )}
      <div
        role="region"
        aria-label="Drawing"
        // Focusable so that it can be scrolled with the keyboard.
        tabIndex={0}
        className="min-h-0 overflow-auto -outline-offset-2 focus-visible:outline-2 focus-visible:outline-sky-700"
      >
        <DrawingSvg drawing={drawing} label={`Drilling drawing of ${panel.fullName}`} />
      </div>
    </dialog>
  )
}
