import { useId } from 'react'
import type { BookkeepingCategory } from '../../constants/bookkeeping'
import './CategoryIcon.scss'

const ink = '#683f25'
const paper = '#fff2d7'
const clay = '#cd6440'
const sage = '#94ae82'
const sky = '#a4c3c2'
const ochre = '#be7a36'

function Dining() {
  return (
    <>
      <g fill='#b47941' stroke='none'>
        <path className='rice-steam' d='M35 50C38 45 29 43 27 38Q23 29 37 22Q28 30 34 35Q42 44 35 50Z' />
        <path className='rice-steam' d='M43 11C53 14 55 22 46 30Q42 34 46 41Q36 35 43 26Q50 17 43 11Z' />
      </g>
      <g stroke='none' fill='#cb843b'>
        <path className='chopstick' d='M71 59Q81 35 90 22C92 18 97 21 95 25L76 63Z' />
        <path className='chopstick' d='M76 63Q85 46 98 27C101 23 106 27 103 31L79 67Z' />
      </g>
      <path d='M46 99L44 106Q42 112 72 109Q76 109 74 105L72 99Z' />
      <path fill={paper} d='M19 66Q19 63 28 62Q31 56 37 57Q41 48 51 50C55 42 66 42 69 50Q77 48 81 55Q87 54 91 62Q100 63 99 66L64 85Z' />
      <path stroke={ochre} strokeWidth='3' d='M47 59l3-2M63 54l3-2' />
      <path d='M19 66C29 70 90 71 99 66C97 87 83 102 60 102C36 102 22 87 19 66Z' />
      <circle fill={clay} stroke='none' cx='60' cy='85' r='8' />
    </>
  )
}

function Car() {
  return (
    <g className='road-trip'>
      <path className='road-trail' d='M6 55h13M10 66h5' stroke={ochre} strokeWidth='3' />
      <path d='M23 60L31 39Q34 31 44 31H71Q78 31 82 39L92 57Q108 60 108 71V81Q107 86 101 86H24Q18 85 18 79V69Q18 63 23 60Z' />
      <path fill={sky} strokeWidth='3' d='M40 40H70Q74 40 76 45L82 57H33ZM56 40V57' />
      <path strokeWidth='3' d='M62 65h7' />
      <path stroke={clay} d='M21 69h5' />
      <path stroke={paper} strokeWidth='5' d='M99 69h6' />
      {[38, 88].map(x => (
        <g key={x} className='tire'>
          <circle cx={x} cy='85' r='11' fill={ink} />
          <circle cx={x} cy='85' r='5' fill={paper} stroke='none' />
          <path d={`M${x} 76l3 1`} stroke={ochre} strokeWidth='3' />
        </g>
      ))}
    </g>
  )
}

function ShoppingBag() {
  return (
    <g className='bag-swing'>
      <path fill='none' d='M42 47V34C42 10 77 10 77 34V47' />
      <path d='M26 42Q26 39 30 39H89Q93 39 93 43L101 98Q102 103 96 103H24Q18 103 19 98Z' />
      <path fill='none' stroke={ochre} strokeWidth='3' d='M31 94l5-43M32 94h58' />
      <path d='M42 49v2M77 49v2' strokeWidth='6' />
      <g className='paper-tag'>
        <path d='M77 50l-8 11' strokeWidth='3' />
        <path d='M70 57L78 68L67 87L48 76L59 57Z' fill={clay} strokeWidth='3' />
        <circle cx='66' cy='64' r='3' fill={paper} stroke='none' />
      </g>
    </g>
  )
}

function Camera() {
  return (
    <>
      <path d='M25 38v-9h12v9' fill={clay} />
      <path d='M16 48Q16 38 26 38H42L49 26H73L81 38H94Q104 38 104 48V86Q104 96 94 96H26Q16 96 16 86Z' />
      <path d='M16 55h88v26H16Z' fill={sage} strokeWidth='3' />
      <circle cx='60' cy='66' r='24' fill={paper} />
      <circle className='aperture' cx='60' cy='66' r='16' fill={sky} />
      <path d='M52 64q1-5 6-6' fill='none' stroke={paper} strokeWidth='3' />
      <circle cx='30' cy='47' r='3.5' fill={clay} stroke='none' />
      <path className='flash' d='M95 12l3 10 10 3-10 3-3 10-3-10-10-3 10-3Z' stroke={ochre} fill={paper} strokeWidth='2' />
    </>
  )
}

function Popcorn() {
  return (
    <>
      <g fill={paper} strokeWidth='3.5'>
        <path className='kernel' d='M34 43C22 45 21 31 28 30C28 19 44 21 44 28C56 30 50 43 43 42Z' />
        <path className='kernel' d='M72 34C63 28 68 18 76 19C81 10 94 17 91 24C100 31 89 43 81 36Z' />
        <path d='M24 52C15 40 29 33 37 38Q40 30 51 35C53 20 73 23 72 35Q82 29 88 39C100 35 108 46 94 55Z' />
      </g>
      <path d='M24 51H96L86 104H34Z' fill={paper} />
      <path stroke='none' fill={clay} d='M31 54H43L49 102H38ZM54 54H66L65 102H55ZM77 54H89L82 102H71Z' />
      <rect x='21' y='47' width='78' height='10' rx='4' />
      <ellipse cx='60' cy='78' rx='16' ry='12' strokeWidth='3' />
      <path d='M56 71l12 7-12 7Z' stroke='none' fill={ink} />
    </>
  )
}

function Home() {
  return (
    <>
      <path className='chimney' d='M83 25Q76 21 82 16T81 7' stroke={ochre} fill='none' strokeWidth='3' />
      <path d='M75 46V30H89V58M25 58V101H95V58L60 28Z' fill={paper} />
      <path d='M13 56L57 19Q60 16 63 19L107 56L99 65L60 32L21 65Z' fill={clay} />
      <path d='M36 100V78C36 64 56 64 56 78V100Z' />
      <rect x='66' y='66' width='20' height='19' rx='2' fill={sky} />
      <rect className='lamplight' x='68' y='68' width='16' height='15' fill='#ffbf49' stroke='none' />
      <path d='M76 67v17M67 75h18' strokeWidth='2.5' />
    </>
  )
}

function Phone() {
  return (
    <>
      <g className='phone-ring'>
        <rect x='34' y='17' width='52' height='87' rx='10' />
        <rect x='40' y='30' width='40' height='57' rx='4' fill={sky} strokeWidth='3' />
        <path strokeWidth='3' d='M55 24h10M57 95h6' />
        <path d='M48 53Q48 49 52 49H68Q72 49 72 53V62Q72 66 68 66H60L53 72V66Q48 66 48 62Z' fill={paper} strokeWidth='3' />
        <path d='M55 57h10' stroke={clay} strokeWidth='3' />
      </g>
      <path className='phone-wave' d='M23 39Q14 51 23 64M97 39Q106 51 97 64M14 32Q1 51 14 71M106 32Q119 51 106 71' stroke={ochre} fill='none' strokeWidth='3.5' />
    </>
  )
}

function Medicine() {
  return (
    <>
      <path d='M43 39V27Q43 21 50 21H70Q77 21 77 27V39' fill='none' strokeWidth='6' />
      <rect x='17' y='36' width='86' height='63' rx='11' fill={sage} />
      <path d='M18 53h84' strokeWidth='3' />
      <path d='M28 48h10v11H28ZM82 48h10v11H82Z' strokeWidth='3' />
      <g className='heartbeat'>
        <path d='M60 89C47 81 35 72 38 59C40 47 53 45 60 55C67 45 80 47 82 59C85 72 73 81 60 89Z' fill={clay} strokeWidth='3' />
        <path d='M60 59V76M51 67h18' stroke={paper} strokeWidth='6' />
      </g>
    </>
  )
}

function Book() {
  return (
    <>
      <path fill={sage} d='M12 34Q36 28 60 39Q84 28 108 34V98Q82 92 60 102Q38 92 12 98Z' />
      <path fill={paper} d='M60 92Q40 81 19 88V25Q41 20 60 31Q79 20 101 25V88Q80 81 60 92ZM60 31V92' />
      <path d='M30 43q10-2 19 2M30 54q10-2 19 2M72 46q10-4 18-3M72 57q10-4 18-3' fill='none' stroke={ochre} strokeWidth='3' />
      <g className='page-turn'>
        <path fill='#ffe6af' d='M60 92V31Q81 15 98 20V82Q79 78 60 92Z' strokeWidth='3' />
        <path d='M71 43q7-4 17-5M71 54q7-4 17-5' fill='none' stroke={ochre} strokeWidth='3' />
      </g>
      <path fill={clay} d='M77 24l11-1v22l-6-4-5 6Z' strokeWidth='2.5' />
    </>
  )
}

function Salary() {
  return (
    <>
      <path fill={ochre} d='M17 55Q17 45 26 43L89 34Q97 33 97 42V79H17Z' />
      <g className='payday'>
        <path fill={sage} d='M28 32L85 15L97 54L40 71Z' />
        <path d='M37 37L80 24L88 49L45 62Z' stroke={paper} strokeWidth='2' fill='none' />
        <circle cx='62' cy='42' r='10' strokeWidth='3' />
      </g>
      <path d='M17 52Q19 56 28 56H96Q103 56 103 64V93Q103 101 95 101H26Q17 101 17 92Z' />
      <path d='M28 92H91' fill='none' stroke={ochre} strokeWidth='2' strokeDasharray='4 5' />
      <path fill={clay} d='M105 69H84C72 69 72 86 84 86H105Z' strokeWidth='3.5' />
      <circle cx='86' cy='77.5' r='3' fill={paper} stroke='none' />
    </>
  )
}

function Trophy() {
  return (
    <>
      <g className='cup-lift'>
        <path fill='none' d='M36 35H16Q16 59 39 62M84 35H104Q104 59 81 62' />
        <path d='M55 70V81L45 92H75L65 81V70Z' />
        <path d='M31 25H89C88 55 80 74 60 74S32 55 31 25Z' />
        <path d='M30 25H90' strokeWidth='6' />
        <path d='M60 35l5 9 10 2-7 7 1 10-9-5-9 5 1-10-7-7 10-2Z' fill={paper} stroke={ochre} strokeWidth='2.5' />
        <rect x='36' y='90' width='48' height='12' rx='3' fill={clay} />
      </g>
      <path className='prize-rays' fill='none' stroke={ochre} d='M19 21l-6-6M101 21l6-6M17 67l-7 4M103 67l7 4' />
    </>
  )
}

function Investment() {
  return (
    <>
      <g className='sprout'>
        <path fill={sage} d='M58 57Q29 56 25 29Q55 26 58 57ZM62 48Q63 18 96 15Q96 46 62 48Z' />
        <path fill='none' d='M60 71V49L81 30M60 59L41 43' strokeWidth='3.5' />
      </g>
      {[94, 81, 68].map(y => (
        <g key={y}>
          <path d={`M30 ${y - 4}h60v9q0 6-30 6t-30-6Z`} />
          <ellipse cx='60' cy={y - 4} rx='30' ry='7' fill='#ffe8ab' strokeWidth='3' />
        </g>
      ))}
    </>
  )
}

function SideJob() {
  return (
    <>
      <path d='M41 36V26Q41 20 47 20H66Q72 20 72 26V36' fill='none' strokeWidth='6' />
      <rect x='14' y='35' width='84' height='59' rx='8' fill={ochre} />
      <path d='M14 45Q14 35 24 35H88Q98 35 98 45V57Q58 73 14 57Z' />
      <rect x='49' y='57' width='13' height='15' rx='3' fill={paper} strokeWidth='3' />
      <circle cx='86' cy='82' r='23' fill={paper} />
      <path d='M86 82l-9-6' />
      <path className='clock-hand' d='M86 82V66' stroke={clay} strokeWidth='3.5' />
      <circle cx='86' cy='82' r='3' fill={ink} stroke='none' />
    </>
  )
}

function RedPacket() {
  return (
    <>
      <rect x='27' y='33' width='66' height='72' rx='6' fill='#a74630' />
      <g className='lucky-coin'>
        <circle cx='60' cy='33' r='20' />
        <circle cx='60' cy='33' r='14' fill='none' stroke={ochre} strokeWidth='2' />
        <path d='M54 27h12v12H54Z' fill={paper} strokeWidth='3' />
      </g>
      <path d='M27 39L60 58L93 39V99Q93 105 87 105H33Q27 105 27 99Z' fill={clay} />
      <path fill='none' d='M33 94L54 68M87 94L66 68' stroke='#a74630' strokeWidth='3' />
      <path d='M60 47l15 16-15 16-15-16Z' strokeWidth='3' />
      <circle cx='60' cy='63' r='4' fill={clay} stroke='none' />
    </>
  )
}

function Pouch() {
  return (
    <>
      <path d='M47 44L34 21Q39 14 52 20L61 15L71 21Q85 13 88 22L74 44Z' fill={sage} />
      <path d='M47 42C36 49 20 69 22 84C24 100 37 104 60 104C83 104 99 99 98 81C97 66 84 49 73 42Z' />
      <path d='M44 41H75Q88 40 86 52L83 60M88 47L98 54' fill='none' strokeWidth='5' />
      <path d='M45 41H74' stroke={clay} strokeWidth='3' />
      <g stroke='none' fill={ink}>
        {[45, 60, 75].map(x => <circle className='pouch-dot' key={x} cx={x} cy='76' r='4.5' />)}
      </g>
    </>
  )
}

const illustrations = {
  餐飲: Dining, 交通: Car, 購物: ShoppingBag, 數碼: Camera, 娛樂: Popcorn,
  居住: Home, 通訊: Phone, 醫療: Medicine, 教育: Book,
  薪資: Salary, 獎金: Trophy, 投資: Investment, 兼職: SideJob, 紅包: RedPacket, 其他: Pouch,
} satisfies Record<BookkeepingCategory, () => JSX.Element>

// 旧备份可能含有非预设分类，保留原始分类文字，图案回退到钱袋。
const byCategory = new Map<string, () => JSX.Element>(Object.entries(illustrations))

export default function CategoryIcon({ category }: { category: string }) {
  const id = useId()
  const Drawing = byCategory.get(category) ?? Pouch
  return (
    <svg className='category-icon' viewBox='0 0 120 120' role='img' aria-label={category || '未分類'}>
      <defs>
        <linearGradient id={id + '-gold'} x1='0' y1='0' x2='.2' y2='1'>
          <stop stopColor='#ffdf9e' />
          <stop offset='.57' stopColor='#f6ce88' />
          <stop offset='1' stopColor='#e6af6a' />
        </linearGradient>
        <filter id={id + '-grain'} x='-20%' y='-20%' width='140%' height='140%' colorInterpolationFilters='sRGB'>
          <feTurbulence type='fractalNoise' baseFrequency='.88' numOctaves='3' seed='8' result='fibres' />
          <feDisplacementMap in='SourceGraphic' in2='fibres' scale='1' xChannelSelector='R' yChannelSelector='G' result='ink' />
          <feColorMatrix in='fibres' values='0 0 0 0 .43  0 0 0 0 .21  0 0 0 0 .08  0 0 0 .32 -.105' />
          <feComposite in2='ink' operator='atop' />
        </filter>
      </defs>
      <g stroke={ink} fill={`url(#${id}-gold)`} strokeWidth='4' strokeLinecap='round' strokeLinejoin='round'
        filter={`url(#${id}-grain)`}>
        <Drawing />
      </g>
    </svg>
  )
}
