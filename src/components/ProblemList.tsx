import { useId, useState } from 'react'
import { findProblems, type Problem } from '../model/checks'
import type { Severity } from '../model/types'
import { useSelectionStore } from '../selection'
import { useProjectStore } from '../store'
import { SeverityLabel } from './SeverityLabel'

/** Every error and warning. Its height never depends on them, so the 3D view above stays still. */
export function ProblemList() {
  const project = useProjectStore((s) => s.project)
  // On a narrow screen the 3D view needs the space more. The counts always show.
  const [open, setOpen] = useState(() => window.matchMedia('(min-width: 768px)').matches)
  const id = useId()
  const problems = findProblems(project)
  const names = new Map(project.cabinets.map((cabinet) => [cabinet.id, cabinet.name]))

  return (
    <section
      aria-labelledby={`${id}-heading`}
      className="shrink-0 border-t border-stone-300 bg-stone-50"
    >
      <div className="flex items-center gap-2 px-4 py-2">
        <h2 id={`${id}-heading`} className="font-medium">
          Problems
        </h2>
        <p role="status" className="min-w-0 flex-1 truncate text-sm">
          {summary(problems)}
        </p>
        <button
          type="button"
          aria-label={open ? 'Hide problems' : 'Show problems'}
          aria-expanded={open}
          aria-controls={`${id}-list`}
          onClick={() => setOpen(!open)}
          className="rounded border border-stone-300 bg-white px-3 py-1.5 text-sm outline-offset-2 hover:bg-stone-100 focus-visible:outline-2 focus-visible:outline-sky-700"
        >
          {open ? 'Hide' : 'Show'}
        </button>
      </div>
      <div
        id={`${id}-list`}
        hidden={!open}
        className="h-24 overflow-y-auto border-t border-stone-300 text-sm md:h-32"
      >
        {problems.length === 0 && (
          <p className="px-4 py-2 text-stone-600">No errors or warnings found.</p>
        )}
        <ul className="divide-y divide-stone-200">
          {problems.map((problem) => (
            <li key={JSON.stringify(problem)}>
              <ProblemEntry problem={problem} cabinetName={names.get(problem.cabinetId)!} />
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}

function ProblemEntry({ problem, cabinetName }: { problem: Problem; cabinetName: string }) {
  const select = useSelectionStore((s) => s.select)
  const selectPanel = useSelectionStore((s) => s.selectPanel)
  const { severity, message, cabinetId, panelId } = problem

  return (
    <button
      type="button"
      onClick={() => (panelId ? selectPanel({ cabinetId, panelId }) : select(cabinetId))}
      className="flex w-full items-start gap-2 px-4 py-1.5 text-left -outline-offset-2 hover:bg-stone-100 focus-visible:outline-2 focus-visible:outline-sky-700"
    >
      <SeverityLabel severity={severity} />
      <span className="min-w-0 flex-1 wrap-anywhere">
        <strong className="font-medium">{cabinetName}:</strong> {message}{' '}
        <span className="whitespace-nowrap text-sky-800 underline">
          {panelId ? 'Open drawing' : 'Select cabinet'}
        </span>
      </span>
    </button>
  )
}

function summary(problems: readonly Problem[]): string {
  const count = (severity: Severity) => {
    const { length } = problems.filter((problem) => problem.severity === severity)
    return length && `${length} ${severity}${length === 1 ? '' : 's'}`
  }
  return [count('error'), count('warning')].filter(Boolean).join(', ') || 'None'
}
