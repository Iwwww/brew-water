import { useState } from 'react'
import {
  FlaskConical,
  Copy,
  Bookmark,
  RotateCcw,
  ArrowRight,
  NotebookPen,
  Info,
  CheckCircle2,
  Droplet,
  SlidersHorizontal,
} from 'lucide-react'
import { app, save, update, fmt, local, toggle, copy, Tick, Field, Select, Chips, Pick } from './ui'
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
import { WaterCard, WaterFields } from './water'
import { BottleIcon } from './stocks'
import { fromCalc, limit, apply, collection, pref } from './recipes'
import { record } from './journal'
function Volume() {
  const d = app.draft,
    bottles = available(app)
  return (
    <article>
      <details>
        <summary>
          <span className="dots">
            {bottles.map((b) => (
              <i key={b.i} style={{ background: salts[b.i].color }} />
            ))}
          </span>
          Растворы и шприцы ({bottles.length})
        </summary>
        {app.inventory.map((x, i) => {
          if (!x.on) return null
          const choices = app.stocks.filter((b) => b.status === 'Готов' && b.i === i),
            b = bottles.find((b) => b.i === i)
          return (
            <div key={i}>
              <Tick value={!d.disabled.includes(i)} set={() => (d.disabled = toggle(d.disabled, i))}>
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
          <Field obj={app.settings} k="cap" label="Шприц, мл" />
          <Field obj={app.settings} k="step" label="Шаг, мл" />
        </div>
        <Tick value={d.exact} set={(x) => (d.exact = x)}>
          Точный план без округления
        </Tick>
        <a href="#/concentrates">Управление бутылочками →</a>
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
function Targets({ c }: { c?: Calculation }) {
  const d = app.draft,
    w = water(d.raw),
    list = collection(),
    bottles = available(app),
    [alt] = useState<Raw>({})
  function magnesiumOnly(v: string) {
    d.targets = {}
    d.add = ['Mg']
    edit('Mg', v)
  }
  const edit = (k: string, v: string) => {
    d.profile = ''
    d.targets[k] = v
    if (k === 'KH') delete alt.HCO3
    delete alt[k]
    update()
  }
  const enabled = app.inventory.some((v, i) => i > 2 && v.on) || !!d.targets.Na || !!d.targets.K
  function slider(k: string) {
    const i = k === 'GH' ? (d.ghSource === 'Mg' ? 0 : 1) : basic.indexOf(k),
      s = salts[i],
      v = num(d.targets[k]),
      b =
        bottles.find((x) => x.i === (d.prefs.length ? d.prefs : pref())[i]) ??
        bottles.find((x) => salts[x.i].key === k)
    const factor = b ? b.c[k] / b.gl : 0
    return (
      <div className="slider" key={k} style={{ '--tone': s.color } as React.CSSProperties}>
        <div className="row">
          <b>
            <em>{symbols[k]}</em>{' '}
            {k === 'GH' ? 'Общая жёсткость' : ['Магний', 'Кальций', 'Щёлочность'][i]}
          </b>
          <small>
            {w.v[k] == null || d.add.includes(k) ? 'Добавить' : 'Цель'} · мг/л
            {['GH', 'KH'].includes(k) ? ' CaCO₃' : ''}
          </small>
        </div>
        <div className="row">
          <input
            aria-label={symbols[k] + ' ползунок'}
            type="range"
            min="0"
            max={k === 'GH' ? 200 : limit(k)}
            step=".1"
            value={v ?? 0}
            style={
              {
                '--fill': ((v ?? 0) * 100) / (k === 'GH' ? 200 : limit(k)) + '%',
              } as React.CSSProperties
            }
            onChange={(e) => edit(k, e.target.value)}
          />
          <Field obj={d.targets} k={k} label={symbols[k]} max={limit(k)} change={(x) => edit(k, x)} />
          <button aria-label={'Сбросить ' + k} onClick={() => edit(k, '')}>
            <RotateCcw />
          </button>
        </div>
        {c && (
          <div className="live-dose">
            {c.bottles.map(
              (item, j) =>
                item.c[k] > 0 && (
                  <span key={item.id}>
                    {salts[item.i].label} → <b>{fmt(c.result.actual[j], 5, 1)} мл</b>
                    {!d.exact && ' · ' + Math.round(c.result.actual[j] / num(item.step)!) + ' дел.'}
                  </span>
                ),
            )}
          </div>
        )}
        {b && k !== 'GH' && (
          <details className="equiv">
            <summary>{v == null ? 'Ввод по массе соли' : 'По массе соли'}</summary>
            <small>
              Эквивалент {v == null ? '—' : fmt(v / factor)} мг/л {formula(b.i, b.h)}
            </small>
            <Field
              obj={alt}
              k={k}
              label={formula(b.i, b.h) + ' мг соли/л'}
              change={(x) => {
                edit(k, num(x) == null ? '' : fmt(num(x)! * factor, 7))
                alt[k] = x
              }}
            />
            {k === 'Mg' && (
              <div className="actions">
                <button onClick={() => magnesiumOnly(fmt(24 * factor, 8))}>Только 24 мг/л соли</button>
                <button onClick={() => magnesiumOnly('24')}>Только 24 мг/л Mg²⁺</button>
              </div>
            )}
            <small>Эквивалент всей цели для этой формы. Дозировка учитывает исходную воду.</small>
          </details>
        )}
      </div>
    )
  }
  const hardness =
    !!d.ghSource && num(d.targets.Mg) == null && num(d.targets.Ca) == null && d.targets.GH !== undefined
  return (
    <article className="targets">
      <h2>Какую воду получить?</h2>
      <div className="row">
        <b>Объём воды, л</b>
        <a
          href="#water"
          onClick={(e) => {
            e.preventDefault()
            const el = document.querySelector<HTMLDetailsElement>('#water')!
            el.open = true
            el.scrollIntoView({ block: 'center' })
          }}
        >
          {d.source} · замеры
        </a>
      </div>
      <div className="volume">
        <Chips obj={d as unknown as Raw} k="volume" options={[0.25, 0.5, 0.75, 1, 1.5, 2, 3, 5]} />
        <Field obj={d as unknown as Raw} k="volume" label="Объём" unit="л" min={0.001} max={100} />
      </div>
      <div className="chips modes">
        {['Магний и кальций', 'Общая жёсткость'].map((name, i) => (
          <button
            key={i}
            className={hardness === !!i ? 'selected' : ''}
            onClick={() => {
              if (hardness === !!i) return
              if (i) {
                alt.oldMg = d.targets.Mg ?? ''
                alt.oldCa = d.targets.Ca ?? ''
                d.targets.GH = fmt(gh(num(d.targets.Mg) ?? 0, num(d.targets.Ca) ?? 0))
                delete d.targets.Mg
                delete d.targets.Ca
                d.ghSource = 'Mg'
              } else {
                delete d.targets.GH
                d.ghSource = ''
                d.targets.Mg = alt.oldMg ?? ''
                d.targets.Ca = alt.oldCa ?? ''
              }
              d.profile = ''
              d.add = d.add.filter((k) => !['GH', 'Mg', 'Ca'].includes(k))
              update()
            }}
          >
            {name}
          </button>
        ))}
      </div>
      <Select
        label="Рецепт"
        value={list.find((x) => x.name === d.profile)?.id ?? ''}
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
      {(d.targets.pH || d.targets.TDS) && (
        <p>
          Справочно · pH {d.targets.pH || '—'} · TDS {d.targets.TDS || '—'} ppm
        </p>
      )}
      {hardness && (
        <Select
          label="Чем повысить жёсткость"
          value={d.ghSource}
          set={(v) => (d.ghSource = v)}
          options={[
            ['Mg', 'Магний'],
            ['Ca', 'Кальций'],
          ]}
        />
      )}
      {(hardness ? ['GH', 'KH'] : basic).map(slider)}
      <Tick
        value={d.advanced}
        set={(v) => {
          d.advanced = v
          if (!v) {
            for (const k of [...(hardness ? [] : ['GH']), 'SO4', 'Cl', ...(enabled ? [] : ['Na', 'K'])])
              delete d.targets[k]
            d.profile = ''
          }
        }}
      >
        <SlidersHorizontal />
        Расширенные цели
      </Tick>
      {(enabled || d.advanced) && (
        <div className="grid">
          {(d.advanced ? ['Na', 'K', 'Cl', 'SO4', ...(hardness ? [] : ['GH'])] : ['Na', 'K']).map(
            (k) => (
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
            ),
          )}
        </div>
      )}
      {d.advanced && (
        <>
          {!hardness && (
            <Pick
              obj={d as unknown as Raw}
              k="ghSource"
              label="Если задана только GH"
              options={[['', 'Выберите источник'], 'Mg', 'Ca']}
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
          <small>
            Бикарбонатная модель. Совместное округление минимизирует ошибку по соседним делениям.
          </small>
          {keys
            .filter((k) => num(d.targets[k]) != null)
            .map((k) => (
              <Tick key={k} value={d.add.includes(k)} set={() => (d.add = toggle(d.add, k))}>
                {symbols[k]} · применять как добавку
              </Tick>
            ))}
        </>
      )}
      <button
        className="text"
        onClick={() => {
          d.targets = {}
          d.add = []
          d.profile = ''
          for (const k in alt) delete alt[k]
          update()
        }}
      >
        Очистить цели
      </button>
    </article>
  )
}
function Syringe({ fraction, color }: { fraction: number; color: string }) {
  return (
    <svg className="syringe" viewBox="0 0 128 25" aria-hidden="true">
      <g stroke="currentColor" strokeWidth="1.25" fill="none" strokeLinecap="round">
        <path d="M1 12h16m-6-2h6v4h-6zM17 5h84v14H17zM101 2v20m1-12h20v4h-20m21-10v16" />
        <rect
          x="18"
          y="6"
          width={82 * fraction}
          height="12"
          fill={color}
          fillOpacity=".63"
          stroke="none"
        />
        {Array.from({ length: 19 }, (_, i) => (
          <path key={i} d={'M' + (21.3 + i * 4.1) + ' 5v' + ((i + 1) % 5 ? 4 : 8)} />
        ))}
      </g>
    </svg>
  )
}
export function Composition({ c }: { c: Calculation }) {
  const { result: r, base, basis, targets, draft } = c
  return (
    <>
      <h3>Состав воды</h3>
      <small>мг/л · GH и KH в пересчёте на CaCO₃</small>
      <div className="matrix">
        {['Ион', 'База', 'Вклад', 'Итог', 'Цель', 'Δ'].map((x) => (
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
              <span title={basis[k]}>{fmt(base[k])}</span>
              <span>{fmt(a)}</span>
              <b>{fmt(v)}</b>
              <span>
                {t != null && (r.mix[k] == null || draft.add.includes(k)) ? '+' : ''}
                {fmt(t)}
              </span>
              <span>{fmt(r.delta[k])}</span>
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
        <summary>Исходные данные и точный прогноз</summary>
        {keys.map((k) => (
          <p key={k}>
            {symbols[k]} · {basis[k]} {fmt(base[k])} → {fmt(r.ideal.final[k], 4)} (добавка{' '}
            {fmt(r.ideal.added[k], 4)}) мг/л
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
  const mix =
    'Исходная вода ' + fmt(r.src, 4) + ' мл' + (d.dilute ? ' · Осмос ' + fmt(r.osm, 4) + ' мл' : '')
  const text = [
    (demo ? 'Демо • ' : '') + r.status,
    'До ' + fmt(L * 1000) + ' мл',
    mix,
    ...bottles.map((b, j) => formula(b.i, b.h) + ' ' + fmt(r.actual[j], 6) + ' мл'),
    ...r.warn,
  ].join('\n')
  return (
    <article className="result" aria-live="polite">
      <div className="row">
        <h2>
          <FlaskConical />
          Дозировка
        </h2>
        <b className="tag">{fmt(L * 1000)} мл</b>
      </div>
      <div className="mix">
        <Droplet />
        {mix}
      </div>
      {bottles.map((b, j) => {
        const dose = r.actual[j],
          tool = syringe(dose, num(b.cap)!, num(b.step)!),
          s = salts[b.i]
        return (
          <div className="dose" key={b.id}>
            <BottleIcon i={b.i} />
            <div className="grow">
              <div className="row">
                <b>{s.label}</b>
                <strong>
                  {fmt(dose, d.exact ? 7 : 5, 1)} <small>мл</small>
                </strong>
              </div>
              <div className="row">
                <small>{d.exact ? 'Без округления' : tool.marks + ' дел. × ' + b.step + ' мл'}</small>
                <Syringe fraction={tool.rest / num(b.cap)! || (dose ? 1 : 0)} color={s.color} />
              </div>
              <small>
                Расчёт {fmt(r.exact[j], 3)} мл · {tool.full ? tool.full + ' × ' + b.cap + ' мл + ' : ''}
                {fmt(tool.rest, 5)} мл {tool.full ? 'остаток' : 'в шприце'}
              </small>
            </div>
          </div>
        )
      })}
      {!bottles.length && (
        <p>
          Нет доступных бутылочек. <a href="#/concentrates">Добавить раствор</a>
        </p>
      )}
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
      <div className="status">
        {r.warn.length || r.status === 'Недостаточно данных' ? <Info /> : <CheckCircle2 />}
        <b>
          {r.status === 'Недостаточно данных' &&
          r.warn.length === 1 &&
          r.warn[0].startsWith('Известна только')
            ? 'Показаны добавки к исходной воде'
            : r.status}
        </b>
      </div>
      {r.warn.map((x, j) => (
        <small className="warn" key={j}>
          {x.startsWith('Известна только') ? 'Для прогноза итогового состава укажите замеры воды.' : x}
        </small>
      ))}
      {demo && (
        <small className="warn">
          Демо · <a href="#/concentrates">Настроить свои концентраты</a>
        </small>
      )}
      {!history && (
        <>
          <button className="primary full" onClick={() => fromCalc(c)}>
            <Bookmark />
            Сохранить рецепт
          </button>
          <div className="actions">
            <button onClick={() => copy(text)}>
              <Copy />
              Копировать дозировку
            </button>
            <button onClick={() => record(c)}>
              <NotebookPen />
              Оценить чай
            </button>
          </div>
        </>
      )}
      <hr />
      <details>
        <summary>Ионный состав и отклонения</summary>
        <Composition c={c} />
      </details>
      <details>
        <summary>Как считается?</summary>
        <p>
          Объём воды уменьшен на сумму доз. GH зависит от Mg²⁺ и Ca²⁺, KH отражает щёлочность. Обычное
          округление даёт до половины деления ошибки. Погрешности весов, шприца, чистоты и тестов
          добавляются отдельно.
        </p>
        {bottles.map((b) => (
          <p key={b.id}>
            {salts[b.i].label} · полшага ≈ {fmt(((b.strength || b.c.Na) * num(b.step)!) / 2 / L, 3)}{' '}
            мг/л {b.strength ? 'CaCO₃' : 'Na'}
          </p>
        ))}
        <p>
          Предпочтения {(d.prefs.length ? d.prefs : pref()).map((i) => salts[i]?.label).join(', ')}. GH
          целей{' '}
          {num(c.targets.Mg) != null && num(c.targets.Ca) != null
            ? fmt(gh(c.targets.Mg!, c.targets.Ca!))
            : '—'}{' '}
          мг/л CaCO₃.
        </p>
      </details>
      <details>
        <summary>Ограничения</summary>Берите питьевую воду. Добавляйте растворы по одному в прохладную
        воду, перемешивая после каждого. Доведите до объёма и нагрейте. Не смешивайте концентраты между
        собой. Расчёт до нагрева. Возможны осадок и изменение щёлочности. pH и TDS не прогнозируются.
        Минерализация не обеззараживает воду.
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
      {!app.done && (
        <section className="welcome">
          <h2>Попробуйте на примере</h2>
          <p>Двигайте ползунки или выберите рецепт.</p>
          <div className="actions">
            <button className="primary" onClick={() => (location.hash = '/concentrates')}>
              Мои концентраты <ArrowRight />
            </button>
            <button
              className="text"
              onClick={() => {
                app.done = true
                save('Доступен демо-расчёт')
              }}
            >
              Пропустить
            </button>
          </div>
        </section>
      )}
      <div className="columns">
        <section>
          <Targets c={c} />
          <details id="water" className="drawer">
            <summary>Исходная вода · {app.draft.source}</summary>
            <WaterCard />
          </details>
          <Volume />
        </section>
        <aside>{c ? <Result c={c} /> : <article role="alert">{error}</article>}</aside>
      </div>
    </>
  )
}
