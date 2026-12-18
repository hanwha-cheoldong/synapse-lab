import type { UISlice, UISliceSet } from './ui-slice-contract'

export function createMobileBotSetupActions(set: UISliceSet): Partial<UISlice> {
  return {
    mobileBotSetup: null,
    setMobileBotSetup: (setup) =>
      set(() => {
        // Sent alone: an older paired host refuses a whole ui.set that carries a key it doesn't know.
        window.api.ui.set({ mobileBotSetup: setup }).catch(console.error)
        return { mobileBotSetup: setup }
      })
  }
}
