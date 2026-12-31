import { create } from 'zustand'

interface SelectionStore {
  /** The id of a cabinet or an obstacle. It may no longer exist, which means nothing is selected. */
  selectedId: string | undefined
  select: (id: string | undefined) => void
}

/** Kept apart from the project so that it is not saved with it. */
export const useSelectionStore = create<SelectionStore>()((set) => ({
  selectedId: undefined,
  select: (selectedId) => set({ selectedId }),
}))
