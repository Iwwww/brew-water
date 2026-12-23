import { useState, type CSSProperties } from 'react'
import { ChartRadar } from 'lucide-react'
import type { Raw } from './domain'
import type { Experiment } from './state'
import { local, open, update, toggle } from './ui'

export const axes = ['Аромат', 'Сладость', 'Тело', 'Терпкость', 'Горечь', 'Послевкусие']
import { Particles, effect } from './particles'
const series = ['#228268', '#c47721', '#8262bf', '#bc516d', '#3886ba', '#897333']
const hue = (j: number) => series[j % series.length]
export function Rating({ o, k, label = k }: { o: Raw; k: string; label?: string }) {
  const level = Number(o[k]) || 0
  const [, ink, light] = effect(k)
  return (
    <div
      className="rating"
      data-level={level}
      style={
        {
          '--score': level === 5 ? '#b91952' : ink,
          '--light': light,
        } as CSSProperties
      }
    >
      <b>{label}</b>
      <div className="scale" role="group" aria-label={label}>
        {[1, 2, 3, 4, 5].map((x) => (
          <button
            key={x}
            aria-label={label + ' ' + x}
            aria-pressed={x === level}
            className={x <= level ? 'rated' : ''}
            onClick={() => {
              o[k] = x === level ? '' : String(x)

              update()
            }}
          >
            {x}
          </button>
        ))}
        {level > 1 && level <= 5 && <Particles name={k} level={level} key={level} />}
      </div>
    </div>
  )
}
function point(i: number, value: number) {
  const angle = (i * Math.PI) / 3
  return [190 + Math.sin(angle) * value * 17, 115 - Math.cos(angle) * value * 17]
}
const ring = (v: number) => axes.map((_, i) => point(i, v).join(',')).join(' ')
function score(d: Raw, k: string) {
  return /^[1-5]$/.test(d[k]) ? Number(d[k]) : null
}
export function hasTaste(d: Raw) {
  return axes.some((k) => score(d, k) != null)
}
export function Radar({
  data,
  mini = false,
  hidden = [],
}: {
  data: Raw[]
  mini?: boolean
  hidden?: number[]
}) {
  const [axis, setAxis] = useState(-1)
  const single = data.length === 1
  return (
    <svg
      className={mini ? 'miniRadar' : 'radar'}
      viewBox={mini ? '97 22 186 186' : single ? '0 0 380 230' : '0 -16 380 262'}
      role="img"
      aria-label={
        data
          .filter((_, j) => !hidden.includes(j))
          .map((d) => axes.map((k) => k + ' ' + (score(d, k) ?? 'нет оценки')).join(', '))
          .join('. ') || 'Нет видимых оценок'
      }
      onMouseLeave={() => setAxis(-1)}
    >
      {[5, 4, 3, 2, 1].map((n) => (
        <polygon
          key={n}
          points={ring(n)}
          fill={n % 2 ? 'var(--pale)' : 'var(--paper)'}
          stroke="var(--border)"
          strokeWidth="1"
        />
      ))}
      {axes.map((k, i) => {
        const [x, y] = point(i, 5)
        return (
          <line
            key={k}
            x1={190}
            y1={115}
            x2={x}
            y2={y}
            stroke={i === axis ? 'var(--brass)' : 'var(--border)'}
          />
        )
      })}
      {data.map((d, j) => {
        if (hidden.includes(j)) return null
        const values = axes.map((k) => score(d, k)),
          complete = values.every((v) => v != null)
        const pts = values.map((v, i) => (v ? point(i, v) : null))
        return (
          <g
            key={j}
            stroke={hue(j)}
            fill={hue(j)}
            strokeWidth={mini ? 5 : 2.4}
            strokeLinejoin="round"
          >
            {complete && (
              <polygon
                points={pts.map((p) => p!.join(',')).join(' ')}
                fillOpacity={single ? 0.19 : 0.085}
                strokeDasharray={j % 2 ? '6 3' : undefined}
              />
            )}
            {pts.map((p, i) => {
              if (!p) return null
              const next = pts[(i + 1) % 6]
              return (
                <g key={i}>
                  {!complete && <line x1={190} y1={115} x2={p[0]} y2={p[1]} opacity=".55" />}
                  {!complete && next && <line x1={p[0]} y1={p[1]} x2={next[0]} y2={next[1]} />}
                  <circle
                    cx={p[0]}
                    cy={p[1]}
                    r={mini ? 8 : axis === i ? 6 : 4.3}
                    stroke="var(--paper)"
                    strokeWidth={mini ? 1 : 1.6}
                  >
                    <title>
                      {axes[i]} · {values[i]}/5
                    </title>
                  </circle>
                </g>
              )
            })}
          </g>
        )
      })}
      {!mini &&
        axes.map((k, i) => {
          const [x, y] = point(i, 5.75)
          const anchor = i === 0 || i === 3 ? 'middle' : i < 3 ? 'start' : 'end'
          return (
            <g key={k} onMouseEnter={() => setAxis(i)} onClick={() => setAxis(i === axis ? -1 : i)}>
              <text
                x={x}
                y={y + 4 - (!single && i === 0 ? 16 : 0)}
                textAnchor={anchor}
                fontSize={14}
                fontWeight="600"
                fill="var(--ink)"
              >
                {k}
                {single && <tspan fill="var(--accent)"> {score(data[0], k) ?? '–'}</tspan>}
              </text>
              {!single && data.length - hidden.length <= 6 && (
                <text
                  x={x}
                  y={y + (i === 0 ? 4 : 20)}
                  textAnchor={anchor}
                  fontSize="13"
                  fontWeight="bold"
                >
                  {data.map(
                    (d, j) =>
                      !hidden.includes(j) && (
                        <tspan key={j} fill={hue(j)}>
                          {score(d, k) ?? '–'}{' '}
                        </tspan>
                      ),
                  )}
                </text>
              )}
            </g>
          )
        })}
    </svg>
  )
}
export function TasteChart({ entries }: { entries: Experiment[] }) {
  const [hidden, setHidden] = useState<number[]>([])
  if (!entries.some((e) => hasTaste(e.data))) return null
  return (
    <div className="profileChart">
      <Radar data={entries.map((e) => e.data)} hidden={hidden} />
      {entries.length > 1 && (
        <div className="legend">
          {entries.map((e, j) => (
            <button
              key={e.id}
              aria-pressed={!hidden.includes(j)}
              onClick={() => setHidden(toggle(hidden, j))}
            >
              <i style={{ background: hue(j) }} />
              {j + 1}. {e.data.Чай || local(e.created)}
              {!hasTaste(e.data) && ' · без оценок'}
            </button>
          ))}
        </div>
      )}
      <small>
        От 1 до 5 · Прочерк — нет оценки.
        {entries.length > 1 && ' Нажмите на название, чтобы скрыть или вернуть профиль.'}
      </small>
    </div>
  )
}
export function TastePreview({ e }: { e: Experiment }) {
  const [above, setAbove] = useState(false)
  if (!hasTaste(e.data)) return null
  return (
    <div
      className="tastePreview"
      onMouseEnter={(ev) =>
        setAbove(ev.currentTarget.getBoundingClientRect().bottom > window.innerHeight - 275)
      }
    >
      <button
        aria-label={'Вкус · ' + (e.data.Чай || local(e.created))}
        onClick={() =>
          open(
            e.data.Чай || 'Профиль вкуса',
            <>
              <TasteChart entries={[e]} />
              <p className="note">{e.data.Комментарий}</p>
            </>,
          )
        }
      >
        <Radar data={[e.data]} mini />
        Вкус
      </button>
      <div className={'peek ' + (above ? 'above' : '')} aria-hidden="true">
        <Radar data={[e.data]} />
      </div>
    </div>
  )
}
export function TasteTable({
  entries,
  ids,
  choose,
}: {
  entries: Experiment[]
  ids: string[]
  choose: (ids: string[]) => void
}) {
  const selected = entries.filter((e) => ids.includes(e.id))
  if (!entries.some((e) => hasTaste(e.data))) return null
  return (
    <details className="tasteTable">
      <summary>
        <ChartRadar />
        Таблица вкусов
      </summary>
      <small>
        Нажмите «Вкус», чтобы открыть диаграмму. Для сравнения отметьте несколько строк.
      </small>
      <table>
        <thead>
          <tr>
            <th>Напиток</th>
            <th>Вода</th>
            <th>Оценка ★</th>
            <th>Профиль</th>
          </tr>
        </thead>
        <tbody>
          {entries.map((e) => (
            <tr key={e.id}>
              <td>
                <label className="tick">
                  <input
                    type="checkbox"
                    checked={ids.includes(e.id)}
                    onChange={() => choose(toggle(ids, e.id))}
                  />
                  <span>
                    {e.data.Чай || 'Без названия'}
                    <small>{local(e.created)}</small>
                  </span>
                </label>
              </td>
              <td>{e.data['Вкус воды'] || '—'}</td>
              <td>{e.data.Оценка || '—'}</td>
              <td>{hasTaste(e.data) ? <TastePreview e={e} /> : '—'}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {selected.length > 1 && selected.some((e) => hasTaste(e.data)) && (
        <button
          className="primary full"
          onClick={() => open('Сравнение вкусов', <TasteChart entries={selected} />)}
        >
          Сравнить вкусы ({selected.length})
        </button>
      )}
    </details>
  )
}
