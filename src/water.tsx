import { Droplets, Eraser, History, Plus, Save } from 'lucide-react'
import { app, save, update, say, fmt, local, open, close, Field, Pick, Select, Tick } from './ui'
import { water, keys, maxMetric, symbols, deg, type Raw } from './domain'
import { now, uid, type Measurement } from './state'
export const units: Raw = {
  TDS: 'ppm',
  EC: 'мкСм/см',
  pH: '',
  GH: 'мг/л CaCO₃',
  KH: 'мг/л CaCO₃',
  '°C': '',
  'Коэффициент TDS': '',
}
export function blank() {
  const u = app.settings.unit
  return { GHUnit: u, KHUnit: u }
}
export function latest(source: string) {
  return app.measurements
    .filter((m) => m.source === source)
    .sort((a, b) => b.created.localeCompare(a.created))[0]
}
export function loadMeasure(source: string, m = latest(source)) {
  app.draft.source = source
  app.draft.raw = m ? { ...m.raw, when: m.created } : blank()
  update()
}
export function Source({
  source,
  set,
  label = 'Источник',
}: {
  source: string
  set: (x: string) => void
  label?: string
}) {
  return (
    <div className="row source">
      <Select label={label} value={source} set={set} options={app.sources} />
      <button
        aria-label="Новый источник"
        title="Новый источник"
        onClick={() => {
          const name = prompt('Название источника')?.trim()
          if (name) {
            if (!app.sources.includes(name)) app.sources.push(name)
            set(name)
            update()
          }
        }}
      >
        <Plus />
      </button>
    </div>
  )
}
export function measurement(
  raw: Raw,
  source: string,
  id: string = uid(),
  created = now(),
): Measurement {
  const { v, basis } = water(raw)
  return { raw: { ...raw }, id, created, source, canonical: v, basis }
}
export function measurementsOK(raw: Raw, required = false) {
  const w = water(raw)
  if (w.errors.length) {
    say(w.errors.join(' • '))
    return false
  }
  if (required && !Object.values(w.v).some((value) => value != null)) {
    say('Введите хотя бы один показатель, чтобы сохранить замер')
    return false
  }
  return true
}
export function WaterFields({ o, compact = false }: { o: Raw; compact?: boolean }) {
  const w = water(o)
  const field = (k: string) => (
    <Field
      key={k}
      obj={o}
      k={k}
      label={symbols[k] ?? k}
      max={maxMetric(k)}
      unit={o[k + 'Unit'] === '°d' ? '°d' + k : (units[k] ?? 'мг/л')}
      change={() => {
        delete o['zero' + k]
        if ((k === 'Mg' || k === 'Ca') && o.zeroGH) {
          delete o.GH
          delete o.zeroGH
        }
        delete o.when
      }}
    />
  )
  return (
    <>
      <div className="grid triple">{['TDS', 'KH', 'pH'].map(field)}</div>
      <details open={app.settings.advanced || !compact ? true : undefined}>
        <summary>Все измерения и единицы</summary>
        <div className="grid">
          {['GH', 'KH'].map((k) => (
            <Select
              key={k}
              label={'Единицы ' + k}
              value={o[k + 'Unit'] || 'мг/л'}
              options={[
                ['мг/л', 'мг/л CaCO₃'],
                ['°d', '°d' + k],
              ]}
              set={(u) => {
                if (w.v[k] != null && o[k]) o[k] = fmt(w.v[k]! / (u === '°d' ? deg : 1), 8)
                o[k + 'Unit'] = u
              }}
            />
          ))}
          {['GH', 'Mg', 'Ca', 'Na', 'K', 'Cl', 'SO4', 'HCO3', 'EC', '°C', 'Коэффициент TDS'].map(
            field,
          )}
          <Field obj={o} k="tolerance" label="Допуск GH, мг/л" placeholder="1" />
          <Pick
            obj={o}
            k="trust"
            label="Доверять"
            options={[['', 'Всем измерениям'], 'Ионы', 'GH + Mg', 'GH + Ca']}
          />
          {compact && (
            <Field
              obj={o}
              k="measuredAt"
              label="Дата замера (по умолчанию сейчас)"
              type="datetime-local"
            />
          )}
          <Field obj={o} k="device" label="Прибор / метод" text />
        </div>
        <Tick value={o.model} set={(x) => (o.model = x ? '1' : '')}>
          Оценить KH из HCO₃⁻ при пустом KH
        </Tick>
        <Field obj={o} k="comment" label="Комментарий" multi />
        <small>
          Пустые поля означают неизвестные значения. Обратный расчёт GH предполагает преобладание Mg
          и Ca.
        </small>
      </details>
      {keys
        .filter((k) => w.basis[k] === 'Расчёт')
        .map((k) => (
          <small key={k}>
            Расчёт {symbols[k]} {fmt(w.v[k])} мг/л ·{' '}
          </small>
        ))}
      {w.errors.map((x) => (
        <p className="bad" key={x}>
          {x}
        </p>
      ))}
    </>
  )
}
export function ClearFields() {
  const d = app.draft,
    o = d.raw
  if (!(latest(d.source) || Object.values(o).some((v) => v && v !== 'мг/л' && v !== '°d')))
    return null
  return (
    <button
      aria-label="Очистить поля"
      title="Очистить поля"
      onClick={(e) => {
        e.preventDefault()
        d.raw = blank()
        update()
      }}
    >
      <Eraser />
    </button>
  )
}
export function LoadHistory() {
  const d = app.draft
  const list = app.measurements.filter((m) => m.source === d.source)
  if (!list.length) return null
  return (
    <button
      aria-label="Загрузить замер"
      title="Загрузить замер"
      onClick={(e) => {
        e.preventDefault()
        open(
          'Замеры · ' + d.source,
          <ul className="measure-list">
            {list.map((m) => (
              <li key={m.id}>
                <button
                  onClick={() => {
                    loadMeasure(d.source, m)
                    close()
                    say('Замер загружен')
                  }}
                >
                  <b>{local(m.created)}</b>
                  <small>
                    {['TDS', 'EC', 'pH', ...keys]
                      .filter((k) => m.raw[k])
                      .map(
                        (k) => (symbols[k] || k) + ' ' + m.raw[k] + (m.raw['zero' + k] ? '·0' : ''),
                      )
                      .join(' · ') || 'Пусто'}
                  </small>
                </button>
              </li>
            ))}
          </ul>,
        )
      }}
    >
      <History />
    </button>
  )
}
export function SaveMeasure() {
  const d = app.draft,
    o = d.raw
  const label = keys.some((k) => o['zero' + k]) ? 'Сохранить с допущением' : 'Сохранить измерение'
  return (
    <button
      className="primary"
      aria-label={label}
      title={label}
      onClick={(e) => {
        e.preventDefault()
        if (measurementsOK(o, true)) {
          const m = measurement(
            o,
            d.source,
            uid(),
            o.measuredAt ? new Date(o.measuredAt).toISOString() : now(),
          )
          app.measurements.unshift(m)
          o.when = m.created
          save(
            keys.some((k) => o['zero' + k])
              ? 'Данные с допущением сохранены'
              : 'Измерение сохранено',
          )
        }
      }}
    >
      <Save />
    </button>
  )
}
export function WaterCard() {
  const d = app.draft,
    o = d.raw
  return (
    <article>
      <Source source={d.source} set={(x) => loadMeasure(x)} />
      {o.when && (
        <small>
          {keys.some((k) => o['zero' + k]) ? 'Данные с допущением от ' : 'Замер от '}
          {local(o.when)}
        </small>
      )}
      <WaterFields o={o} compact />
      <div className="actions water-secondary">
        <button
          className="text"
          onClick={() => {
            if (
              confirm(
                'Принять ионы, GH и KH за ноль для источника «' +
                  d.source +
                  '»? Это допущение для расчёта заменит введённые значения и не станет измерением.',
              )
            ) {
              for (const k of keys) {
                o[k] = '0'
                o['zero' + k] = '1'
              }
              delete o.when
              update()
            }
          }}
        >
          <Droplets />
          Принять состав за нулевой
        </button>
      </div>
      {keys.some((k) => o['zero' + k]) && (
        <small>Значения, принятые за ноль, не являются замерами.</small>
      )}
    </article>
  )
}
