import { useSyncExternalStore } from 'react'
import type { RecordType } from './store'

interface DaySelection {
  kind: 'day'
  date: string
  type: RecordType
}

type EntrySheetSelection = DaySelection | { kind: 'recent' | 'statistics' }

function readSelection(state: History['state']): EntrySheetSelection | null {
  return state?.ledgerSheet ?? (state?.ledgerDay ? { ...state.ledgerDay, kind: 'day' } : null)
}

let selection = typeof window === 'undefined' ? null : readSelection(window.history.state)
const listeners = new Set<() => void>()

function publish(next: EntrySheetSelection | null) {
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
  return useSyncExternalStore(subscribe, () => selection, () => null)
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
