// Настоящий семисегментный индикатор (references/14,15): светящиеся сегменты поверх
// призрачных несожжённых — как на живом табло
const SHAPE = [
  'M18 6L82 6L72 16H28Z', // a
  'M86 18L76 10H72V86L82 94L86 86Z', // b
  'M86 114L82 106H72V182L82 190L86 182Z', // c
  'M18 194L28 184H72L82 194Z', // d
  'M14 114L18 106H28V182L18 190H14Z', // e
  'M14 18L18 10H28V86L18 94H14Z', // f
  'M18 100L28 92H72L82 100L72 108H28Z', // g
]
const DIGIT: Record<string, number[]> = {
  '0': [0, 1, 2, 3, 4, 5], '1': [1, 2], '2': [0, 1, 4, 3, 6], '3': [0, 1, 6, 2, 3],
  '4': [5, 6, 1, 2], '5': [0, 5, 6, 2, 3], '6': [0, 5, 6, 2, 3, 4], '7': [0, 1, 2],
  '8': [0, 1, 2, 3, 4, 5, 6], '9': [0, 1, 2, 3, 5, 6], '-': [6],
}
export function SegmentDisplay({ value }: { value: string }) {
  // Окно в 4 разряда, как у живого модуля:leading blank cells stay ghost-only,
  // so the digit size no longer depends on how many digits the value has
  const chars = [...value.trim().padStart(4, ' ')].slice(0, 9)
  const W = chars.reduce((w, c) => w + ('.,'.includes(c) ? 46 : 122), 0) || 122
  let x = 0
  return (
    <svg className="seg" viewBox={'0 0 ' + W + ' 200'} preserveAspectRatio="xMaxYMid" aria-hidden="true">
      {chars.map((c, i) => {
        const wide = !('.,'.includes(c))
        const pos = x
        x += wide ? 122 : 46
        if (!wide)
          return <circle key={i} cx={pos + 18} cy={190} r="10" fill="currentColor" />
        const lit = DIGIT[c] ?? []
        return (
          <g key={i} transform={'translate(' + pos + ' 0)'}>
            {SHAPE.map((d, s) => (
              <path key={s} d={d} className={lit.includes(s) ? 'lit' : 'ghost'} />
            ))}
          </g>
        )
      })}
    </svg>
  )
}
