import { create } from 'zustand'

export interface SelectedPanel {
  cabinetId: string
  panelId: string
}

interface SelectionStore {
  /** The id of a cabinet or an obstacle. It may no longer exist, which means nothing is selected. */
  selectedId: string | undefined
  /** The panel whose drawing is open. It may no longer exist either. */
  selectedPanel: SelectedPanel | undefined
  select: (id: string | undefined) => void
  /** Also selects the panel's cabinet. Without a panel, the drawing closes and the cabinet stays selected. */
  selectPanel: (panel: SelectedPanel | undefined) => void
}

/** Kept apart from the project so that it is not saved with it. */
export const useSelectionStore = create<SelectionStore>()((set) => ({
  selectedId: undefined,
  selectedPanel: undefined,
  select: (selectedId) => set({ selectedId, selectedPanel: undefined }),
  selectPanel: (selectedPanel) =>
    set(selectedPanel ? { selectedId: selectedPanel.cabinetId, selectedPanel } : { selectedPanel }),
}))
