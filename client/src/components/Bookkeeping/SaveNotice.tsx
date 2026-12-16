import { createPortal } from 'react-dom'
import CategoryIcon from './CategoryIcon'
import './SaveNotice.scss'

export interface SavedEntry {
  category: string
  message: '已記錄' | '已更新'
}

export default function SaveNotice({ category, message, onFinish }: SavedEntry & { onFinish: () => void }) {
  return createPortal(
    <div className='save-notice' role='status' aria-atomic='true'
      onAnimationEnd={event => {
        if (event.target === event.currentTarget) onFinish()
      }}>
      <CategoryIcon category={category} />
      <span>{message}</span>
    </div>,
    document.body,
  )
}
