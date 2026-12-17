import { useSyncExternalStore } from 'react'
import type { RecordType } from './store'

interface DaySelection {
  kind: 'day'
  date: string
  type: RecordType
}

type EntrySheetSelection = DaySelection | { kind: 'recent' | 'statistics' }
type LedgerSelection = EntrySheetSelection | { kind: 'settings' }

function readSelection(state: History['state']): LedgerSelection | null {
  if (state?.ledgerTab === 'settings') return { kind: 'settings' }
  return state?.ledgerSheet ?? (state?.ledgerDay ? { ...state.ledgerDay, kind: 'day' } : null)
}

let selection = typeof window === 'undefined' ? null : readSelection(window.history.state)
const listeners = new Set<() => void>()

function publish(next: LedgerSelection | null) {
  selection = next
  listeners.forEach((listener) => listener())
}

// Register at app startup, before the Taro router. A sheet-only history step must
// preserve the underlying page, including its scroll position and chart filters.
if (typeof window !== 'undefined') {
  window.addEventListener('popstate', (event) => {
    const next = readSelection(event.state)
    if (!selection && !next) return
    event.stopImmediatePropagation()
    publish(next)
  })
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}

export function useEntrySheet() {
  return useSyncExternalStore(subscribe, () => selection?.kind === 'settings' ? null : selection, () => null)
}

// Give Android Back the same effect as selecting the home tab.
export function useSettingsTab() {
  return useSyncExternalStore(subscribe, () => selection?.kind === 'settings', () => false)
}

export function selectSettingsTab(settings: boolean) {
  if (settings && !selection) {
    window.history.pushState({ ...window.history.state, ledgerTab: 'settings' }, '')
    publish({ kind: 'settings' })
  } else if (!settings && selection?.kind === 'settings') {
    window.history.back()
  }
}

function openSheet(next: EntrySheetSelection) {
  if (selection) return
  window.history.pushState({ ...window.history.state, ledgerSheet: next }, '')
  publish(next)
}

export function openDay(date: string, type: RecordType) {
  openSheet({ kind: 'day', date, type })
}

export function openRecentRecords() {
  openSheet({ kind: 'recent' })
}

export function openStatistics() {
  openSheet({ kind: 'statistics' })
}

export function closeSheet() {
  if (readSelection(window.history.state)) window.history.back()
}
