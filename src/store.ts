import { makeSeed } from './seed'
import type { AppState } from './types'

/** Versioned key: bump when the stored shape changes so stale data is dropped, not misread. */
export const STORAGE_KEY = 'customer-activation-workbench.state.v1'

export function loadState(storage: Pick<Storage, 'getItem'> = localStorage): AppState {
  try {
    const raw = storage.getItem(STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as AppState
      if (parsed?.version === 1 && Array.isArray(parsed.accounts) && parsed.accounts.length > 0 && typeof parsed.today === 'string')
        return parsed
    }
  } catch {
    /* fall through to seed */
  }
  return makeSeed()
}

export function saveState(state: AppState, storage: Pick<Storage, 'setItem'> = localStorage): void {
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(state))
  } catch {
    /* storage full or blocked: the app keeps working in memory */
  }
}
