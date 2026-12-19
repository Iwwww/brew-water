import { useState } from 'react'
import { Copy, Printer, Plus, ArrowRight } from 'lucide-react'
import { formula, salts, stock, num, invalid, validTool, symbols, type Raw } from './domain'
import { now, uid, type Bottle } from './state'
import {
  app,
  save,
  open,
  go,
  update,
  say,
  fmt,
  local,
  copy,
  Tick,
  Field,
  Pick,
  Chips,
  Submit,
  useStore,
} from './ui'
export function BottleIcon({ i }: { i: number }) {
  const s = salts[i]
  return (
    <svg className="bottle" viewBox="0 0 42 60" aria-hidden="true" style={{ color: s.color }}>
      <defs>
        <linearGradient id={'glass' + i}>
          <stop stopColor="currentColor" stopOpacity=".4" />
          <stop offset=".18" stopColor="white" stopOpacity=".7" />
          <stop offset=".53" stopColor="currentColor" stopOpacity=".07" />
          <stop offset="1" stopColor="currentColor" stopOpacity=".45" />
        </linearGradient>
      </defs>
      <path
        d="M13 10h16v6q9 3 9 10v26q0 5-6 5H10q-6 0-6-5V26q0-7 9-10Z"
        fill="currentColor"
        fillOpacity=".14"
        stroke="currentColor"
        strokeWidth="1.3"
      />
      <rect x="6" y="26" width="30" height="29" rx="4" fill="currentColor" />
      <rect x="5" y="21" width="32" height="35" rx="5" fill={'url(#glass' + i + ')'} />
      <rect x="10" y="2" width="22" height="10" rx="2" fill="currentColor" />
      {[13, 16, 19, 22, 25, 28].map((x) => (
        <path key={x} d={'M' + x + ' 4v6'} stroke="white" opacity=".36" />
      ))}
      <rect x="5" y="29" width="32" height="18" fill="white" rx="1" />
      <text x="21" y="41.5" textAnchor="middle" fill="currentColor" fontWeight="bold" fontSize="11">
        {s.key === 'KH' ? s.a : s.key}
      </text>
    </svg>
  )
}
function Config({ i, compact = false }: { i: number; compact?: boolean }) {
  const o = app.inventory[i],
    s = salts[i]
  return (
    <div className="config">
      <div className="row">
        <BottleIcon i={i} />
        <div className="grow">
          <h3>{s.label}</h3>
          {s.name}
        </div>
        {compact && (
          <Tick value={o.on} set={(x) => (o.on = x ? '1' : '')}>
            В наборе
          </Tick>
        )}
      </div>
      {o.on && (
        <>
          <div className="grid">
            <Pick
              obj={o}
              k="h"
              label="Форма и г/моль"
              options={s.forms.map((m, h) => [String(h), formula(i, h) + ' · ' + fmt(m, 4)])}
              change={() => (o.confirmed = '')}
            />
            <Field
              obj={o}
              k="purity"
              label="Чистота, %"
              min={0.001}
              max={100}
              placeholder="Принято 100%"
            />
          </div>
          <Tick value={o.confirmed} set={(v) => (o.confirmed = v ? '1' : '')}>
            Форма подтверждена по упаковке
          </Tick>
        </>
      )}
    </div>
  )
}
export function Inventory() {
  return app.inventory.map((_, i) => <Config key={i} i={i} compact />)
}
export function Tools() {
  const s = app.settings
  return (
    <>
      <div className="grid">
        {[
          ['ml', 'Бутылка, мл'],
          ['nominal', 'Номинал CaCO₃, мг/л'],
          ['cap', 'Шприц, мл'],
          ['step', 'Деление, мл'],
          ['scale', 'Шаг весов, г'],
          ['volume', 'Объём воды, л'],
        ].map(([k, label]) => (
          <Field key={k} obj={s} k={k} label={label} min={0.001} max={k === 'volume' ? 100 : 10000} />
        ))}
      </div>
      <Chips obj={s} k="step" options={[0.05, 0.1, 0.2]} unit=" мл" />
      <small>
        Номинал задаёт вклад 1 мл концентрата в 1 л воды. Для гипса и NaCl используются отдельные
        настройки.
      </small>
      {!validTool(num(s.cap) ?? 0, num(s.step) ?? 0) && (
        <p className="bad">Вместимость должна быть кратна шагу.</p>
      )}
    </>
  )
}
function make(i: number, o: Raw, status: Bottle['status']): Bottle {
  if (invalid(o.purity, 100, 0.001) || !num(o.ml) || !num(o.value) || num(o.temp) == null)
    throw Error('Проверьте объём, чистоту, массу и температуру')
  const existing = o.mode === 'Существующий, г' && !!o.checked
  const b = stock(i, +o.h, num(o.ml)!, num(o.value)!, num(o.purity), o.mode, num(o.temp)!, existing)
  return {
    ...b,
    status,
    id: uid(),
    note: o.note || '',
    cap: o.cap || '',
    step: o.step || '',
    created: o.date ? new Date(o.date).toISOString() : now(),
    solvent: o.solvent,
  }
}
function defaults(plan: boolean) {
  const s = app.settings
  if (
    !app.inventory.some((v) => v.on) ||
    !validTool(num(s.cap) ?? 0, num(s.step) ?? 0) ||
    !num(s.volume, 100, 0.001) ||
    !num(s.scale) ||
    !num(s.ml) ||
    !num(s.nominal)
  )
    return say('Выберите соли и проверьте параметры приборов')
  const items = structuredClone(app.inventory)
  const plans: Bottle[] = []
  try {
    items.forEach((v, i) => {
      if (!v.on) return
      v.ml = s.ml
      v.mode = i === 6 ? 'г/л' : 'Номинал'
      v.value = i === 5 ? '0,5' : i === 6 ? '10' : s.nominal
      const b = make(i, v, 'План')
      if (plan) plans.push(b)
    })
  } catch (e) {
    return say(String(e))
  }
  app.inventory = items
  app.stocks.unshift(...plans)
  app.done = true
  s.demo = ''
  app.draft.volume = s.volume
  save(plan ? 'Планы созданы' : 'Настройки сохранены')
  go('concentrates')
}
export function Wizard() {
  useStore()
  const [step, set] = useState(1)
  return (
    <>
      <p className="muted">
        Шаг {step} из 3 · Данные остаются в этом браузере. Для переноса сохраните JSON.
      </p>
      {step === 1 ? (
        <>
          <h3>Какие пищевые соли есть у вас?</h3>
          {salts.map((s, i) => (
            <Tick key={i} value={app.inventory[i].on} set={(v) => (app.inventory[i].on = v ? '1' : '')}>
              <b style={{ color: s.color }}>{s.label}</b> {s.name}
            </Tick>
          ))}
        </>
      ) : step === 2 ? (
        <>
          <h3>Сверьте форму каждой соли</h3>
          {app.inventory.map((o, i) => o.on && <Config i={i} key={i} />)}
        </>
      ) : (
        <>
          <Tools />
          <p>
            Планы не становятся активными до подтверждения приготовления. Существующие бутылочки можно
            внести по фактической массе.
          </p>
        </>
      )}
      <footer>
        {step > 1 && <button onClick={() => set(step - 1)}>Назад</button>}
        {step < 3 ? (
          <button
            className="primary"
            onClick={() =>
              app.inventory.some((v) => v.on) ? set(step + 1) : say('Выберите хотя бы одну соль')
            }
          >
            Далее <ArrowRight />
          </button>
        ) : (
          <>
            <button onClick={() => defaults(false)}>Ввести готовые растворы</button>
            <button className="primary" onClick={() => defaults(true)}>
              Создать планы
            </button>
          </>
        )}
      </footer>
    </>
  )
}
export const wizard = () => open('Настройка лаборатории', <Wizard />)
function description(b: Bottle) {
  return (
    formula(b.i, b.h) +
    ' • ' +
    fmt(b.g, 5) +
    ' г до ' +
    fmt(b.ml) +
    ' мл • ' +
    fmt(b.gl, 4) +
    ' г/л • ' +
    (b.strength ? fmt(b.strength, 4) + ' CaCO₃ мг/л на 1 мл в 1 л' : 'Na ' + fmt(b.c.Na) + ' мг/мл') +
    ' • чистота ' +
    (b.purity ?? 'принято 100') +
    '% • ' +
    local(b.created) +
    ' • ' +
    b.note +
    ' • Не пить неразбавленным'
  )
}
export function BottleInfo({ b }: { b: Bottle }) {
  return (
    <>
      <p>{description(b)}</p>
      <small>
        {b.status} · {b.mode} · {b.temp} °C · {b.solvent} ·{' '}
        {Object.entries(b.c)
          .filter(([k, v]) => v && !['GH', 'KH'].includes(k))
          .map(([k, v]) => symbols[k] + ' ' + fmt(v, 4))
          .join(' / ')}{' '}
        мг/мл
      </small>
    </>
  )
}
function label(b: Bottle) {
  const node = document.createElement('section')
  node.id = 'print'
  node.textContent = salts[b.i].name + ' • ' + b.status + ' • ' + description(b)
  document.body.append(node)
  window.print()
  node.remove()
}
function Editor({ i }: { i: number }) {
  const o = app.inventory[i],
    s = salts[i],
    cfg = app.settings
  let b: Bottle | undefined,
    error = ''
  try {
    b = make(i, o, 'План')
  } catch (e) {
    error = (e as Error).message
  }
  const scale = num(cfg.scale),
    g = b && scale ? Math.round(b.g / scale) * scale : 0
  function commit(prepared: boolean) {
    if (!b) return
    if (!num(cfg.scale, 1000, 0.000001)) return say('Укажите шаг весов в настройках')
    if (!validTool(num(o.cap || cfg.cap) ?? 0, num(o.step || cfg.step) ?? 0))
      return say('Проверьте параметры шприца')
    if (prepared) {
      if (o.mode === 'Существующий, г' && !o.checked) return say('Подтвердите полное растворение')
      if (!o.confirmed) return say('Подтвердите форму соли')
      const actual = prompt(
        'Фактически взвешенная масса, г',
        o.mode === 'Номинал' ? fmt(g, 6) : fmt(b.g, 8),
      )
      if (actual === null) return
      try {
        b = make(i, { ...o, mode: 'Существующий, г', value: actual }, 'Готов')
      } catch (e) {
        return say(String(e))
      }
      app.draft.choices[i] = b.id
      app.settings.demo = ''
      app.done = true
    }
    app.stocks.unshift({ ...b, note: b.note + (!o.confirmed ? ' (форма не подтверждена)' : '') })
    save(prepared ? 'Раствор активирован' : 'План сохранён')
  }
  return (
    <article>
      <Config i={i} />
      <Chips obj={o} k="ml" options={[50, 100, 250, 500, 1000]} />
      <div className="grid">
        <Field obj={o} k="ml" label="Итоговый объём, мл" min={0.01} max={10000} />
        <Field obj={o} k="temp" label="Температура, °C" max={100} />
        <Pick
          obj={o}
          k="mode"
          label="Способ расчёта"
          options={[...(i !== 6 ? ['Номинал'] : []), 'г на бутылку', 'г/л', 'Существующий, г']}
        />
        <Field
          obj={o}
          k="value"
          min={0.000001}
          label={o.mode === 'Номинал' ? 'CaCO₃, мг/л на 1 мл в 1 л' : o.mode}
        />
      </div>
      {o.mode === 'Номинал' && <Chips obj={o} k="value" options={i === 5 ? [0.2, 0.5] : [5, 10, 20]} />}
      {o.mode === 'Существующий, г' && (
        <Tick value={o.checked} set={(v) => (o.checked = v ? '1' : '')}>
          Подтверждаю полное растворение
        </Tick>
      )}
      <details>
        <summary>Дата, шприц и заметка</summary>
        <div className="grid">
          <Field type="datetime-local" obj={o} k="date" label="Дата (по умолчанию сейчас)" />
          <Pick obj={o} k="solvent" label="Растворитель" options={['Осмос', 'Питьевая вода']} />
          <Field obj={o} k="cap" label="Шприц, мл" placeholder={cfg.cap} />
          <Field obj={o} k="step" label="Шаг, мл" placeholder={cfg.step} />
        </div>
        <Field obj={o} k="note" label="Заметка" multi />
      </details>
      {b ? (
        <div className="soft">
          <h3>
            {fmt(b.g, 2, 2)} г на {fmt(b.ml)} мл
          </h3>
          <p>
            Чистая соль {fmt((b.g * (b.purity ?? 100)) / 100, 4)} г · {fmt(b.gl)} г/л
          </p>
          <p>
            {symbols[s.a]} {fmt(b.c[s.a], 4)} · {symbols[s.b]} {fmt(b.c[s.b], 4)} мг/мл
          </p>
          {b.strength > 0 && (
            <p>
              1 мл → {b.c.GH ? 'GH' : 'KH'} {fmt(b.strength * 2)} в 0,5 л / {fmt(b.strength)} в 1 л. Шаг
              в 0,5 л даёт {fmt(2 * b.strength * (num(o.step || cfg.step) ?? 0), 3)} мг/л CaCO₃.
            </p>
          )}
          <small>
            На весах {fmt(g, 6)} г → {fmt(((b.strength || b.c.Na) * g) / b.g, 4)}{' '}
            {b.strength ? 'мг/л CaCO₃' : 'мг Na/мл'}. Предел {b.limit} г/л.{' '}
            {!b.verified && 'Растворимость не проверена.'}
          </small>
        </div>
      ) : (
        <p className="bad">{error}</p>
      )}
      {b && (
        <footer>
          <button onClick={() => commit(false)}>Сохранить план</button>
          <button className="primary" onClick={() => commit(true)}>
            Я приготовил раствор
          </button>
          <button aria-label="Копировать рецепт" onClick={() => copy(description(b!))}>
            <Copy />
          </button>
          <button aria-label="Печать этикетки" onClick={() => label(b!)}>
            <Printer />
          </button>
        </footer>
      )}
      {app.stocks
        .filter((x) => x.i === i)
        .map((x) => (
          <details key={x.id}>
            <summary>
              {x.status} · {fmt(x.g, 4)} г · {local(x.created)}{' '}
              {x.id === app.draft.choices[i] && ' • Активен'}
            </summary>
            <BottleInfo b={x} />
            <footer>
              {x.status === 'Готов' && (
                <button
                  onClick={() => {
                    app.draft.choices[i] = x.id
                    save('Выбран активный раствор')
                  }}
                >
                  Активировать
                </button>
              )}
              <button
                onClick={() => {
                  Object.assign(o, {
                    ml: String(x.ml),
                    h: String(x.h),
                    purity: String(x.purity ?? ''),
                    confirmed: '',
                    mode: 'г на бутылку',
                    value: fmt(x.g, 8),
                    note: x.note,
                    solvent: x.solvent,
                    temp: String(x.temp),
                    cap: x.cap,
                    step: x.step,
                  })
                  update()
                }}
              >
                В редактор
              </button>
              <button onClick={() => label(x)}>Этикетка</button>
              {x.status !== 'Архив' && (
                <button
                  onClick={() => {
                    if (confirm('Перенести в архив?')) {
                      x.status = 'Архив'
                      save()
                    }
                  }}
                >
                  В архив
                </button>
              )}
            </footer>
          </details>
        ))}
    </article>
  )
}
export function Stocks() {
  return (
    <>
      <div className="actions">
        <button onClick={() => open('Добавить вещество', <InventoryDialog />)}>
          <Plus />
          Добавить вещество
        </button>
        <button
          onClick={() => {
            if (
              confirm(
                'Обновить черновики выбранных солей по настройкам и сохранить планы? Гипс и NaCl имеют собственную крепость.',
              )
            )
              defaults(true)
          }}
        >
          Одинаковая крепость
        </button>
      </div>
      <article>
        <details>
          <summary>Приготовление и пределы растворимости</summary>
          <p>
            Используйте только пищевые соли, чистые пищевые ёмкости и питьевой осмос. На каждую соль
            возьмите отдельную бутылку и шприц. Растворите при комнатной температуре, затем доведите до
            объёма. CaCl₂ выделяет тепло. Для гипса используйте слабый раствор, дождитесь полного
            растворения.
          </p>
          <p>
            Не смешивайте концентраты, не пейте их и не добавляйте в горячий термос. Храните закрытыми в
            прохладе, укажите дату. Срок не гарантирован. При запахе, осадке или помутнении не
            используйте. Попробуйте объём 100–250 мл.
          </p>
          <a href="https://en.wikipedia.org/wiki/Solubility_table" target="_blank" rel="noreferrer">
            Таблица растворимости
          </a>{' '}
          · сверено 19.12.2026. Рабочие пределы снижены для 18–25 °C.
        </details>
      </article>
      <section className="cards">
        {app.inventory.map((v, i) => v.on && <Editor key={i} i={i} />)}
      </section>
    </>
  )
}
function InventoryDialog() {
  useStore()
  return (
    <>
      <Inventory />
      <Submit click={() => save()}>Готово</Submit>
    </>
  )
}
