// Деления шприца соответствуют выбранной цене деления (DESIGN.md §3.8)
export function Syringe({ fraction, color, cap, step }: { fraction: number; color: string; cap: number; step: number }) {
  const n = Math.max(2, Math.min(40, Math.round(cap / step))) // shortcut: при cap/step > 40 деления клампятся — уменьшать шаг кратно
  return (
    <svg className="syringe" viewBox="0 0 128 25" aria-hidden="true">
      <g stroke="currentColor" strokeWidth="1.25" fill="none" strokeLinecap="round">
        <path d="M1 12h16m-6-2h6v4h-6zM17 5h84v14H17zM101 2v20m1-12h20v4h-20m21-10v16" />
        <rect x="18" y="6" width={82 * fraction} height="12" fill={color} fillOpacity=".63" stroke="none" />
        {Array.from({ length: n }, (_, i) => (
          <path key={i} d={'M' + (18 + (82 * i) / n) + ' 5v' + (i % 5 ? 4 : 8)} />
        ))}
        <path d={'M' + (18 + 82 * fraction) + ' 4v16'} strokeWidth="1.6" stroke={color} />
      </g>
    </svg>
  )
}
