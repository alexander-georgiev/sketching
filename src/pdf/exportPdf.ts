import type { Drawing } from '../model/drawing'
import { numberPages, projectPageSteps } from '../model/projectPages'
import type { Project } from '../model/types'
import boldUrl from './fonts/LiberationSans-Bold.ttf?url'
import regularUrl from './fonts/LiberationSans-Regular.ttf?url'
import { writePdf, type FontFiles } from './writePdf'

// Imported only when a PDF is asked for, because pdf-lib and the fonts are large.

/** How long to work before letting the browser respond, in ms. */
const WORK_TIME = 30

/** Lets the browser draw and handle input. Unlike a timeout, it is not slowed in a hidden tab. */
function nextTask(): Promise<void> {
  return new Promise((resolve) => {
    const { port1, port2 } = new MessageChannel()
    port1.onmessage = () => {
      port1.close()
      resolve()
    }
    port2.postMessage(null)
  })
}

async function fetchFont(url: string): Promise<ArrayBuffer> {
  const response = await fetch(url)
  if (!response.ok) throw new Error(`The font could not be loaded (${response.status}).`)
  return response.arrayBuffer()
}

export async function loadFonts(): Promise<FontFiles> {
  const [regular, bold] = await Promise.all([fetchFont(regularUrl), fetchFont(boldUrl)])
  return { regular, bold }
}

/** Makes the project's PDF (plan section 7). Progress goes from 0 to 1. */
export async function makePdf(
  project: Project,
  fonts: FontFiles,
  onProgress: (progress: number) => void = () => {},
): Promise<Uint8Array<ArrayBuffer>> {
  let lastPause = performance.now()
  const pauseAt = async (progress: number) => {
    if (performance.now() - lastPause < WORK_TIME) return
    onProgress(progress)
    await nextTask()
    lastPause = performance.now()
  }

  const steps = projectPageSteps(project)
  const pages = []
  for (const [index, step] of steps.entries()) {
    pages.push(...step())
    await pauseAt((0.5 * (index + 1)) / steps.length)
  }
  const drawings: Drawing[] = numberPages(project, pages)
  let written = 0
  return writePdf(drawings, project.name, fonts, () =>
    pauseAt(0.5 + (0.5 * ++written) / drawings.length),
  )
}
