import { useMemo, useRef, useState } from 'react'
import { getStatisticsCategories, summarizeRecords } from '../../utils/bookkeepingStatistics'
import { formatRecordTime, parseRecordDateTime } from '../../utils/format'
import type { BookkeepingRecord, RecordType } from '../../utils/store'
import EntrySheet, { type SheetControls } from './EntrySheet'
import './StatisticsSheet.scss'

type PeriodMode = 'month' | 'year'
type Month = { year: number; month: number }

const detailPageSize = 20
const currency = new Intl.NumberFormat('zh-CN', { style: 'currency', currency: 'CNY' })
const months = Array.from({ length: 12 }, (_, index) => index + 1)

function formatAmount(cents: number): string {
  return currency.format(cents / 100)
}

function getPeriodBounds(records: readonly BookkeepingRecord[], today: Month) {
  let firstYear = today.year - 1
  let last = today

  for (const record of records) {
    const date = parseRecordDateTime(record.time)
    if (!date) continue
    const year = date.getFullYear()
    const month = date.getMonth() + 1
    firstYear = Math.min(firstYear, year)
    if (year > last.year || (year === last.year && month > last.month)) {
      last = { year, month }
    }
  }

  return { firstYear, last }
}

function PeriodPicker({ mode, period, firstYear, last, onApply }: {
  mode: PeriodMode
  period: Month
  firstYear: number
  last: Month
  onApply: (year: number, month: number) => void
}) {
  const [year, setYear] = useState(period.year)
  const [month, setMonth] = useState(period.month)
  const [field, setField] = useState<'year' | 'month' | null>(null)
  const yearButton = useRef<HTMLButtonElement>(null)
  const monthButton = useRef<HTMLButtonElement>(null)
  const monthLimit = year === last.year ? last.month : months.length
  const selectedMonth = Math.min(month, monthLimit)
  const options = field === 'year'
    ? Array.from({ length: last.year - firstYear + 1 }, (_, index) => last.year - index)
    : months.slice(0, monthLimit)

  function pick(value: number) {
    if (field === 'year') {
      setYear(value)
      yearButton.current?.focus()
    } else {
      setMonth(value)
      monthButton.current?.focus()
    }
    setField(null)
  }

  return (
    <div className='expense-period-picker' role='group' aria-label={mode === 'month' ? '選擇年月' : '選擇年份'}>
      <div className='expense-picker-row'>
        <button type='button' ref={yearButton} className='expense-picker-value' aria-label={`年份，${year} 年`}
          aria-expanded={field === 'year'} onClick={() => setField(field === 'year' ? null : 'year')}>
          {year} 年<span className='expense-chevron' aria-hidden='true' />
        </button>
        {mode === 'month' && (
          <button type='button' ref={monthButton} className='expense-picker-value' aria-label={`月份，${selectedMonth} 月`}
            aria-expanded={field === 'month'} onClick={() => setField(field === 'month' ? null : 'month')}>
            {selectedMonth} 月<span className='expense-chevron' aria-hidden='true' />
          </button>
        )}
        <button type='button' className='expense-period-apply' onClick={() => onApply(year, selectedMonth)}>查看統計</button>
      </div>
      {field && (
        <div className={`expense-picker-options ${field}`} role='group' aria-label={field === 'year' ? '年份選項' : '月份選項'}>
          {options.map((value) => (
            <button key={value} type='button' aria-pressed={value === (field === 'year' ? year : selectedMonth)}
              onClick={() => pick(value)}>
              {value} {field === 'year' ? '年' : '月'}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

export default function StatisticsSheet({ records, ...controls }: SheetControls & {
  records: readonly BookkeepingRecord[]
}) {
  const [today] = useState(() => {
    const now = new Date()
    return { year: now.getFullYear(), month: now.getMonth() + 1 }
  })
  const [period, setPeriod] = useState(today)
  const [mode, setMode] = useState<PeriodMode>('month')
  const [recordType, setRecordType] = useState<RecordType>('expense')
  const [showPeriodPicker, setShowPeriodPicker] = useState(false)
  const [categorySelections, setCategorySelections] = useState<Record<RecordType, string[]>>({ expense: [], income: [] })
  const resultsRef = useRef<HTMLElement>(null)
  const [details, setDetails] = useState(() => new Map<string, number>())

  const typeLabel = recordType === 'expense' ? '支出' : '收入'
  const selectedCategories = categorySelections[recordType]
  const { firstYear, last } = useMemo(() => getPeriodBounds(records, today), [records, today])
  const categoryOptions = useMemo(() => getStatisticsCategories(records, recordType), [records, recordType])
  const { totalCents, categories } = useMemo(() => summarizeRecords(
    records,
    recordType,
    mode === 'month' ? period : { year: period.year },
    selectedCategories,
  ), [records, recordType, mode, period, selectedCategories])

  const canGoBack = period.year > firstYear || (mode === 'month' && period.month > 1)
  const canGoForward = period.year < last.year || (mode === 'month' && period.month < last.month)
  const largestCategory = categories[0]?.cents ?? 0
  const categoryCount = selectedCategories.length
  const currentPeriod = period.year === today.year && (mode === 'year' || period.month === today.month)

  function resetDetails() {
    setDetails(new Map())
    // Show the start of the new results without changing the sheet's expansion.
    const scroll = resultsRef.current?.closest('.day-sheet-scroll')
    const gap = scroll?.querySelector<HTMLElement>('.day-sheet-gap')
    if (scroll && gap && scroll.scrollTop > gap.offsetHeight) scroll.scrollTop = gap.offsetHeight
  }

  function setDetailCount(name: string, count: number) {
    setDetails((previous) => {
      const next = new Map(previous)
      if (count) next.set(name, count)
      else next.delete(name)
      return next
    })
  }

  function toggleDetails(name: string, button: HTMLButtonElement) {
    const expanded = details.has(name)
    if (expanded) {
      // Keep the tapped heading in place when removing the rows behind it.
      const scroll = button.closest('.day-sheet-scroll')
      const group = button.parentElement!
      const pinned = button.getBoundingClientRect().top - group.getBoundingClientRect().top - group.clientTop
      if (scroll && pinned > 0) scroll.scrollTop -= pinned
    }
    setDetailCount(name, expanded ? 0 : detailPageSize)
  }

  function selectRecordType(type: RecordType) {
    if (recordType === type) return
    setRecordType(type)
    resetDetails()
  }

  function selectMode(next: PeriodMode) {
    if (mode === next) return
    setMode(next)
    resetDetails()
  }

  function selectPeriod(year: number, month: number) {
    setPeriod({ year, month: year === last.year ? Math.min(month, last.month) : month })
    resetDetails()
  }

  function stepPeriod(step: number) {
    if (mode === 'year') {
      selectPeriod(period.year + step, period.month)
      return
    }
    const month = period.month + step
    if (month < 1) selectPeriod(period.year - 1, 12)
    else if (month > 12) selectPeriod(period.year + 1, 1)
    else selectPeriod(period.year, month)
  }

  function toggleCategory(name: string) {
    setCategorySelections((selections) => {
      const selected = selections[recordType]
      return {
        ...selections,
        [recordType]: selected.includes(name)
          ? selected.filter((category) => category !== name)
          : [...selected, name],
      }
    })
    resetDetails()
  }

  function clearCategories() {
    setCategorySelections((selections) => ({ ...selections, [recordType]: [] }))
    resetDetails()
  }

  return (
    <EntrySheet title='收支統計' backLabel='關閉收支統計' stickyGroups {...controls}
      titleControl={
        <div className='expense-types' data-type={recordType} role='group' aria-label='收支類型'>
          <button type='button' aria-pressed={recordType === 'expense'} onClick={() => selectRecordType('expense')}>支出</button>
          <button type='button' aria-pressed={recordType === 'income'} onClick={() => selectRecordType('income')}>收入</button>
        </div>
      }
      headerContent={
        <div className='expense-statistics'>
          <section className='expense-filters' aria-label='統計範圍'>
            <div className='expense-toolbar'>
              <div className='expense-period'>
                <button type='button' aria-label={mode === 'month' ? '上一個月' : '上一年'} disabled={!canGoBack} onClick={() => stepPeriod(-1)}>
                  <span className='expense-chevron expense-chevron--left' aria-hidden='true' />
                </button>
                <button
                  type='button'
                  className='expense-period-label'
                  aria-label={mode === 'month' ? `選擇年月，目前是 ${period.year} 年 ${period.month} 月` : `選擇年份，目前是 ${period.year} 年`}
                  aria-expanded={showPeriodPicker}
                  aria-controls='expense-period-picker'
                  onClick={() => setShowPeriodPicker((visible) => !visible)}
                >
                  <span>{period.year} 年{mode === 'month' && ` ${period.month} 月`}</span>
                  <span className='expense-chevron' aria-hidden='true' />
                </button>
                <button type='button' aria-label={mode === 'month' ? '下一個月' : '下一年'} disabled={!canGoForward} onClick={() => stepPeriod(1)}>
                  <span className='expense-chevron expense-chevron--right' aria-hidden='true' />
                </button>
              </div>
              <div className='expense-modes' role='group' aria-label='統計週期'>
                <button type='button' aria-pressed={mode === 'month'} onClick={() => selectMode('month')}>按月</button>
                <button type='button' aria-pressed={mode === 'year'} onClick={() => selectMode('year')}>按年</button>
              </div>
            </div>

            <div id='expense-period-picker' hidden={!showPeriodPicker}>
              {showPeriodPicker && (
                <PeriodPicker
                  key={`${mode}-${period.year}-${period.month}`}
                  mode={mode}
                  period={period}
                  firstYear={firstYear}
                  last={last}
                  onApply={(year, month) => {
                    selectPeriod(year, month)
                    setShowPeriodPicker(false)
                  }}
                />
              )}
            </div>

            <div key={recordType} className='expense-chips' role='group' aria-label='選擇分類'>
              <button type='button' aria-pressed={categoryCount === 0} onClick={clearCategories}>
                全部分類
              </button>
              {categoryOptions.map((name) => (
                <button key={name} type='button' aria-pressed={selectedCategories.includes(name)} onClick={() => toggleCategory(name)}>
                  {name}
                </button>
              ))}
            </div>
          </section>
          <div className='expense-total'>
            <h2 id='expense-results-title'>{categoryCount > 0 ? `所選分類${typeLabel}合計` : `${typeLabel}合計`}</h2>
            <strong aria-live='polite'>{formatAmount(totalCents)}</strong>
          </div>
        </div>
      }>
      <div className='expense-statistics expense-content'>
        <section ref={resultsRef} className='expense-results' aria-labelledby='expense-results-title'>
          {categories.length === 0 && (
            <div className='expense-empty'>
              <p role='status'>{categoryCount > 0 ? `這一期的所選分類尚無${typeLabel}` : `這一期尚無${typeLabel}記錄`}</p>
              {categoryCount > 0 ? (
                <button type='button' onClick={clearCategories}>清除分類篩選</button>
              ) : !currentPeriod && (
                <button type='button' onClick={() => selectPeriod(today.year, today.month)}>
                  {mode === 'month' ? '回到本月' : '回到本年'}
                </button>
              )}
            </div>
          )}

          {categories.length > 0 && <h3 className='expense-breakdown-title'>分類明細</h3>}
          {categories.map(({ name, cents, entries }, index) => {
            const count = details.get(name) ?? 0
            const expanded = count > 0
            const barWidth = largestCategory > 0 ? Math.max(0, cents) / largestCategory * 100 : 0
            const detailId = `expense-detail-${index}`

            return (
              <div key={name} className='expense-category'>
                <button
                  type='button'
                  className='expense-category-button sheet-row'
                  aria-expanded={expanded}
                  aria-controls={detailId}
                  onClick={(event) => toggleDetails(name, event.currentTarget)}
                >
                  <span className='expense-category-name'>{name}</span>
                  <span className='expense-category-amount'>{formatAmount(cents)}</span>
                  <span className='expense-chevron' aria-hidden='true' />
                  <span className='expense-bar' aria-hidden='true'>
                    <span style={{ width: `${barWidth}%` }} />
                  </span>
                </button>

                <div id={detailId} className='expense-detail-panel' hidden={!expanded}>
                  {expanded && (
                    <ul className='expense-details' aria-label={`${name}明細`}>
                      {entries.slice(0, count).map(({ record, cents: entryCents }) => (
                        <li key={record.id} className='sheet-row'>
                          <div><span>{record.note || name}</span><small>{formatRecordTime(record.time)}</small></div>
                          <span className='expense-entry-amount'>{formatAmount(entryCents)}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                  {expanded && count < entries.length && (
                    <button type='button' className='expense-more' onClick={() => setDetailCount(name, count + detailPageSize)}>顯示更多</button>
                  )}
                </div>
              </div>
            )
          })}
        </section>
      </div>
    </EntrySheet>
  )
}
