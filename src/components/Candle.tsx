import { useId } from 'react'

export type CandleState = 'idle' | 'burning' | 'paused' | 'done'

export function Candle({
  progress,
  state,
  dim = false,
}: {
  progress: number
  state: CandleState
  dim?: boolean
}) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '')
  const burn = Math.min(1, Math.max(0, progress))
  const topY = 82 + burn * 172
  const bodyHeight = Math.max(6, 282 - topY)
  const wickTop = topY - 11
  const flameVisible = state === 'burning' || state === 'paused'

  return (
    <div className={`candle is-${state}${dim ? ' is-dim' : ''}`}>
      <svg viewBox="0 0 200 330" role="img" aria-label={`Deadline candle, ${Math.round(burn * 100)} percent burned`}>
        <defs>
          <linearGradient id={`wax-${uid}`} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#2b2b2b" />
            <stop offset="0.16" stopColor="#bbbbbb" />
            <stop offset="0.42" stopColor="#efefef" />
            <stop offset="0.62" stopColor="#e5e5e5" />
            <stop offset="0.84" stopColor="#9b9b9b" />
            <stop offset="1" stopColor="#333333" />
          </linearGradient>
          <radialGradient id={`glow-${uid}`} cx="50%" cy="50%" r="50%">
            <stop offset="0" stopColor="#ffffff" stopOpacity="0.34" />
            <stop offset="0.45" stopColor="#ffffff" stopOpacity="0.1" />
            <stop offset="1" stopColor="#ffffff" stopOpacity="0" />
          </radialGradient>
          <linearGradient id={`flame-${uid}`} x1="0" y1="1" x2="0" y2="0">
            <stop offset="0" stopColor="#ffffff" />
            <stop offset="0.55" stopColor="#f1f1f1" />
            <stop offset="1" stopColor="#b7b7b7" />
          </linearGradient>
          <filter id={`soft-${uid}`} x="-100%" y="-100%" width="300%" height="300%">
            <feGaussianBlur stdDeviation="2.4" />
          </filter>
        </defs>

        <ellipse cx="100" cy="291" rx="58" ry="9" fill="rgba(255,255,255,0.045)" />
        <ellipse cx="100" cy="288" rx="44" ry="5.5" fill="none" stroke="rgba(255,255,255,0.09)" strokeWidth="0.8" />

        <rect
          x="68"
          y={topY}
          width="64"
          height={bodyHeight}
          rx="5"
          fill={`url(#wax-${uid})`}
        />
        <rect
          x="68"
          y={topY}
          width="64"
          height={bodyHeight}
          rx="5"
          fill="none"
          stroke="rgba(255,255,255,0.18)"
          strokeWidth="0.6"
        />

        <ellipse cx="100" cy={topY} rx="32" ry="5.4" fill="#ededed" opacity="0.92" />
        <ellipse cx="100" cy={topY} rx="21" ry="3.2" fill="#7c7c7c" opacity="0.55" />

        {burn > 0.16 && burn < 0.97 ? (
          <path
            d={`M71 ${topY + 3} c -4 7 -4 15 0 19 c 3 3 5 -3 4 -12`}
            fill="#e4e4e4"
            opacity="0.72"
          />
        ) : null}
        {burn > 0.38 && burn < 0.97 ? (
          <path
            d={`M129 ${topY + 4} c 5 6 5 13 1 17 c -3 3 -5 -2 -4 -10`}
            fill="#dadada"
            opacity="0.6"
          />
        ) : null}

        <path
          d={`M100 ${topY - 1} C 100 ${topY - 5} 100 ${topY - 8} 100 ${wickTop}`}
          stroke="#393939"
          strokeWidth="1.6"
          strokeLinecap="round"
        />

        {flameVisible ? (
          <g className={state === 'paused' ? 'flame is-holding' : 'flame'}>
            <ellipse
              cx="100"
              cy={topY - 30}
              rx="34"
              ry="39"
              fill={`url(#glow-${uid})`}
              className="flame-halo"
            />
            <path
              d={`M100 ${topY - 12} C 111 ${topY - 23} 110 ${topY - 39} 100 ${topY - 51} C 90 ${topY - 39} 89 ${topY - 23} 100 ${topY - 12} Z`}
              fill={`url(#flame-${uid})`}
              opacity="0.9"
              filter={`url(#soft-${uid})`}
            />
            <path
              d={`M100 ${topY - 13} C 108 ${topY - 23} 107 ${topY - 36} 100 ${topY - 45} C 93 ${topY - 36} 92 ${topY - 23} 100 ${topY - 13} Z`}
              fill={`url(#flame-${uid})`}
            />
            <path
              d={`M100 ${topY - 15} C 104 ${topY - 23} 104 ${topY - 31} 100 ${topY - 37} C 96 ${topY - 31} 96 ${topY - 23} 100 ${topY - 15} Z`}
              fill="#ffffff"
              opacity="0.9"
            />
          </g>
        ) : null}

        {state === 'done' ? (
          <g className="smoke" aria-hidden="true">
            <path
              d={`M100 ${topY - 8} C 94 ${topY - 26} 108 ${topY - 34} 101 ${topY - 54} C 96 ${topY - 68} 106 ${topY - 78} 103 ${topY - 88}`}
              fill="none"
              stroke="rgba(255,255,255,0.32)"
              strokeWidth="0.9"
              strokeLinecap="round"
            />
            <path
              d={`M100 ${topY - 7} C 106 ${topY - 21} 96 ${topY - 32} 102 ${topY - 48}`}
              fill="none"
              stroke="rgba(255,255,255,0.16)"
              strokeWidth="0.8"
              strokeLinecap="round"
            />
          </g>
        ) : null}
      </svg>
    </div>
  )
}
