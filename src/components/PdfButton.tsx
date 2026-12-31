import { useId, useState } from 'react'
import { downloadFile } from '../download'
import { projectFileName } from '../model/projectFile'
import { useProjectStore } from '../store'

interface PdfButtonProps {
  /** Why the project may not be exported, written for the user. The button is off while it is set. */
  blockedReason?: string
}

export function PdfButton({ blockedReason }: PdfButtonProps) {
  const id = useId()
  const [progress, setProgress] = useState<number>()
  const busy = progress !== undefined
  const disabled = busy || blockedReason !== undefined

  const download = async () => {
    const { project, setNotice } = useProjectStore.getState()
    setNotice(undefined)
    setProgress(0)
    try {
      const loaded = await import('../pdf/exportPdf')
        .then(async ({ makePdf, loadFonts }) => ({ makePdf, fonts: await loadFonts() }))
        .catch((error: unknown) => {
          console.error(error)
          setNotice(
            'The PDF was not made, because a file it needs could not be loaded. Check your connection, reload the page and try again.',
          )
        })
      if (!loaded) return
      const pdf = await loaded.makePdf(project, loaded.fonts, setProgress)
      downloadFile(projectFileName(project.name, 'pdf'), pdf, 'application/pdf')
    } catch (error) {
      console.error(error)
      setNotice(
        `The PDF was not made, because something went wrong: ${error instanceof Error ? error.message : String(error)} Your project is unchanged.`,
      )
    } finally {
      setProgress(undefined)
    }
  }

  return (
    <>
      <button
        type="button"
        // Not `disabled`, which would lose the keyboard's place while the PDF is made.
        aria-disabled={disabled}
        aria-describedby={blockedReason === undefined ? undefined : `${id}-reason`}
        onClick={() => {
          if (!disabled) void download()
        }}
        className={`rounded px-3 py-1.5 tabular-nums outline-offset-2 focus-visible:outline-2 focus-visible:outline-sky-700 ${
          disabled
            ? 'cursor-not-allowed bg-stone-300 text-stone-700'
            : 'bg-sky-800 text-white hover:bg-sky-900'
        }`}
      >
        {busy ? `Making PDF… ${Math.round(progress * 100)}%` : 'Download PDF'}
      </button>
      {blockedReason !== undefined && (
        <p id={`${id}-reason`} className="self-center text-red-800">
          {blockedReason}
        </p>
      )}
    </>
  )
}
