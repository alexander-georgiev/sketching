import { useId, useState } from 'react'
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

interface Edit<T> {
  text: string
  valueBefore: T
  /** The value this edit last passed to onChange. */
  applied: T
}

/**
 * Applies each valid keystroke at once. While the text is invalid, the value from before the edit
 * is used, so a half-typed or rejected entry never leaves an unintended value behind. An edit ends
 * when the value changes from outside, so that it cannot restore an outdated value.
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
  const [edit, setEdit] = useState<Edit<T>>()
  if (edit && edit.applied !== value) setEdit(undefined)
  const draft = edit?.text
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
          onChange={(event) => {
            const text = event.target.value
            const valueBefore = edit ? edit.valueBefore : value
            const applied = parse(text) ?? valueBefore
            setEdit({ text, valueBefore, applied })
            onChange(applied)
          }}
          onBlur={() => setEdit(undefined)}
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

interface DimensionFieldProps extends FieldProps<number> {
  range: Range
  /** Accepts tenths of a millimetre, with a point or a comma. */
  decimals?: boolean
}

export function DimensionField({ range, decimals = false, ...field }: DimensionFieldProps) {
  const { min, max } = range
  return (
    <DraftField
      {...field}
      unit="mm"
      hint={`Enter a ${decimals ? 'number' : 'whole number'} from ${min} to ${max}${decimals ? ', with at most one decimal' : ''}.`}
      parse={(text) => {
        // Number('') is 0, which is a valid position.
        const plain = decimals ? text.replace(',', '.') : text
        const number = plain.trim() ? Number(plain) : NaN
        const isAllowed = decimals ? number === Math.round(number * 10) / 10 : Number.isInteger(number)
        return isAllowed && number >= min && number <= max ? number : undefined
      }}
      inputProps={{ inputMode: decimals ? 'decimal' : 'numeric', autoComplete: 'off' }}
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

export function CheckboxField({ label, value, onChange }: FieldProps<boolean>) {
  return (
    <label className="flex items-center gap-2 text-sm">
      <input
        type="checkbox"
        checked={value}
        onChange={(event) => onChange(event.target.checked)}
      />
      {label}
    </label>
  )
}

interface SelectFieldProps<T> extends FieldProps<T> {
  choices: readonly { value: T; label: string }[]
}

export function SelectField<T extends string | number>({
  label,
  value,
  choices,
  onChange,
}: SelectFieldProps<T>) {
  const id = useId()
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-sm text-stone-600">
        {label}
      </label>
      <select
        id={id}
        value={value}
        onChange={(event) => onChange(choices[event.target.selectedIndex]!.value)}
        className="w-full rounded border border-stone-300 bg-white px-2 py-1.5 text-stone-900 outline-offset-1 focus-visible:outline-2 focus-visible:outline-sky-700"
      >
        {choices.map((choice) => (
          <option key={choice.value} value={choice.value}>
            {choice.label}
          </option>
        ))}
      </select>
    </div>
  )
}
