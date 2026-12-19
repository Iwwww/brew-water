import { useState } from 'react'
import {
  app,
  save,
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
import { now, uid, type Measurement, type Experiment, type Calculation } from './state'
import { metrics, symbols, water, num, type Raw } from './domain'
import { WaterFields, Source, loadMeasure, measurement, measurementsOK, units, blank } from './water'
import { fromCalc, Bars } from './recipes'
import { BottleInfo } from './stocks'
import { Result } from './calculator'
import { report } from './report'
export const grades = ['Аромат', 'Сладость', 'Тело', 'Терпкость', 'Горечь', 'Послевкусие', 'Оценка']
function Note({ e }: { e: Experiment }) {
  useStore()
  const o = e.data
  return (
    <>
      <Time obj={e} />
      <div className="grid">
        {['Чай', 'Категория', 'Урожай'].map((k) => (
          <Field obj={o} k={k} label={k} key={k} text />
        ))}
        <Pick obj={o} k="Оценка" options={['', '1', '2', '3', '4', '5']} label="Оценка от 1 до 5" />
      </div>
      <Field obj={o} k="Комментарий" label="Комментарий" multi />
      <details>
        <summary>Дегустация и заваривание</summary>
        <div className="grid">
          {grades.slice(0, -1).map((k) => (
            <Pick key={k} obj={o} k={k} options={['', '1', '2', '3', '4', '5']} label={k} />
          ))}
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
        {e.draft.source} · {e.result.status} {e.bottles.some((x) => x.status === 'Демо') && ' · Демо'}
      </p>
      <Submit
        click={() => {
          if (!measurementsOK(e.post)) return
          e.postValues = water(e.post).v
          app.experiments = [e, ...app.experiments.filter((x) => x.id !== e.id)]
          save('Эксперимент сохранён')
        }}
      >
        Сохранить эксперимент
      </Submit>
    </>
  )
}
export function record(c: Calculation) {
  open(
    'Запись эксперимента',
    <Note
      e={structuredClone({ ...c, id: uid(), created: now(), data: {}, post: blank(), postValues: {} })}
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
          if (!measurementsOK(m.raw)) return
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
        if (values[k] != null) data[prefix + ' ' + k + ' ' + (units[k] ?? 'мг/л')] = String(values[k])
      })
    if ('result' in x) {
      fill('База', x.base)
      fill('Итог', x.result.final)
      fill('Вклад', x.result.added)
      fill('Факт', x.postValues)
      x.bottles.forEach((b, j) => (data['Доза ' + saltsName(b.i) + ' мл'] = String(x.result.actual[j])))
      Object.assign(data, x.data)
    } else {
      fill('База', x.canonical)
      data.Комментарий = x.raw.comment
    }
    return data
  })
  return (
    <>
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
                {j + 1}. {r[k] || '—'} {j > 0 && a != null && b != null ? ' (' + fmt(b - a) + ')' : ''}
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
  const k = f.metric || 'TDS',
    sorted = rows.slice().sort((a, b) => a.created.localeCompare(b.created)),
    points = sorted.map((x) => x.canonical[k])
  const max = Math.max(1, ...points.map((x) => x ?? 0))
  return (
    <>
      <Pick
        obj={f}
        k="metric"
        label="Динамика"
        options={metrics.map((m) => [m, m + ' ' + (units[m] ?? 'мг/л')])}
      />
      <div className="graph">
        {points.map((v, i) => (
          <div key={i} title={sorted[i].source + ' • ' + local(sorted[i].created)}>
            {fmt(v)}
            <i style={{ height: v == null ? 0 : 2 + (80 * v) / max }} />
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
      <h3>
        {e.data.Чай || 'Без названия'} {e.data.Оценка && '★ ' + e.data.Оценка}
      </h3>
      <p>
        {d.source} · {d.profile || 'Свой профиль'} · {d.volume} л · {e.result.status}
      </p>
      <p>{e.data.Комментарий}</p>
      <details>
        <summary>Снимок и фактические данные</summary>
        <small>
          Ядро {e.engine} · {e.id}
        </small>
        <p>
          {Object.entries(e.data)
            .filter(([, v]) => v)
            .map(([k, v]) => k + ' ' + v)
            .join(' · ')}
        </p>
        <p>
          Факт{' '}
          {metrics
            .filter((k) => e.postValues[k] != null)
            .map((k) => (symbols[k] || k) + ' ' + fmt(e.postValues[k]) + ' ' + (units[k] ?? 'мг/л'))
            .join(' · ')}{' '}
          {e.post.comment}
        </p>
        {e.bottles.map((b) => (
          <BottleInfo b={b} key={b.id} />
        ))}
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
                  Старый снимок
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
                  Сегодняшняя вода и бутылочки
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
                <button onClick={() => fromCalc(e, true)}>Получившийся состав</button>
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
  const [exp, set] = useState(true),
    [f] = useState<Raw>({}),
    [ids, choose] = useState<string[]>([])
  const list: (Experiment | Measurement)[] = exp ? [...app.experiments] : [...app.measurements]
  const rows = list.filter((x) => {
    const source = 'source' in x ? x.source : x.draft.source
    return (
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
      <div className="chips">
        {['Эксперименты', 'Источники воды'].map((name, i) => (
          <button
            className={exp === !i ? 'selected' : ''}
            key={i}
            onClick={() => {
              set(!i)
              choose([])
            }}
          >
            {name}
          </button>
        ))}
      </div>
      <article>
        <div className="grid">
          <Field obj={f} k="q" label="Поиск" placeholder="Чай, профиль, заметки" text />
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
        <footer>
          {exp ? (
            <button className="primary" onClick={() => go('calculator')}>
              К расчёту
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
                open('Сравнение', <Compare list={selected.length > 1 ? selected : rows.slice(0, 2)} />)
              }
            >
              Сравнить {selected.length > 1 ? selected.length : 'последние'}
            </button>
          )}
          {selected.length > 0 && (
            <button onClick={() => remove(selected.map((x) => x.id))}>Удалить выбранные</button>
          )}
        </footer>
        {!exp && !!rows.length && <Graph rows={rows as Measurement[]} f={f} />}
      </article>
      {!rows.length && (
        <article>
          Нет записей.{' '}
          {exp ? 'Сохраните эксперимент из калькулятора.' : 'Добавьте первый замер источника.'}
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
                  .map((k) => k + ' ' + fmt(x.canonical[k]) + ' ' + (units[k] ?? 'мг/л'))
                  .join(' • ')}
              </p>
              <p>{x.raw.comment}</p>
              <footer>
                <button onClick={() => edit(x)}>Изменить</button>
                <button onClick={() => edit({ ...x, id: uid(), created: now() })}>Дублировать</button>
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
