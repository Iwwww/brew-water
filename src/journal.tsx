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
} from './ui'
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
import { axes, Rating, Radar, TasteChart, TastePreview, TasteTable } from './taste'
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
        label="Комментарий"
        placeholder="Что понравилось? Что изменить в следующий раз?"
        multi
      />
      <details className="tasting">
        <summary>Оценить вкус по 6 критериям</summary>
        <small>1 — едва заметно, 5 — ярко выражено. Повторное нажатие снимает оценку.</small>
        <Radar data={[o]} />
        {axes.map((k) => (
          <Rating key={k} k={k} o={o} />
        ))}
      </details>
      <details>
        <summary>Дата, урожай и заваривание</summary>
        <div className="grid">
          <Time obj={e} />
          <Field obj={o} k="Урожай" label="Урожай" text />
          {['Лист, г', 'Гайвань, мл', 'Нагрев, °C', 'Проливы, с'].map((k) => (
            <Field obj={o} k={k} label={k} key={k} text />
          ))}
        </div>
      </details>
      <details>
        <summary>Фактические измерения готовой воды</summary>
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
function edit(m = measurement(blank(), app.draft.source)) {
  open('Замер источника', <MeasureEditor m={structuredClone(m)} />)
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
function Graph({ rows, f }: { rows: Measurement[]; f: Raw }) {
  const sources = [...new Set(rows.map((x) => x.source))]
  const source = f.graphSource && sources.includes(f.graphSource) ? f.graphSource : sources[0]
  const k = f.metric || 'TDS',
    sorted = rows
      .filter((x) => x.source === source)
      .sort((a, b) => a.created.localeCompare(b.created)),
    points = sorted.map((x) => x.canonical[k])
  const max = Math.max(1, ...points.map((x) => x ?? 0))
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
      <div className="graph">
        {points.map((v, i) => (
          <div key={sorted[i].id}>
            {fmt(v)} {sorted[i].basis[k] === 'Принято за 0' && <small>· допущение</small>}
            <i aria-hidden="true" style={{ height: v == null ? 0 : 2 + (80 * v) / max }} />
            <small>{local(sorted[i].created)}</small>
          </div>
        ))}
      </div>
      <small>По времени от раннего к позднему. Прочерк — нет замера.</small>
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
  function remove(del: string[]) {
    if (!confirm('Удалить записей: ' + del.length + '?')) return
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
              Записать дегустацию с текущей водой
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
        {exp && <TasteTable entries={rows as Experiment[]} ids={ids} choose={choose} />}
        {!exp && !!rows.length && (
          <details>
            <summary>Динамика</summary>
            <Graph rows={rows as Measurement[]} f={f} />
          </details>
        )}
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
      {rows.map((x) => (
        <article key={x.id}>
          <div className="row">
            <Tick value={ids.includes(x.id)} set={() => choose(toggle(ids, x.id))}>
              {local(x.created)}
            </Tick>
            <button className="text" onClick={() => remove([x.id])}>
              Удалить
            </button>
          </div>
          {'result' in x ? (
            <Entry e={x} />
          ) : (
            <>
              <h3>{x.source}</h3>
              <p>
                {metrics
                  .filter((k) => x.canonical[k] != null)
                  .map(
                    (k) =>
                      (symbols[k] || k) +
                      ' ' +
                      fmt(x.canonical[k]) +
                      ' ' +
                      (units[k] ?? 'мг/л') +
                      (x.basis[k] === 'Принято за 0'
                        ? ' (допущение)'
                        : x.basis[k] === 'Расчёт'
                          ? ' (расчёт)'
                          : ''),
                  )
                  .join(' • ')}
              </p>
              <p>{x.raw.comment}</p>
              <footer>
                <button onClick={() => edit(x)}>Изменить</button>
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
              </footer>
            </>
          )}
        </article>
      ))}
    </>
  )
}
