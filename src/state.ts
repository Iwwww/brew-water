import { z } from 'zod'
import {
  salts,
  stock,
  water,
  solve,
  keys,
  num,
  invalid,
  zero,
  gh,
  validTool,
  type Raw,
  type Values,
} from './domain'
import { type Profile } from './profiles'
const str = z.string().max(50000),
  n = z.number(),
  id = str.min(1),
  date = z.iso.datetime(),
  raw = z.record(str, str),
  values = z.record(str, n.nullable()),
  nums = z.record(str, n),
  idx = n.int().min(0).max(6)
const bottle = z
  .object({
    id,
    i: idx,
    h: n.int().nonnegative(),
    ml: n.positive(),
    g: n.positive(),
    gl: n.positive(),
    purity: n.nullable(),
    c: nums,
    mode: str,
    temp: n,
    verified: z.boolean(),
    limit: n,
    strength: n,
    created: date,
    note: str,
    status: z.enum(['План', 'Готов', 'Архив', 'Демо']),
    cap: str,
    step: str,
    solvent: str,
  })
  .refine((b) => {
    try {
      const real = stock(b.i, b.h, b.ml, b.g, b.purity, 'г', b.temp, true)
      return (
        keys.every((k) => Math.abs(real.c[k] - b.c[k]) < 1e-7) &&
        Math.abs(b.gl - real.gl) < 1e-7 &&
        Math.abs(b.strength - real.strength) < 1e-7
      )
    } catch {
      return false
    }
  })
const recipe = z.object({
  id,
  name: id,
  ghSource: z.enum(['Mg', 'Ca', '']).optional(),
  group: str,
  aim: str,
  targets: values,
  add: str.array(),
  prefs: idx.array(),
  created: date,
  updated: date,
  archived: z.boolean(),
  origin: str,
  note: str,
  url: str,
})
const measure = z.object({
  id,
  source: id,
  created: date,
  raw,
  canonical: values,
  basis: raw,
})
const draft = z.object({
  raw,
  source: id,
  ro: raw,
  volume: str,
  targets: raw,
  add: str.array(),
  profile: str,
  prefs: idx.array(),
  dilute: z.boolean(),
  customRO: z.boolean(),
  exact: z.boolean(),
  advanced: z.boolean(),
  disabled: idx.array(),
  choices: raw,
  ghSource: str,
})
const forecast = { src: n, osm: n, final: values, added: nums }
const result = z.object({
  ...forecast,
  ideal: z.object(forecast),
  exact: n.array(),
  actual: n.array(),
  warn: str.array(),
  status: str,
  total: n,
  delta: values,
  mix: values,
})
const experiment = z
  .object({
    id,
    created: date,
    data: raw,
    post: raw,
    postValues: values,
    engine: str,
    draft,
    base: values,
    basis: raw,
    targets: values,
    bottles: bottle.array(),
    result,
  })
  .refine(
    (e) =>
      e.bottles.length === e.result.actual.length && e.bottles.length === e.result.exact.length,
  )
const schema = z.object({
  schemaVersion: z.literal(1),
  settings: raw,
  inventory: raw.array().length(7),
  sources: id.array().min(1),
  done: z.boolean(),
  draft,
  stocks: bottle.array(),
  recipes: recipe.array(),
  measurements: measure.array(),
  experiments: experiment.array(),
  favorites: str.array(),
})
export type State = z.infer<typeof schema>
export type Bottle = z.infer<typeof bottle>
export type Recipe = z.infer<typeof recipe>
export type Experiment = z.infer<typeof experiment>
export type Measurement = z.infer<typeof measure>
export const now = () => new Date().toISOString(),
  uid = () => crypto.randomUUID()
export function initial(): State {
  return {
    schemaVersion: 1,
    settings: {
      theme: 'Системная',
      scale: '0,01',
      step: '0,1',
      cap: '2',
      ml: '500',
      nominal: '10',
      volume: '0,5',
      unit: 'мг/л',
      format: 'Запятая',
      source: 'Дом',
      Mg: '0',
      Ca: '1',
      KH: '2',
      demo: '1',
    },
    inventory: salts.map((s, i) => ({
      on: i < 3 ? '1' : '',
      h: String(s.typical),
      purity: '',
      confirmed: '',
      mode: i === 6 ? 'г/л' : 'Номинал',
      value: i === 5 ? '0,5' : '10',
      ml: '500',
      temp: '20',
      solvent: 'Осмос',
    })),
    sources: ['Дом', 'Работа', 'Осмос', 'Бутилированная'],
    done: false,
    draft: {
      raw: {},
      ro: {},
      source: 'Дом',
      volume: '0,5',
      targets: { Mg: '4,86', Ca: '8,01', KH: '20' },
      profile: '',
      add: [],
      prefs: [],
      dilute: false,
      customRO: false,
      exact: false,
      advanced: false,
      disabled: [],
      choices: {},
      ghSource: '',
    },
    stocks: [],
    recipes: [],
    measurements: [],
    experiments: [],
    favorites: [],
  }
}
export function parseBackup(text: string) {
  if (new Blob([text]).size > 10 * 1024 * 1024) throw Error('Файл больше 10 МБ')
  const obj = JSON.parse(text, (k, v) => {
    if (['__proto__', 'constructor', 'prototype'].includes(k)) throw Error('Недопустимый ключ')
    return v
  })
  if (obj?.schemaVersion !== 1) throw Error('Неизвестная версия данных')
  const a = schema.parse(obj)
  if (
    !Object.keys(initial().settings).every((k) => Object.hasOwn(a.settings, k)) ||
    !a.sources.includes(a.draft.source) ||
    !a.sources.includes(a.settings.source) ||
    a.inventory.some(
      (v, i) =>
        !salts[i].forms[+v.h] ||
        !Object.keys(initial().inventory[i]).every((k) => Object.hasOwn(v, k)),
    )
  )
    throw Error('Неполные настройки')
  for (const list of [a.stocks, a.recipes, a.measurements, a.experiments])
    if (new Set(list.map((x) => x.id)).size !== list.length) throw Error('Повторяющийся ID')
  return a
}
export function merge(a: State, b: State) {
  const out = structuredClone(a)
  out.sources = [...new Set([...a.sources, ...b.sources])]
  const ids = new Map<string, string>()
  for (const key of ['stocks', 'recipes', 'measurements', 'experiments'] as const) {
    const list: { id: string }[] = out[key]
    for (const row of structuredClone(b[key])) {
      const other = list.find((x) => x.id === row.id)
      if (other && stableJson(other) === stableJson(row)) continue
      if (other) {
        ids.set(row.id, uid())
        row.id = ids.get(row.id)!
      }
      if ('bottles' in row) {
        row.bottles.forEach((x) => (x.id = ids.get(x.id) ?? x.id))
        for (const k in row.draft.choices)
          row.draft.choices[k] = ids.get(row.draft.choices[k]) ?? row.draft.choices[k]
      }
      list.push(row)
    }
  }
  out.favorites = [...new Set([...a.favorites, ...b.favorites.map((id) => ids.get(id) ?? id)])]
  return out
}
export const storageKey =
  'tea-water-lab:v1:' +
  (typeof location === 'undefined' ? '' : location.pathname.replace(/index\.html$/, ''))
function stableJson(value: unknown) {
  return JSON.stringify(value, (_, entry: unknown) => {
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) return entry
    return Object.fromEntries(
      Object.keys(entry)
        .sort()
        .map((key) => [key, (entry as Record<string, unknown>)[key]]),
    )
  })
}
export function load() {
  let text: string | null = null
  try {
    text = localStorage.getItem(storageKey)
    return {
      state: text === null ? initial() : parseBackup(text),
      error: '',
      fresh: text === null,
      recovery: null,
    }
  } catch {
    return {
      state: initial(),
      fresh: false,
      recovery: text,
      error:
        text === null
          ? 'Хранилище недоступно. Новые данные не сохраняются автоматически.'
          : 'Сохранённые данные не удалось открыть. Они не изменены. В настройках можно скачать их исходную копию.',
    }
  }
}
export const toRaw = (v: Values) =>
  Object.fromEntries(Object.entries(v).map(([k, n]) => [k, n == null ? '' : String(n)])) as Raw
export function fullProfile(p: Profile) {
  const t = zero(),
    f = p.formula!
  for (const [i, h, g] of f.grams) {
    const s = stock(i, h, 1000, g, null, 'г')
    for (const k of keys) t[k] += (s.c[k] * 1000) / (f.litres * f.dilution)
  }
  return Object.fromEntries(Object.entries(t).filter(([k]) => !['GH', 'HCO3'].includes(k)))
}
export function available(a: State) {
  const d = a.draft,
    s = a.settings
  return a.inventory.flatMap((item, i) => {
    if (!item.on || d.disabled.includes(i)) return []
    const list = a.stocks.filter((x) => x.i === i && x.status === 'Готов')
    let b = list.find((x) => x.id === d.choices[i]) ?? list[0]
    if (!b && s.demo)
      b = {
        ...stock(i, +item.h, 500, i === 5 ? 0.5 : 10, null, i === 6 ? 'г/л' : 'Номинал'),
        id: 'demo' + i,
        status: 'Демо',
        created: now(),
        note: '',
        cap: '',
        step: '',
        solvent: 'Осмос',
      }
    return b ? [{ ...b, cap: b.cap || s.cap, step: b.step || s.step }] : []
  })
}
export function calculate(a: State) {
  const d = a.draft,
    s = a.settings,
    w = water(d.raw),
    r = water(d.ro),
    errors = [...w.errors],
    t: Values = {}
  const preferred = d.prefs.length ? d.prefs : [+s.Mg, +s.Ca, +s.KH]
  const blocked = [...w.blocked]
  if (d.dilute && d.customRO) {
    blocked.push(...r.blocked)
    errors.push(...r.errors.map((e) => 'Осмос • ' + e))
  }
  for (const k of keys) {
    const max = ({ Mg: 37.5, Ca: 105, KH: 155 } as Record<string, number>)[k] ?? 1000
    if (invalid(d.targets[k], max)) {
      errors.push('Проверьте цель ' + k)
      blocked.push(k)
    }
    t[k] = num(d.targets[k], max)
  }
  if (t.GH != null && t.GH + 0.01 < gh(t.Mg ?? 0, t.Ca ?? 0))
    throw Error('Цель GH ниже вклада заданных Mg и Ca. Измените GH или очистите ионные цели.')
  if (t.GH != null && t.Ca != null && t.Mg != null) {
    if (Math.abs(t.GH - gh(t.Mg, t.Ca)) > 0.01)
      throw Error('Цели GH и Mg/Ca противоречат друг другу. Очистите GH или один из ионов.')
    t.GH = null
  }
  if (t.GH != null && t.Mg == null && t.Ca == null && !d.ghSource)
    throw Error('Выберите источник GH в дополнительных целях')
  if (blocked.some((k) => ['Mg', 'Ca'].includes(k))) blocked.push('GH')
  const bottles = available(a).filter((b) => {
    const salt = salts[b.i]
    if (t.GH != null && t.Mg == null && t.Ca == null && b.c.GH && salt.a !== d.ghSource)
      return false
    if (blocked.some((k) => b.c[k] && d.targets[k])) return false
    if (!validTool(num(b.cap) ?? 0, num(b.step) ?? 0)) {
      errors.push('Проверьте шприц ' + salt.label)
      return false
    }
    if (!b.verified || b.solvent !== 'Осмос')
      errors.push(salt.label + ': температура вне каталога или не учтены ионы растворителя')
    return true
  })
  const targets: Values = {
    ...t,
    TDS: num(d.targets.TDS, 10000),
    pH: num(d.targets.pH, 14),
  }
  if (d.profile) {
    for (const k of keys)
      if (t[k] != null && w.v[k] == null && !d.add.includes(k)) {
        errors.push(k + ' неизвестен. Подтвердите добавку в расширенных целях.')
        blocked.push(k)
      }
  }
  for (const k of blocked) t[k] = null
  const res = solve(
    num(d.volume) ?? 0,
    w.v,
    t,
    bottles.map((b) => ({ ...b, cap: num(b.cap)!, step: num(b.step)! })),
    {
      preferred,
      ro: d.dilute ? (d.customRO ? r.v : zero()) : undefined,
      add: d.add,
      exact: d.exact,
      advanced: d.advanced,
    },
  )
  if (errors.length) {
    res.warn.unshift(...errors)
    res.status = 'Недостаточно данных'
  }
  return {
    result: res,
    bottles,
    targets,
    base: w.v,
    basis: w.basis,
    draft: { ...d, prefs: preferred },
    engine: '1.0.0',
  }
}
export type Calculation = ReturnType<typeof calculate>
