import { useId, useRef, useState } from 'react'
import type { Range } from '../model/templates'

interface FieldProps<T> {
  label: string
  value: T
  onChange: (value: T) => void
}

interface DraftFieldProps<T> extends FieldProps<T> {
  /** Returns undefined when the text is not a usable value. */
  parse: (text: string) => T | undefined
  hint: string
  unit?: string
  inputProps?: React.ComponentProps<'input'>
}

/**
 * Applies each valid keystroke at once. While the text is invalid, the value from before the edit
 * is used, so a half-typed or rejected entry never leaves an unintended value behind.
 */
function DraftField<T extends string | number>({
  label,
  value,
  onChange,
  parse,
  hint,
  unit,
  inputProps,
}: DraftFieldProps<T>) {
  const id = useId()
  const [draft, setDraft] = useState<string>()
  const valueBeforeEdit = useRef(value)
  const invalid = draft !== undefined && parse(draft) === undefined

  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-sm text-stone-600">
        {label}
      </label>
      <div className="relative">
        <input
          {...inputProps}
          id={id}
          value={draft ?? String(value)}
          aria-invalid={invalid}
          aria-describedby={invalid ? `${id}-hint` : undefined}
          onFocus={() => {
            valueBeforeEdit.current = value
          }}
          onChange={(event) => {
            const text = event.target.value
            setDraft(text)
            onChange(parse(text) ?? valueBeforeEdit.current)
          }}
          onBlur={() => setDraft(undefined)}
          className={`w-full rounded border bg-white px-2 py-1.5 text-stone-900 outline-offset-1 focus-visible:outline-2 focus-visible:outline-sky-700 ${
            unit ? 'pr-10' : ''
          } ${invalid ? 'border-red-600' : 'border-stone-300'}`}
        />
        {unit && (
          <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-sm text-stone-500">
            {unit}
          </span>
        )}
      </div>
      {invalid && (
        <p id={`${id}-hint`} className="mt-1 text-sm text-red-700">
          {hint}
        </p>
      )}
    </div>
  )
}

export function DimensionField({ range, ...field }: FieldProps<number> & { range: Range }) {
  const { min, max } = range
  return (
    <DraftField
      {...field}
      unit="mm"
      hint={`Enter a whole number from ${min} to ${max}.`}
      parse={(text) => {
        const number = Number(text)
        return Number.isInteger(number) && number >= min && number <= max ? number : undefined
      }}
      inputProps={{ inputMode: 'numeric', autoComplete: 'off' }}
    />
  )
}

export function NameField(field: FieldProps<string>) {
  return (
    <DraftField
      {...field}
      hint="Enter a name."
      parse={(text) => (text.trim() ? text : undefined)}
      inputProps={{ autoComplete: 'off' }}
    />
  )
}
