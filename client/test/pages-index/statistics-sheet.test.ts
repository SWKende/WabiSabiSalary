// @vitest-environment jsdom

import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { expect, it, vi } from 'vitest'
import StatisticsSheet from '../../src/components/Bookkeeping/StatisticsSheet'
import { formatLocalDate } from '../../src/utils/format'
import type { BookkeepingRecord } from '../../src/utils/store'

it('收支统计固定筛选与合计，各组可以独立展开、分页和收起，切换范围后回到明细开头', () => {
  const time = formatLocalDate(new Date())
  const records: BookkeepingRecord[] = Array.from({ length: 22 }, (_, i) => ({
    id: String(i), note: '', type: 'expense', time, amount: '10', category: i < 21 ? '餐飲' : '購物',
  }))
  const container = document.body.appendChild(document.createElement('div'))
  const root = createRoot(container)
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  try {
    act(() => root.render(createElement(StatisticsSheet, { records, onDismiss: vi.fn() })))
    const heading = container.querySelector('.day-sheet-heading')!
    expect(heading.querySelector('.expense-filters')).not.toBeNull()
    expect(heading.querySelector('.expense-total')?.textContent).toContain('220.00')
    const [food, shopping] = Array.from(container.querySelectorAll<HTMLElement>('.expense-category-button'))
    const counts = () => Array.from(container.querySelectorAll('.expense-category'),
      (group) => group.querySelectorAll('li').length)

    act(() => food.click())
    act(() => shopping.click())
    expect(counts()).toEqual([20, 1])
    act(() => container.querySelector<HTMLElement>('.expense-more')!.click())
    expect(counts()).toEqual([21, 1])
    act(() => food.click())
    expect(counts()).toEqual([0, 1])

    const scroll = container.querySelector<HTMLElement>('.day-sheet-scroll')!
    Object.defineProperty(container.querySelector('.day-sheet-gap'), 'offsetHeight', { value: 240 })
    scroll.scrollTop = 680
    act(() => heading.querySelector<HTMLElement>('.expense-modes button:last-child')!.click())
    expect(counts()).toEqual([0, 0])
    expect(scroll.scrollTop).toBe(240)
  } finally {
    act(() => root.unmount())
    container.remove()
    vi.unstubAllGlobals()
  }
})
