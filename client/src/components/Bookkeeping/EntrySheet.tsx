import { useEffect, useRef, type ReactNode } from 'react'

interface Props {
  title: string
  titleControl?: ReactNode
  backLabel: string
  action?: ReactNode
  headerContent?: ReactNode
  children: ReactNode
  onDismiss: () => void
}

export default function EntrySheet({ title, titleControl, backLabel, action, headerContent, children, onDismiss }: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = dialogRef.current
    dialog?.showModal()
    return () => dialog?.close()
  }, [])

  return (
    <dialog ref={dialogRef} className='day-sheet' aria-label={title}
      onCancel={(event) => { event.preventDefault(); onDismiss() }}
      onClick={(event) => { if (event.target === event.currentTarget) onDismiss() }}>
      <div className='day-sheet-scroll' tabIndex={0} aria-label={title}>
        <div className='day-sheet-gap' aria-hidden='true' onClick={onDismiss} />
        <div className='day-sheet-body'>
          <div className='day-sheet-heading'>
            <div className='day-sheet-grip' aria-hidden='true' />
            <header className='day-sheet-nav'>
              <button type='button' className='day-sheet-back' aria-label={backLabel} onClick={onDismiss}>
                <span aria-hidden='true' />
              </button>
              {titleControl ?? <h2 className='day-sheet-title'>{title}</h2>}
              {action}
            </header>
            {headerContent}
          </div>
          {children}
        </div>
      </div>
    </dialog>
  )
}
