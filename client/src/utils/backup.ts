import {
  addRecord,
  flushStore,
  listRecords,
  metaKeys,
  readJSON,
  removeMeta,
  removeRecord,
  writeJSON,
  type BookkeepingRecord,
} from './store'

export const BACKUP_APP = 'salary-clock'
export const BACKUP_VERSION = 1

/** 上次成功导出/导入的时间戳，存在 meta 里 */
export const BACKUP_STAMP_KEY = 'backup_last_done_at'
/** 超过这么多天没备份就开始提醒 */
export const BACKUP_REMINDER_DAYS = 30

const BACKUP_META_KEYS = ['bookkeeping_settings', BACKUP_STAMP_KEY] as const
const DAY_MS = 86_400_000

export function markBackupDone(): void {
  writeJSON(BACKUP_STAMP_KEY, new Date().toISOString())
}

/**
 * 设置面板那行小字该说什么，null 表示不用说。
 * 降级优先于天数 —— 那时数据在 WebView 缓存里，比 SQLite 更容易被系统清掉。
 */
export function backupNotice(state: { degraded: boolean }, now: number = Date.now()): string | null {
  if (state.degraded) {
    return '本機資料庫異常，資料尚未寫入 SQLite，請立即匯出備份'
  }

  const stamp = readJSON<unknown>(BACKUP_STAMP_KEY, '')
  const at = typeof stamp === 'string' ? Date.parse(stamp) : Number.NaN
  if (Number.isNaN(at)) {
    return '尚未備份，建議現在匯出一份'
  }

  const days = Math.floor((now - at) / DAY_MS)
  if (days < BACKUP_REMINDER_DAYS) return null
  return `已 ${days} 天未備份，建議匯出一份`
}

export interface BackupFile {
  app: string
  version: number
  exportedAt: string
  records: BookkeepingRecord[]
  meta: Record<string, unknown>
}

function validateBackupRecords(records: unknown[]): void {
  for (const [index, entry] of records.entries()) {
    if (!entry || typeof entry !== 'object') {
      throw new Error(`備份中的第 ${index + 1} 筆帳目格式無效`)
    }
    const { amount, time } = entry as { amount?: unknown; time?: unknown }
    if ((typeof amount !== 'string' && typeof amount !== 'number') || typeof time !== 'string') {
      throw new Error(`備份中的第 ${index + 1} 筆帳目格式無效`)
    }
  }
}

/** 记账数据。JSON 而非 .db：SQLite 与 storage 两条后端都能导入导出 */
export function dumpSnapshot(): BackupFile {
  const meta: Record<string, unknown> = {}
  for (const key of BACKUP_META_KEYS) {
    const value = readJSON<unknown>(key, undefined)
    if (value !== undefined) meta[key] = value
  }
  return {
    app: BACKUP_APP,
    version: BACKUP_VERSION,
    exportedAt: new Date().toISOString(),
    records: listRecords(),
    meta,
  }
}

/**
 * 解析并校验。必须在任何写入之前跑完：
 * 一个坏文件如果走到一半才发现不对，本机数据已经被清空了。
 */
export function parseBackup(raw: string): BackupFile {
  let data: unknown
  try {
    data = JSON.parse(raw)
  } catch {
    throw new Error('備份檔案的 JSON 格式無效')
  }
  if (!data || typeof data !== 'object') {
    throw new Error('備份檔案內容必須是物件')
  }

  const file = data as Partial<BackupFile>
  if (file.app !== BACKUP_APP) {
    throw new Error(`這份備份不屬於本應用程式（app = ${String(file.app)}）`)
  }
  if (file.version !== BACKUP_VERSION) {
    throw new Error(`不支援的備份版本：${String(file.version)}`)
  }
  if (!Array.isArray(file.records)) {
    throw new Error('備份缺少 records 陣列')
  }
  validateBackupRecords(file.records)
  if (!file.meta || typeof file.meta !== 'object' || Array.isArray(file.meta)) {
    throw new Error('備份缺少 meta 物件')
  }

  const meta: Record<string, unknown> = {}
  for (const key of BACKUP_META_KEYS) {
    if (Object.prototype.hasOwnProperty.call(file.meta, key)) meta[key] = file.meta[key]
  }

  return {
    app: BACKUP_APP,
    version: BACKUP_VERSION,
    exportedAt: typeof file.exportedAt === 'string' ? file.exportedAt : '',
    records: file.records,
    meta,
  }
}

/** 整库覆盖：先清空，再写入备份内容 */
export async function applySnapshot(file: BackupFile): Promise<{ records: number; meta: number }> {
  validateBackupRecords(file.records)
  for (const record of listRecords()) {
    removeRecord(record.id)
  }
  for (const key of metaKeys()) {
    removeMeta(key)
  }
  for (const [key, value] of Object.entries(file.meta)) {
    writeJSON(key, value)
  }
  for (const record of file.records) {
    addRecord(record)
  }
  await flushStore()

  return { records: file.records.length, meta: Object.keys(file.meta).length }
}
