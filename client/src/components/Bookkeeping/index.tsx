import { View, Text, Input, ScrollView } from '@tarojs/components'
import { useState, useMemo, useRef, useCallback, useEffect, memo, type CSSProperties } from 'react'
import { createPortal } from 'react-dom'
import Taro from '@tarojs/taro'
import MonthlyBarChart from '../MonthlyBarChart'
import { closeSheet, openDay, openRecentRecords, openStatistics, useEntrySheet } from '../../utils/entrySheetHistory'
// 暂停底部分类成功提示，保留 SaveNotice 与 SVG 动效供后续恢复。
// import SaveNotice, { type SavedEntry } from './SaveNotice'
import { fileEntry } from './fileEntry'
import RecentRecordsSheet from './RecentRecordsSheet'
import StatisticsSheet from './StatisticsSheet'
import DayEntriesSheet from './DayEntriesSheet'
import MonthlyPieChart from '../MonthlyPieChart'
import { BOOKKEEPING_CATEGORIES } from '../../constants/bookkeeping'
import { createRecordTime, formatLocalDate, isRecordInMonth, isRecordOnDate } from '../../utils/format'
import { addRecord, listRecords, removeRecord, updateRecord, type BookkeepingRecord } from '../../utils/store'
import './index.scss'

export type { BookkeepingRecord }

// 记账设置类型
export interface BookkeepingSettings {
  showWeeklyBar: boolean
  showMonthlyBar: boolean
  showMonthlyPie: boolean
}

const EDIT_SCROLL_DURATION_MS = 220

function IncomeConfetti({ onFinish }: { onFinish: () => void }) {
  // 左右两侧各发射一半。落点均匀分布，高度、旋转和飞行时间略有不同。
  const [pieces] = useState(() => Array.from({ length: 88 }, (_, index) => {
    const direction = index % 2 === 0 ? 1 : -1
    const distance = 6 + (Math.floor(index / 2) + Math.random()) * 2.3
    return {
      '--drift': `${direction * distance}vw`,
      '--rise': `-${36 + Math.random() * 54}vh`,
      '--spin': `${direction * (360 + Math.random() * 720)}deg`,
      '--flight': `${1400 + Math.random() * 350}ms`,
      '--delay': `${Math.random() * 140}ms`,
    } as CSSProperties
  }))

  return createPortal(
    <div className='income-confetti' aria-hidden='true' onAnimationEnd={(event) => {
      if (event.target === event.currentTarget) onFinish()
    }}>
      {pieces.map((style, index) => <i key={index} style={style} />)}
    </div>,
    document.body,
  )
}

// 记账页面组件
function BookkeepingPageInner({
  bkSettings,
  openDatePicker,
  openAmountKeyboard,
}: {
  bkSettings: BookkeepingSettings
  openDatePicker: (value: string, onConfirm: (date: string) => void) => void
  openAmountKeyboard: (value: string, onChange: (value: string) => void) => void
}) {
  const [amount, setAmount] = useState('')
  const [note, setNote] = useState('')
  const [selectedDate, setSelectedDate] = useState(() => formatLocalDate(new Date()))
  const [showForm, setShowForm] = useState(false)
  // const [saveNotice, setSaveNotice] = useState<SavedEntry | null>(null)
  const [showConfetti, setShowConfetti] = useState(false)
  const [previousCount, setPreviousCount] = useState<number | null>(null)
  const recentEntry = useRef<HTMLButtonElement>(null)
  const filing = useRef<ReturnType<typeof fileEntry>>(undefined)
  // 非空表示表单处于编辑态：提交走 updateRecord 而不是 addRecord
  const [editingRecord, setEditingRecord] = useState<BookkeepingRecord | null>(null)
  const [formAnimDone, setFormAnimDone] = useState(false)
  const formAnimTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const editScrollFrame = useRef<number | null>(null)

  // 动画播完后移除 animation 属性，防止 Taro setData 触发重播
  const handleFormAnimEnd = useCallback(() => {
    setFormAnimDone(true)
    if (formAnimTimerRef.current) {
      clearTimeout(formAnimTimerRef.current)
      formAnimTimerRef.current = null
    }
  }, [])

  // 重置动画状态（关闭表单后再打开时需要）
  const openForm = useCallback(() => {
    // setSaveNotice(null)
    setPreviousCount(null)
    setShowConfetti(false)
    setFormAnimDone(false)
    setShowForm(true)
    // setTimeout 兜底：若 onAnimationEnd 未触发，350ms 后标记完成
    if (formAnimTimerRef.current) clearTimeout(formAnimTimerRef.current)
    formAnimTimerRef.current = setTimeout(() => setFormAnimDone(true), 350)
  }, [])

  // Hold the last frame until React removes the form, even on a slow device.
  useEffect(() => {
    if (!showForm) return
    return () => {
      filing.current?.dispose()
      filing.current = undefined
    }
  }, [showForm])

  // 组件卸载时清理定时器
  useEffect(() => {
    return () => {
      if (formAnimTimerRef.current) clearTimeout(formAnimTimerRef.current)
      if (editScrollFrame.current !== null) cancelAnimationFrame(editScrollFrame.current)
    }
  }, [])

  const pendingEdit = useRef<BookkeepingRecord | null>(null)
  const [activeType, setActiveType] = useState<'expense' | 'income'>('expense')
  const [category, setCategory] = useState<string>(BOOKKEEPING_CATEGORIES.expense[0])
  const [records, setRecords] = useState<BookkeepingRecord[]>(() => listRecords())

  const activeSheet = useEntrySheet()
  // Keep the contents (and scroll position) until the closing transition ends.
  const [lastSheet, setLastSheet] = useState(activeSheet)
  const sheet = activeSheet ?? lastSheet
  useEffect(() => {
    if (activeSheet) setLastSheet(activeSheet)
  }, [activeSheet])
  const finishExit = useCallback(() => setLastSheet(null), [])
  const sheetControls = { onDismiss: closeSheet, onExited: activeSheet ? undefined : finishExit }

  const handleTypeSwitch = (type: 'expense' | 'income') => {
    setActiveType(type)
    setCategory(BOOKKEEPING_CATEGORIES[type][0])
  }

  // 新建：清掉编辑态与上次残留输入
  const startCreate = () => {
    setEditingRecord(null)
    setAmount('')
    setNote('')
    setSelectedDate(formatLocalDate(new Date()))
    openForm()
  }

  // 编辑：把选中的记录回填到首页顶部的表单。
  useEffect(() => {
    const record = pendingEdit.current
    if (sheet || !record) return
    pendingEdit.current = null
    const scroller = document.querySelector<HTMLElement>('.page-scroll')

    setEditingRecord(record)
    setAmount(record.amount)
    setNote(record.note)
    setActiveType(record.type)
    setCategory(record.category)
    setSelectedDate(record.time.slice(0, 10))
    openForm()
    if (!scroller) return
    if (editScrollFrame.current !== null) cancelAnimationFrame(editScrollFrame.current)
    editScrollFrame.current = requestAnimationFrame((startTime) => {
      const startTop = scroller.scrollTop
      if (!startTop || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        scroller.scrollTop = 0
        editScrollFrame.current = null
        return
      }

      const step = (now: number) => {
        const progress = Math.min((now - startTime) / EDIT_SCROLL_DURATION_MS, 1)
        scroller.scrollTop = startTop * (1 - progress) ** 2
        editScrollFrame.current = progress < 1 ? requestAnimationFrame(step) : null
      }
      editScrollFrame.current = requestAnimationFrame(step)
    })
  }, [sheet, openForm])

  const handleSubmit = async () => {
    if (!amount || filing.current) return

    // 日期没改就沿用原时间点，否则编辑会把记录重置成「现在」
    const time =
      editingRecord && selectedDate === editingRecord.time.slice(0, 10)
        ? editingRecord.time
        : createRecordTime(selectedDate)

    const payload = { type: activeType, amount, note: note || category, category, time }
    if (editingRecord) {
      updateRecord(editingRecord.id, payload)
    } else {
      addRecord(payload)
      if (!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
        // Save immediately, but keep the filled form and old count until landing.
        const motion = fileEntry(recentEntry.current)
        if (motion) {
          filing.current = motion
          try {
            await motion.finished
          } catch {
            // Interrupted animations must still reveal the saved entry.
          }
          if (filing.current !== motion) return
        }
        setPreviousCount(records.length)
        setShowConfetti(activeType === 'income')
      }
    }

    setRecords(listRecords())
    setAmount('')
    setNote('')
    setSelectedDate(formatLocalDate(new Date()))
    setEditingRecord(null)
    setShowForm(false)
    // setSaveNotice({ category, message: editingRecord ? '已更新' : '已記錄' })
  }

  const handleDelete = (id: string) => {
    removeRecord(id)
    setPreviousCount(null)
    setRecords(listRecords())
    Taro.showToast({ title: '已刪除', icon: 'success' })
  }

  const monthTotal = useMemo(() => {
    const now = new Date()
    const monthRecords = records.filter((r) => {
      return isRecordInMonth(r.time, now.getFullYear(), now.getMonth())
    })
    const income = monthRecords
      .filter((r) => r.type === 'income')
      .reduce((s, r) => s + (parseFloat(r.amount) || 0), 0)
    const expense = monthRecords
      .filter((r) => r.type === 'expense')
      .reduce((s, r) => s + (parseFloat(r.amount) || 0), 0)
    return income - expense
  }, [records])

  // 近7日柱状图数据
  const [chartType, setChartType] = useState<'expense' | 'income'>('expense')

  const chartData = useMemo(() => {
    const days: { date: string; label: string; total: number }[] = []
    for (let i = 6; i >= 0; i--) {
      const d = new Date()
      d.setDate(d.getDate() - i)
      const dateStr = formatLocalDate(d)
      const label = `${d.getMonth() + 1}/${d.getDate()}`
      const dayTotal = records
        .filter((r) => r.type === chartType && isRecordOnDate(r.time, dateStr))
        .reduce((sum, r) => sum + (parseFloat(r.amount) || 0), 0)
      days.push({ date: dateStr, label, total: dayTotal })
    }
    const maxVal = Math.max(...days.map((d) => d.total), 1)
    return { days, maxVal }
  }, [records, chartType])

  return (
    <View className='bookkeeping-page'>
      <View className='bookkeeping-header'>
        <Text className='bookkeeping-title'>記 帳</Text>
        <View className='bookkeeping-summary'>
          <Text className='summary-label'>本月收支</Text>
          <Text className={`summary-value ${monthTotal >= 0 ? 'positive' : 'negative'}`}>
            {monthTotal >= 0 ? '+' : ''}
            {monthTotal.toFixed(2)}
          </Text>
        </View>
      </View>

      {/* 记一笔按钮：常驻挂载，隐藏时保留可测量的高度。
          不要和下面的表单做三元互换 —— Taro H5 会复用同一位置的 taro-view-core，
          复用后不再把 onClick 绑回去，表单关过一次这个按钮就彻底点不动了。 */}
      <View
        className={`memory-pen-btn${showForm ? ' is-away' : previousCount !== null ? ' is-returning' : ''}`}
        onClick={startCreate}
      >
        <Text className='memory-pen-text'>記 一 筆</Text>
      </View>

      {showForm && (
        <View
          className={`bookkeeping-form${formAnimDone ? ' is-anim-done' : ''}`}
          onAnimationEnd={handleFormAnimEnd}
        >
          <View className='form-card'>
            <View
              className='form-close-btn'
              onClick={() => {
                setShowForm(false)
                setEditingRecord(null)
              }}
            >
              <Text className='form-close-icon'>✕</Text>
            </View>
            {editingRecord && <h2 className='form-edit-title'>編輯記錄</h2>}
            <View className='amount-row'>
              <Text className='amount-symbol'>¥</Text>
              <View
                className={`amount-display ${amount ? 'has-value' : 'is-empty'}`}
                onClick={() => openAmountKeyboard(amount, setAmount)}
              >
                <Text className='amount-display-text'>{amount || '請輸入金額'}</Text>
              </View>
            </View>

            <View className='category-section'>
              <View className='type-tabs'>
                <View
                  className={`tab ${activeType === 'expense' ? 'active' : ''}`}
                  onClick={() => handleTypeSwitch('expense')}
                >
                  <Text className='tab-text'>支 出</Text>
                </View>
                <View
                  className={`tab ${activeType === 'income' ? 'active' : ''}`}
                  onClick={() => handleTypeSwitch('income')}
                >
                  <Text className='tab-text'>收 入</Text>
                </View>
              </View>
              <ScrollView scrollX className='category-scroll'>
                <View className='category-row'>
                  {BOOKKEEPING_CATEGORIES[activeType].map((cat) => (
                    <View
                      key={cat}
                      className={`cat-chip ${category === cat ? 'active' : ''}`}
                      onClick={() => setCategory(cat)}
                    >
                      <Text className='cat-chip-text'>{cat}</Text>
                    </View>
                  ))}
                </View>
              </ScrollView>
            </View>

            {/* 日期选择器 */}
            <View className='date-row'>
              <Text className='date-label'>日期</Text>
              <View
                className='date-picker'
                onClick={() => openDatePicker(selectedDate, (date) => setSelectedDate(date))}
              >
                <Text className='date-value'>{selectedDate}</Text>
                <Text className='date-arrow'>›</Text>
              </View>
            </View>

            <View className='note-row'>
              <Text className='note-label'>備註</Text>
              <Input
                className='note-input'
                placeholder='備註（選填）'
                value={note}
                onInput={(e) => setNote(e.detail.value)}
              />
            </View>

            <View
              className={`submit-btn ${!amount ? 'disabled' : ''}`}
              onClick={handleSubmit}
            >
              <Text className='submit-text'>{editingRecord ? '更 新' : '記 錄'}</Text>
            </View>
          </View>
        </View>
      )}

      <div className='ledger-shortcuts'>
        <button type='button' ref={recentEntry} className={`ledger-shortcut recent-records-entry${previousCount !== null ? ' is-added' : ''}`}
          aria-haspopup='dialog' aria-expanded={activeSheet?.kind === 'recent'} onClick={openRecentRecords}
          onAnimationEnd={(event) => {
            if (event.target === event.currentTarget && event.animationName === 'recent-record-added') {
              setPreviousCount(null)
            }
          }}>
          <span>最近記錄</span>
          <span className='recent-records-count' aria-live='polite' aria-atomic='true'>
            <span className='recent-count-window'>
              <span className='recent-count-wheel'>
                {previousCount !== null && <span className='recent-count-previous' aria-hidden='true'>{previousCount}</span>}
                {records.length}
              </span>
            </span> 筆
          </span>
          <i className='shortcut-chevron' aria-hidden='true' />
        </button>
        <button type='button' className='ledger-shortcut' aria-haspopup='dialog'
          aria-expanded={activeSheet?.kind === 'statistics'} onClick={openStatistics}>
          <span>收支統計</span>
          <i className='shortcut-chevron' aria-hidden='true' />
        </button>
      </div>

      {/* 近7日柱状图 */}
      {bkSettings.showWeeklyBar && (
      <View className='chart-section'>
        <View className='chart-header'>
          <Text className='chart-title'>近 7 日</Text>
          <View className='chart-toggle'>
            <View
              className={`toggle-btn ${chartType === 'expense' ? 'active' : ''}`}
              onClick={() => setChartType('expense')}
            >
              <Text className='toggle-text'>支出</Text>
            </View>
            <View
              className={`toggle-btn ${chartType === 'income' ? 'active' : ''}`}
              onClick={() => setChartType('income')}
            >
              <Text className='toggle-text'>收入</Text>
            </View>
          </View>
        </View>

        <View className='chart-body'>
          <View className='chart-y-axis'>
            <Text className='y-label'>{chartData.maxVal > 0 ? chartData.maxVal.toFixed(0) : '0'}</Text>
            <Text className='y-label'>{chartData.maxVal > 0 ? (chartData.maxVal / 2).toFixed(0) : '0'}</Text>
            <Text className='y-label'>0</Text>
          </View>
          <View className='chart-bars'>
            {chartData.days.map((day) => (
              <button key={day.date} type='button' className='chart-bar-col'
                aria-label={`${day.date} ${chartType === 'expense' ? '支出' : '收入'}明細`}
                onClick={() => openDay(day.date, chartType)}>
                <View className='bar-track'>
                  <View className='bar-stack'>
                    <Text className='bar-value'>{day.total > 0 ? day.total.toFixed(0) : ''}</Text>
                    <View
                      className={`bar-fill ${chartType}`}
                      style={{
                        height: chartData.maxVal > 0 ? `${(day.total / chartData.maxVal) * 100}%` : '0%',
                      }}
                    />
                  </View>
                </View>
                <Text className='bar-label'>{day.label}</Text>
              </button>
            ))}
            {chartData.days.every((d) => d.total === 0) && (
              <View className='chart-empty'>
                <Text className='chart-empty-text'>尚無記錄</Text>
              </View>
            )}
          </View>
        </View>
      </View>
      )}

      {/* 月度柱状图 */}
      {bkSettings.showMonthlyBar && <MonthlyBarChart records={records} onSelectDay={openDay} />}

      {/* 月度饼状图 */}
      {bkSettings.showMonthlyPie && <MonthlyPieChart records={records} />}

      {showConfetti && <IncomeConfetti onFinish={() => setShowConfetti(false)} />}
      {/* saveNotice && <SaveNotice {...saveNotice} onFinish={() => setSaveNotice(null)} /> */}
      {sheet?.kind === 'statistics' && <StatisticsSheet records={records} {...sheetControls} />}
      {sheet?.kind === 'recent' && (
        <RecentRecordsSheet records={records} {...sheetControls} onDelete={handleDelete}
          onEdit={(record) => {
            pendingEdit.current = record
            closeSheet()
          }} />
      )}
      {sheet?.kind === 'day' && (
        <DayEntriesSheet date={sheet.date} type={sheet.type}
          entries={records.filter((r) => r.type === sheet.type && isRecordOnDate(r.time, sheet.date))}
          {...sheetControls} />
      )}
    </View>
  )
}

const BookkeepingPage = memo(BookkeepingPageInner)
export default BookkeepingPage
