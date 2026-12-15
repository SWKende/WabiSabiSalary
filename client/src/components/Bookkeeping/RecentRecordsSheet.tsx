import { View, Text } from '@tarojs/components'
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { formatRecordTime } from '../../utils/format'
import type { BookkeepingRecord } from '../../utils/store'
import EntrySheet, { type SheetControls } from './EntrySheet'

/** 「最近記錄」筛选里的「全部」项 */
const RECORD_FILTER_ALL = '全部'
/** 「最近記錄」每页条数 */
const RECORD_PAGE_SIZE = 20

interface Props extends SheetControls {
  records: BookkeepingRecord[]
  onEdit: (record: BookkeepingRecord) => void
  onDelete: (id: string) => void
}

export default function RecentRecordsSheet({ records, onEdit, onDelete, ...controls }: Props) {
  const [deleteId, setDeleteId] = useState<string | null>(null)
  // 「最近記錄」分类筛选，默认全部
  const [recordFilter, setRecordFilter] = useState<string>(RECORD_FILTER_ALL)
  // 分页：一次显示多少条，滚到底再追加一页
  const [visibleCount, setVisibleCount] = useState<number>(RECORD_PAGE_SIZE)

  const [searchOpen, setSearchOpen] = useState(false)
  const [query, setQuery] = useState('')

  const inputRef = useRef<HTMLInputElement>(null)
  const toggleRef = useRef<HTMLButtonElement>(null)

  useLayoutEffect(() => {
    if (searchOpen) inputRef.current?.focus({ preventScroll: true })
  }, [searchOpen])

  function changeQuery(value: string) {
    setQuery(value)
    setVisibleCount(RECORD_PAGE_SIZE)
  }

  function cancelSearch() {
    setSearchOpen(false)
    changeQuery('')
    requestAnimationFrame(() => toggleRef.current?.focus({ preventScroll: true }))
  }

  const recordCategories = useMemo(() => {
    const categories = new Map<string, Pick<BookkeepingRecord, 'category' | 'type'>>()
    for (const { category, type } of records) {
      categories.set(`${type}:${category}`, { category, type })
    }
    return categories
  }, [records])

  // 选中的分类被删空后自动退回「全部」，避免停在一个空列表上
  const selectedCategory = recordCategories.get(recordFilter)

  const visibleRecords = useMemo(() => {
    const keyword = query.trim().normalize('NFKC').toLowerCase()
    const amountText = keyword.replace(/^[¥￥]\s*/, '').replace(/,/g, '')
    const amountQuery = /^\d+(?:\.\d{0,2})?$/.test(amountText) ? Number(amountText) : null
    return records.filter((record) => {
      if (selectedCategory && (record.type !== selectedCategory.type || record.category !== selectedCategory.category)) return false
      return !keyword || record.note.normalize('NFKC').toLowerCase().includes(keyword)
        || (amountQuery !== null && Number(record.amount) === amountQuery)
    })
  }, [records, selectedCategory, query])

  const shownRecords = visibleRecords.slice(0, visibleCount)
  const hasMore = visibleRecords.length > visibleCount

  // 滚动到底附近就追加一页。
  // 不用 IntersectionObserver：它依赖页面可见，后台/隐藏状态下不派发回调，
  // 出问题时会静默失效；监听滚动容器的 scroll 事件在哪都能验。
  useEffect(() => {
    if (!hasMore) return
    // Taro 的 View 不透传 ref，只能按类名取这个哨兵（页面里只有这一个列表）
    const marker = document.querySelector('.record-load-more')
    const scroller = marker?.closest('.day-sheet-scroll') as HTMLElement | null
    if (!scroller) return

    const check = () => {
      const distanceToBottom = scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight
      if (distanceToBottom < 240) {
        setVisibleCount((count) => count + RECORD_PAGE_SIZE)
      }
    }
    scroller.addEventListener('scroll', check, { passive: true })
    // 绑定监听时可能已经在底部，那种情况不会有新的 scroll 事件，先自检一次
    check()
    return () => scroller.removeEventListener('scroll', check)
  }, [hasMore, visibleCount, visibleRecords.length])

  return (
    <EntrySheet title='最近記錄' backLabel='關閉最近記錄' {...controls}
      action={
        <button ref={toggleRef} type='button' className='search-toggle'
          aria-label={searchOpen ? '取消' : '搜尋帳目'} aria-expanded={searchOpen}
          onClick={searchOpen ? cancelSearch : () => setSearchOpen(true)}>
          {searchOpen ? '取消' : <span className='search-icon' aria-hidden='true' />}
        </button>
      }
      headerContent={
        <div className='records-section'>
          <div className={`record-search-row${searchOpen ? ' is-open' : ''}`}>
            <form className='record-search' role='search' aria-label='搜尋帳目'
              onSubmit={(event) => { event.preventDefault(); inputRef.current?.blur() }}
              onKeyDown={(event) => {
                if (event.key === 'Escape' && !event.nativeEvent.isComposing) {
                  event.preventDefault()
                  cancelSearch()
                }
              }}>
              <span className='search-icon' aria-hidden='true' />
              <input ref={inputRef} className='record-search-input' type='search'
                enterKeyHint='search' autoComplete='off' aria-label='搜尋備註或金額' placeholder='搜尋備註或金額'
                value={query} onInput={(event) => changeQuery(event.currentTarget.value)} />
              {query && (
                <button type='button' className='record-search-clear' aria-label='清除搜尋'
                  onClick={() => { changeQuery(''); inputRef.current?.focus() }}>×</button>
              )}
            </form>
          </div>
          <div className='record-filter' role='group' aria-label='最近記錄分類'>
            <button type='button' className='record-tag' aria-pressed={!selectedCategory}
              onClick={() => {
                setRecordFilter(RECORD_FILTER_ALL)
                setVisibleCount(RECORD_PAGE_SIZE)
              }}
            >全部</button>
            {Array.from(recordCategories, ([key, option]) => (
              <button
                key={key}
                type='button'
                className={`record-tag ${option.type}`}
                aria-label={`${option.type === 'expense' ? '支出' : '收入'}：${option.category}`}
                aria-pressed={recordFilter === key}
                onClick={() => {
                  setRecordFilter(key)
                  setVisibleCount(RECORD_PAGE_SIZE)
                }}
              >
                {option.category}
              </button>
            ))}
          </div>
          {query.trim() && <p className='record-match-count' role='status'>
            {visibleRecords.length ? `找到 ${visibleRecords.length} 筆記錄` : '沒有符合的記錄'}
          </p>}
        </div>
      }>
      <div className='records-section day-entries'>
        {!records.length && <p className='record-match-count'>尚無記錄</p>}
        {shownRecords.map((record) => deleteId === record.id ? (
          <div className='record-inline-confirm' key={record.id}>
            <span>刪除「{record.note || record.category}」？</span>
            <button type='button' onClick={() => setDeleteId(null)}>取消</button>
            <button type='button' className='record-remove' onClick={() => {
              onDelete(record.id)
              setDeleteId(null)
            }}>刪除</button>
          </div>
        ) : (
          <View key={record.id} className='record-item sheet-row' onClick={() => onEdit(record)}>
            <View className='record-left'>
              <View className='record-category-badge'>
                <Text className='record-category'>{record.category}</Text>
              </View>
              <View className='record-info'>
                <Text className='record-note'>{record.note}</Text>
                <Text className='record-time'>{formatRecordTime(record.time)}</Text>
              </View>
            </View>
            <View className='record-right'>
              <Text className={`record-amount ${record.type === 'income' ? 'positive' : 'negative'}`}>
                {record.type === 'income' ? '+' : '-'}¥{record.amount}
              </Text>
              <View
                className='record-delete'
                onClick={(event) => {
                  event.stopPropagation()
                  setDeleteId(record.id)
                }}
              >
                <Text className='record-delete-icon'>×</Text>
              </View>
            </View>
          </View>
        ))}

        {hasMore && (
          <View
            className='record-load-more'
            onClick={() => setVisibleCount((count) => count + RECORD_PAGE_SIZE)}
          >
            <Text className='record-load-more-text'>下滑加載更多</Text>
          </View>
        )}
      </div>
    </EntrySheet>
  )
}
