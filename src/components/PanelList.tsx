import { useId, useState } from 'react'
import { downloadFile } from '../download'
import { exportBlockedReason } from '../model/checks'
import { cutListCsv } from '../model/csv'
import { groupPanels, materialLabel, type PanelGroup, type PanelSize } from '../model/cutList'
import { generatePanels } from '../model/panels'
import { useSelectionStore } from '../selection'
import { useProjectStore } from '../store'
import { PdfButton } from './PdfButton'

const COLUMNS = ['Panel', 'Material', 'Finished size', 'Cut size', 'Quantity', 'Banded edges']

const FOCUS_RING = 'outline-offset-2 focus-visible:outline-2 focus-visible:outline-sky-700'

export function PanelList() {
  const project = useProjectStore((s) => s.project)
  const selectPanel = useSelectionStore((s) => s.selectPanel)
  const [open, setOpen] = useState(false)
  const id = useId()
  const blockedReason = exportBlockedReason(project)

  return (
    <section
      aria-labelledby={`${id}-heading`}
      className="flex max-h-[60%] shrink-0 flex-col border-t border-stone-300 bg-stone-50"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2">
        <h2 id={`${id}-heading`} className="font-medium">
          Panel list
        </h2>
        <div className="flex flex-wrap gap-2 text-sm">
          <button
            type="button"
            aria-expanded={open}
            aria-controls={`${id}-table`}
            onClick={() => setOpen(!open)}
            className={`rounded border border-stone-300 bg-white px-3 py-1.5 hover:bg-stone-100 ${FOCUS_RING}`}
          >
            {open ? 'Hide panels' : 'Show panels'}
          </button>
          <button
            type="button"
            // Not `disabled`, which would keep the keyboard from reaching it and its reason.
            aria-disabled={blockedReason !== undefined}
            aria-describedby={`${id}-export`}
            onClick={() => {
              if (blockedReason) return
              downloadFile('cut-list.csv', cutListCsv(project), 'text/csv;charset=utf-8')
            }}
            className={`rounded border px-3 py-1.5 ${FOCUS_RING} ${
              blockedReason
                ? 'cursor-not-allowed border-dashed border-stone-500 bg-stone-200 text-stone-600'
                : 'border-sky-800 bg-sky-800 text-white hover:bg-sky-900'
            }`}
          >
            Download CSV
          </button>
          <PdfButton blockedReason={blockedReason} reasonId={`${id}-export`} />
        </div>
        {/* Always there, and short enough for one line, so that errors do not resize the 3D view. */}
        <p
          id={`${id}-export`}
          className={`basis-full text-sm ${blockedReason ? 'text-red-800' : 'text-stone-600'}`}
        >
          {blockedReason ?? 'No errors. Export is available.'}
        </p>
      </div>

      <div
        id={`${id}-table`}
        hidden={!open}
        role="region"
        aria-label="Panel sizes"
        // Focusable so that it can be scrolled with the keyboard.
        tabIndex={0}
        className="min-h-0 overflow-auto border-t border-stone-300 -outline-offset-2 focus-visible:outline-2 focus-visible:outline-sky-700"
      >
        {open && (
          <table className="w-full text-left text-sm whitespace-nowrap tabular-nums">
            <caption className="px-4 py-2 text-left text-stone-600">
              Sizes are length × width in mm. Cut size is before edge banding. To see a panel's drawing,
              select it here or click it in the selected cabinet in 3D.
            </caption>
            <thead className="sticky top-0 bg-stone-50">
              <tr>
                {COLUMNS.map((column) => (
                  <th key={column} scope="col" className="px-4 py-1.5 font-medium">
                    {column}
                  </th>
                ))}
              </tr>
            </thead>
            {project.cabinets.map((cabinet) => (
              <tbody key={cabinet.id}>
                <tr className="border-t border-stone-300 bg-stone-200">
                  <th scope="rowgroup" colSpan={COLUMNS.length} className="px-4 py-1.5 font-medium">
                    {cabinet.name}
                  </th>
                </tr>
                {groupPanels(generatePanels(cabinet, project.settings), project.settings).map(
                  (group, index) => (
                    <tr key={index} className="border-t border-stone-200">
                      <th scope="row" className="min-w-60 px-4 py-1.5 font-normal whitespace-normal">
                        {group.panels.map((panel) => (
                          <button
                            key={panel.id}
                            type="button"
                            onClick={() =>
                              selectPanel({ cabinetId: cabinet.id, panelId: panel.id })
                            }
                            className={`mr-3 rounded whitespace-nowrap text-sky-800 underline hover:text-sky-950 ${FOCUS_RING}`}
                          >
                            {panel.fullName}
                          </button>
                        ))}
                      </th>
                      <td className="px-4 py-1.5">{materialLabel(group)}</td>
                      <td className="px-4 py-1.5">{formatSize(group.finished)}</td>
                      <td className="px-4 py-1.5">{formatSize(group.cut)}</td>
                      <td className="px-4 py-1.5">{group.quantity}</td>
                      <td className="px-4 py-1.5">{formatBanding(group)}</td>
                    </tr>
                  ),
                )}
              </tbody>
            ))}
          </table>
        )}
      </div>
    </section>
  )
}

function formatSize({ length, width }: PanelSize) {
  return `${length} × ${width}`
}

function formatBanding({ bandedLong, bandedShort }: PanelGroup) {
  const counts = [bandedLong && `${bandedLong} long`, bandedShort && `${bandedShort} short`]
  return counts.filter(Boolean).join(', ') || 'None'
}
