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
  Switch: ({ checked, onChange }: ComponentProps<'input'>) => createElement('input', { type: 'checkbox', checked, onChange }),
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
import SaveNotice from '../../src/components/Bookkeeping/SaveNotice'
import Taro from '@tarojs/taro'
import { BOOKKEEPING_CATEGORIES } from '../../src/constants/bookkeeping'
import { __resetStore, addRecord, bootstrapStore, listRecords } from '../../src/utils/store'
import * as filing from '../../src/components/Bookkeeping/fileEntry'

describe('记账首页', () => {
  it('新增时先保存，收纳结束才滚动笔数和弹回按钮，连点不会重复记账', async () => {
    __resetStore()
    await bootstrapStore()
    const container = document.body.appendChild(document.createElement('div'))
    const app = createRoot(container)
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
    vi.stubGlobal('matchMedia', () => ({ matches: false }))
    const click = (selector: string) => act(() => container.querySelector<HTMLElement>(selector)!.click())
    let land!: () => void
    const finished = new Promise<void>(resolve => { land = resolve })
    const dispose = vi.fn()
    const motion = vi.spyOn(filing, 'fileEntry').mockReturnValue({ finished, dispose })
    try {
      act(() => app.render(createElement(Index)))
      click('.memory-pen-btn')
      click('.type-tabs .tab:last-child')
      click('.amount-display')
      click('.nk-key')
      click('.nk-overlay')
      click('.submit-btn')
      click('.submit-btn')
      expect(listRecords()).toHaveLength(1)
      expect(motion).toHaveBeenCalledTimes(1)
      expect(motion).toHaveBeenCalledWith(container.querySelector('.recent-records-entry'))
      expect(container.querySelector('.recent-records-count')?.textContent).toBe('0 筆')
      expect(container.querySelector('.form-card')).not.toBeNull()
      expect(document.querySelector('.save-notice, .income-confetti, .is-returning')).toBeNull()

      await act(async () => land())
      expect(dispose).toHaveBeenCalledTimes(1)
      expect(container.querySelector('.recent-records-entry.is-added')).not.toBeNull()
      expect(container.querySelector('.memory-pen-btn.is-returning')).not.toBeNull()
      expect(document.querySelector('.income-confetti')).not.toBeNull()
      click('.memory-pen-btn')
      expect(container.querySelector('.amount-display.is-empty')).not.toBeNull()
      expect(container.querySelector('.recent-records-count')?.textContent).toBe('1 筆')
    } finally {
      act(() => app.unmount())
      container.remove()
      motion.mockRestore()
      vi.unstubAllGlobals()
    }
  })

  it('设置开关只改变图表，手动返回首页时保留表单和滚动位置', async () => {
    __resetStore()
    await bootstrapStore()
    const container = document.body.appendChild(document.createElement('div'))
    const app = createRoot(container)
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
    const click = (selector: string) => act(() => container.querySelector<HTMLElement>(selector)!.click())
    try {
      act(() => app.render(createElement(Index)))
      const home = container.querySelector<HTMLElement>('#home-panel')!
      expect(container.querySelectorAll('[role=tab] svg')).toHaveLength(2)
      expect(container.querySelector('[role=tablist]')?.textContent).toBe('')
      click('.memory-pen-btn')
      click('.amount-display')
      click('.nk-key')
      click('.nk-overlay')
      home.scrollTop = 53
      click('#settings-tab')
      expect(home.inert).toBe(true)
      click('.bk-setting-row input')
      expect(container.querySelector('#settings-tab')?.getAttribute('aria-selected')).toBe('true')
      expect(container.querySelector('.settings-overlay')).toBeNull()
      await act(async () => {
        click('#home-tab')
        await vi.waitFor(() => expect(window.history.state?.ledgerTab).toBeUndefined())
      })
      expect(home.inert).toBe(false)
      expect(home.scrollTop).toBe(53)
      expect(home.querySelector('.amount-display.has-value')).not.toBeNull()
      expect(home.textContent).not.toContain('近 7 日')
    } finally {
      act(() => app.unmount())
      container.remove()
      vi.unstubAllGlobals()
    }
  })

  it.each(['expense', 'income'] as const)('保留的 %s 分类提示组件独立渲染图标，图标动画结束不提前关闭提示', type => {
    const container = document.createElement('div')
    const app = createRoot(container)
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
    const onFinish = vi.fn()
    try {
      for (const category of BOOKKEEPING_CATEGORIES[type]) {
        act(() => app.render(createElement(SaveNotice, { category, message: '已記錄', onFinish })))
        const notice = document.querySelector('.save-notice')!
        const icon = notice.querySelector('svg[role="img"]')!
        expect(icon.getAttribute('aria-label')).toBe(category)
        act(() => { icon.dispatchEvent(new Event('animationend', { bubbles: true })) })
        expect(onFinish).not.toHaveBeenCalled()
      }
    } finally {
      act(() => app.unmount())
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
        expect(document.querySelector('.save-notice')).toBeNull()
        expect(Taro.showToast).not.toHaveBeenCalled()
        expect(shortcut.classList.contains('is-added')).toBe(!reduceMotion)
        expect(document.querySelector('.income-confetti') !== null).toBe(income && !reduceMotion)
        expect(shortcut.querySelector('.recent-count-previous')?.textContent)
          .toBe(reduceMotion ? undefined : String(previous))
        const finishAnimation = (animationName: string) => act(() => {
          shortcut.dispatchEvent(Object.assign(new Event('animationend', { bubbles: true }), { animationName }))
        })
        finishAnimation('shortcutPress')
        expect(shortcut.classList.contains('is-added')).toBe(!reduceMotion)
        finishAnimation('recent-record-added')
        if (income && !reduceMotion) {
          const burst = document.querySelector<HTMLElement>('body > .income-confetti')!
          expect(burst.getAttribute('aria-hidden')).toBe('true')
          act(() => { burst.dispatchEvent(new Event('animationend', { bubbles: true })) })
        }
        expect(document.querySelector('.income-confetti')).toBeNull()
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
      expect(document.querySelector('.save-notice')).toBeNull()
      expect(listRecords()[0].category).toBe('薪資')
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
