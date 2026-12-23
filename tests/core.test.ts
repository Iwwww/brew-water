import { it, expect, describe } from 'vitest'
import {
  salts,
  stock,
  water,
  solve,
  zero,
  num,
  gh,
  syringe,
  deg,
  bicarb,
  keys,
} from '../src/domain'
import { initial, calculate, parseBackup, merge, fullProfile } from '../src/state'
import { profiles } from '../src/profiles'
const doses = salts.map((s, i) => ({
  ...stock(i, s.typical, 500, i === 5 ? 0.5 : 10, null, i === 6 ? 'г/л' : 'Номинал'),
  cap: 2,
  step: 0.1,
}))
const basic = doses.slice(0, 3)
const base = zero()
describe('Крепость', () => {
  it.each([12.31, 7.34, 8.39, 10])('масса %f г', (g) => {
    const i = [12.31, 7.34, 8.39, 10].indexOf(g)
    expect(Math.abs(doses[i].g - g)).toBeLessThan(0.011)
  })
  it('мг/мл равны г/л и дают массу для бутылки', () => {
    const b = stock(0, 2, 250, 12, null, 'г/л')
    expect(b.gl).toBe(12)
    expect(b.g).toBe(3)
    expect(stock(0, 2, 250, 3, null, 'Существующий, г').gl).toBe(12)
  })
  it('гидраты и ионы', () => {
    expect(stock(0, 2, 1000, 24, null, 'г').c.Mg).toBeCloseTo(2.37, 2)
    expect(stock(0, 0, 1000, 24, null, 'г').c.Mg).toBeCloseTo(4.85, 2)
    expect(stock(0, 2, 500, 10, 50).g).toBeCloseTo(2 * doses[0].g)
    expect(stock(0, 2, 500, 12, 100, 'г').strength).not.toBe(10)
    expect(() => stock(5, 1, 500, 10)).toThrow()
    expect(() => stock(0, 2, 500, 10, 0)).toThrow()
    expect(() => stock(0, 2, 500, 10, 100, 'Номинал', 30)).toThrow()
  })
  it('формулы библиотеки', () => {
    expect(profiles.length).toBe(11)
    for (const p of profiles)
      if (p.formula) {
        const t = fullProfile(p)
        expect(Math.abs(t.Mg - p.targets.Mg)).toBeLessThan(0.6)
        expect(Math.abs(t.KH - p.targets.KH)).toBeLessThan(1)
      }
  })
})
describe('Измерения', () => {
  it('не подменяет пустое нулём', () => {
    for (const t of ['', ' ', 'NaN', Infinity, -1, '1e400', '0х10']) expect(num(t)).toBeNull()
    expect(num('0')).toBe(0)
    expect(num('1,2')).toBe(1.2)
  })
  it('GH и KH', () => {
    expect(gh(5, 10)).toBeCloseTo(45.56, 1)
    const w = water({ GH: '2', GHUnit: '°d', Ca: '10', KH: '1', KHUnit: '°d' })
    expect(w.v.KH).toBe(deg)
    expect(Math.abs(w.v.Mg! - 2.61)).toBeLessThan(0.01)
    expect(w.basis.Mg).toBe('Расчёт')
    expect(water({ GH: '1', Ca: '20' }).blocked).toContain('Mg')
    expect(water({ HCO3: '42' }).v.KH).toBeNull()
    expect(water({ HCO3: '42', model: '1' }).v.KH).toBe(42 / bicarb)
  })
  it('измерения приборов независимы', () => {
    const a = initial()
    a.draft.raw = { pH: '7,2', TDS: '50', KH: '1', KHUnit: '°d', EC: '100' }
    const r = calculate(a).result
    expect(r.final.Mg).toBeNull()
    expect(r.final.GH).toBeNull()
    expect(r.final.KH).toBeCloseTo(19.77, 1)
    expect(r.final.pH).toBeUndefined()
    expect(r.final.TDS).toBeUndefined()
    a.draft.raw = { Mg: '-1' }
    expect(calculate(a).bottles.map((b) => b.i)).toEqual([1, 2])
  })
})
describe('Дозирование', () => {
  it('три раствора в 500 мл', () => {
    const r = solve(0.5, base, { Mg: 4.86, Ca: 8.01, KH: 20 }, basic)
    expect(r.src).toBe(497)
    expect(r.actual).toEqual([1, 1, 1])
    const ref = {
      GH: 40,
      KH: 20,
      Mg: 4.86,
      Ca: 8.01,
      Na: 9.19,
      HCO3: 24.38,
      SO4: 19.19,
      Cl: 14.17,
    }
    for (const [k, v] of Object.entries(ref)) expect(Math.abs(r.final[k]! - v)).toBeLessThan(0.03)
    expect(r.total).toBeCloseTo(79.8, 1)
    expect(r.ideal.final.Mg).toBeCloseTo(4.86, 8)
    expect(r.final.Mg).not.toBe(r.ideal.final.Mg)
  })
  it('точная поправка объёма', () => {
    const r = solve(0.5, { KH: deg }, { KH: 20 }, [doses[2]])
    expect(r.actual[0]).toBe(0.1)
    expect(r.final.KH).toBeCloseTo(19.844, 2)
    expect(r.ideal.final.KH).toBeCloseTo(20, 9)
  })
  it('разбавление с нулевым и известным осмосом', () => {
    const r = solve(0.5, { KH: 80 }, { KH: 20 }, basic)
    expect(r.actual.every((x) => x === 0)).toBe(true)
    expect(r.status).toContain('недостижима')
    const d = solve(0.5, { KH: 80 }, { KH: 20 }, basic, { ro: base })
    expect(d.src).toBe(125)
    expect(d.osm).toBe(375)
    expect(solve(0.5, { KH: 80 }, { KH: 20 }, basic, { ro: { KH: 5 } }).src).toBe(100)
    expect(solve(0.5, { Ca: 12 }, { Ca: 5 }, basic).actual).toEqual([0, 0, 0])
  })
  it('пустая вода и отсутствующие соли', () => {
    const r = solve(1, {}, { Mg: 4 }, basic)
    expect(r.added.Mg).toBeCloseTo(4, 0)
    for (const k of keys) expect(r.final[k]).toBeNull()
    expect(solve(1, base, { Mg: 4 }, []).warn.join()).toContain('нет доступного')
  })
  it('конкурирующие соли и предпочтения', () => {
    const a = solve(1, base, { KH: 20 }, doses, { preferred: [3] })
    expect(a.actual[3]).toBe(2)
    expect(a.actual[2]).toBe(0)
    const r = solve(1, base, { KH: 20, K: 0, Na: 0 }, doses)
    expect(r.status).toBe('Приближённо')
    const t = solve(1, base, { KH: 20, K: doses[3].c.K, Na: doses[2].c.Na }, doses, {
      advanced: true,
    })
    expect(t.actual.slice(2, 4)).toEqual([1, 1])
  })
  it('деления', () => {
    expect(syringe(3.3, 2, 0.1).full).toBe(1)
    expect(syringe(3.3, 2, 0.1).rest).toBeCloseTo(1.3, 8)
    expect(syringe(3.3, 2, 0.1).marks).toBe(33)
    const r = solve(0.5, base, { KH: 1 }, [{ ...doses[2], step: 0.2 }])
    expect(r.actual[0]).toBe(0)
    expect(r.warn.join()).toContain('нуля')
    expect(() => solve(0, base, {}, basic)).toThrow()
  })
})
it('проверяет схему и переносит данные', () => {
  const a = initial()
  expect(parseBackup(JSON.stringify(a))).toEqual(a)
  expect(() => parseBackup('null')).toThrow()
  expect(() => parseBackup(JSON.stringify({ ...a, schemaVersion: 2 }))).toThrow()
  expect(() => parseBackup(JSON.stringify({ ...a, stocks: [{}] }))).toThrow()
  const b = initial()
  b.sources.push('Дача')
  expect(merge(a, b).sources).toContain('Дача')
})
it('одна бутылочка, выбор GH и неизменяемая история', () => {
  const a = initial()
  a.draft.raw = { GH: '10' }
  a.draft.targets = { GH: '40' }
  expect(() => calculate(a)).toThrow('источник GH')
  a.draft.ghSource = 'Ca'
  const c = calculate(a)
  expect(c.bottles.some((b) => b.i === 0)).toBe(false)
  expect(c.result.final.Mg).toBeNull()
  expect(c.result.final.GH).toBeCloseTo(40, 0)
  const snap = structuredClone(c)
  a.inventory[1].h = '0'
  expect(calculate(a).bottles[0].h).toBe(0)
  expect(snap.bottles[0].h).toBe(1)
})
it('ограничения на ввод и физическую границу', () => {
  expect(() => solve(0.001, base, { Mg: 37 }, [{ ...doses[0], step: 1 }])).not.toThrow()
  expect(() => solve(1, base, { Ca: -1 }, basic)).toThrow()
  expect(() => solve(0.5, base, { Mg: 5 }, [{ ...doses[0], step: 0 }])).toThrow()
  expect(() =>
    solve(0.5, base, { Mg: 5 }, [{ ...stock(0, 2, 500, 0.001, null, 'г'), cap: 2, step: 0.1 }]),
  ).toThrow('объём')
  const a = initial()
  a.settings.demo = ''
  expect(calculate(a).bottles).toHaveLength(0)
  a.settings.demo = '1'
  a.inventory[2].on = ''
  expect(calculate(a).result.warn.join()).toContain('KH: нет')
})
it('массовый баланс при одновременном разбавлении и внесении', () => {
  const r = solve(0.75, { KH: 80, Mg: 12, Ca: 10 }, { Mg: 4, Ca: 10, KH: 20 }, basic, { ro: base })
  expect(r.actual.reduce((a, b) => a + b, 0) + r.src + r.osm).toBeCloseTo(750, 10)
  expect(r.ideal.final.Mg).toBeCloseTo(4, 8)
  expect(r.ideal.final.Ca).toBeCloseTo(10, 8)
  expect(r.ideal.final.KH).toBeCloseTo(20, 8)
})
it('объединение сохраняет конфликтующие записи', () => {
  const a = initial()
  a.measurements.push({
    id: 'm',
    source: 'Дом',
    created: new Date().toISOString(),
    canonical: { pH: 7 },
    raw: { pH: '7' },
    basis: { pH: 'Измерено' },
  })
  const b = structuredClone(a)
  b.measurements[0].raw.pH = '8'
  b.measurements[0].canonical.pH = 8
  const c = merge(a, b)
  expect(c.measurements).toHaveLength(2)
  expect(c.measurements[1].id).not.toBe('m')
  expect(a.measurements).toHaveLength(1)
})

it('объединение не дублирует записи из только что выгруженной копии', () => {
  const state = initial()
  state.measurements.push({
    raw: { KH: '0' },
    canonical: { KH: 0 },
    basis: { KH: 'Принято за 0' },
    id: 'm',
    source: 'Осмос',
    created: '2026-01-01T10:00:00.000Z',
  })
  expect(merge(state, parseBackup(JSON.stringify(state)))).toEqual(state)
})
