import type { CSSProperties } from 'react'
import { useState } from 'react'
import { Star } from 'lucide-react'
import {
  app,
  save,
  open,
  close,
  go,
  update,
  say,
  fmt,
  local,
  toggle,
  Tick,
  Field,
  Pick,
  Submit,
  useStore,
 ask } from './ui'
import { now, uid, fullProfile, toRaw, available, type Recipe, type Calculation } from './state'
import {
  basic,
  keys,
  symbols,
  water,
  gh,
  num,
  invalid,
  formula,
  salts,
  type Raw,
  type Values,
} from './domain'
import { profiles, type Profile } from './profiles'
export const collection = () => [...profiles, ...app.recipes.filter((x) => !x.archived)]
export const pref = () => basic.map((k) => +app.settings[k])
export function apply(p: Recipe | Profile, full = false) {
  const d = app.draft,
    v = water(d.raw).v
  const targets = full && 'formula' in p ? fullProfile(p) : p.targets
  const add = 'add' in p ? [...p.add] : []
  const missing = Object.keys(targets).filter(
    (k) => keys.includes(k) && targets[k] != null && v[k] == null && !add.includes(k),
  )
  if (
    missing.length &&
    !confirm(
      'Нет замеров для: ' +
        missing.map((k) => symbols[k]).join(', ') +
        '. Рассчитать добавки к исходной воде? Итоговая концентрация для этих показателей неизвестна.',
    )
  )
    return
  d.profile = p.name + (full ? ' • полная формула' : '')
  d.targets = toRaw(targets)
  d.ghSource = 'ghSource' in p ? (p.ghSource ?? '') : ''
  d.add = [...add, ...missing]
  d.prefs = 'prefs' in p ? p.prefs : []
  d.advanced = Object.keys(targets).some(
    (k) => keys.includes(k) && !basic.includes(k) && targets[k] != null,
  )
  update()
  go('calculator')
}
function Editor({ p, edit }: { p: Recipe; edit: boolean }) {
  useStore()
  const ghOnly =
    num(editorTargets.GH) != null && num(editorTargets.Mg) == null && num(editorTargets.Ca) == null
  return (
    <>
      <Field obj={p as unknown as Raw} k="name" label="Название" text />
      <p className="soft">
        {Object.keys(editorTargets)
          .filter((k) => num(editorTargets[k]) != null)
          .map(
            (k) =>
              (symbols[k] || k) + (p.add.includes(k) ? ' +' : ' ') + fmt(num(editorTargets[k])),
          )
          .join(' · ') || 'Введите цели ниже'}
      </p>
      <Field obj={p as unknown as Raw} k="group" label="Напиток, вид чая или теги" text />
      <Field obj={p as unknown as Raw} k="aim" label="Комментарий" multi />
      <details open={Object.keys(p.targets).length === 0 ? true : undefined}>
        <summary>Цели и предпочтительные соли</summary>
        <small>Без отметки «Добавка» число означает итоговую концентрацию.</small>
        <div className="grid">
          {[...keys.filter((k) => k !== 'HCO3'), 'TDS', 'pH'].map((k) => (
            <div key={k}>
              <Field
                obj={editorTargets}
                k={k}
                label={
                  (symbols[k] || k) +
                  (k === 'pH' ? ' (справочно)' : k === 'TDS' ? ' ppm (справочно)' : ' мг/л') +
                  (['GH', 'KH'].includes(k) ? ' CaCO₃' : '')
                }
                max={limit(k)}
              />
              {keys.includes(k) && (
                <Tick value={p.add.includes(k)} set={() => (p.add = toggle(p.add, k))}>
                  Добавка
                </Tick>
              )}
            </div>
          ))}
        </div>
        {ghOnly && (
          <Pick
            obj={p as unknown as Raw}
            k="ghSource"
            label="За счёт чего поднять общую жёсткость?"
            options={[
              ['', 'Выберите источник'],
              ['Mg', 'Магний'],
              ['Ca', 'Кальций'],
            ]}
          />
        )}
        <Tick value={p.prefs.length} set={(x) => (p.prefs = x ? pref() : [])}>
          Запомнить предпочтительные соли
        </Tick>
        {!!p.prefs.length && <p>{p.prefs.map((i) => salts[i].label).join(' • ')}</p>}
      </details>
      <Submit
        click={() => {
          if (
            !p.name.trim() ||
            Object.keys(editorTargets).some((k) => invalid(editorTargets[k], limit(k)))
          )
            return say('Проверьте название и цели')
          const targets = Object.fromEntries(
            Object.entries(editorTargets).map(([k, v]) => [k, num(v)]),
          )
          if (!Object.values(targets).some((v) => v != null))
            return say('Укажите хотя бы одну цель')
          if (ghOnly && !p.ghSource) return say('Выберите магний или кальций для цели GH')
          if (
            app.recipes.some((x) => x.name === p.name && x.id !== p.id) &&
            !confirm('Уже есть рецепт с таким именем. Сохранить ещё один?')
          )
            return
          p.targets = targets
          p.updated = now()
          if (edit) app.recipes = app.recipes.map((x) => (x.id === p.id ? p : x))
          else app.recipes.unshift(p)
          save('Рецепт сохранён')
        }}
      >
        Сохранить рецепт
      </Submit>
    </>
  )
}
let editorTargets: Raw = {}
export const limit = (k: string) =>
  (({ Mg: 37.5, Ca: 105, KH: 155, pH: 14, TDS: 10000 }) as Record<string, number>)[k] ?? 1000
export function recipe(
  targets: Values,
  add: string[] = [],
  name = '',
  source?: Recipe | Profile,
  prefs: number[] = [],
  ghSource = '',
) {
  const edit = !!source && 'created' in source
  const p: Recipe = edit
    ? structuredClone(source)
    : {
        targets,
        ghSource: ghSource === 'Mg' || ghSource === 'Ca' ? ghSource : '',
        add: [...add],
        name,
        id: uid(),
        created: now(),
        updated: now(),
        aim: source?.aim ?? '',
        origin: 'Личный',
        url: source?.url ?? '',
        note: source?.note ?? '',
        group: source?.group ?? '',
        archived: false,
        prefs: [...prefs],
      }
  editorTargets = toRaw(targets)
  open(edit ? 'Изменить рецепт' : 'Сохранить как рецепт', <Editor p={p} edit={edit} />)
}
export function fromCalc(c: Calculation, result = false) {
  const keysToSave = result
    ? keys.filter((k) => !['GH', 'HCO3'].includes(k))
    : Object.keys(c.targets).filter((k) => c.targets[k] != null)
  const incomplete = keysToSave.some((k) => keys.includes(k) && c.result.final[k] == null)
  const add =
    result && incomplete
      ? keysToSave
      : result
        ? []
        : keysToSave.filter(
            (k) => keys.includes(k) && (c.draft.add.includes(k) || c.result.mix[k] == null),
          )
  recipe(
    result
      ? Object.fromEntries(
          keysToSave.map((k) => [k, incomplete ? c.result.added[k] : c.result.final[k]]),
        )
      : c.targets,
    add,
    (c.draft.profile || 'Мой профиль') + (result && incomplete ? ' • добавки' : ''),
    undefined,
    c.draft.prefs,
    c.draft.ghSource,
  )
}
export function Bars({ data, add = [] }: { data: Values; add?: string[] }) {
  return (
    <div className="bars">
      {basic.map((k, i) => (
        <div key={k}>
          <b>{symbols[k]}{add.includes(k) ? ' +' : ''}</b>
          <span>
            <i
              style={{
                width: Math.min(100, ((data[k] ?? 0) / [10, 20, 45][i]) * 100) + '%',
                background: salts[i].color,
              }}
            />
          </span>
          {fmt(data[k])}
        </div>
      ))}
    </div>
  )
}
const sections: [string, string][] = [['', 'Все'], ['mine', 'Личные'], ['fav', 'Избранное'], ['arch', 'Архив']]
const ghOf = (p: Recipe | Profile) =>
  p.targets.GH ?? (p.targets.Mg != null && p.targets.Ca != null ? gh(p.targets.Mg, p.targets.Ca) : null)

// Одна общая шкала на показатель, чтобы разница читалась без мысленного сравнения (DESIGN.md §4.4)
export function CompareProfiles({ list }: { list: (Recipe | Profile)[] }) {
  const shown = basic.includes('KH') ? [...basic, 'GH'] : basic
  const extra = ['Na', 'K', 'Cl', 'SO4', 'TDS', 'pH'].filter((k) =>
    list.some((p) => p.targets[k] != null),
  )
  return (
    <>
      <div className="compare-grid">
        {shown.map((k) => {
          const val = (p: Recipe | Profile) => (k === 'GH' ? ghOf(p) : p.targets[k])
          const mx = Math.max(1, ...list.map((p) => val(p) ?? 0))
          return (
            <div className="compare-row" key={k}>
              <b>{symbols[k] || k}</b>
              <div>
                {list.map((p) => {
                  const v = val(p)
                  return (
                    <div className="compare-bar" key={p.id} title={p.name}>
                      <span>{p.name}</span>
                      <i style={{ '--w': (mx > 0 ? ((v ?? 0) / mx) * 100 : 0) + '%' } as CSSProperties} />
                      <small>{fmt(v)}</small>
                    </div>
                  )
                })}
              </div>
            </div>
          )
        })}
      </div>
      <small>
        Шкала подбирается под каждый показатель · KH и GH в пересчёте на CaCO₃. Прочерк — показатель не задан.
      </small>
      {!!extra.length && (
        <table className="metrics">
          <thead>
            <tr>
              <th>Показатель</th>
              {list.map((p) => (
                <th key={p.id}>{p.name}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {extra.map((k) => (
              <tr key={k}>
                <th scope="row">{symbols[k] || k}</th>
                {list.map((p) => (
                  <td key={p.id}>{fmt(p.targets[k])}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  )
}
function RecipeDetails(p: Recipe | Profile) {
  const mine = 'created' in p,
    star = app.favorites.includes(p.id),
    form = 'formula' in p ? p.formula : null,
    ids = available(app).map((b) => b.i),
    missing = form?.grams.filter(([i]) => !ids.includes(i)).map(([i]) => salts[i].label) ?? [],
    rows: [string, number | null | undefined, string][] = [
      ['Mg²⁺', p.targets.Mg, 'мг/л'],
      ['Ca²⁺', p.targets.Ca, 'мг/л'],
      ['KH', p.targets.KH, 'мг/л CaCO₃'],
      ['GH', ghOf(p), 'мг/л CaCO₃'],
      ...['Na', 'K', 'Cl', 'SO4'].map(
        (k) => [symbols[k], p.targets[k], 'мг/л'] as [string, number | null | undefined, string],
      ),
      ['TDS', p.targets.TDS, 'ppm (справочно)'],
      ['pH', p.targets.pH, ' (справочно)'],
    ]
  open(p.name, <>
    {p.aim && <p className="lede">{p.aim}</p>}
    <Bars data={p.targets} add={mine ? p.add : []} />
    <table className="metrics">
      <tbody>
        {rows
          .filter(([, v]) => v != null)
          .map(([k, v, unit]) => (
            <tr key={k}>
              <th scope="row">{k}</th>
              <td>{fmt(v)}</td>
              <td className="unit">{unit}</td>
            </tr>
          ))}
      </tbody>
    </table>
    <p className="muted">
      {p.origin}
      {mine ? ' · изменён ' + local(p.updated) : ''}
      {p.group ? ' · ' + p.group : ''}
    </p>
    {'prefs' in p && !!p.prefs.length && (
      <p>Предпочтительные соли: {p.prefs.map((i: number) => salts[i].label).join(', ')}</p>
    )}
    {p.note && <p className="note">{p.note}</p>}
    {p.url.startsWith('https://') && (
      <a href={p.url} rel="noreferrer" target="_blank">
        Первоисточник ↗
      </a>
    )}
    {form && (
      <p>
        Оригинальная рецептура: {fmt(form.litres, 4)} л × {form.dilution} ·{' '}
        {form.grams.map(([i, h, g]) => formula(i, h) + ' ' + fmt(g, 5) + ' г').join(', ')}
      </p>
    )}
    {form && (
      <>
        <p className="muted">
          Полный состав из граммовок:{' '}
          {Object.entries(fullProfile(p as Profile))
            .map(([k, v]) => symbols[k] + ' ' + fmt(v))
            .join(' · ')}{' '}
          мг/л
        </p>
        {missing.length ? (
          <p className="bad">Нужны растворы: {missing.join(', ')}. При адаптации могут измениться Na, K, Cl и SO₄.</p>
        ) : (
          <button onClick={() => apply(p, true)}>
            {form.grams.some(([i]) => available(app).some((b) => b.i === i && b.status === 'Демо'))
              ? 'Рассчитать полный состав с демо-растворами'
              : 'Рассчитать полный состав'}
          </button>
        )}
      </>
    )}
    <footer>
      {!('archived' in p && p.archived) && (
        <button className="primary" onClick={() => apply(p)}>
          {mine ? 'Применить рецепт' : 'Применить базовый профиль'}
        </button>
      )}
      <button onClick={() => recipe(p.targets, [], p.name, p)}>
        {mine ? 'Изменить' : 'Скопировать в личные'}
      </button>
      <button
        onClick={() => {
          app.favorites = toggle(app.favorites, p.id)
          update()
          close()
        }}
      >
        <Star fill={star ? 'currentColor' : 'none'} />
        {star ? 'Убрать из избранного' : 'В избранное'}
      </button>
      {mine && (
        <button
          onClick={async () => {
            if (await ask('Архив', (p as Recipe).archived ? 'Вернуть «' + p.name + '» из архива в список?' : 'Перенести «' + p.name + '» в архив?', (p as Recipe).archived ? 'Вернуть' : 'В архив', false)) {
              ;(p as Recipe).archived = !(p as Recipe).archived
              update()
              close()
            }
          }}
        >
          {(p as Recipe).archived ? 'Вернуть из архива' : 'В архив'}
        </button>
      )}
      {mine && (p as Recipe).archived && (
        <button
          className="bad"
          onClick={async () => {
            if (await ask('Удаление', 'Удалить рецепт «' + p.name + '»? Отменить это нельзя.', 'Удалить')) {
              app.recipes = app.recipes.filter((x) => x.id !== p.id)
              update()
              close()
            }
          }}
        >
          Удалить из архива
        </button>
      )}
    </footer>
  </>)
}
function Row({
  p,
  pick,
  choose,
}: {
  p: Recipe | Profile
  pick: string[]
  choose: (x: string[]) => void
}) {
  const star = app.favorites.includes(p.id)
  return (
    <tr>
      <th scope="row">
        <label className="tick">
          <input
            type="checkbox"
            checked={pick.includes(p.id)}
            aria-label={'Отметить ' + p.name}
            onChange={() => choose(toggle(pick, p.id))}
          />
        </label>
        <button className="text name" onClick={() => RecipeDetails(p)}>
          {p.name}
        </button>
        <small className="who">
          {p.group || 'вид не указан'} · {p.origin}
          {'created' in p ? ' · ' + local(p.created) : ''}
        </small>
        <small className="row-mini">
          {fmt(p.targets.Mg)} Mg · {fmt(p.targets.Ca)} Ca · {fmt(p.targets.KH)} KH
        </small>
      </th>
      <td className="num">{fmt(p.targets.Mg)}</td>
      <td className="num">{fmt(p.targets.Ca)}</td>
      <td className="num">{fmt(p.targets.KH)}</td>
      <td className="num" data-hide>{fmt(ghOf(p))}</td>
      <td data-hide>
        <button
          className="key"
          aria-pressed={star}
          aria-label={'Избранное: ' + p.name}
          onClick={() => {
            app.favorites = toggle(app.favorites, p.id)
            update()
          }}
        >
          <Star fill={star ? 'currentColor' : 'none'} />
        </button>
      </td>
      <td data-hide>
        {!('archived' in p && p.archived) && (
          <button onClick={() => apply(p)}>
            Применить
          </button>
        )}
      </td>
    </tr>
  )
}
export function Recipes() {
  const [f] = useState<Raw>({ section: '' }),
    all = [...profiles, ...app.recipes],
    [pick, choose] = useState<string[]>([])
  const list = all.filter((p) => {
    const t = p.targets,
      g = ghOf(p),
      archived = 'archived' in p && p.archived
    return (
      (!f.q || (p.name + p.group + p.aim).toLowerCase().includes(f.q.toLowerCase())) &&
      (!f.group || p.group === f.group) &&
      (!f.origin || p.origin === f.origin) &&
      (f.section === 'arch' ? archived : !archived) &&
      (f.section !== 'mine' || 'created' in p) &&
      (f.section !== 'fav' || app.favorites.includes(p.id)) &&
      [g, t.KH, t.TDS, t.pH].every((v, i) => {
        const k = ['GH', 'KH', 'TDS', 'pH'][i]
        return (
          (!f[k + 'min'] || (v != null && v >= Number(num(f[k + 'min'])))) &&
          (!f[k + 'max'] || (v != null && v <= Number(num(f[k + 'max']))))
        )
      })
    )
  })
  if (f.order === 'По названию') list.sort((a, b) => a.name.localeCompare(b.name))
  if (f.order === 'По дате')
    list.sort((a, b) =>
      ('created' in b ? b.created : '').localeCompare('created' in a ? a.created : ''),
    )
  const chosen = list.filter((p) => pick.includes(p.id))
  const reset = () => {
    for (const key of Object.keys(f)) delete f[key]
    f.section = ''
    update()
  }
  return (
    <>
      <div className="catalog-bar">
        <div className="grow">
          <Field obj={f} k="q" label="Поиск" placeholder="Название, вид чая или комментарий" text />
        </div>
        <Pick
          obj={f}
          k="group"
          label="Вид чая"
          options={[['', 'Все виды'], ...new Set(all.map((x) => x.group).filter(Boolean))]}
        />
        <button className="primary" onClick={() => recipe({})}>
          Создать рецепт
        </button>
      </div>
      <div className="chips">
        {sections.map(([k, n]) => (
          <button
            key={k}
            aria-pressed={f.section === k}
            className={f.section === k ? 'selected' : ''}
            onClick={() => {
              f.section = k
              update()
            }}
          >
            {n}
          </button>
        ))}
      </div>
      <details className="filters">
        <summary>Фильтры и сортировка</summary>
        <div className="grid triple">
          <Pick
            obj={f}
            k="origin"
            label="Происхождение"
            options={[['', 'Все рецепты'], ...new Set(all.map((x) => x.origin))]}
          />
          <Pick
            obj={f}
            k="order"
            options={[['', 'Как в каталоге'], 'По названию', 'По дате']}
            label="Порядок"
          />
          {['GH', 'KH', 'TDS', 'pH'].flatMap((k) =>
            ['min', 'max'].map((m, i) => (
              <Field
                key={k + m}
                obj={f}
                k={k + m}
                label={k + (i ? ' до' : ' от') + (k === 'TDS' ? ' ppm' : k === 'pH' ? '' : ' мг/л CaCO₃')}
              />
            )),
          )}
        </div>
        <button className="text" onClick={reset}>
          Сбросить фильтры
        </button>
      </details>
      {!list.length && (
        <article className="sheet">
          <p>
            {f.section === 'arch' && !app.recipes.some((p) => p.archived)
              ? 'В архиве пока нет рецептов.'
              : 'Нет рецептов по выбранным фильтрам.'}
          </p>
          <button onClick={reset}>Сбросить фильтры</button>
        </article>
      )}
      {!!list.length && (
        <div className="table-wrap">
        <table className="catalog">
          <caption className="sr-only">Каталог минеральных профилей</caption>
          <thead>
            <tr>
              <th>Рецепт</th>
              <th>Mg, мг/л</th>
              <th>Ca, мг/л</th>
              <th>KH, CaCO₃</th>
              <th data-hide>GH, CaCO₃</th>
              <th data-hide>Избранное</th>
              <th data-hide>Действие</th>
            </tr>
          </thead>
          <tbody>
            {list.map((p) => (
              <Row key={p.id} p={p} pick={pick} choose={choose} />
            ))}
          </tbody>
        </table>
        </div>
      )}
      {chosen.length > 1 && (
        <button
          className="primary full"
          onClick={() => open('Сравнение рецептов', <CompareProfiles list={chosen} />)}
        >
          Сравнить рецепты ({chosen.length})
        </button>
      )}
    </>
  )
}
