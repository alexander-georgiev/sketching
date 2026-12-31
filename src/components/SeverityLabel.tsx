import type { Severity } from '../model/types'

/** Told apart by its word and outline too, not only by colour. */
export function SeverityLabel({ severity }: { severity: Severity | undefined }) {
  if (!severity) return null
  return (
    <span
      className={`shrink-0 rounded border px-1.5 text-xs/5 font-medium ${
        severity === 'error'
          ? 'border-solid border-red-600 bg-red-50 text-red-800'
          : 'border-dashed border-amber-600 bg-amber-50 text-amber-900'
      }`}
    >
      {severity === 'error' ? 'Error' : 'Warning'}
    </span>
  )
}
