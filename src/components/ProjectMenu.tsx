import { useEffect, useId, useRef, useState } from 'react'
import {
  parseProject,
  ProjectDataError,
  projectFileName,
  serializeProject,
} from '../model/projectFile'
import type { Project } from '../model/types'
import { useProjectStore } from '../store'
import { NameField } from './Field'

const MAX_FILE_BYTES = 10_000_000

const focusStyle = 'outline-offset-1 focus-visible:outline-2 focus-visible:outline-sky-700'
const buttonStyle = `rounded border border-stone-300 bg-white px-3 py-2 text-sm hover:bg-stone-100 ${focusStyle}`

function saveToFile(project: Project) {
  const url = URL.createObjectURL(
    new Blob([serializeProject(project)], { type: 'application/json' }),
  )
  const link = document.createElement('a')
  link.href = url
  link.download = projectFileName(project.name)
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

async function readFile(file: File): Promise<Project> {
  if (file.size > MAX_FILE_BYTES) {
    throw new ProjectDataError('It is too large to be a Cabinet Planner project.')
  }
  let text: string
  try {
    text = await file.text()
  } catch {
    throw new ProjectDataError('The browser could not read it.')
  }
  return parseProject(text)
}

export function ProjectMenu() {
  const project = useProjectStore((s) => s.project)
  const otherProjects = useProjectStore((s) => s.otherProjects)
  const saveError = useProjectStore((s) => s.saveError)
  const notice = useProjectStore((s) => s.notice)
  const {
    createProject,
    addProject,
    openProject,
    renameProject,
    duplicateProject,
    deleteProject,
    setNotice,
  } = useProjectStore.getState()

  const menuId = useId()
  const menu = useRef<HTMLDivElement>(null)
  const menuButton = useRef<HTMLButtonElement>(null)
  const fileInput = useRef<HTMLInputElement>(null)
  const [toDelete, setToDelete] = useState<Project>()

  const closeMenuAnd = (action: () => void) => () => {
    menu.current?.hidePopover()
    action()
  }

  const openFile = async (file: File) => {
    menu.current?.hidePopover()
    try {
      addProject(await readFile(file))
    } catch (error) {
      if (!(error instanceof ProjectDataError)) throw error
      setNotice(`“${file.name}” was not opened. ${error.message} Your projects are unchanged.`)
    }
  }

  return (
    <header className="shrink-0 border-b border-stone-300 bg-white">
      <div className="px-2 py-1.5">
        <button
          ref={menuButton}
          type="button"
          popoverTarget={menuId}
          className={`flex max-w-full items-center gap-2 rounded px-2 py-1.5 hover:bg-stone-100 ${focusStyle}`}
        >
          <span className="text-sm text-stone-600">Project</span>
          <span className="truncate font-medium">{project.name}</span>
          <span aria-hidden="true">▾</span>
        </button>
      </div>

      {saveError && (
        <p role="alert" className="bg-red-100 px-4 py-2 text-sm wrap-anywhere text-red-900">
          {saveError}
        </p>
      )}
      {notice && (
        <div className="flex items-start gap-3 bg-amber-100 px-4 py-2 text-sm text-amber-950">
          <p role="alert" className="min-w-0 flex-1 wrap-anywhere">
            {notice}
          </p>
          <button
            type="button"
            onClick={() => setNotice(undefined)}
            className={`rounded underline ${focusStyle}`}
          >
            Dismiss
          </button>
        </div>
      )}

      <div
        ref={menu}
        id={menuId}
        popover="auto"
        role="dialog"
        aria-label="Projects"
        className="fixed inset-auto top-12 left-2 max-h-[calc(100dvh-4rem)] w-80 max-w-[calc(100vw-1rem)] space-y-5 overflow-y-auto rounded border border-stone-300 bg-stone-50 p-4 text-stone-900 shadow-lg"
      >
        <section className="space-y-3">
          <NameField
            key={project.id}
            label="Project name"
            value={project.name}
            onChange={renameProject}
          />
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className={buttonStyle}
              onClick={closeMenuAnd(() => saveToFile(project))}
            >
              Save to file
            </button>
            <button type="button" className={buttonStyle} onClick={closeMenuAnd(duplicateProject)}>
              Duplicate
            </button>
            <button
              type="button"
              className={`${buttonStyle} text-red-800`}
              onClick={closeMenuAnd(() => setToDelete(project))}
            >
              Delete…
            </button>
          </div>
        </section>

        {otherProjects.length > 0 && (
          <section>
            <h2 className="mb-1 font-medium">Open another project</h2>
            <ul className="-mx-2">
              {otherProjects
                .toSorted((a, b) => a.name.localeCompare(b.name))
                .map(({ id, name }) => (
                  <li key={id}>
                    <button
                      type="button"
                      onClick={closeMenuAnd(() => openProject(id))}
                      className={`w-full rounded px-2 py-1.5 text-left wrap-anywhere hover:bg-stone-200 ${focusStyle}`}
                    >
                      {name}
                    </button>
                  </li>
                ))}
            </ul>
          </section>
        )}

        <section className="flex flex-wrap gap-2 border-t border-stone-300 pt-4">
          <button type="button" className={buttonStyle} onClick={closeMenuAnd(createProject)}>
            New project
          </button>
          <button type="button" className={buttonStyle} onClick={() => fileInput.current?.click()}>
            Open from file…
          </button>
        </section>
      </div>

      <input
        ref={fileInput}
        type="file"
        accept=".json,application/json"
        aria-label="Project file"
        className="hidden"
        onChange={(event) => {
          const file = event.target.files?.[0]
          // Cleared so that choosing the same file again is noticed.
          event.target.value = ''
          if (file) void openFile(file)
        }}
      />

      {toDelete && (
        <DeleteDialog
          project={toDelete}
          onDelete={() => deleteProject(toDelete.id)}
          onClose={() => {
            setToDelete(undefined)
            menuButton.current?.focus()
          }}
        />
      )}
    </header>
  )
}

interface DeleteDialogProps {
  project: Project
  onDelete: () => void
  onClose: () => void
}

function DeleteDialog({ project, onDelete, onClose }: DeleteDialogProps) {
  const id = useId()
  const dialog = useRef<HTMLDialogElement>(null)
  const count = project.cabinets.length

  useEffect(() => {
    if (!dialog.current?.open) dialog.current?.showModal()
  }, [])

  return (
    <dialog
      ref={dialog}
      onClose={onClose}
      aria-labelledby={`${id}-title`}
      aria-describedby={`${id}-message`}
      className="m-auto w-96 max-w-[calc(100vw-2rem)] rounded bg-white p-5 text-stone-900 backdrop:bg-black/40"
    >
      <h2 id={`${id}-title`} className="font-semibold wrap-anywhere">
        Delete “{project.name}”?
      </h2>
      <p id={`${id}-message`} className="mt-2 text-sm">
        This deletes its wall and {count} {count === 1 ? 'cabinet' : 'cabinets'} from this browser
        and cannot be undone. Files you have saved are not affected.
      </p>
      <div className="mt-5 flex flex-wrap justify-end gap-2">
        <button type="button" className={buttonStyle} onClick={() => dialog.current?.close()}>
          Cancel
        </button>
        <button
          type="button"
          onClick={() => {
            onDelete()
            dialog.current?.close()
          }}
          className={`rounded bg-red-800 px-3 py-2 text-sm text-white hover:bg-red-900 ${focusStyle}`}
        >
          Delete project
        </button>
      </div>
    </dialog>
  )
}