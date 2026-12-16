export const BOOKKEEPING_CATEGORIES = {
  expense: ['餐飲', '交通', '購物', '數碼', '娛樂', '居住', '通訊', '醫療', '教育'],
  income: ['薪資', '獎金', '投資', '兼職', '紅包', '其他'],
} as const

export type BookkeepingCategory = (typeof BOOKKEEPING_CATEGORIES)[keyof typeof BOOKKEEPING_CATEGORIES][number]
