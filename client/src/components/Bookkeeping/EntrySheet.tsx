import { useLayoutEffect, useRef, type ReactNode } from 'react'

export interface SheetControls {
  onDismiss: () => void
  onExited?: () => void
}

interface Props extends SheetControls {
  title: string
  titleControl?: ReactNode
  backLabel: string
  action?: ReactNode
  headerContent?: ReactNode
  stickyGroups?: boolean
  children: ReactNode
}

// Stagger only the rows entering the viewport together. Later pages and
// expanded categories get their own sequence, even deep in a long list.
function revealRows(scroll: HTMLElement) {
  if (!window.IntersectionObserver || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
  const rows = scroll.querySelectorAll<HTMLElement>('.sheet-row:not([data-reveal="shown"])')
  if (!rows.length) return

  const observer = new IntersectionObserver((entries) => {
    const batch = entries.filter((entry) => entry.isIntersecting)
      .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)
    const lead = scroll.getAnimations?.().length ? 120 : 0
    const step = Math.min(60, 360 / Math.max(1, batch.length - 1))
    batch.forEach(({ target }, index) => {
      observer.unobserve(target)
      const row = target as HTMLElement
      row.style.setProperty('--row-delay', `${Math.round(lead + index * step)}ms`)
      row.dataset.reveal = 'shown'
    })
  }, { root: scroll })

  rows.forEach((row) => {
    row.dataset.reveal = 'waiting'
    observer.observe(row)
  })
  return () => observer.disconnect()
}

export default function EntrySheet({ title, titleControl, backLabel, action, headerContent, stickyGroups, children, onDismiss, onExited }: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const scrollRef = useRef<HTMLDivElement>(null)
  const headingRef = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    const dialog = dialogRef.current!
    dialog.showModal()
    // Commit the off-screen position before starting the transition in WebView.
    scrollRef.current!.getBoundingClientRect()
    return () => dialog.close()
  }, [])

  // The picker, wrapping amounts and font scaling can all resize the pinned header.
  useLayoutEffect(() => {
    if (!stickyGroups) return
    const heading = headingRef.current!
    const scroll = scrollRef.current!
    const measure = () => {
      scroll.style.setProperty('--sheet-heading-height', `${heading.getBoundingClientRect().height}px`)
    }
    measure()
    if (!window.ResizeObserver) return
    const observer = new ResizeObserver(measure)
    observer.observe(heading)
    return () => observer.disconnect()
  }, [stickyGroups])

  useLayoutEffect(() => {
    const dialog = dialogRef.current!
    dialog.classList.toggle('is-visible', !onExited)
    if (!onExited) return

    // Keep the native modal open until it slides away, including on system Back.
    const scroll = scrollRef.current!
    scroll.inert = true
    const [slide] = scroll.getAnimations?.() ?? []
    if (!slide) {
      onExited()
      return
    }
    let cancelled = false
    const finish = () => { if (!cancelled) onExited() }
    slide.finished.then(finish, finish)
    return () => {
      cancelled = true
      scroll.inert = false
    }
  }, [onExited])

  // Children can change while the same dialog stays open.
  useLayoutEffect(() => {
    if (!onExited) return revealRows(scrollRef.current!)
  })

  return (
    <dialog ref={dialogRef} className='day-sheet' aria-label={title}
      onCancel={(event) => { event.preventDefault(); onDismiss() }}
      onClick={(event) => { if (event.target === event.currentTarget) onDismiss() }}>
      <div ref={scrollRef} className='day-sheet-scroll' tabIndex={0} aria-label={title}>
        <div className='day-sheet-gap' aria-hidden='true' onClick={onDismiss} />
        <div className='day-sheet-body'>
          <div className='day-sheet-heading' ref={headingRef}>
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
