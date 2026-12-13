type IconProps = { size?: number }

export function IconPlay({ size = 12 }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 12 12" fill="none" aria-hidden="true">
      <path d="M3.2 1.8v8.4L10.4 6 3.2 1.8Z" fill="currentColor" />
    </svg>
  )
}

export function IconPause({ size = 12 }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 12 12" fill="none" aria-hidden="true">
      <rect x="2.5" y="1.8" width="2.4" height="8.4" fill="currentColor" />
      <rect x="7.1" y="1.8" width="2.4" height="8.4" fill="currentColor" />
    </svg>
  )
}

export function IconReset({ size = 14 }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path
        d="M3.2 7.2a5 5 0 1 1 .6 3.4M3.2 7.2V3.6M3.2 7.2h3.6"
        stroke="currentColor"
        strokeWidth="1.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export function IconCheck({ size = 12 }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 12 12" fill="none" aria-hidden="true">
      <path
        d="m2.4 6.2 2.3 2.3 4.9-5"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export function IconArrow({ size = 12, direction = 'up' }: IconProps & { direction?: 'up' | 'down' }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 12 12"
      fill="none"
      aria-hidden="true"
      style={{ transform: direction === 'down' ? 'rotate(180deg)' : undefined }}
    >
      <path
        d="M6 9.8V2.4M6 2.4 2.7 5.7M6 2.4l3.3 3.3"
        stroke="currentColor"
        strokeWidth="1.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export function IconHeadphones({ size = 15 }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path
        d="M2.6 9.2V8a5.4 5.4 0 0 1 10.8 0v1.2M2.6 8.4h1.2a1 1 0 0 1 1 1v2.2a1 1 0 0 1-1 1H3.6a1 1 0 0 1-1-1V8.4Zm10.8 0h-1.2a1 1 0 0 0-1 1v2.2a1 1 0 0 0 1 1h.2a1 1 0 0 0 1-1V8.4Z"
        stroke="currentColor"
        strokeWidth="1.1"
        strokeLinecap="round"
      />
    </svg>
  )
}

export function IconSpark({ size = 13 }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 14 14" fill="none" aria-hidden="true">
      <path
        d="M7 1v3.2M7 9.8V13M1 7h3.2M9.8 7H13M2.8 2.8l2.2 2.2M9 9l2.2 2.2M11.2 2.8 9 5M5 9l-2.2 2.2"
        stroke="currentColor"
        strokeWidth="1"
        strokeLinecap="round"
      />
    </svg>
  )
}

export function IconSliders({ size = 13 }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 14 14" fill="none" aria-hidden="true">
      <path
        d="M2 4h3.2M8.2 4H12M2 10h2.2M7.2 10H12"
        stroke="currentColor"
        strokeWidth="1"
        strokeLinecap="round"
      />
      <circle cx="6.8" cy="4" r="1.4" stroke="currentColor" strokeWidth="1" />
      <circle cx="5.8" cy="10" r="1.4" stroke="currentColor" strokeWidth="1" />
    </svg>
  )
}

export function IconClose({ size = 12 }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 12 12" fill="none" aria-hidden="true">
      <path
        d="M3 3l6 6M9 3 3 9"
        stroke="currentColor"
        strokeWidth="1.1"
        strokeLinecap="round"
      />
    </svg>
  )
}

export function IconPlus({ size = 12 }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 12 12" fill="none" aria-hidden="true">
      <path
        d="M6 2v8M2 6h8"
        stroke="currentColor"
        strokeWidth="1.2"
        strokeLinecap="round"
      />
    </svg>
  )
}

export function IconPencil({ size = 12 }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 12 12" fill="none" aria-hidden="true">
      <path
        d="M7.9 2.1 9.9 4.1M2.3 9.7l.4-2.5 5-5a1.2 1.2 0 0 1 1.7 0l.4.4a1.2 1.2 0 0 1 0 1.7l-5 5-2.5.4Z"
        stroke="currentColor"
        strokeWidth="1"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export function IconChevron({ size = 12, direction = 'left' }: IconProps & { direction?: 'left' | 'right' }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 12 12"
      fill="none"
      aria-hidden="true"
      style={{ transform: direction === 'right' ? 'rotate(180deg)' : undefined }}
    >
      <path
        d="M7.4 2.4 3.8 6l3.6 3.6"
        stroke="currentColor"
        strokeWidth="1.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export function IconCalendar({ size = 13 }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 14 14" fill="none" aria-hidden="true">
      <rect x="1.8" y="2.6" width="10.4" height="9.6" rx="1.4" stroke="currentColor" strokeWidth="1" />
      <path d="M1.8 5.5h10.4M4.6 1.6v2M9.4 1.6v2" stroke="currentColor" strokeWidth="1" strokeLinecap="round" />
      <circle cx="4.6" cy="8.2" r="0.65" fill="currentColor" />
      <circle cx="7" cy="8.2" r="0.65" fill="currentColor" />
      <circle cx="9.4" cy="8.2" r="0.65" fill="currentColor" />
    </svg>
  )
}

export function IconTarget({ size = 16 }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <circle cx="8" cy="8" r="5.7" stroke="currentColor" strokeWidth="1" />
      <circle cx="8" cy="8" r="2.4" stroke="currentColor" strokeWidth="1" />
      <circle cx="8" cy="8" r="0.9" fill="currentColor" />
    </svg>
  )
}

export function BrandMark({ size = 22 }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="8" stroke="currentColor" strokeWidth="0.9" opacity="0.55" />
      <circle cx="12" cy="12" r="1.8" fill="currentColor" />
      <path d="M12 4v2.2M12 17.8V20M4 12h2.2M17.8 12H20" stroke="currentColor" strokeWidth="0.9" strokeLinecap="round" />
    </svg>
  )
}
