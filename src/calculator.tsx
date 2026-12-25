import { useEffect, useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import {
  FlaskConical,
  Copy,
  Bookmark,
  NotebookPen,
  Info,
  CheckCircle2,
  Droplet,
  SlidersHorizontal,
  Eraser,
} from 'lucide-react'
import { app, update, fmt, local, toggle, copy, Tick, Field, Lcd, Select, Pick } from './ui'
import { Syringe } from './syringe'
import { SegmentDisplay } from './segments'
import {
  basic,
  keys,
  symbols,
  formula,
  salts,
  water,
  syringe,
  num,
  bicarb,
  gh,
  type Raw,
} from './domain'
import { available, calculate, type Calculation } from './state'
import { WaterCard, WaterFields, ClearFields, LoadHistory, SaveMeasure } from './water'
import { BottleIcon } from './stocks'
import { Bars, fromCalc, limit, apply, collection, pref } from './recipes'
import { record } from './journal'
function Volume() {
  const d = app.draft,
    bottles = available(app)
  return (
    <article>
      <details>
        <summary>Растворы и шприцы ({bottles.length})</summary>
        {app.inventory.map((x, i) => {
          if (!x.on) return null
          const choices = app.stocks.filter((b) => b.status === 'Готов' && b.i === i),
            b = bottles.find((b) => b.i === i)
          return (
            <div key={i}>
              <Tick
                value={!d.disabled.includes(i)}
                set={() => (d.disabled = toggle(d.disabled, i))}
              >
                {salts[i].label}{' '}
                {b?.status === 'Демо' ? ' · Демо' : !choices.length ? ' · нет бутылки' : ''}
              </Tick>
              {b &&
                (choices.length ? (
                  <Select
                    label="Бутылка"
                    value={b.id}
                    options={choices.map((q) => [
                      q.id,
                      local(q.created) +
                        ' ' +
                        formula(i, q.h) +
                        ' · ' +
                        fmt(q.strength || q.gl, 3) +
                        (q.strength ? ' CaCO₃' : ' г/л'),
                    ])}
                    set={(v) => (d.choices[i] = v)}
                  />
                ) : (
                  <small>
                    {formula(i, b.h)} · {fmt(b.strength || b.gl)}{' '}
                    {b.strength ? 'мг/л CaCO₃ на 1 мл в 1 л' : 'г/л'}
                  </small>
                ))}
            </div>
          )
        })}
        <div className="grid">
          <Field obj={app.settings} k="cap" label="Вместимость шприца, мл" min={0.001} max={1000} />
          <Field obj={app.settings} k="step" label="Цена деления, мл" min={0.001} max={1000} />
        </div>
        <Tick value={d.exact} set={(x) => (d.exact = x)}>
          Показать теоретический расчёт без округления
        </Tick>
        <a href="#/settings/solutions">Управление бутылочками →</a>
      </details>
      <Tick value={d.dilute} set={(x) => (d.dilute = x)}>
        Разбавить осмосом при избытке
      </Tick>
      {d.dilute && (
        <div className="soft">
          <Tick value={d.customRO} set={(x) => (d.customRO = x)}>
            Свой профиль осмоса вместо нулевого
          </Tick>
          {d.customRO && <WaterFields o={d.ro} />}
        </div>
      )}
    </article>
  )
}
const volumes = [250, 500, 750, 1000, 1500, 2000, 3000, 5000]

// Сегментный переключатель объёма: капсулы статичны, по выбранной скользит
// полупрозрачное цветное стёклышко (замер левого/правого края кнопок)
function VolSegmented({ value, set }: { value: number | null; set: (x: number) => void }) {
  const refs = useRef<(HTMLButtonElement | null)[]>([])
  const drag = useRef(false)
  const boxRef = useRef<HTMLDivElement>(null)
  const [lens, setLens] = useState({ left: 0, top: 0, width: 0, height: 0, on: false })
  const idx = value == null ? -1 : volumes.indexOf(value)
  useEffect(() => {
    const el = boxRef.current
    if (!el) return
    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      const base =
        idx >= 0
          ? idx
          : volumes.reduce((b, x, i) => (Math.abs(x - (value ?? 0)) < Math.abs(volumes[b] - (value ?? 0)) ? i : b), 0)
      set(volumes[Math.min(volumes.length - 1, Math.max(0, base + (e.deltaY > 0 ? -1 : 1)))])
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [idx, value])
  useEffect(() => {
    const measure = () => {
      const el = refs.current[idx],
        host = refs.current[0]?.parentElement
      if (idx < 0 || !el || !host) {
        setLens((l) => (l.on ? { ...l, on: false } : l))
        return
      }
      const r = el.getBoundingClientRect(),
        h = host.getBoundingClientRect(),
        p = { left: r.left - h.left + host.scrollLeft, top: r.top - h.top, width: r.width, height: r.height, on: true }
      // новый объект лишь при реальном сдвиге — иначе React уходит в цикл ре-рендеров
      setLens((l) => (l.on && l.left === p.left && l.top === p.top && l.width === p.width && l.height === p.height ? l : p))
    }
    measure()
    addEventListener('resize', measure)
    document.fonts?.ready.then(measure)
    return () => removeEventListener('resize', measure)
  }, [idx])
  const pick = (e: { clientX: number }) => {
    // ближайший центр по экранным координатам — корректно и при горизонтальном скролле жёлоба
    let best = -1,
      bd = Infinity
    refs.current.forEach((el, i) => {
      if (!el) return
      const r = el.getBoundingClientRect()
      const d = Math.abs(e.clientX - (r.left + r.width / 2))
      if (d < bd) {
        bd = d
        best = i
      }
    })
    if (best >= 0 && best !== idx) set(volumes[best])
  }
  return (
    <div
      ref={boxRef}
      className="vseg"
      role="radiogroup"
      aria-label="Быстрый объём"
      onPointerDown={(e) => {
        drag.current = true
        pick(e)
      }}
      onPointerMove={(e) => drag.current && e.buttons && pick(e)}
      onPointerUp={() => (drag.current = false)}
      onPointerLeave={() => (drag.current = false)}
      onPointerCancel={() => (drag.current = false)}
    >
      {volumes.map((x, i) => (
        <button
          key={x}
          type="button"
          role="radio"
          aria-checked={idx === i}
          className="vseg-key"
          ref={(el) => {
            refs.current[i] = el
          }}
        >
          {x >= 1000 ? fmt(x / 1000, 2) + ' л' : x + ' мл'}
        </button>
      ))}
      <i
        aria-hidden="true"
        className="vseg-lens"
        style={{ left: lens.left, top: lens.top, width: lens.width, height: lens.height, opacity: lens.on ? 1 : 0 } as CSSProperties}
      />
    </div>
  )
}

const channelName: Raw = { Mg: 'Магний', Ca: 'Кальций', KH: 'Щёлочность' }
const channelColor: Raw = { Mg: salts[0].color, Ca: salts[1].color, KH: salts[2].color }
function Channel({ k, edit }: { k: string; edit: (k: string, v: string) => void }) {
  const d = app.draft,
    max = limit(k),
    v = num(d.targets[k]),
    add = water(d.raw).v[k] == null || d.add.includes(k),
    step = 0.1
  const nudge = (x: number) =>
    edit(k, String(Math.round(Math.min(max, Math.max(0, (v ?? 0) + x)) * 10) / 10))
  return (
    <div className="channel" style={{ '--salt': channelColor[k] } as React.CSSProperties}>
      <b>
        {symbols[k]}
        <small>{channelName[k]}</small>
      </b>
      <span className={'mode' + (add ? ' add' : '')}>{add ? 'Добавить' : 'Итог'}</span>
      <div className="fader">
        <div className="scale" aria-hidden="true">
          {[1, 0.75, 0.5, 0.25, 0].map((r) => (
            <span key={r}>{fmt(max * r, 1)}</span>
          ))}
        </div>
        <div className="groove">
          <input
            type="range"
            aria-label={symbols[k] + ' фейдер'}
            min="0"
            max={max}
            step={step}
            value={v ?? 0}
            onChange={(e) => edit(k, e.target.value)}
          />
        </div>
      </div>
      <div className="chan-foot">
      <Lcd
        obj={d.targets}
        k={k}
        label={'Значение ' + symbols[k]}
        unit={k === 'KH' ? 'CaCO₃' : 'мг/л'}
        max={max}
        change={(x) => edit(k, x)}
      />
      <div className="stepper">
        <button className="key" aria-label={symbols[k] + ' минус'} onClick={() => nudge(-step)}>
          −
        </button>
        <button className="key" aria-label={symbols[k] + ' плюс'} onClick={() => nudge(step)}>
          +
        </button>
        <button
          className="key clear"
          aria-label={'Очистить цель ' + symbols[k]}
          title="Очистить цель"
          onClick={() => edit(k, '')}
        >
          <span>×</span>
        </button>
      </div>
      </div>
    </div>
  )
}
// Свёрнутая карточка показывает, что известно об источнике (DESIGN.md §3.6)
function readout() {
  const d = app.draft,
    v = water(d.raw).v,
    known = ['TDS', 'GH', 'KH', 'pH'].filter((k) => v[k] != null)
  if (!known.length) return d.raw.when ? 'замер загружен' : 'замеров нет'
  return (
    known.map((k) => (symbols[k] || k) + ' ' + fmt(v[k], 1)).join(' · ') +
    (d.raw.when ? ' · ' + local(d.raw.when) : '')
  )
}
function Targets({ hasResult }: { hasResult: boolean }) {
  const d = app.draft,
    w = water(d.raw),
    list = collection(),
    [alt] = useState<Raw>({})
  const edit = (k: string, v: string) => {
    d.profile = ''
    d.targets[k] = v
    if (k === 'KH') delete alt.HCO3
    delete alt[k]
    update()
  }
  const hasGH = !!d.targets.GH?.trim()
  const hasExtra = ['Na', 'K', 'Cl', 'SO4', 'GH'].some((k) => d.targets[k]?.trim())
  const matchingRecipes = list.filter(
    (p) =>
      p.name === d.profile &&
      [...keys, 'pH', 'TDS'].every((k) => (p.targets[k] ?? null) === num(d.targets[k])),
  )
  return (
    <article className="targets">
      <div className="row">
        <h2>Панель управления</h2>
        <a
          href="#water"
          onClick={(e) => {
            e.preventDefault()
            const el = document.querySelector<HTMLDetailsElement>('#water')!
            el.open = true
            el.querySelector('summary')?.focus({ preventScroll: true })
            el.scrollIntoView({ block: 'center' })
          }}
        >
          {d.source} · замеры
        </a>
      </div>
      <div className="volume">
        <span className="field">
          <b>Объём готовой воды</b>
          <span className="lcd big">
            <SegmentDisplay value={num(d.volume) == null ? '   ' : String(Math.round(num(d.volume)! * 1000))} />
            <input
              aria-label="Объём готовой воды"
              inputMode="decimal"
              value={num(d.volume) == null ? '' : String(Math.round(num(d.volume)! * 1000))}
              onChange={(e) => {
                const x = num(e.target.value, 100000, 0)
                d.volume = x == null ? e.target.value : fmt(x / 1000, 6)
                update()
              }}
            />
            <small>мл</small>
          </span>
        </span>
        <VolSegmented
          value={num(d.volume) == null ? null : Math.round(num(d.volume)! * 1000)}
          set={(x) => {
            d.volume = fmt(x / 1000, 6)
            update()
          }}
        />
      </div>
      <div className="recipe-select">
        <Select
          label="Профиль воды"
          value={matchingRecipes.length === 1 ? matchingRecipes[0].id : ''}
          favorites={app.favorites}
          options={[
            ['', d.profile || 'Свой профиль'],
            ...list.map((p) => [p.id, p.name + ('created' in p ? ' • ' + local(p.created) : '')]),
          ]}
          set={(v) => {
            const p = list.find((p) => p.id === v)
            if (p) {
              for (const k in alt) delete alt[k]
              apply(p)
            } else d.profile = ''
          }}
        />
        {matchingRecipes.length === 1 && (
          <details
            className="info-help"
            onMouseEnter={(e) => {
              if (matchMedia('(hover: hover)').matches) e.currentTarget.open = true
            }}
            onMouseLeave={(e) => {
              if (matchMedia('(hover: hover)').matches) e.currentTarget.open = false
            }}
          >
            <summary aria-label="Информация о рецепте">
              <Info />
            </summary>
            <div>
              <b>{matchingRecipes[0].name}</b>
              <p>{matchingRecipes[0].aim}</p>
              <Bars
                data={matchingRecipes[0].targets}
                add={'add' in matchingRecipes[0] ? matchingRecipes[0].add : []}
              />
              <small>мг/л · KH по CaCO₃</small>
            </div>
          </details>
        )}
        <button
          aria-label="Сбросить цели"
          title="Сбросить цели"
          onClick={() => {
            d.targets = {}
            d.add = []
            d.profile = ''
            for (const k in alt) delete alt[k]
            update()
          }}
        >
          <Eraser />
        </button>
      </div>
      {d.profile && d.add.length > 0 && (
        <small>Часть целей применена как добавки к исходной воде.</small>
      )}
      {(d.targets.pH || d.targets.TDS) && (
        <p>
          Справочно · pH {d.targets.pH || '—'} · TDS {d.targets.TDS || '—'} ppm
        </p>
      )}
      <div className="mixer">{basic.map((k) => <Channel key={k} k={k} edit={edit} />)}</div>
      <details open={hasExtra || undefined}>
        <summary>
          <SlidersHorizontal /> Дополнительный состав {hasExtra && '· задан'}
        </summary>
        <div className="grid">
          {['Na', 'K', 'Cl', 'SO4', 'GH'].map((k) => (
            <Field
              key={k}
              obj={d.targets}
              k={k}
              label={
                symbols[k] +
                (w.v[k] == null || d.add.includes(k) ? ' добавить' : ' цель') +
                ' мг/л' +
                (k === 'GH' ? ' CaCO₃' : '')
              }
              max={limit(k)}
              change={(v) => edit(k, v)}
            />
          ))}
        </div>
        {hasGH && (
          <Pick
            obj={d as unknown as Raw}
            k="ghSource"
            label="Источник общей жёсткости, если задали только GH"
            options={[
              ['', 'Выберите источник'],
              ['Mg', 'Магний'],
              ['Ca', 'Кальций'],
            ]}
          />
        )}
        <Field
          obj={alt}
          k="HCO3"
          label="Задать KH через HCO₃⁻, мг/л"
          change={(x) => {
            edit('KH', num(x) == null ? '' : fmt(num(x)! / bicarb, 6))
            alt.HCO3 = x
          }}
        />
        <small>Пересчёт KH из HCO₃⁻ предполагает бикарбонатную щёлочность.</small>
        {keys
          .filter((k) => num(d.targets[k]) != null)
          .map((k) => (
            <Tick key={k} value={d.add.includes(k)} set={() => (d.add = toggle(d.add, k))}>
              {symbols[k]} · применять как добавку
            </Tick>
          ))}
        <Tick value={d.advanced} set={(v) => (d.advanced = v)}>
          Подбирать соседние деления шприца для всех целей вместе
        </Tick>
      </details>
      <div className="actions">
        {hasResult && (
          <button
            className="dose-jump"
            onClick={() => {
              const heading = document.getElementById('dose-title')
              heading?.focus({ preventScroll: true })
              heading?.scrollIntoView({ block: 'center' })
            }}
          >
            К дозировке ↓
          </button>
      )}
      </div>
    </article>
  )
}
function Composition({ c }: { c: Calculation }) {
  const { result: r, targets, draft } = c
  const shown = ['GH', 'KH', ...keys.slice(0, 7)].filter(
    (k) => k === 'GH' || k === 'KH' || r.added[k] !== 0 || targets[k] != null,
  )
  return (
    <>
      <small>мг/л · GH и KH в пересчёте на CaCO₃</small>
      <table className="composition-table">
        <thead>
          <tr>
            <th>Показатель</th>
            <th>Добавлено</th>
            <th>Итог</th>
            <th>Цель</th>
          </tr>
        </thead>
        <tbody>
          {shown.map((k) => {
            const goal = targets[k] != null,
              add = goal && (r.mix[k] == null || draft.add.includes(k))
            return (
              <tr key={k} className={goal ? 'goal' : undefined}>
                <th scope="row">{symbols[k]}</th>
                <td>{fmt(r.added[k])}</td>
                <td>{fmt(r.final[k])}</td>
                <td>
                  {add ? <b>+</b> : ''}
                  {fmt(targets[k])}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
      <small>«+» — цель по добавке. «—» — недостаточно данных для расчёта.</small>
      <details>
        <summary>Подробный расчёт</summary>
        <DetailedComposition c={c} />
      </details>
    </>
  )
}
function DetailedComposition({ c }: { c: Calculation }) {
  const { result: r, base, basis, targets, draft } = c
  return (
    <>
      <h3>Состав воды</h3>
      <small>мг/л · GH и KH в пересчёте на CaCO₃</small>
      <div className="matrix">
        {['Показатель', 'Вода', 'Соли', 'Итог', 'Цель', 'Δ'].map((x) => (
          <small key={x}>{x}</small>
        ))}
      </div>
      {['GH', 'KH', ...keys.slice(0, 7)].map((k) => {
        const v = r.final[k],
          a = r.added[k],
          b = (v ?? a) - a,
          t = targets[k],
          m = Math.max(1, v ?? a, t ?? 0)
        return (
          <div className="ion" key={k}>
            <div className="matrix">
              <b>{symbols[k]}</b>
              <span>{fmt(v == null ? null : b)}</span>
              <span>{fmt(a)}</span>
              <b>{fmt(v)}</b>
              <span>
                {t != null && (r.mix[k] == null || draft.add.includes(k)) ? '+' : ''}
                {fmt(t)}
              </span>
              <span>
                {fmt(r.delta[k] == null ? null : Math.abs(r.delta[k]!) < 0.005 ? 0 : r.delta[k])}
              </span>
            </div>
            <div className="bar">
              <i style={{ width: (100 * b) / m + '%' }} />
              <i style={{ width: (100 * a) / m + '%' }} />
              {t != null && <u style={{ left: (99 * t) / m + '%' }} />}
            </div>
          </div>
        )
      })}
      <small>
        Светлая часть — вклад воды, тёмная — солей, метка — цель. «+» указывает добавку. Прочерк
        означает, что данных нет.
      </small>
      <p>
        Сумма известных ионов <b>{fmt(r.total)} мг/л</b> с учётом добавок. Это не показание TDS.
      </p>
      <details>
        <summary>Исходные замеры и прогноз без округления доз</summary>
        {keys.map((k) => (
          <p key={k}>
            {symbols[k]} · {basis[k]} {fmt(base[k])} → {fmt(r.ideal.final[k], 4)} (добавка{' '}
            {fmt(r.ideal.added[k], 4)}) мг/л {['KH', 'GH'].includes(k) && 'CaCO₃'}
          </p>
        ))}
        <p>
          Исходные pH {fmt(base.pH)} · TDS {fmt(base.TDS)} ppm · EC {fmt(base.EC)} мкСм/см
        </p>
      </details>
    </>
  )
}
export function Result({ c, history = false }: { c: Calculation; history?: boolean }) {
  const { result: r, bottles, draft: d } = c,
    L = num(d.volume)!,
    demo = bottles.some((x) => x.status === 'Демо')
  const doses = bottles
    .map((b, j) => {
      const dose = r.actual[j]
      const cap = num(b.cap)!
      const tool = syringe(dose, cap, num(b.step)!)
      const instruction = d.exact
        ? 'Без округления до делений шприца'
        : tool.full
          ? 'Набор: ' +
            tool.full +
            ' × ' +
            fmt(cap, 6) +
            ' мл' +
            (tool.rest > 1e-8 ? ' + ' + fmt(tool.rest, 6) + ' мл' : '')
          : tool.marks + ' дел. × ' + fmt(num(b.step), 6) + ' мл'
      return {
        b,
        dose,
        cap,
        step: num(b.step)!,
        full: tool.full,
        rest: tool.rest,
        fraction: tool.rest / cap || (dose ? 1 : 0),
        instruction,
      }
    })
    .filter(({ dose }) => dose > 0)
  const mix =
    'Исходная вода ' + fmt(r.src, 4) + ' мл' + (d.dilute ? ' · Осмос ' + fmt(r.osm, 4) + ' мл' : '')
  const text = [
    demo ? 'Демо-режим. Не используйте примерные дозы для приготовления.' : r.status,
    d.exact ? 'Теоретический расчёт без округления доз' : 'План дозировки',
    'Итоговый объём: ' + fmt(L * 1000) + ' мл',
    mix,
    ...doses.map(
      ({ b, dose, instruction }) =>
        formula(b.i, b.h) +
        ' · ' +
        fmt(b.gl, 5) +
        ' мг соли/мл: ' +
        fmt(dose, 7) +
        ' мл · ' +
        instruction +
        (b.status === 'Демо' ? ' · Пример' : ''),
    ),
    ...r.warn,
  ].join('\n')
  return (
    <article className="result">
      <div className="row">
        <h2 id={history ? undefined : 'dose-title'} tabIndex={history ? undefined : -1}>
          <FlaskConical />
          {d.exact ? 'Теоретический расчёт' : 'Дозировка'}
        </h2>
        <b className="tag">{fmt(L * 1000)} мл</b>
      </div>
      {d.exact && (
        <small>
          Значения не округлены до делений шприца. Для приготовления используйте обычную дозировку.
        </small>
      )}
      <div className="mixrow">
      <div className="mix">
        <Droplet />
        <span className="grow">{mix}</span>
      </div>
      {!history && !!doses.length && (
          <button
            aria-label={
              demo
                ? 'Копировать пример'
                : d.exact
                  ? 'Копировать расчёт'
                  : 'Копировать дозировку'
            }
            title="Копировать"
            onClick={() => copy(text)}
          >
            <Copy />
          </button>
        )}
      </div>
      {doses.map(({ b, dose, cap, step, full, rest, fraction, instruction }) => {
        const s = salts[b.i]
        const drawn = full,
          parts = drawn + (rest > 1e-9 ? 1 : 0) || 1
        return (
          <div className="dose" key={b.id}>
            <BottleIcon i={b.i} />
            <div className="grow">
              <div className="row">
                <b>
                  {formula(b.i, b.h)} {b.status === 'Демо' && <small className="tag">Пример</small>}
                </b>
                <strong>
                  {fmt(dose, d.exact ? 7 : 5, 1)} <small>мл</small>
                </strong>
              </div>
              <small>
                {s.label} · {fmt(b.gl, 4)} мг соли/мл · шаг шприца {fmt(step, 6)} мл
              </small>
              <div className="syringes">
                {Array.from({ length: parts }, (_, i) => (
                  <Syringe
                    key={i}
                    fraction={i < drawn ? 1 : rest > 1e-9 ? rest / cap : fraction}
                    color={s.color}
                    cap={cap}
                    step={step}
                  />
                ))}
                      </div>
              <small>{instruction}</small>
            </div>
          </div>
        )
      })}
      {!bottles.length && (
        <p>
          Нет доступных растворов. <a href="#/settings/solutions">Настроить растворы</a>
        </p>
      )}
      {!!bottles.length && !doses.length && <p>План не содержит доз для добавления.</p>}
      <div className="stats">
        {['GH', 'KH'].map((k) => (
          <div key={k}>
            <small>
              {k} · {r.final[k] == null ? 'добавка' : 'итог'}
            </small>
            <strong>
              {r.final[k] == null ? '+' : ''}
              {fmt(r.final[k] ?? r.added[k])}
            </strong>
            <small>мг/л CaCO₃</small>
          </div>
        ))}
      </div>
      <div className="status" role="status">
        {r.warn.length || r.status === 'Недостаточно данных' ? <Info /> : <CheckCircle2 />}
        <b>
          {!bottles.length
            ? 'План дозировки недоступен'
            : r.status === 'Недостаточно данных' &&
                r.warn.length === 1 &&
                r.warn[0].startsWith('Известна только')
              ? 'Показаны добавки к исходной воде'
              : r.status}
        </b>
      </div>
      {r.warn
        .filter(
          (x) =>
            !x.startsWith('Известна только') || ![...keys, 'TDS', 'EC', 'pH'].some((k) => d.raw[k]),
        )
        .map((x, j) => (
          <small className="warn" key={j}>
            {x.startsWith('Известна только')
              ? 'Для прогноза итогового состава укажите замеры воды.'
              : x}
          </small>
        ))}
      {!history && (
        <>
          <footer className="result-actions">
            <button className="primary" onClick={() => record(c)}>
              <NotebookPen />
              Записать
            </button>
            <button onClick={() => fromCalc(c)}>
              <Bookmark />
              Сохранить рецепт
            </button>
          </footer>
        </>
      )}
      <hr />
      <details>
        <summary>Состав воды</summary>
        <Composition c={c} />
      </details>
      <details>
        <summary>Как считается?</summary>
        <p>
          Объём воды уменьшен на сумму доз. GH зависит от Mg²⁺ и Ca²⁺, KH отражает щёлочность.
          Обычное округление даёт до половины деления ошибки. Погрешности весов, шприца, чистоты и
          тестов добавляются отдельно.
        </p>
        {bottles.map((b) => (
          <p key={b.id}>
            {salts[b.i].label} · полшага ≈ {fmt(((b.strength || b.c.Na) * num(b.step)!) / 2 / L, 3)}{' '}
            мг/л {b.strength ? 'CaCO₃' : 'Na'}
          </p>
        ))}
        <p>
          Предпочтения {(d.prefs.length ? d.prefs : pref()).map((i) => salts[i]?.label).join(', ')}.
          GH целей{' '}
          {num(c.targets.Mg) != null && num(c.targets.Ca) != null
            ? fmt(gh(c.targets.Mg!, c.targets.Ca!))
            : '—'}{' '}
          мг/л CaCO₃.
        </p>
      </details>
      <details>
        <summary>Безопасность и ограничения</summary>Берите питьевую воду. Добавляйте растворы по
        одному в прохладную воду, перемешивая после каждого. Доведите до объёма и нагрейте. Не
        смешивайте концентраты между собой. Расчёт до нагрева. Возможны осадок и изменение
        щёлочности. pH и TDS не прогнозируются. Минерализация не обеззараживает воду.
      </details>
    </article>
  )
}
export function Calculator() {
  let c, error
  try {
    c = calculate(app)
  } catch (e) {
    error = (e as Error).message
  }
  return (
    <>
      <div className="columns">
        <section>
          <Targets hasResult={!!c} />
          <details id="water" className="drawer">
            <summary>
              <span className="sw-title">
                Исходная вода · {app.draft.source}
              </span>
              <small className="readout">{readout()}</small>
              <SaveMeasure />
              <LoadHistory />
              <ClearFields />
            </summary>
            <WaterCard />
          </details>
          <Volume />
        </section>
        <aside>{c ? <Result c={c} /> : <article role="alert">{error}</article>}</aside>
      </div>
    </>
  )
}
