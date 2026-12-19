export type Values = Record<string, number | null>
export type Raw = Record<string, string>
export const mass: Record<string, number> = {
  Mg: 24.305,
  Ca: 40.078,
  Na: 22.98977,
  K: 39.0983,
  Cl: 35.45,
  SO4: 96.06,
  HCO3: 61.0168,
}
export const ions = Object.keys(mass),
  keys = [...ions, 'GH', 'KH'],
  basic = ['Mg', 'Ca', 'KH']
export const eq = 100.0869,
  deg = 17.848,
  bicarb = (mass.HCO3 * 2) / eq
export const gh = (mg: number, ca: number) => eq * (mg / mass.Mg + ca / mass.Ca)
export const symbols: Raw = {
  Mg: 'Mg²⁺',
  Ca: 'Ca²⁺',
  Na: 'Na⁺',
  K: 'K⁺',
  Cl: 'Cl⁻',
  SO4: 'SO₄²⁻',
  HCO3: 'HCO₃⁻',
  GH: 'GH',
  KH: 'KH',
}
function salt(
  name: string,
  label: string,
  color: string,
  forms: number[],
  hydrates: number[],
  a: string,
  b: string,
  limit: number,
  typical = 0,
) {
  return {
    name,
    label,
    color,
    forms,
    hydrates,
    a,
    b,
    limit,
    typical,
    key: a === 'Mg' || a === 'Ca' ? a : b === 'HCO3' ? 'KH' : 'Na',
    factor: a === 'Mg' || a === 'Ca' ? eq : b === 'HCO3' ? eq / 2 : 0,
  }
}
export const salts = [
  salt('Сульфат магния', 'MgSO₄', '#258568', [120.37, 138.38, 246.47], [0, 1, 7], 'Mg', 'SO4', 150, 2),
  salt('Хлорид кальция', 'CaCl₂', '#487fca', [110.98, 147.02, 219.08], [0, 2, 6], 'Ca', 'Cl', 250, 1),
  salt('Гидрокарбонат натрия', 'NaHCO₃', '#cb8728', [84.0066], [0], 'Na', 'HCO3', 60),
  salt('Гидрокарбонат калия', 'KHCO₃', '#8863bf', [100.115], [0], 'K', 'HCO3', 120),
  salt('Хлорид магния', 'MgCl₂', '#21889c', [95.21, 203.3], [0, 6], 'Mg', 'Cl', 200, 1),
  salt('Сульфат кальция', 'CaSO₄', '#b55777', [136.14, 172.17], [0, 2], 'Ca', 'SO4', 1.5, 1),
  salt('Хлорид натрия', 'NaCl', '#95704e', [58.443], [0], 'Na', 'Cl', 180),
]
export function formula(i: number, h: number) {
  const n = salts[i].hydrates[h]
  return salts[i].label + (n ? '·' + (n === 1 ? '' : n) + 'H₂O' : '')
}
export function num(v: unknown, max = 1e5, min = 0) {
  if (v == null || String(v).trim() === '') return null
  const t = String(v).trim().replace(',', '.')
  const n = Number(t)
  return (typeof v === 'number' || /^(?:\d+\.?\d*|\.\d+)$/.test(t)) &&
    Number.isFinite(n) &&
    n >= min &&
    n <= max
    ? n
    : null
}
export const invalid = (v: unknown, max?: number, min?: number) =>
  !!String(v ?? '').trim() && num(v, max, min) == null
export const sum = (v: number[]) => v.reduce((a, b) => a + b, 0)
export const zero = () => Object.fromEntries(keys.map((k) => [k, 0])) as Record<string, number>
export function stock(
  i: number,
  h: number,
  ml: number,
  value: number,
  purity: number | null = null,
  mode = 'Номинал',
  temp = 20,
  existing = false,
) {
  const s = salts[i],
    M = s?.forms[h],
    P = (purity ?? 100) / 100
  if (!M || !num(P, 1) || !num(ml, 10000, 0.01) || !num(value, 10000, 1e-12) || !num(temp, 100))
    throw Error('Проверьте форму, температуру, чистоту, массу и объём')
  const g =
    mode === 'Номинал'
      ? (value * ml * M) / (1000 * s.factor * P)
      : mode === 'г/л'
        ? (value * ml) / 1000
        : value
  const gl = (g * 1000) / ml
  const limit = i === 5 ? (h ? 1.5 : 1) : s.limit
  const verified = temp >= 18 && temp <= 25
  if (g < 1e-10 || !Number.isFinite(gl) || gl > limit + 1e-10)
    throw Error('Превышен рабочий предел ' + limit + ' г/л. Уменьшите крепость.')
  if (!verified && !existing)
    throw Error('Вне 18–25 °C доступен только подтверждённый существующий раствор')
  const c = zero()
  for (const k of [s.a, s.b]) c[k] = (gl * P * mass[k] * (k === 'Cl' && s.factor ? 2 : 1)) / M
  c.GH = gh(c.Mg, c.Ca)
  c.KH = c.HCO3 / bicarb
  return { i, h, ml, g, gl, purity, c, mode, temp, verified, limit, strength: c.GH + c.KH }
}
export const metrics = ['TDS', 'EC', 'pH', ...keys, '°C', 'Коэффициент TDS']
export const maxMetric = (k: string) =>
  k === 'pH' ? 14 : k === '°C' ? 100 : k === 'Коэффициент TDS' ? 1 : 10000
export function water(raw: Raw) {
  const v: Values = {},
    basis: Raw = {},
    errors: string[] = [],
    blocked: string[] = []
  for (const k of metrics) {
    const n = num(raw[k], maxMetric(k))
    v[k] = n === null ? null : n * (raw[k + 'Unit'] === '°d' ? deg : 1)
    basis[k] = n === null ? 'Неизвестно' : raw['zero' + k] ? 'Принято за 0' : 'Измерено'
    if (invalid(raw[k], maxMetric(k))) {
      errors.push('Проверьте ' + k)
      blocked.push(k)
      basis[k] = 'Ошибка'
    }
  }
  function derived(k: string, x: number) {
    if (x < -1e-8) {
      errors.push('GH несовместима с Ca или Mg')
      blocked.push(k, 'GH')
      return
    }
    v[k] = Math.max(0, x)
    basis[k] = 'Расчёт'
  }
  if (raw.zeroGH && (!raw.zeroCa || !raw.zeroMg)) {
    v.GH = null
    basis.GH = 'Неизвестно'
  }
  if (v.Mg != null && v.Ca != null && v.GH != null) {
    if (raw.trust === 'Ионы') v.GH = null
    if (raw.trust === 'GH + Ca') v.Mg = null
    if (raw.trust === 'GH + Mg') v.Ca = null
  }
  if (v.Mg != null && v.Ca != null) {
    const calc = gh(v.Mg, v.Ca)
    if (v.GH == null && !blocked.includes('GH')) derived('GH', calc)
    else if (v.GH != null && Math.abs(calc - v.GH) > (num(raw.tolerance) ?? 1)) {
      errors.push('GH расходится с Ca и Mg. Выберите доверенные данные.')
      blocked.push('Mg', 'Ca', 'GH')
    }
  } else if (v.GH != null) {
    if (v.Mg != null && !blocked.includes('Ca')) derived('Ca', ((v.GH - gh(v.Mg, 0)) * mass.Ca) / eq)
    if (v.Ca != null && v.Mg == null && !blocked.includes('Mg'))
      derived('Mg', ((v.GH - gh(0, v.Ca)) * mass.Mg) / eq)
  }
  if (v.KH == null && !blocked.includes('KH') && v.HCO3 != null && raw.model)
    derived('KH', v.HCO3 / bicarb)
  return { v, basis, errors, blocked }
}
export function syringe(ml: number, cap: number, step: number) {
  const full = Math.floor(ml / cap + 1e-10)
  return { full, rest: Math.max(0, ml - full * cap), marks: Math.round(ml / step) }
}
export function validTool(cap: number, step: number) {
  return (
    !!num(cap, 1000, 0.001) &&
    !!num(step, cap, 0.001) &&
    Math.abs(cap / step - Math.round(cap / step)) < 1e-7
  )
}
export type DoseInput = { i: number; c: Record<string, number>; step: number; cap: number }
const dot = (a: number[], b: number[]) => sum(a.map((x, j) => x * b[j]))
// QR on each independent active set. At most 127 nonempty sets.
function leastSquares(cols: number[][], rhs: number[]) {
  const q: number[][] = [],
    r: number[][] = []
  for (const col of cols) {
    const u = col.slice(),
      row = []
    for (const a of q) {
      const t = dot(a, u)
      row.push(t)
      a.forEach((v, j) => (u[j] -= v * t))
    }
    const norm = Math.hypot(...u)
    if (norm < 1e-10) return null
    q.push(u.map((v) => v / norm))
    r.push([...row, norm])
  }
  const x = q.map((a) => dot(a, rhs))
  for (let i = x.length - 1; i >= 0; i--) {
    x[i] /= r[i][i]
    if (x[i] <= 1e-10) return null
    for (let j = 0; j < i; j++) x[j] -= x[i] * r[i][j]
  }
  return x
}
export function solve(
  L: number,
  base: Values,
  targets: Values,
  doses: DoseInput[],
  options: {
    ro?: Values
    add?: string[]
    preferred?: number[]
    exact?: boolean
    advanced?: boolean
  } = {},
) {
  if (Object.values(targets).some((t) => t != null && num(t, 10000) == null))
    throw Error('Недопустимая цель')
  if (!num(L, 100, 0.001) || doses.length > 7 || doses.some((d) => !validTool(d.cap, d.step)))
    throw Error('Проверьте объём (0,001–100 л) и деления шприца')
  const rows = keys.filter((k) => targets[k] != null),
    warn: string[] = [],
    V = L * 1000
  const add = options.add ?? [],
    ro = options.ro
  let ratio = 1
  for (const k of rows) {
    const b = base[k],
      t = targets[k]!,
      a = ro?.[k]
    if (b == null || add.includes(k) || b <= t) continue
    if (ro && a != null && a <= t) ratio = Math.min(ratio, (t - a) / (b - a))
    else
      warn.push(
        k + ': исходное значение выше цели' + (ro ? ' • проверьте осмос' : ' • включите разбавление'),
      )
  }
  const mix: Values = {}
  for (const k of keys)
    mix[k] =
      ratio === 1
        ? (base[k] ?? null)
        : ratio === 0
          ? (ro?.[k] ?? null)
          : base[k] == null || ro?.[k] == null
            ? null
            : ratio * base[k]! + (1 - ratio) * ro[k]!
  const unknown = rows.filter((k) => mix[k] == null && !add.includes(k))
  if (unknown.length) warn.push('Известна только добавка: ' + unknown.join(', '))
  const b = rows.map((k) => (add.includes(k) ? 0 : (mix[k] ?? 0)))
  const weights = rows.map((k) => (basic.includes(k) || k === 'GH' ? 10 : 1) / Math.max(1, targets[k]!))
  const rhs = rows.map((k, j) => (targets[k]! - b[j]) * weights[j])
  const cols = doses.map((d) => rows.map((k, j) => ((d.c[k] - b[j] / 1000) * weights[j]) / L))
  // A concentrate cannot be selected as a diluent for another ion.
  const useful = doses.map((d) =>
    rows.some((k, j) => targets[k]! > 0 && targets[k]! + 1e-10 >= b[j] && d.c[k] > b[j] / 1000),
  )
  const score = (x: number[]) => sum(rhs.map((v, j) => (v - sum(x.map((a, i) => a * cols[i][j]))) ** 2))
  let exact = doses.map(() => 0),
    best = score(exact),
    penalty = 0,
    overflow = false
  for (let mask = 1; mask < 2 ** doses.length; mask++) {
    const active = cols.map((_, i) => i).filter((i) => mask & (1 << i))
    if (active.length > rows.length || active.some((i) => !useful[i])) continue
    const fit = leastSquares(
      active.map((i) => cols[i]),
      rhs,
    )
    if (!fit) continue
    const x = cols.map(() => 0)
    active.forEach((i, j) => (x[i] = fit[j]))
    const e = score(x),
      p = active.length * 10 + active.filter((i) => !options.preferred?.includes(doses[i].i)).length
    if (sum(x) >= V) {
      if (e < best) overflow = true
      continue
    }
    if (
      e < best - 1e-12 ||
      (Math.abs(best - e) < 1e-12 && (p < penalty || (p === penalty && sum(x) < sum(exact))))
    ) {
      best = e
      exact = x
      penalty = p
    }
  }
  if (overflow && best > 1e-9 && sum(exact) === 0)
    throw Error('Дозы превышают объём воды. Проверьте крепость.')
  let actual = exact.map((v, i) =>
    options.exact ? v : Math.round(v / doses[i].step + 1e-10) * doses[i].step,
  )
  if (options.advanced && !options.exact) {
    for (let m = 0; m < 2 ** doses.length; m++) {
      const x = exact.map(
        (v, i) => (m & (1 << i) ? Math.ceil : Math.floor)(v / doses[i].step) * doses[i].step,
      )
      if (sum(x) < V && score(x) < score(actual) - 1e-12) actual = x
    }
  }
  if (sum(actual) >= V) throw Error('Округлённые дозы превышают объём')
  function predict(x: number[]) {
    const left = V - sum(x),
      src = left * ratio,
      osm = left - src,
      added = zero(),
      final: Values = {}
    for (const k of keys) {
      added[k] = sum(x.map((v, i) => v * doses[i].c[k])) / L
      final[k] = mix[k] == null ? null : (mix[k]! * left) / V + added[k]
    }
    return { src, osm, added, final }
  }
  const plan = predict(actual),
    ideal = predict(exact)
  const delta: Values = {}
  let above = false,
    miss = false
  for (const k of keys) {
    const t = targets[k],
      a = add.includes(k) || mix[k] == null
    delta[k] = t == null ? null : (a ? plan.added[k] : plan.final[k]!) - t
    if (t == null) continue
    if (!a && mix[k]! > t + 1e-8 && plan.final[k]! > t + 1e-8) above = true
    if (Math.abs((a ? ideal.added[k] : ideal.final[k]!) - t) > 1e-5) {
      miss = true
      warn.push(
        k +
          ': ' +
          (doses.some((d) => d.c[k] > 0)
            ? 'конфликт целей или избыток в воде'
            : 'нет доступного раствора'),
      )
    }
  }
  exact.forEach((v, i) => {
    if (v > 0 && actual[i] === 0)
      warn.push(
        salts[doses[i].i].label + ': доза округлена до нуля. Увеличьте объём или ослабьте раствор.',
      )
  })
  if (actual.some((v, i) => Math.abs(v - exact[i]) > doses[i].step / 2 + 1e-9)) {
    miss = true
    warn.push('Совместное округление изменило дозу больше чем на полшага. Проверьте отклонения.')
  }
  const total = sum(ions.map((k) => plan.final[k] ?? plan.added[k]))
  if (
    (plan.final.Ca ?? plan.added.Ca) > 40 ||
    (plan.final.KH ?? plan.added.KH) > 60 ||
    (plan.final.SO4 ?? plan.added.SO4) > 100 ||
    total > 250
  )
    warn.push('Высокая минерализация для дегустации. Возможна мутность зелёного чая.')
  if (!ratio) warn.push('Исходная вода полностью заменена осмосом')
  const status = above
    ? 'Цель недостижима только добавками'
    : miss || exact.some((v, i) => v && !actual[i])
      ? 'Приближённо'
      : !rows.length || unknown.length
        ? 'Недостаточно данных'
        : options.exact
          ? 'Точный план'
          : 'Совпадает в пределах шага шприца'
  return { exact, actual, ideal, ...plan, delta, warn, total, status, mix }
}
