// @vitest-environment jsdom

import { act, createElement, type ComponentProps, type PropsWithChildren } from 'react'
import { createRoot } from 'react-dom/client'
import { renderToString } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

const { legacyPreference } = vi.hoisted(() => ({ legacyPreference: vi.fn() }))

vi.mock('@tarojs/components', () => ({
  View: (props: ComponentProps<'div'>) => createElement('div', props),
  ScrollView: ({ children, className }: ComponentProps<'div'>) => createElement('div', { className }, children),
  Text: ({ children }: PropsWithChildren) => createElement('span', null, children),
  Image: () => null,
  Input: () => null,
  Switch: () => null,
}))

vi.mock('@tarojs/taro', () => ({
  default: {
    getStorageSync: (key: string) => {
      if (key === 'local_meta_keys_v1') return '["home_page_preference"]'
      return key === 'home_page_preference' ? legacyPreference() : ''
    },
    setStorageSync: () => undefined,
    useDidShow: () => undefined,
  },
}))

import Index from '../../src/pages/index'
import { __resetStore, addRecord, bootstrapStore } from '../../src/utils/store'

describe('记账首页', () => {
  it.each(['', '"salary"'])('本地库就绪后直接进入记账（旧首页偏好：%s）', async (preference) => {
    __resetStore()
    legacyPreference.mockReturnValue(preference)
    await bootstrapStore()

    const html = renderToString(createElement(Index))

    expect(html).toContain('bookkeeping-page')
    expect(html).not.toContain('launch-screen-root')
    expect(html).not.toContain('countdown-card')
  })

  it.each([false, true])('点击最近记录时打开编辑表单并快速回到顶部（减少动态效果：%s）', async (reduceMotion) => {
    __resetStore()
    await bootstrapStore()
    addRecord({ type: 'expense', amount: '38.50', category: '餐飲', note: '午餐', time: '2026-11-25 12:30:00' })
    const container = document.body.appendChild(document.createElement('div'))
    const app = createRoot(container)
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
    vi.stubGlobal('matchMedia', () => ({ matches: reduceMotion }))
    let nextFrame: FrameRequestCallback
    vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
      nextFrame = callback
      return 1
    })

    try {
      act(() => app.render(createElement(Index)))
      const scroller = container.querySelector<HTMLElement>('.page-scroll')!
      scroller.scrollTop = 500
      expect(container.querySelector('.record-item')).toBeNull()
      act(() => container.querySelector<HTMLElement>('.recent-records-entry')!.click())
      const sheet = container.querySelector<HTMLDialogElement>('dialog')!
      const sheetScroll = sheet.querySelector<HTMLElement>('.day-sheet-scroll')!
      expect(sheet.classList.contains('is-visible')).toBe(true)
      // jsdom has no CSS transitions. Simulate the browser's pending slide only
      // when motion is enabled; otherwise editing should start immediately.
      let finishSlide!: () => void
      const finished = new Promise<void>((resolve) => { finishSlide = resolve })
      Object.defineProperty(sheetScroll, 'getAnimations', {
        value: () => reduceMotion ? [] : [{ finished }],
      })
      await act(async () => {
        container.querySelector<HTMLElement>('.record-item')!.click()
        await vi.waitFor(() => expect(window.history.state?.ledgerSheet).toBeUndefined())
      })
      if (!reduceMotion) {
        expect(sheet.open).toBe(true)
        expect(sheet.classList.contains('is-visible')).toBe(false)
        expect(sheetScroll.inert).toBe(true)
        expect(container.querySelector('.bookkeeping-form')).toBeNull()
        await act(async () => finishSlide())
      }
      expect(container.querySelector('dialog')).toBeNull()

      expect(scroller.scrollTop).toBe(500)
      nextFrame!(0)
      if (!reduceMotion) {
        nextFrame!(100)
        expect(scroller.scrollTop).toBeGreaterThan(0)
        expect(scroller.scrollTop).toBeLessThan(250)
        nextFrame!(220)
      }
      expect(scroller.scrollTop).toBe(0)
      const form = container.querySelector('.bookkeeping-form')
      expect(form?.querySelector('h2')?.textContent).toBe('編輯記錄')
      expect(form?.textContent).toContain('38.50')
      expect(form?.textContent).toContain('更 新')
    } finally {
      act(() => app.unmount())
      container.remove()
      vi.unstubAllGlobals()
    }
  })
})
