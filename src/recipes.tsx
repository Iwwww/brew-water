import { useState } from 'react'
import { Star, Heart, BookOpen } from 'lucide-react'
import {
  app,
  save,
  open,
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
} from './ui'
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
    !confirm('Нет исходных данных для ' + missing.join(', ') + '. Применить эти цели как добавки?')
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
  return (
    <>
      <Field obj={p as unknown as Raw} k="name" label="Название" text />
      <p className="soft">
        {Object.keys(editorTargets)
          .filter((k) => num(editorTargets[k]) != null)
          .map((k) => (symbols[k] || k) + (p.add.includes(k) ? ' +' : ' ') + fmt(num(editorTargets[k])))
          .join(' · ') || 'Введите цели ниже'}
      </p>
      <Field obj={p as unknown as Raw} k="group" label="Виды чая и теги" text />
      <Field obj={p as unknown as Raw} k="aim" label="Комментарий" multi />
      <details open={Object.keys(p.targets).length === 0 ? true : undefined}>
        <summary>Цели и предпочтительные соли</summary>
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
          p.targets = Object.fromEntries(Object.entries(editorTargets).map(([k, v]) => [k, num(v)]))
          if (!Object.values(p.targets).some((v) => v != null)) return say('Укажите хотя бы одну цель')
          if (
            app.recipes.some((x) => x.name === p.name && x.id !== p.id) &&
            !confirm('Уже есть рецепт с таким именем. Сохранить ещё один?')
          )
            return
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
export function Bars({ data }: { data: Values }) {
  return (
    <div className="bars">
      {basic.map((k, i) => (
        <div key={k}>
          <b>{symbols[k]}</b>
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
export function Recipes() {
  const [f] = useState<Raw>({}),
    all = [...profiles, ...app.recipes],
    ids = available(app).map((b) => b.i)
  const list = all.filter((p) => {
    const t = p.targets,
      g = t.GH ?? (t.Mg != null && t.Ca != null ? gh(t.Mg, t.Ca) : null)
    return (
      (!f.q || (p.name + p.group + p.aim).toLowerCase().includes(f.q.toLowerCase())) &&
      (!f.group || p.group === f.group) &&
      (!f.origin || p.origin === f.origin) &&
      (!f.fav || app.favorites.includes(p.id)) &&
      Boolean(f.archive) === ('archived' in p && p.archived) &&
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
  return (
    <>
      <article>
        <div className="grid triple">
          <Field obj={f} k="q" label="Поиск" placeholder="Название или тег" text />
          <Pick
            obj={f}
            k="group"
            label="Вид чая"
            options={[['', 'Все виды'], ...new Set(all.map((x) => x.group).filter(Boolean))]}
          />
          <Pick
            obj={f}
            k="origin"
            label="Происхождение"
            options={[['', 'Все рецепты'], ...new Set(all.map((x) => x.origin))]}
          />
        </div>
        <div className="actions">
          <Tick value={f.fav} set={(v) => (f.fav = v ? '1' : '')}>
            <Heart />
            Избранное
          </Tick>
          <Tick value={f.archive} set={(v) => (f.archive = v ? '1' : '')}>
            Архив
          </Tick>
          <button onClick={() => recipe({})}>Создать рецепт</button>
        </div>
        <details>
          <summary>Диапазоны GH, KH, TDS, pH и сортировка</summary>
          <div className="grid">
            {['GH', 'KH', 'TDS', 'pH'].flatMap((k) =>
              ['min', 'max'].map((m, i) => (
                <Field
                  key={k + m}
                  obj={f}
                  k={k + m}
                  label={
                    k + (i ? ' до' : ' от') + (k === 'TDS' ? ' ppm' : k === 'pH' ? '' : ' мг/л CaCO₃')
                  }
                />
              )),
            )}
            <Pick
              obj={f}
              k="order"
              options={[['', 'Как в каталоге'], 'По названию', 'По дате']}
              label="Порядок"
            />
          </div>
        </details>
      </article>
      {!list.length && <p>Нет подходящих рецептов</p>}
      <section className="cards">
        {list.map((p) => {
          const personal = 'created' in p,
            star = app.favorites.includes(p.id),
            form = 'formula' in p ? p.formula : null
          const missing = form?.grams.filter(([i]) => !ids.includes(i)).map(([i]) => salts[i].label)
          return (
            <article key={p.id}>
              <div className="row">
                <span className="tag">{p.origin}</span>
                <button
                  aria-label="Избранное"
                  onClick={() => {
                    app.favorites = toggle(app.favorites, p.id)
                    update()
                  }}
                >
                  <Star fill={star ? 'currentColor' : 'none'} />
                </button>
              </div>
              <h2>{p.name}</h2>
              <small>
                {p.group} {personal && ' · ' + local(p.created)}
              </small>
              <p>{p.aim}</p>
              <Bars data={p.targets} />
              <small>мг/л · KH по CaCO₃</small>
              {personal && (
                <p>
                  {Object.entries(p.targets)
                    .filter(([, v]) => v != null)
                    .map(([k, v]) => (symbols[k] || k) + (p.add.includes(k) ? ' +' : ' ') + fmt(v))
                    .join(' · ')}
                </p>
              )}
              <details>
                <summary>Состав и происхождение</summary>
                <p>{p.note}</p>
                {p.url.startsWith('https://') && (
                  <a href={p.url} rel="noreferrer" target="_blank">
                    Открыть источник ↗
                  </a>
                )}
                {form && (
                  <>
                    <p>
                      {fmt(form.litres, 4)} л × {form.dilution} ·{' '}
                      {form.grams.map(([i, h, g]) => formula(i, h) + ' ' + fmt(g, 5) + ' г').join(', ')}
                    </p>
                    <p>
                      {Object.entries(fullProfile(p as Profile))
                        .map(([k, v]) => symbols[k] + ' ' + fmt(v))
                        .join(' · ')}{' '}
                      мг/л
                    </p>
                    {missing?.length ? (
                      <small>
                        Нужны растворы {missing.join(', ')}. При адаптации могут измениться Na, K, Cl и
                        SO₄.
                      </small>
                    ) : (
                      <button onClick={() => apply(p, true)}>Применить полную формулу</button>
                    )}
                  </>
                )}
                {personal && <small>Изменён {local(p.updated)}</small>}
              </details>
              <footer>
                {!f.archive && (
                  <button className="primary" onClick={() => apply(p)}>
                    Применить
                  </button>
                )}
                <button onClick={() => recipe(p.targets, [], p.name, p)}>
                  <BookOpen />
                  {personal ? 'Изменить' : 'В личные'}
                </button>
                {personal && (
                  <>
                    <button
                      onClick={() => {
                        if (confirm(p.archived ? 'Восстановить?' : 'Перенести в архив?')) {
                          p.archived = !p.archived
                          update()
                        }
                      }}
                    >
                      {p.archived ? 'Вернуть' : 'В архив'}
                    </button>
                    {p.archived && (
                      <button
                        onClick={() => {
                          if (confirm('Удалить рецепт?')) {
                            app.recipes = app.recipes.filter((x) => x.id !== p.id)
                            update()
                          }
                        }}
                      >
                        Удалить
                      </button>
                    )}
                  </>
                )}
              </footer>
            </article>
          )
        })}
      </section>
    </>
  )
}
