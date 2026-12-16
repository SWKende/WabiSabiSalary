import { BOOKKEEPING_CATEGORIES } from '../constants/bookkeeping'
import { parseRecordDateTime } from './format'
import type { BookkeepingRecord, RecordType } from './store'

interface StatisticsPeriod {
  year: number
  month?: number // 1–12，省略时统计全年
}

interface CategoryTotal {
  name: string
  cents: number
  entries: { record: BookkeepingRecord; cents: number }[]
}

function categoryName(record: BookkeepingRecord): string {
  return record.category.trim() || '未分類'
}

export function getStatisticsCategories(records: readonly BookkeepingRecord[], type: RecordType): string[] {
  const categories = new Set<string>(BOOKKEEPING_CATEGORIES[type])
  for (const record of records) {
    if (record.type === type) categories.add(categoryName(record))
  }
  return [...categories]
}

export function summarizeRecords(
  records: readonly BookkeepingRecord[],
  type: RecordType,
  { year, month }: StatisticsPeriod,
  selectedCategories: readonly string[],
): { totalCents: number; categories: CategoryTotal[] } {
  const selected = new Set(selectedCategories)
  const totals = new Map<string, CategoryTotal>()
  let totalCents = 0

  for (const record of records) {
    if (record.type !== type) continue
    const name = categoryName(record)
    if (selected.size > 0 && !selected.has(name)) continue
    const date = parseRecordDateTime(record.time)
    if (!date || date.getFullYear() !== year) continue
    if (month !== undefined && date.getMonth() + 1 !== month) continue

    const cents = Math.round(Number.parseFloat(record.amount) * 100)
    if (!Number.isFinite(cents)) continue
    const category = totals.get(name) ?? { name, cents: 0, entries: [] }
    category.cents += cents
    category.entries.push({ record, cents })
    totals.set(name, category)
    totalCents += cents
  }

  return { totalCents, categories: [...totals.values()].sort((a, b) => b.cents - a.cents) }
}
