const DURATION = 700

function smooth(t: number) {
  const value = Math.min(1, Math.max(0, t))
  return value * value * (3 - 2 * value)
}

// Take a single, local snapshot of this form. Copy only its layout and paint
// properties, without loading the application's stylesheets or any remote assets.
const properties = [
  'display', 'position', 'top', 'right', 'box-sizing', 'width', 'height',
  'padding', 'margin', 'border', 'border-bottom', 'border-radius', 'background-color',
  'flex-direction', 'justify-content', 'align-items', 'flex-shrink', 'gap', 'overflow',
  'color', 'font-family', 'font-size', 'font-weight', 'line-height', 'letter-spacing',
  'white-space', 'text-align', 'vertical-align', 'opacity',
]

async function snapshot(card: HTMLElement, bounds: DOMRect, ratio: number) {
  const copy = card.cloneNode(true) as HTMLElement
  const originals = [card, ...Array.from(card.querySelectorAll<HTMLElement>('*'))]
  const clones = [copy, ...Array.from(copy.querySelectorAll<HTMLElement>('*'))]
  originals.forEach((element, index) => {
    const style = getComputedStyle(element)
    const clone = clones[index]
    for (const key of properties) clone.style.setProperty(key, style.getPropertyValue(key))
    if (style.overflowX === 'auto' || style.overflowX === 'scroll') clone.style.overflow = 'hidden'
    if (element instanceof HTMLInputElement) clone.setAttribute('value', element.value)
    if (element.scrollLeft && clone.firstElementChild instanceof HTMLElement) {
      clone.firstElementChild.style.transform = `translateX(-${element.scrollLeft}px)`
    }
  })
  const { width, height } = bounds
  const surface = document.createElement('canvas')
  surface.width = Math.round(width * ratio)
  surface.height = Math.round(height * ratio)
  const markup = new XMLSerializer().serializeToString(copy)
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${surface.width}" height="${surface.height}"
    viewBox="0 0 ${width} ${height}" preserveAspectRatio="none">
    <foreignObject width="100%" height="100%">${markup}</foreignObject></svg>`
  const image = new Image()
  image.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg)
  await image.decode()
  surface.getContext('2d')!.drawImage(image, 0, 0)
  return surface
}

// Bottom first: form a curved neck at the shortcut, then feed the remaining
// rows through it. Each horizontal scanline has its own width and centre.
function drawGenie(ctx: CanvasRenderingContext2D, paper: HTMLCanvasElement,
  progress: number, bottom: number, targetX: number, neckWidth: number) {
  const { width, height } = paper
  const bend = smooth(progress / 0.36)
  const pull = Math.max(0, (progress - 0.32) / 0.68) ** 1.5
  const top = Math.round(bottom * pull)
  // The tip extends beyond the original paper into the gap above the shortcut.
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height)
  if (top >= bottom) return
  // Feed the bottom rows past the lip instead of flattening the whole form.
  const step = height / bottom
  ctx.globalAlpha = 1 - smooth((progress - 0.91) / 0.09)
  for (let row = top; row < bottom; row++) {
    const depth = row / bottom
    const pinch = bend * smooth((depth - 0.05) / 0.82)
    const w = width + (neckWidth - width) * pinch
    const center = width / 2 + (targetX - width / 2) * pinch
    ctx.drawImage(paper, 0, (row - top) * step, width, step, center - w / 2, row, w, 1)
  }
}

export function fileEntry(recent: HTMLButtonElement | null) {
  const page = recent?.closest<HTMLElement>('.bookkeeping-page')
  const form = page?.querySelector<HTMLElement>('.bookkeeping-form')
  const card = form?.querySelector<HTMLElement>('.form-card')
  const pen = page?.querySelector<HTMLElement>('.memory-pen-btn')
  if (!recent || !page || !form || !card || !pen) return

  const start = card.getBoundingClientRect()
  const target = recent.getBoundingClientRect()
  const restingHeight = pen.getBoundingClientRect().height
  if (!start.height || !target.width || !restingHeight) return

  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  const targetY = target.top - start.top
  // Cap the number of scanlines per frame on high-density Android screens.
  const ratio = Math.min(2, 1200 / targetY)
  canvas.width = Math.round(start.width * ratio)
  canvas.height = Math.round(targetY * ratio)
  // Use the final canvas pixel scale so both edges meet the shortcut exactly.
  const scaleX = canvas.width / start.width
  const targetX = (target.left + target.width / 2 - start.left) * scaleX
  const neckWidth = target.width * scaleX
  canvas.className = 'filing-paper'
  canvas.style.height = `${targetY}px`
  canvas.setAttribute('aria-hidden', 'true')

  page.inert = true
  const scroller = page.closest<HTMLElement>('.page-scroll')
  if (scroller?.scrollTop) scroller.scrollTo({ top: 0, behavior: 'smooth' })
  let frame = 0
  let disposed = false
  const play = async () => {
    const paper = await snapshot(card, start, ratio)
    if (disposed) return
    form.appendChild(canvas)
    card.style.opacity = '0'
    const begin = performance.now()
    let progress = 0
    while (!disposed) {
      const lift = (start.height - restingHeight) * smooth((progress - 0.56) / 0.44)
      const reach = (targetY - start.height) * smooth(progress / 0.44)
      form.style.height = `${start.height - lift}px`
      drawGenie(ctx, paper, progress, Math.round((start.height + reach - lift) * ratio),
        targetX, neckWidth)
      if (progress >= 1) return
      const now = await new Promise<number>(resolve => { frame = requestAnimationFrame(resolve) })
      progress = Math.min(1, Math.max(0, (now - begin) / DURATION))
    }
  }
  // Don't keep the ledger inert if a WebView suspends image decoding or frames.
  let timeout: number
  const fallback = new Promise<void>(resolve => { timeout = window.setTimeout(resolve, DURATION + 600) })
  return {
    finished: Promise.race([play(), fallback]),
    dispose() {
      disposed = true
      window.clearTimeout(timeout)
      cancelAnimationFrame(frame)
      page.inert = false
      canvas.remove()
      card.style.opacity = ''
      form.style.height = ''
    },
  }
}
