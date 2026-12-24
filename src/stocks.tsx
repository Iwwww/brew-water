import { useState } from 'react'
import { Copy, Printer, Info, ChevronDown } from 'lucide-react'
import { formula, salts, stock, num, invalid, validTool, symbols, type Raw } from './domain'
import { now, uid, type Bottle } from './state'
import {
  app,
  save,
  update,
  flush,
  open,
  go,
  say,
  fmt,
  local,
  copy,
  Tick,
  Field,
  Pick,
  Select,
} from './ui'
import { Syringe } from './syringe'
export function BottleIcon({ i }: { i: number }) {
  const s = salts[i]
  return (
    <svg
      className="bottle"
      viewBox="0 0 44 64"
      aria-hidden="true"
      fill="none"
      style={{ color: s.color }}
      stroke="currentColor"
    >
      <path
        d="M14 13v6Q5 21 5 29v27q0 5 5 5h24q5 0 5-5V29q0-8-9-10v-6Z"
        fill="currentColor"
        fillOpacity=".08"
        strokeWidth="1.5"
      />
      <path d="M8 29q0-6 9-8v-6m10 0v6q9 2 9 8M9 33v21M35 32v22" strokeWidth="1" />
      <path
        d="M8 29q8-2 14 0t14 0v26q0 3-4 3H12q-4 0-4-3Z"
        fill="currentColor"
        fillOpacity=".48"
        strokeWidth="1"
      />
      <path d="M14 3h16l-1 7H15Z" fill="#caa871" stroke="#946c3e" strokeWidth="1.2" />
      <path d="M17 5l1 3m3-4v3m5-1v2" stroke="#946c3e" strokeWidth="1" />
      <rect x="11" y="10" width="22" height="4" rx="1" strokeWidth="1.4" />
      <path d="M6 33h32v18H6Z" fill="var(--paper)" strokeWidth="1" />
      <text
        x="22"
        y="46"
        fontFamily="Georgia,serif"
        textAnchor="middle"
        fill="var(--ink)"
        stroke="none"
        fontWeight="bold"
        fontSize="12"
      >
        {s.key === 'KH' ? s.a : s.key}
      </text>
    </svg>
  )
}
function Help({ children }: { children: React.ReactNode }) {
  return (
    <details
      className="info-help"
      onMouseEnter={(e) => {
        if (matchMedia('(hover: hover)').matches) e.currentTarget.open = true
      }}
      onMouseLeave={(e) => {
        if (matchMedia('(hover: hover)').matches) e.currentTarget.open = false
      }}
    >
      <summary aria-label="Информация">
        <Info />
      </summary>
      <div>{children}</div>
    </details>
  )
}
export function Tools() {
  const s = app.settings
  return (
    <>
      <div className="grid">
        {[
          ['cap', 'Вместимость шприца, мл'],
          ['scale', 'Шаг весов, г'],
          ['volume', 'Итоговый объём по умолчанию, л'],
        ].map(([k, label]) => (
          <Field
            key={k}
            obj={s}
            k={k}
            label={label}
            min={0.001}
            max={k === 'volume' ? 100 : k === 'scale' ? 10000 : 1000}
          />
        ))}
      </div>
      {/* Цена деления: быстрый выбор или свой ввод (по образцу объёма) */}
      <span className="step-pair">
        <Field obj={s} k="step" label="Цена деления, мл" min={0.001} max={1000} />
        <Select
          label="Быстрая цена деления"
          value={String([0.05, 0.1, 0.2].find((x) => Math.abs((num(s.step) ?? NaN) - x) < 1e-9) ?? '')}
          options={[
            ['0.05', '0,05 мл'],
            ['0.1', '0,1 мл'],
            ['0.2', '0,2 мл'],
            ['', 'Своя…'],
          ]}
          set={(v) => {
            if (v) s.step = fmt(Number(v), 6)
            update()
          }}
        />
      </span>
      {/* Схема шприца показывает выбранную градуировку (DESIGN.md §8) */}
      {validTool(num(s.cap) ?? 0, num(s.step) ?? 0) && (
        <div className="tool-preview">
          <Syringe fraction={1} color="var(--ink)" cap={num(s.cap)!} step={num(s.step)!} />
          <small>
            {fmt(num(s.step), 4)} мл на штрих · {fmt(num(s.cap), 4)} мл до упора
          </small>
        </div>
      )}
      {!validTool(num(s.cap) ?? 0, num(s.step) ?? 0) && (
        <p className="bad">
          Укажите положительную вместимость и цену деления. Вместимость должна делиться на цену
          деления без остатка.
        </p>
      )}
    </>
  )
}
function make(i: number, o: Raw, status: Bottle['status']): Bottle {
  if (invalid(o.purity, 100, 0.001) || !num(o.ml) || !num(o.value) || num(o.temp) == null)
    throw Error('Проверьте объём, чистоту, массу и температуру')
  const existing = o.mode !== 'Номинал' && !!o.checked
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
function storeSolutions(list: Bottle[]) {
  const ids = list.map((b) => b.i)
  app.stocks = app.stocks.filter(
    (b) => !ids.includes(b.i) || b.status !== 'Готов' || !b.id.startsWith('library-'),
  )
  for (const b of list) {
    b.id = 'library-' + uid()
    b.status = 'Готов'
    app.draft.choices[b.i] = b.id
    app.stocks.unshift(b)
  }
  app.draft.disabled = app.draft.disabled.filter((i) => !ids.includes(i))
  app.done = true
  save('Раствор сохранён и используется в калькуляторе')
}
function solution(i: number, o: Raw) {
  if (!validTool(num(o.cap || app.settings.cap) ?? 0, num(o.step || app.settings.step) ?? 0))
    throw Error('Проверьте параметры шприца')
  return make(i, o, 'Готов')
}
function saltForm(i: number, h: number) {
  const hydrate = salts[i].hydrates[h]
  if (salts[i].forms.length === 1) return formula(i, h)
  const names: Record<number, string> = {
    0: 'безводная форма',
    1: 'моногидрат',
    2: 'дигидрат',
    6: 'гексагидрат',
    7: 'гептагидрат',
  }
  return formula(i, h) + ' — ' + names[hydrate]
}
export function Wizard({ complete }: { complete?: () => void }) {
  const [inventory, setInventory] = useState(() => app.inventory.map((item) => ({ ...item })))
  function edit(i: number, change: Raw) {
    setInventory(inventory.map((item, index) => (index === i ? { ...item, ...change } : item)))
  }
  return (
    <>
      <h3>1 из 2 · Какие соли у вас есть?</h3>
      <small>Выберите пищевые соли и сверьте их форму с упаковкой.</small>
      {salts.map((s, i) => (
        <div className="wizard-salt" key={i}>
          <label className="tick">
            <input
              type="checkbox"
              checked={!!inventory[i].on}
              onChange={(e) => edit(i, { on: e.target.checked ? '1' : '' })}
            />
            {s.name}
          </label>
          {!!inventory[i].on &&
            (s.forms.length > 1 ? (
              <span className="select">
                <select
                  aria-label={'Форма соли: ' + s.name}
                  value={inventory[i].h}
                  onChange={(e) => edit(i, { h: e.target.value, confirmed: '', checked: '' })}
                >
                  {s.forms.map((_, h) => (
                    <option key={h} value={h}>
                      {saltForm(i, h)}
                    </option>
                  ))}
                </select>
                <ChevronDown size={16} />
              </span>
            ) : (
              <span className="muted">{formula(i, 0)}</span>
            ))}
        </div>
      ))}
      <footer>
        <button
          className="primary"
          onClick={() => {
            if (!inventory.some((v) => v.on)) return say('Выберите хотя бы одну соль')
            app.inventory = inventory
            app.done = true
            complete?.()
            update()
            flush()
            go('settings/solutions/prepare')
          }}
        >
          К настройке растворов
        </button>
      </footer>
    </>
  )
}
export const wizard = (complete?: () => void) =>
  open('Настройка растворов', <Wizard complete={complete} />)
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
    (b.strength
      ? fmt(b.strength, 4) + ' CaCO₃ мг/л на 1 мл в 1 л'
      : 'Na ' + fmt(b.c.Na) + ' мг/мл') +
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
function displayAmount(n: number) {
  const digits = Math.min(20, Math.max(4, 5 - Math.floor(Math.log10(n))))
  return fmt(n, digits)
}
function Editor({
  i,
  expanded,
  setOpen,
}: {
  i: number
  expanded: boolean
  setOpen: (i: number | null) => void
}) {
  const o = app.inventory[i],
    s = salts[i]
  const saved =
    app.stocks.find((x) => x.id === app.draft.choices[i] && x.status === 'Готов') ??
    app.stocks.find((x) => x.i === i && x.status === 'Готов')
  let b: Bottle | undefined,
    error = ''
  if (expanded && o.on) {
    try {
      b = make(i, o, 'План')
    } catch (e) {
      error = (e as Error).message
    }
  }
  const volume = num(o.ml, 10000, 0.01)
  const value = num(o.value, 10000, 0.000000000001)
  const mass =
    o.mode === 'Номинал'
      ? b?.g
      : o.mode === 'г/л'
        ? value != null && volume
          ? (value * volume) / 1000
          : null
        : value
  const strength =
    o.mode === 'Номинал'
      ? b?.gl
      : o.mode === 'г/л'
        ? value
        : value != null && volume
          ? (value * 1000) / volume
          : null
  const fields: Raw = {
    mass:
      o.mode !== 'г/л' && o.mode !== 'Номинал' ? o.value : mass == null ? '' : displayAmount(mass),
    strength: o.mode === 'г/л' ? o.value : strength == null ? '' : displayAmount(strength),
  }
  const scale = num(app.settings.scale)
  const roundedMass = b && scale ? Math.round(b.g / scale) * scale : null
  const example = o.mode === 'Номинал' && !saved
  return (
    <article className="salt-editor">
      <div className="salt-heading">
        <button
          className="salt-trigger"
          aria-expanded={expanded}
          aria-controls={'salt-' + i}
          aria-label={'Настроить ' + s.name}
          aria-describedby={'salt-status-' + i}
          onClick={() => setOpen(expanded ? null : i)}
        >
          <BottleIcon i={i} />
          <span className="salt-name">
            <b>{s.name}</b>
            <small id={'salt-status-' + i}>
              {!o.on
                ? 'Не в наборе'
                : saved
                  ? formula(i, saved.h) + ' · ' + fmt(saved.gl, 3) + ' мг/мл'
                  : 'Раствор не сохранён'}
            </small>
          </span>
          <ChevronDown className="salt-chevron" />
        </button>
        <Tick
          value={o.on}
          set={(v) => {
            o.on = v ? '1' : ''
            setOpen(v ? i : null)
          }}
        >
          В наборе<span className="sr-only"> {s.name}</span>
        </Tick>
      </div>
      <div id={'salt-' + i} className="salt-details" hidden={!expanded}>
        {expanded &&
          (!o.on ? (
            <p className="muted">Отметьте «В наборе», чтобы настроить раствор.</p>
          ) : (
            <>
              <div className="salt-details-heading">
                <b>Настройка раствора</b>
                <Help>
                  Сверьте форму соли с упаковкой. Используйте пищевые соли и чистые ёмкости. Не
                  пейте концентрат и не смешивайте концентраты между собой. Храните закрытым; при
                  запахе, осадке или помутнении не используйте. Используйте питьевой осмос,
                  отдельные бутылки и шприцы. Растворите соль в части прохладной воды, затем
                  доведите до объёма. Для гипса дождитесь полного растворения. CaCl₂ нагревается при
                  растворении. Рабочие пределы рассчитаны для 18–25 °C.
                </Help>
              </div>
              {saved && (
                <p className="muted">
                  В калькуляторе: {formula(i, saved.h)} · {fmt(saved.gl, 3)} мг/мл ·{' '}
                  {fmt(saved.g, 3)} г на {fmt(saved.ml)} мл
                </p>
              )}
              <small>Сверьте форму на упаковке. Используйте пищевую соль и питьевую воду.</small>
              {example && (
                <p className="muted">
                  Предложенные значения. Сохраните после приготовления или введите данные готового
                  раствора.
                </p>
              )}
              <Pick
                obj={o}
                k="h"
                label="Форма соли"
                options={s.forms.map((_, h) => [String(h), saltForm(i, h)])}
                change={() => {
                  o.confirmed = ''
                  o.checked = ''
                }}
              />
              <div className="grid">
                <Field
                  obj={o}
                  k="ml"
                  label="Конечный объём раствора, мл"
                  min={0.01}
                  max={10000}
                  change={() => (o.checked = '')}
                />
                <Field
                  obj={fields}
                  k="mass"
                  label="Масса соли, г"
                  min={0.000001}
                  change={(v) => {
                    o.mode = 'Существующий, г'
                    o.value = v
                    o.checked = ''
                  }}
                />
                <Field
                  obj={fields}
                  k="strength"
                  label="Крепость, мг соли/мл"
                  min={0.000001}
                  change={(v) => {
                    o.mode = 'г/л'
                    o.value = v
                    o.checked = ''
                  }}
                />
              </div>
              {b && roundedMass != null && Math.abs(roundedMass - b.g) > 1e-10 && (
                <small>
                  {roundedMass === 0
                    ? 'Эта масса меньше разрешения весов. Для приготовления нужны более точные весы или больший объём раствора.'
                    : 'Масса не кратна шагу весов. Если отвесили ' +
                      fmt(roundedMass, 6) +
                      ' г, введите эту массу — крепость пересчитается.'}
                </small>
              )}
              {error && o.value && (
                <p className="bad" role="alert">
                  {error}
                </p>
              )}
              <details>
                <summary>Дополнительные параметры</summary>
                <Field
                  obj={o}
                  k="purity"
                  label="Чистота, %"
                  min={0.001}
                  max={100}
                  placeholder="Принято 100%"
                  change={() => (o.checked = '')}
                />
                <Field
                  obj={o}
                  k="temp"
                  label="Температура, °C"
                  max={100}
                  change={() => (o.checked = '')}
                />
                {(num(o.temp)! < 18 || num(o.temp)! > 25) && (
                  <Tick value={o.checked} set={(v) => (o.checked = v ? '1' : '')}>
                    Подтверждаю полное растворение существующего раствора
                  </Tick>
                )}
                <Pick
                  obj={o}
                  k="solvent"
                  label="Растворитель"
                  options={['Осмос', 'Питьевая вода']}
                />
                <Field obj={o} k="cap" label="Шприц, мл" placeholder={app.settings.cap} />
                <Field obj={o} k="step" label="Шаг, мл" placeholder={app.settings.step} />
                <Field obj={o} k="date" type="datetime-local" label="Дата" />
                <Field obj={o} k="note" label="Заметка" multi />
              </details>
              <footer>
                <button
                  className="primary"
                  onClick={() => {
                    try {
                      const ready = solution(i, o)
                      if (
                        o.mode === 'Номинал' &&
                        !confirm(
                          'Раствор приготовлен с указанной массой соли и объёмом? После сохранения он будет использоваться в дозировке.',
                        )
                      )
                        return
                      storeSolutions([ready])
                    } catch (e) {
                      say((e as Error).message)
                    }
                  }}
                >
                  Сохранить готовый раствор
                </button>
                {b && (
                  <>
                    <button aria-label="Копировать рецепт" onClick={() => copy(description(b!))}>
                      <Copy />
                    </button>
                    <button aria-label="Печать этикетки" onClick={() => label(b!)}>
                      <Printer />
                    </button>
                  </>
                )}
              </footer>
            </>
          ))}
      </div>
    </article>
  )
}
export function Stocks({ preparing = false }: { preparing?: boolean }) {
  const [selected, setSelected] = useState<number | null>(() =>
    preparing ? app.inventory.findIndex((item) => item.on) : null,
  )
  return (
    <>
      {preparing && (
        <p>
          <b>2 из 2 · Настройте готовые растворы</b>
        </p>
      )}
      <p className="muted">
        Готовых растворов:{' '}
        {
          app.inventory.filter(
            (item, i) => item.on && app.stocks.some((b) => b.i === i && b.status === 'Готов'),
          ).length
        }{' '}
        из {app.inventory.filter((item) => item.on).length} выбранных.
      </p>
      <div className="salt-list">
        {app.inventory.map((_, i) => (
          <Editor key={i} i={i} expanded={selected === i} setOpen={setSelected} />
        ))}
      </div>
      <button className="settings-calculate" onClick={() => go('calculator')}>
        К калькулятору
      </button>
    </>
  )
}
