export function Button({
  primary = false,
  ...props
}: React.ComponentProps<'button'> & { primary?: boolean }) {
  return (
    <button
      type="button"
      {...props}
      className={`w-full rounded border px-3 py-2 outline-offset-2 focus-visible:outline-2 focus-visible:outline-sky-700 ${
        primary
          ? 'border-sky-800 bg-sky-800 text-white hover:bg-sky-900'
          : 'border-stone-400 bg-white hover:bg-stone-100'
      }`}
    />
  )
}
