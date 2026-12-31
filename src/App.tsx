import { useState } from 'react'
import { PanelDrawing } from './components/PanelDrawing'
import { PanelList } from './components/PanelList'
import { ProjectMenu } from './components/ProjectMenu'
import { Scene } from './components/Scene'
import { Sidebar } from './components/Sidebar'
import { useProjectStore } from './store'

export function App() {
  const projectId = useProjectStore((s) => s.project.id)

  return (
    <div className="flex h-dvh flex-col text-stone-900">
      <ProjectMenu />
      <Planner key={projectId} />
    </div>
  )
}

/** Remounted for each project, which resets the camera, unfinished field edits and view options. */
function Planner() {
  const [showDoors, setShowDoors] = useState(true)
  const hasCabinets = useProjectStore((s) => s.project.cabinets.length > 0)

  return (
    <div className="flex min-h-0 flex-1 flex-col md:flex-row">
      <Sidebar />
      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        <main className="relative min-h-0 min-w-0 flex-1" aria-label="3D view">
          <Scene showDoors={showDoors} />
          {hasCabinets && (
            <label className="absolute top-3 left-3 flex items-center gap-2 rounded bg-white px-3 py-2 text-sm">
              <input
                type="checkbox"
                checked={showDoors}
                onChange={(event) => setShowDoors(event.target.checked)}
              />
              Show doors
            </label>
          )}
        </main>
        {hasCabinets && <PanelList />}
      </div>
      <PanelDrawing />
    </div>
  )
}
