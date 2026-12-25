import { useState } from 'react'
import {
  app,
  save,
  say,
  open,
  go,
  update,
  fmt,
  local,
  toggle,
  Tick,
  Field,
  Select,
  Pick,
  Submit,
  useStore,
  Time,
 ask } from './ui'
import { now, uid, calculate, type Measurement, type Experiment, type Calculation } from './state'
import { metrics, symbols, water, num, type Raw } from './domain'
import {
  WaterFields,
  Source,
  loadMeasure,
  measurement,
  measurementsOK,
  units,
  blank,
} from './water'
import { fromCalc, Bars } from './recipes'
import { BottleInfo } from './stocks'
import { Result } from './calculator'
import { report } from './report'
import { axes, Rating, Radar, TasteChart, TastePreview } from './taste'
const categories = [
  'Зелёный',
  'Белый',
  'Жёлтый',
  'Светлый улун',
  'Тёмный улун',
  'Красный',
  'Хэйча',
  'Шэн пуэр',
  'Шу пуэр',
  'Другой',
]
function Note({ e }: { e: Experiment }) {
  useStore()
  const o = e.data
  return (
    <>
      <div className="grid">
        <Field obj={o} k="Чай" label="Напиток" placeholder="Например, Бай Му Дань" text />
        <Pick
          obj={o}
          k="Категория"
          label="Вид чая (если применимо)"
          options={[
            ['', 'Не указан'],
            ...new Set([...categories, ...(o.Категория ? [o.Категория] : [])]),
          ]}
        />
      </div>
      <Rating o={o} k="Оценка" label="Общая оценка напитка" />
      <Rating o={o} k="Вкус воды" />
      <Field
        obj={o}
        k="Комментарий"
        label="Наблюдения"
        cls="notes"
        placeholder="Что понравилось? Что изменить в следующий раз?"
        multi
      />
      <details className="tasting" open>
        <summary>Профиль вкуса</summary>
        <small>1 — едва заметно, 5 — ярко выражено. Повторное нажатие снимает оценку.</small>
        <Radar data={[o]} />
        {axes.map((k) => (
          <Rating key={k} k={k} o={o} />
        ))}
      </details>
      <details>
        <summary>Параметры заваривания</summary>
        <div className="grid">
          <Time obj={e} />
          <Field obj={o} k="Урожай" label="Урожай" text />
          {['Лист, г', 'Гайвань, мл', 'Нагрев, °C', 'Проливы, с'].map((k) => (
            <Field obj={o} k={k} label={k} key={k} text />
          ))}
        </div>
      </details>
      <details>
        <summary>Измерения приготовленной воды</summary>
        <Pick obj={o} k="Этап" label="Этап" options={['', 'До нагрева', 'После нагрева']} />
        <Field obj={o} k="Время" type="datetime-local" label="Время измерения" />
        <WaterFields o={e.post} />
      </details>
      <p>
        {e.draft.source} · {e.result.status}{' '}
        {e.bottles.some((x) => x.status === 'Демо') && ' · Демо'}
      </p>
      <Submit
        click={() => {
          if (!measurementsOK(e.post)) return
          e.postValues = water(e.post).v
          app.experiments = [e, ...app.experiments.filter((x) => x.id !== e.id)]
          save('Запись сохранена')
        }}
      >
        Сохранить в журнал
      </Submit>
    </>
  )
}
export function record(c: Calculation) {
  open(
    'Дегустация',
    <Note
      e={structuredClone({
        ...c,
        id: uid(),
        created: now(),
        data: {},
        post: blank(),
        postValues: {},
      })}
    />,
  )
}
function MeasureEditor({ m }: { m: Measurement }) {
  useStore()
  return (
    <>
      <Source source={m.source} set={(x) => (m.source = x)} />
      <Time obj={m} />
      <WaterFields o={m.raw} />
      <Submit
        click={() => {
          if (!measurementsOK(m.raw, true)) return
          const previous = app.measurements.find((x) => x.id === m.id)
          const entry = measurement(m.raw, m.source, m.id, m.created)
          app.measurements = [entry, ...app.measurements.filter((x) => x.id !== m.id)]
          if (
            m.source === app.draft.source &&
            (!app.draft.raw.when || previous?.created === app.draft.raw.when) &&
            (!Object.keys(app.draft.raw).some((k) => !k.endsWith('Unit') && app.draft.raw[k]) ||
              (!!previous && app.draft.raw.when === previous.created))
          )
            loadMeasure(m.source)
          save('Измерение сохранено')
        }}
      >
        Сохранить измерение
      </Submit>
    </>
  )
}
function edit(m = measurement(blank(), app.draft.source), title = 'Новый замер источника') {
  open(title, <MeasureEditor m={structuredClone(m)} />)
}
function Compare({ list }: { list: (Experiment | Measurement)[] }) {
  const rows = list.map((x) => {
    const data: Raw = {}
    const fill = (prefix: string, values: Record<string, number | null>) =>
      metrics.forEach((k) => {
        if (values[k] != null)
          data[prefix + ' ' + k + ' ' + (units[k] ?? 'мг/л')] = String(values[k])
      })
    if ('result' in x) {
      fill('База', x.base)
      fill('Итог', x.result.final)
      fill('Вклад', x.result.added)
      fill('Факт', x.postValues)
      x.bottles.forEach(
        (b, j) => (data['Доза ' + saltsName(b.i) + ' мл'] = String(x.result.actual[j])),
      )
      Object.assign(data, x.data)
    } else {
      fill('База', x.canonical)
      data.Комментарий = x.raw.comment
    }
    return data
  })
  return (
    <>
      <TasteChart entries={list.filter((x): x is Experiment => 'result' in x)} />
      {list.map((x) => (
        <div key={x.id}>
          <b>{local(x.created)}</b>
          <Bars data={'result' in x ? x.result.final : x.canonical} />
        </div>
      ))}
      <p>мг/л · KH по CaCO₃. В скобках разница с первой записью.</p>
      {[...new Set(rows.flatMap((r) => Object.keys(r)))].map((k) => (
        <div key={k} className="compare">
          <b>{k}</b>
          {rows.map((r, j) => {
            const a = num(rows[0][k]),
              b = num(r[k])
            return (
              <span key={j}>
                {j + 1}. {r[k] || '—'}{' '}
                {j > 0 && a != null && b != null ? ' (' + fmt(b - a) + ')' : ''}
              </span>
            )
          })}
        </div>
      ))}
    </>
  )
}
import { salts } from './domain'
const saltsName = (i: number) => salts[i].label
// Точки замеров на миллиметровой сетке; пропуск значения — разрыв, а не интерполяция (§6.1)
function Trend({ rows, f }: { rows: Measurement[]; f: Raw }) {
  const sources = [...new Set(rows.map((x) => x.source))]
  const source = f.graphSource && sources.includes(f.graphSource) ? f.graphSource : sources[0]
  const k = f.metric || 'TDS'
  const pts = rows
    .filter((x) => x.source === source)
    .sort((a, b) => a.created.localeCompare(b.created))
    .map((m) => ({ t: Date.parse(m.created), v: m.canonical[k], m }))
  const known = pts.filter((p) => p.v != null)
  // Верхняя граница — круглое число с запасом: точка максимума не лезет за рамку (§6.1)
  const rawMax = Math.max(1, ...known.map((p) => p.v!)),
    rawMin = Math.min(0, ...known.map((p) => p.v!)),
    tick = [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000].find((s) => s >= (rawMax * 1.12) / 7) ?? 1,
    max = Math.ceil((rawMax * 1.12) / tick) * tick,
    min = rawMin > 0 ? Math.max(0, rawMin - (rawMax - rawMin) * 0.15) : rawMin
  const W = 660, H = 212, L = 48, R = 12, TP = 16, B = 30
  const t0 = known.length ? known[0].t : 0,
    t1 = known.length ? known[known.length - 1].t : 1
  const X = (t: number) => (t1 === t0 ? L + (W - L - R) / 2 : L + 5 + ((W - L - R - 10) * (t - t0)) / (t1 - t0))
  const Y = (v: number) => TP + (H - TP - B) * (1 - (v - min) / (max - min || 1))
  const runs: string[] = []
  let run: string[] = []
  for (const p of pts) {
    if (p.v == null) {
      if (run.length > 1) runs.push(run.join(' '))
      run = []
      continue
    }
    run.push(X(p.t) + ',' + Y(p.v))
  }
  if (run.length > 1) runs.push(run.join(' '))
  const last = known[known.length - 1]
  return (
    <>
      <div className="grid">
        <Select
          label="Источник на графике"
          value={source}
          options={sources}
          set={(v) => (f.graphSource = v)}
        />
        <Pick
          obj={f}
          k="metric"
          label="Показатель"
          options={metrics.map((m) => [m, m + ' ' + (units[m] ?? 'мг/л')])}
        />
      </div>
      <div className="latest">
        <div>
          <small>Последний замер{last ? ' · ' + local(last.m.created) : ''}</small>
          <b className="lcd flat">{last ? fmt(last.v) + ' ' + (units[k] ?? 'мг/л') : '—'}</b>
        </div>
        <small>{pts.length} измерений · разрыв линии означает отсутствие значения</small>
      </div>
      <svg
        className="chart"
        viewBox={'0 0 ' + W + ' ' + H}
        role="img"
        aria-label={known.map((p) => local(p.m.created) + ' ' + fmt(p.v)).join(', ') || 'Нет значений'}
      >
        <defs>
          <pattern id="mm" width="10" height="10" patternUnits="userSpaceOnUse">
            <path d="M10 0H0v10" fill="none" className="grid-line" />
          </pattern>
        </defs>
        <rect x={L} y={TP} width={W - L - R} height={H - TP - B} fill="var(--paper)" stroke="var(--rule)" />
        <rect x={L} y={TP} width={W - L - R} height={H - TP - B} fill="url(#mm)" stroke="none" />
        {known.length ? (
          <>
            <text x={W - R} y={11} textAnchor="end">{units[k] ?? 'мг/л'}</text>
            {[0, 0.5, 1].map((r) => {
              const v = min + (max - min) * r
              return (
                <g key={r}>
                  <line x1={L} x2={W - R} y1={Y(v)} y2={Y(v)} className="axis" />
                  <text x={L - 7} y={Y(v) + 3} textAnchor="end">
                    {fmt(v, 1)}
                  </text>
                </g>
              )
            })}
          </>
        ) : (
          <text x={(L + W - R) / 2} y={(TP + H - B) / 2} textAnchor="middle">нет значений по показателю</text>
        )}
        {runs.map((s, i) => (
          <polyline key={i} points={s} className="series" />
        ))}
        {known.map((p) => (
          <circle key={p.m.id} cx={X(p.t)} cy={Y(p.v!)} r="4.2" className="point" tabIndex={0}>
            <title>
              {local(p.m.created)} · {fmt(p.v)} {units[k] ?? 'мг/л'}
              {p.m.basis[k] === 'Принято за 0'
                ? ' · принято за ноль'
                : p.m.basis[k] === 'Расчёт'
                  ? ' · расчёт'
                  : ''}
            </title>
          </circle>
        ))}
        {pts
          .filter((p) => p.v == null)
          .map((p) => (
            <circle key={'x' + p.m.id} cx={X(p.t)} cy={H - B + 12} r="2.6" className="miss">
              <title>{local(p.m.created)} · нет значения</title>
            </circle>
          ))}
        {!!pts.length && (
          <>
            <text x={L} y={H - 8}>
              {local(pts[0].m.created)}
            </text>
            <text x={W - R} y={H - 8} textAnchor="end">
              {local(pts[pts.length - 1].m.created)}
            </text>
          </>
        )}
      </svg>
    </>
  )
}

function Entry({ e }: { e: Experiment }) {
  const d = e.draft
  return (
    <>
      <div className="row">
        <h3>
          {e.data.Чай || 'Без названия'} {e.data.Оценка && '★ ' + e.data.Оценка}
        </h3>
        <TastePreview e={e} />
      </div>
      <p>
        {d.source} · {d.profile || 'Свой профиль'} · {d.volume} л · {e.result.status}
        {e.bottles.some((b) => b.status === 'Демо') && (
          <>
            {' '}
            · <span className="tag">Демо</span>
          </>
        )}
      </p>
      {e.data.Категория && <span className="tag">{e.data.Категория}</span>}
      <p className="note">{e.data.Комментарий}</p>
      <div className="flavours">
        {['Вкус воды', ...axes]
          .filter((k) => e.data[k])
          .map((k) => (
            <span key={k}>
              {k} <b>{e.data[k]}/5</b>
            </span>
          ))}
      </div>
      <details>
        <summary>Снимок и фактические данные</summary>
        <h4>Фактические данные готовой воды</h4>
        <p>
          {e.data.Этап && e.data.Этап + ' · '}
          {metrics
            .filter((k) => e.postValues[k] != null)
            .map((k) => (symbols[k] || k) + ' ' + fmt(e.postValues[k]) + ' ' + (units[k] ?? 'мг/л'))
            .join(' · ') || 'Нет замеров'}{' '}
          {e.post.comment}
        </p>
        <details>
          <summary>Параметры заваривания и растворы</summary>
          <p>
            {['Урожай', 'Лист, г', 'Гайвань, мл', 'Нагрев, °C', 'Проливы, с', 'Время']
              .filter((k) => e.data[k])
              .map((k) => k + ': ' + e.data[k])
              .join(' · ')}
          </p>
          {e.bottles.map((b) => (
            <BottleInfo b={b} key={b.id} />
          ))}
        </details>
        <h4>Расчёт на момент записи</h4>
        <Result c={e} history />
      </details>
      <footer>
        <button onClick={() => open('Редактировать запись', <Note e={structuredClone(e)} />)}>
          Изменить
        </button>
        <button
          onClick={() =>
            open(
              'Повторить расчёт',
              <footer>
                <button
                  onClick={() =>
                    open(
                      'Старый снимок',
                      <>
                        <Result c={e} history />
                        <button onClick={() => record(e)}>Записать повтор</button>
                      </>,
                    )
                  }
                >
                  Посмотреть сохранённый расчёт
                </button>
                <button
                  onClick={() => {
                    const a = app.draft
                    app.draft = structuredClone({
                      ...d,
                      raw: a.raw,
                      source: a.source,
                      choices: a.choices,
                      disabled: a.disabled,
                    })
                    update()
                    go('calculator')
                  }}
                >
                  Пересчитать с текущей водой и растворами
                </button>
              </footer>,
            )
          }
        >
          Повторить
        </button>
        <button
          onClick={() =>
            open(
              'Сохранить профиль',
              <footer>
                <button onClick={() => fromCalc(e)}>Цели</button>
                <button onClick={() => fromCalc(e, true)}>Расчётный состав</button>
              </footer>,
            )
          }
        >
          Сохранить профиль
        </button>
      </footer>
    </>
  )
}
export function Journal() {
  const exp = location.hash !== '#/journal/water'
  const [f] = useState<Raw>({}),
    [ids, choose] = useState<string[]>([])
  const list: (Experiment | Measurement)[] = exp ? [...app.experiments] : [...app.measurements]
  const rows = list.filter((x) => {
    const source = 'source' in x ? x.source : x.draft.source
    return (
      (!exp || !f.category || ('data' in x && x.data.Категория === f.category)) &&
      (!f.source || source === f.source) &&
      (!f.date ||
        local(x.created).slice(0, 8) ===
          local(new Date(f.date + 'T12:00').toISOString()).slice(0, 8)) &&
      (!f.q ||
        JSON.stringify('data' in x ? [source, x.data, x.draft.profile] : [source, x.raw])
          .toLowerCase()
          .includes(f.q.toLowerCase()))
    )
  })
  rows.sort((a, b) =>
    f.order === 'По оценке' && 'data' in a && 'data' in b
      ? Number(b.data.Оценка || 0) - Number(a.data.Оценка || 0)
      : b.created.localeCompare(a.created),
  )
  const selected = rows.filter((x) => ids.includes(x.id))
  async function remove(del: string[]) {
    if (!(await ask('Удаление', del.length === 1 ? 'Удалить запись?' : 'Удалить записи: ' + del.length + '?', 'Удалить'))) return
    if (exp) app.experiments = app.experiments.filter((e) => !del.includes(e.id))
    else app.measurements = app.measurements.filter((e) => !del.includes(e.id))
    choose([])
    save()
  }
  return (
    <>
      <div className="settings-tabs journal-tabs" role="navigation" aria-label="Разделы журнала">
        <a href="#/journal" aria-current={exp ? 'page' : undefined}>
          Мои дегустации
        </a>
        <a href="#/journal/water" aria-current={!exp ? 'page' : undefined}>
          Замеры воды
        </a>
      </div>
      <article>
        <div className="grid">
          <Field
            obj={f}
            k="q"
            label="Поиск"
            placeholder={exp ? 'Напиток, профиль или заметка' : 'Источник или заметка'}
            text
          />
          {exp && (
            <Pick
              obj={f}
              k="category"
              label="Вид чая"
              options={[
                ['', 'Все виды'],
                ...new Set([
                  ...categories,
                  ...app.experiments.map((x) => x.data.Категория).filter(Boolean),
                ]),
              ]}
            />
          )}
        </div>
        <details>
          <summary>Источник, дата и сортировка</summary>
          <div className="grid">
            <Select
              value={f.source || ''}
              options={[['', 'Все'], ...app.sources]}
              label="Источник"
              set={(v) => (f.source = v)}
            />
            <Field obj={f} k="date" label="Дата" type="date" />
            {exp && (
              <Pick obj={f} k="order" options={[['', 'По дате'], 'По оценке']} label="Сортировка" />
            )}
          </div>
        </details>
        <footer>
          {exp ? (
            <button
              className="primary"
              onClick={() => {
                try {
                  record(calculate(app))
                } catch {
                  say('Сначала проверьте параметры воды в калькуляторе')
                }
              }}
            >
              Новая дегустация
            </button>
          ) : (
            <button className="primary" onClick={() => edit()}>
              Добавить замер
            </button>
          )}
          <button
            onClick={() =>
              report(
                {
                  ...app,
                  experiments: exp ? (rows as Experiment[]) : [],
                  measurements: exp ? [] : (rows as Measurement[]),
                },
                true,
              )
            }
          >
            Excel по фильтру
          </button>
          {(selected.length > 1 || (!exp && rows.length > 1)) && (
            <button
              onClick={() =>
                open(
                  'Сравнение',
                  <Compare list={selected.length > 1 ? selected : rows.slice(0, 2)} />,
                )
              }
            >
              Сравнить {selected.length > 1 ? selected.length : 'последние'}
            </button>
          )}
          {selected.length > 0 && (
            <button onClick={() => remove(selected.map((x) => x.id))}>Удалить выбранные</button>
          )}
        </footer>
        {!exp && !!rows.length && <Trend rows={rows as Measurement[]} f={f} />}
      </article>
      {!rows.length && (
        <article>
          Нет записей.{' '}
          {f.q || f.date || f.source || f.category
            ? 'Измените фильтры, чтобы увидеть записи.'
            : exp
              ? 'Добавьте первую дегустацию.'
              : 'Добавьте первый замер источника.'}
        </article>
      )}
            {exp
        ? rows.map((x) => (
            <article className="sheet" key={x.id}>
              <div className="row">
                <Tick value={ids.includes(x.id)} set={() => choose(toggle(ids, x.id))}>
                  {local(x.created)}
                </Tick>
                <button className="text" onClick={() => remove([x.id])}>
                  Удалить
                </button>
              </div>
              <Entry e={x as Experiment} />
            </article>
          ))
        : (
            <>
              <div className="table-wrap">
              <table className="catalog">
                <caption className="sr-only">История измерений источников</caption>
                <thead>
                  <tr>
                    <th>Отметить</th>
                    <th>Дата</th>
                    <th>Источник</th>
                    <th>TDS, ppm</th>
                    <th>GH, CaCO₃</th>
                    <th>KH, CaCO₃</th>
                    <th data-hide>pH</th>
                    <th>Действия</th>
                  </tr>
                </thead>
                <tbody>
                  {(rows as Measurement[]).map((x) => (
                    <tr key={x.id}>
                      <th scope="row">
                        <Tick value={ids.includes(x.id)} set={() => choose(toggle(ids, x.id))}>
                          <span className="sr-only">Замер {local(x.created)}</span>
                        </Tick>
                      </th>
                      <td className="num">{local(x.created)}</td>
                      <td>{x.source}</td>
                      {['TDS', 'GH', 'KH', 'pH'].map((k) => (
                        <td className="num" key={k} data-hide={k === 'pH' || undefined}>
                          {/* §6.2: pH всегда с одним знаком после запятой, «8,0» */}
                          {k === 'pH' ? fmt(x.canonical[k], 1, 1) : fmt(x.canonical[k])}
                          {x.basis[k] === 'Принято за 0' ? <sup>*</sup> : x.basis[k] === 'Расчёт' ? <sup>†</sup> : ''}
                        </td>
                      ))}
                      <td className="row-actions">
                        <button onClick={() => edit(x, 'Замер источника')}>Изменить</button>
                        <button onClick={() => edit({ ...x, id: uid(), created: now() })}>
                          Дублировать
                        </button>
                        <button
                          onClick={() => {
                            loadMeasure(x.source, x)
                            go('calculator')
                          }}
                        >
                          В калькулятор
                        </button>
                        <button className="text" onClick={() => remove([x.id])}>
                          Удалить
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              </div>
              {rows.some((x) => Object.values(x.basis).some((b) => b === 'Принято за 0' || b === 'Расчёт')) && (
                <p className="muted">
                  * — принято за ноль, это допущение для расчёта, а не измерение. † — значение
                  рассчитано из других показателей.
                </p>
              )}
            </>
          )}
    </>
  )
}
