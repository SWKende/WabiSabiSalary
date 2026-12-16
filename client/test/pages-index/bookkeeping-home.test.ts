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
    showToast: vi.fn(),
    useDidShow: () => undefined,
  },
}))

import Index from '../../src/pages/index'
import Taro from '@tarojs/taro'
import { BOOKKEEPING_CATEGORIES } from '../../src/constants/bookkeeping'
import { __resetStore, addRecord, bootstrapStore } from '../../src/utils/store'

describe('记账首页', () => {
  it.each(['expense', 'income'] as const)('保存 %s 各分类时展示对应图标，图标动画结束不提前关闭提示', async (type) => {
    __resetStore()
    await bootstrapStore()
    const container = document.body.appendChild(document.createElement('div'))
    const app = createRoot(container)
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
    vi.stubGlobal('matchMedia', () => ({ matches: false }))
    const click = (selector: string) => act(() => container.querySelector<HTMLElement>(selector)!.click())
    try {
      act(() => app.render(createElement(Index)))
      for (const category of BOOKKEEPING_CATEGORIES[type]) {
        click('.memory-pen-btn')
        expect(document.querySelector('.save-notice')).toBeNull()
        if (type === 'income') click('.type-tabs .tab:last-child')
        const chip = Array.from(container.querySelectorAll<HTMLElement>('.cat-chip'))
          .find(el => el.textContent === category)!
        act(() => chip.click())
        click('.amount-display')
        click('.nk-key')
        click('.nk-overlay')
        click('.submit-btn')
        const notice = document.querySelector('.save-notice')!
        const icon = notice.querySelector('svg[role="img"]')
        expect(icon?.getAttribute('aria-label')).toBe(category)
        act(() => { icon!.dispatchEvent(new Event('animationend', { bubbles: true })) })
        expect(notice.isConnected).toBe(true)
      }
    } finally {
      act(() => app.unmount())
      container.remove()
      vi.unstubAllGlobals()
    }
  })

  it.each([false, true])('仅在成功新增时提示最近记录并滚动笔数（减少动态效果：%s）', async (reduceMotion) => {
    __resetStore()
    await bootstrapStore()
    const container = document.body.appendChild(document.createElement('div'))
    const app = createRoot(container)
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
    vi.stubGlobal('matchMedia', () => ({ matches: reduceMotion }))
    const click = (selector: string) => act(() => container.querySelector<HTMLElement>(selector)!.click())
    try {
      act(() => app.render(createElement(Index)))
      const shortcut = container.querySelector<HTMLElement>('.recent-records-entry')!
      expect(shortcut.classList.contains('is-added')).toBe(false)
      for (const previous of [0, 1, 2]) {
        click('.memory-pen-btn')
        const income = previous > 0
        if (income) click('.type-tabs .tab:last-child')
        click('.submit-btn')
        expect(shortcut.classList.contains('is-added')).toBe(false)
        expect(document.querySelector('.save-notice')).toBeNull()
        expect(document.querySelector('.income-confetti')).toBeNull()
        click('.amount-display')
        click('.nk-key')
        click('.nk-overlay')
        click('.submit-btn')
        const notice = document.querySelector('body > .save-notice[role="status"]')
        expect(notice?.textContent).toBe('已記錄')
        expect(Taro.showToast).not.toHaveBeenCalled()
        expect(shortcut.classList.contains('is-added')).toBe(!reduceMotion)
        expect(document.querySelector('.income-confetti') !== null).toBe(income && !reduceMotion)
        expect(shortcut.querySelector('.recent-count-previous')?.textContent)
          .toBe(reduceMotion ? undefined : String(previous))
        act(() => { shortcut.dispatchEvent(new Event('animationend', { bubbles: true })) })
        if (income && !reduceMotion) {
          const burst = document.querySelector<HTMLElement>('body > .income-confetti')!
          expect(burst.getAttribute('aria-hidden')).toBe('true')
          act(() => { burst.dispatchEvent(new Event('animationend', { bubbles: true })) })
        }
        expect(document.querySelector('.income-confetti')).toBeNull()
        act(() => { notice!.dispatchEvent(new Event('animationend', { bubbles: true })) })
        expect(document.querySelector('.save-notice')).toBeNull()
        expect(shortcut.classList.contains('is-added')).toBe(false)
        expect(shortcut.querySelector('.recent-records-count')?.textContent).toBe(`${previous + 1} 筆`)
      }
    } finally {
      act(() => app.unmount())
      container.remove()
      vi.unstubAllGlobals()
    }
  })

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
      act(() => form!.querySelector<HTMLElement>('.type-tabs .tab:last-child')!.click())
      act(() => form!.querySelector<HTMLElement>('.submit-btn')!.click())
      expect(document.querySelector('.save-notice')?.textContent).toBe('已更新')
      expect(document.querySelector('.save-notice svg[role="img"]')?.getAttribute('aria-label')).toBe('薪資')
      expect(document.querySelector('.income-confetti')).toBeNull()
      expect(container.querySelector('.recent-records-entry.is-added')).toBeNull()
      expect(container.querySelector('.recent-records-count')?.textContent).toBe('1 筆')
    } finally {
      act(() => app.unmount())
      container.remove()
      vi.unstubAllGlobals()
    }
  })
})
