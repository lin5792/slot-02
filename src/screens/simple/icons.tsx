// 새 화면(흰 바탕) 아이콘. 24×24 선 아이콘, 색은 currentColor.
import type { TaskIcon } from '../../domain/fields'

const P: Record<TaskIcon | 'gift' | 'flame' | 'grid' | 'set' | 'back' | 'chev' | 'bell' | 'save' | 'image', string> = {
  tooth: 'M7.5 4C5.3 4 4 5.8 4 8c0 2.6.9 4.6 1.7 7.2.6 2 1 4.8 2.3 4.8 1.1 0 1.4-2.6 2-4.5.4-1.2 1.6-1.2 2 0 .6 1.9.9 4.5 2 4.5 1.3 0 1.7-2.8 2.3-4.8C19.1 12.6 20 10.6 20 8c0-2.2-1.3-4-3.5-4-1.6 0-2.6 1-4.5 1S9.1 4 7.5 4z',
  bubble: 'M14 14a5 5 0 1 1-10 0 5 5 0 0 1 10 0zM19.5 7.5a3 3 0 1 1-6 0 3 3 0 0 1 6 0zM19.5 16.5a2 2 0 1 1-4 0 2 2 0 0 1 4 0z',
  cup: 'M6 4h12l-1.6 15.2a2 2 0 0 1-2 1.8H9.6a2 2 0 0 1-2-1.8zM6.6 10h10.8',
  walk: 'M13 4.5a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0zM9 21l2.2-6.5L14 17v4M7 12l2.5-4 3.5 1.2 2.2 3.3 2.8.8M11.2 14.5 10 9',
  dumbbell: 'M6.5 7v10M17.5 7v10M3.5 9.5v5M20.5 9.5v5M6.5 12h11',
  stretch: 'M12 4.5a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0zM4 9l6.5 1.5L17 7M10.5 10.5 10 15l-3 6M10 15l4 2 1 4',
  book: 'M5 4.5h10.5a3 3 0 0 1 3 3V20H8a3 3 0 0 1-3-3zM5 17a3 3 0 0 1 3-3h10.5',
  abc: 'M4 17l3.5-10L11 17M5.2 13.5h4.6M14 7v10h3.2a2.6 2.6 0 0 0 0-5.2H14M14 11.8h2.6a2.4 2.4 0 0 0 0-4.8H14',
  pen: 'M4 20l4.5-1L19 8.5a2.1 2.1 0 0 0-3-3L5.5 16zM14.5 7l3 3',
  phone: 'M6.6 3.5h2.6l1.4 4-2 1.3a11 11 0 0 0 6.6 6.6l1.3-2 4 1.4v2.6a2 2 0 0 1-2.2 2A16 16 0 0 1 4.6 5.7a2 2 0 0 1 2-2.2z',
  run: 'M14.5 4.5a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0zM6 20l3.5-5 3 2-1-5.5 3 2.5h3.5M8 10.5l3.5-2.5 1 4M9.5 15l-2-1.5',
  bed: 'M3 18V7M3 14h18v4M21 14v-2.5A2.5 2.5 0 0 0 18.5 9H11v5M7 11.5a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0z',
  shirt: 'M9 4 4 6.5l1.5 4L8 9.5V20h8V9.5l2.5 1 1.5-4L15 4a3 3 0 0 1-6 0z',
  sun: 'M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0zM12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4',
  moon: 'M19.5 14.6A7.8 7.8 0 1 1 9.4 4.5a6.2 6.2 0 0 0 10.1 10.1z',
  relax: 'M4 15c2.5 0 2.5-2 5-2s2.5 2 5 2 2.5-2 5-2M4 19c2.5 0 2.5-2 5-2s2.5 2 5 2 2.5-2 5-2M12 4v5M9.5 6.5 12 9l2.5-2.5',
  gift: 'M4 9h16v11H4zM4 13h16M12 9v11M12 9c-2-4-6-4-6-1.5S10 9 12 9zm0 0c2-4 6-4 6-1.5S14 9 12 9z',
  flame: 'M12 3c1 4 5 6 5 11a5 5 0 0 1-10 0c0-3 2-4 2-7 2 1 3 2 3 4',
  grid: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
  set: 'M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0zM19.4 15a1.6 1.6 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.6 1.6 0 0 0-2.7 1.1V21a2 2 0 1 1-4 0v-.1a1.6 1.6 0 0 0-2.7-1.1l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1A1.6 1.6 0 0 0 3.6 15H3a2 2 0 1 1 0-4h.1a1.6 1.6 0 0 0 1.1-2.7l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1A1.6 1.6 0 0 0 9.7 4.4V3a2 2 0 1 1 4 0v.1a1.6 1.6 0 0 0 2.7 1.1l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.6 1.6 0 0 0 1.1 2.7H21a2 2 0 1 1 0 4h-.1a1.6 1.6 0 0 0-1.5 1z',
  back: 'M15 6l-6 6 6 6',
  chev: 'M9 6l6 6-6 6',
  bell: 'M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15zM10 20a2 2 0 0 0 4 0',
  save: 'M12 4v11M7.5 10.5 12 15l4.5-4.5M5 19h14',
  image: 'M4 5h16v14H4zM4 16l5-5 4 4 2.5-2.5L20 17M15.5 9.5a1 1 0 1 1-2 0 1 1 0 0 1 2 0z',
}

export function Ic({ n, size = 20, color, width = 1.8 }: { n: keyof typeof P; size?: number; color?: string; width?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color ?? 'currentColor'} strokeWidth={width}
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={P[n]} /></svg>
  )
}

/** 완료 표시: 노란 원 + 흰 체크 / 빈 원 */
export function Mark({ on, size = 24 }: { on: boolean; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" className={on ? 's-mark on' : 's-mark'}>
      {on
        ? <><circle cx="12" cy="12" r="11" fill="var(--s-acc)" /><path d="M7 12.5l3.2 3.2L17 9" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" /></>
        : <circle cx="12" cy="12" r="10.2" fill="none" stroke="#C7CDD9" strokeWidth="1.6" />}
    </svg>
  )
}

export function Logo({ size = 84 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" role="img" aria-label="한칸">
      <rect x="2" y="2" width="60" height="60" rx="16" fill="var(--s-ink)" />
      <rect x="14" y="14" width="16" height="16" rx="5" fill="#fff" opacity=".18" />
      <rect x="34" y="14" width="16" height="16" rx="5" fill="#fff" opacity=".18" />
      <rect x="14" y="34" width="16" height="16" rx="5" fill="#fff" opacity=".18" />
      <rect x="34" y="34" width="16" height="16" rx="5" fill="var(--s-acc)" />
    </svg>
  )
}
