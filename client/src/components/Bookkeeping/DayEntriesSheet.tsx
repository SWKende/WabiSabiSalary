import EntrySheet from './EntrySheet'
import { formatRecordTime } from '../../utils/format'
import type { BookkeepingRecord, RecordType } from '../../utils/store'

interface Props {
  date: string
  type: RecordType
  entries: BookkeepingRecord[]
  onDismiss: () => void
}

export default function DayEntriesSheet({ date, type, entries, onDismiss }: Props) {
  const label = type === 'income' ? '收入' : '支出'
  const cents = entries.reduce((total, entry) => total + Math.round(Number(entry.amount) * 100), 0)
  const [year, month, day] = date.split('-').map(Number)

  return (
    <EntrySheet title={`${month} 月 ${day} 日 · ${label}`} backLabel='關閉明細' onDismiss={onDismiss}
      headerContent={
        <div className='day-summary'>
          <span>{year} 年 · {entries.length} 筆</span>
          <strong className={type}>¥{(cents / 100).toFixed(2)}</strong>
        </div>
      }>
      <div className='day-entries'>
        {entries.map((record) => (
          <div className='day-entry' key={record.id}>
            <div>
              <div>{record.note || record.category}</div>
              <small>{formatRecordTime(record.time).slice(-5)} · {record.category}</small>
            </div>
            <span className={type}>{type === 'income' ? '+' : '−'}¥{Number(record.amount).toFixed(2)}</span>
          </div>
        ))}
        {!entries.length && <p className='record-match-count'>當天沒有{label}記錄</p>}
      </div>
    </EntrySheet>
  )
}
