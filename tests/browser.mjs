import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import Excel from 'exceljs'
import { readFile, copyFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
const artifact = (name) => join(tmpdir(), name)
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
  args: ['--no-sandbox'],
})
const page = await browser.newPage()
const errors = []
page.on('pageerror', (e) => {
  errors.push(e.message)
  console.log(String(e))
})
page.on('console', (m) => {
  if (m.type() === 'error') console.log(m.text().slice(0, 200))
})
page.setDefaultTimeout(4000)
let cancelPreparation = false
page.on('dialog', (d) => {
  if (cancelPreparation && d.message().startsWith('Раствор приготовлен')) return d.dismiss()
  return d.accept(
    d.message().includes('Название источника') ? 'Тестовый источник' : d.defaultValue(),
  )
})
const url = process.env.TEST_URL || 'http://localhost:4173/tea/'
const goto = async (route) => {
  await page.goto(url + '#/' + route)
  await page.waitForTimeout(140)
}
const button = (name, root = page) =>
  root.getByRole('button', { name, exact: true }).first().click()
const field = (name, root = page) => root.getByLabel(name, { exact: true }).first()
const dialog = page.locator('dialog')
// First visit: setup, accessible safety help, and both stock input modes.
await goto('calculator')
await page.getByRole('heading', { name: 'Brew Water' }).waitFor()
assert(await page.getByText('Восстановить из JSON').isVisible())
await button('Настроить свои растворы')
await field('Форма соли: Сульфат магния', dialog).selectOption('0')
await page.keyboard.press('Escape')
await page.getByRole('heading', { name: 'Brew Water' }).waitFor()
await page.waitForFunction(() => document.activeElement?.textContent === 'Настроить свои растворы')
await button('Настроить свои растворы')
assert.equal(await field('Форма соли: Сульфат магния', dialog).inputValue(), '2')
await field('Форма соли: Сульфат магния', dialog).selectOption('0')
await button('К настройке растворов', dialog)
await page.waitForURL(/settings\/solutions/)
const firstStock = page.locator('.salt-list article').first()
await page.getByText('2 из 2 · Настройте готовые растворы').waitFor()
assert.equal(await page.locator('.salt-trigger[aria-expanded=true]').count(), 1)
cancelPreparation = true
await button('Сохранить готовый раствор', firstStock)
assert(await firstStock.getByText('Раствор не сохранён').isVisible())
cancelPreparation = false
assert.equal(
  await firstStock
    .getByRole('button', { name: 'Настроить Сульфат магния' })
    .getAttribute('aria-expanded'),
  'true',
)
await button('Настроить Хлорид кальция')
assert.equal(
  await firstStock
    .getByRole('button', { name: 'Настроить Сульфат магния' })
    .getAttribute('aria-expanded'),
  'false',
)
assert.equal(await page.locator('.salt-trigger[aria-expanded=true]').count(), 1)
await button('Настроить Сульфат магния', firstStock)
const headingBefore = await firstStock.locator('.salt-heading').boundingBox()
await firstStock.getByLabel('Информация').hover()
assert(await firstStock.getByText(/Сверьте форму соли/).isVisible())
const headingAfter = await firstStock.locator('.salt-heading').boundingBox()
assert.equal(headingAfter.height, headingBefore.height)
await firstStock.locator('.salt-trigger').hover()
await firstStock.getByLabel('Информация').focus()
await page.keyboard.press('Enter')
assert(await firstStock.getByText(/Сверьте форму соли/).isVisible())
await page.keyboard.press('Enter')
assert.equal(await field('Форма соли', firstStock).inputValue(), '0')
await field('Конечный объём раствора, мл', firstStock).fill('250')
await field('Крепость, мг соли/мл', firstStock).fill('12')
assert.equal(await field('Масса соли, г', firstStock).inputValue(), '3')
await button('Сохранить готовый раствор', firstStock)
await field('Масса соли, г', firstStock).fill('6')
assert.equal(await field('Крепость, мг соли/мл', firstStock).inputValue(), '24')
await field('Конечный объём раствора, мл', firstStock).fill('500')
assert.equal(await field('Крепость, мг соли/мл', firstStock).inputValue(), '12')
await field('Конечный объём раствора, мл', firstStock).fill('250')
assert.equal(await field('Крепость, мг соли/мл', firstStock).inputValue(), '24')
await button('Сохранить готовый раствор', firstStock)
await firstStock.getByText('Дополнительные параметры').click()
await field('Температура, °C', firstStock).fill('30')
await firstStock.getByText(/Вне 18–25/).waitFor()
await field('Подтверждаю полное растворение существующего раствора', firstStock).check()
assert.equal(await firstStock.getByText(/Вне 18–25/).count(), 0)
await field('Крепость, мг соли/мл', firstStock).fill('25')
assert.equal(
  await field('Подтверждаю полное растворение существующего раствора', firstStock).isChecked(),
  false,
)
await field('Температура, °C', firstStock).fill('20')
await page.reload()
await firstStock.getByText(/В калькуляторе: MgSO₄ · 24 мг\/мл/).waitFor()
await firstStock.getByLabel('В наборе Сульфат магния').uncheck()
assert.equal(await firstStock.getByText('Не в наборе').isVisible(), true)
await firstStock.getByLabel('В наборе Сульфат магния').check()
await firstStock.getByText(/В калькуляторе: MgSO₄ · 24 мг\/мл/).waitFor()
await page.waitForTimeout(350)
const backup = await page.evaluate(() => localStorage.getItem(Object.keys(localStorage)[0]))
await page.evaluate(() => localStorage.clear())
await page.reload()
await page.locator('[type=file]').setInputFiles({
  name: 'backup.json',
  mimeType: 'application/json',
  buffer: Buffer.from(backup),
})
await button('Заменить данные', dialog)
await page.getByRole('heading', { name: 'Brew Water' }).waitFor({ state: 'hidden' })
await page.reload()
assert.equal(
  JSON.parse(await page.evaluate(() => localStorage.getItem(Object.keys(localStorage)[0]))).stocks
    .length,
  1,
)
await page.evaluate(() => localStorage.clear())
await page.reload()
await button('Попробовать на примере')
await page.getByText('Демо-режим', { exact: true }).waitFor()
assert(await page.getByText('Для прогноза итогового состава укажите замеры воды.').isVisible())
await button('Выключить демо')
assert.equal(await page.getByText('Демо-режим', { exact: true }).count(), 0)
await page.reload()
assert.equal(await page.getByText('Демо-режим', { exact: true }).count(), 0)
await goto('settings/general')
await field('Демо-режим: подставлять примеры вместо растворов').check()
await goto('calculator')
assert.equal(await page.locator('.dose .bottle').count(), 3)
assert.equal(await page.locator('.dose .syringe').count(), 3)
await field('Объём').selectOption('custom')
await field('Свой объём').fill('0,73')
await page.getByText('730 мл', { exact: true }).waitFor()
await field('Объём').selectOption('0.5')
await page.waitForTimeout(350)
const beforeGH = await page.evaluate(() => localStorage.getItem(Object.keys(localStorage)[0]))
await page.evaluate(() => {
  const key = Object.keys(localStorage)[0]
  const state = JSON.parse(localStorage.getItem(key))
  state.draft.targets = { GH: '40', KH: '20' }
  state.draft.ghSource = 'Ca'
  state.draft.advanced = false
  localStorage.setItem(key, JSON.stringify(state))
})
await page.reload()
assert.equal(await field('GH добавить мг/л CaCO₃').inputValue(), '40')
assert.equal(await field('Источник общей жёсткости, если задали только GH').inputValue(), 'Ca')
assert.equal(await page.locator('input[type=range]').count(), 3)
await field('Cl⁻ добавить мг/л').fill('7')
const extra = page.locator('summary').filter({ hasText: 'Дополнительные цели' })
await extra.click()
await extra.click()
assert.equal(await field('Cl⁻ добавить мг/л').inputValue(), '7')
await field('Подбирать соседние деления шприца для всех целей вместе').check()
await field('Подбирать соседние деления шприца для всех целей вместе').uncheck()
assert.equal(await field('GH добавить мг/л CaCO₃').inputValue(), '40')
await page.waitForTimeout(350)
await page.evaluate((value) => localStorage.setItem(Object.keys(localStorage)[0], value), beforeGH)
await page.reload()
const sizes = [1440, 320, 360, 768, 1024, 390]
for (const width of sizes) {
  await page.setViewportSize({ width, height: 950 })
  for (const r of [
    'calculator',
    'concentrates',
    'recipes',
    'journal',
    'journal/water',
    'settings',
    'settings/general',
    'settings/data',
  ]) {
    await goto(r)
    await page.locator('h1').waitFor()
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
    if (overflow > 0)
      console.log(
        width,
        r,
        overflow,
        await page.evaluate(() =>
          [...document.querySelectorAll('*')]
            .filter((e) => e.getBoundingClientRect().right > innerWidth + 1)
            .map((e) => [e.tagName, e.className, e.textContent.slice(0, 16)])
            .slice(0, 10),
        ),
      )
    if (r === 'calculator') await page.screenshot({ path: artifact('p' + width + '.png') })
    assert.equal(overflow, 0)
    if (r === 'settings') {
      await button('Настроить Сульфат магния')
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0)
    }
  }
}
console.log('Responsive layout OK')
await page.setViewportSize({ width: 1280, height: 840 })
await button('Свернуть меню')
await page.mouse.move(500, 300)
assert.equal(await page.locator('.brand-icon').isVisible(), true)
await page.reload()
await page.getByRole('button', { name: 'Показать меню' }).waitFor()
assert.equal(await page.locator('nav').evaluate((nav) => nav.getBoundingClientRect().width), 68)
assert.equal(await page.getByRole('link', { name: 'Рецепты', exact: true }).isVisible(), true)
await page.locator('nav').hover()
assert.equal(await page.getByRole('button', { name: 'Показать меню' }).evaluate((el) => getComputedStyle(el).opacity), '1')
await page.mouse.move(500, 300)
await page.getByRole('button', { name: 'Показать меню' }).focus()
await page.keyboard.press('Tab')
await page.keyboard.press('Shift+Tab')
assert.equal(await page.getByRole('button', { name: 'Показать меню' }).evaluate((el) => getComputedStyle(el).opacity), '1')
await page.setViewportSize({ width: 360, height: 840 })
await page.locator('nav').waitFor({ state: 'visible' })
await page.setViewportSize({ width: 1280, height: 840 })
await button('Показать меню')
await page.locator('nav').waitFor({ state: 'visible' })
assert.equal(await page.getByRole('button', { name: 'Свернуть меню' }).getAttribute('aria-expanded'), 'true')
await page.setViewportSize({ width: 390, height: 950 })
await goto('calculator')
await button('К дозировке ↓')
assert.equal(await page.locator(':focus').getAttribute('id'), 'dose-title')
const slider = page.locator('input[type=range]').first()
const live = page.locator('.dose strong').first()
const before = await live.innerText()
await slider.press('PageUp')
assert.notEqual(before, await live.innerText())
assert.equal(await page.locator('.targets .live-dose, .targets .equiv').count(), 0)
assert.equal(await page.locator('input[type=range]').count(), 3)
assert.equal(await page.getByRole('button', { name: 'Общая жёсткость' }).count(), 0)
assert.equal(await page.getByRole('button', { name: 'Магний и кальций' }).count(), 0)
assert.equal(await field('Объём').locator('option').count(), 9)
await page.locator('.result summary', { hasText: 'Состав воды' }).first().click()
assert.equal(await page.locator('.composition-table th', { hasText: 'Добавлено' }).count(), 1)
assert.equal(await page.locator('.composition-table tbody tr').first().locator('th').innerText(), 'GH')
assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0)
assert.equal(await page.locator('.result summary', { hasText: 'Безопасность и ограничения' }).count(), 1)
await page.locator('#water summary').first().click()
await field('KH', page.locator('#water')).fill('80')
await page.waitForFunction(() => !document.body.innerText.includes('Для прогноза итогового состава'))
await button('Сохранить измерение')
await button('Загрузить замер')
await dialog.getByText('KH').first().waitFor()
await page.keyboard.press('Escape')
await field('Разбавить осмосом при избытке').check()
await button('Принять состав за нулевой')
assert.equal(await page.getByRole('button', { name: 'Записать дегустацию' }).evaluate((el) => el.offsetWidth < 50), true)
await button('Записать дегустацию')
await field('Напиток', dialog).fill('Лунцзин')
await field('Вид чая (если применимо)', dialog).selectOption('Светлый улун')
await dialog.getByText('Оценить вкус по 6 критериям').click()
await button('Вкус воды 5', dialog)
await button('Общая оценка напитка 4', dialog)
await button('Аромат 4', dialog)
assert.equal(await dialog.locator('.radar circle').count(), 1)
for (const name of ['Сладость 5', 'Тело 3', 'Терпкость 2', 'Горечь 1', 'Послевкусие 4'])
  await button(name, dialog)
assert.equal(await dialog.locator('.radar circle').count(), 6)
assert.equal(await dialog.locator('.particles').count(), 7)
assert.equal(await dialog.locator('[data-effect=ember]').count(), 0)
await button('Горечь 5', dialog)
await page.waitForTimeout(600)
assert.equal(
  new Set(
    await dialog.locator('.particles').evaluateAll((nodes) => nodes.map((el) => el.dataset.effect)),
  ).size,
  8,
)
await dialog.locator('.tasting').evaluate((el) => el.scrollIntoView({ block: 'center' }))
await page.screenshot({ path: artifact('ptasting.png') })
await dialog.getByText('Фактические измерения готовой воды').click()
await dialog.locator('.dialogBody').evaluate((el) => (el.scrollTop = el.scrollHeight))
assert(await dialog.locator('.dialogBody').evaluate((el) => el.scrollTop > 0))
await page.screenshot({ path: artifact('pdialog.png') })
assert(await field('Закрыть', dialog).isVisible())
assert.equal(
  await dialog.locator('header').evaluate((el) => el.getBoundingClientRect().top >= 0),
  true,
)
await field('Комментарий', dialog).fill('=1+2\nЗаметка')
await button('Сохранить в журнал', dialog)
await button('Сохранить цели как рецепт')
await button('Сохранить рецепт', dialog)
await page.reload()
await page.getByText('Дозировка', { exact: true }).waitFor()
assert.equal(await page.locator('.welcome').count(), 0)
await goto('journal')
await page.getByRole('heading', { name: /Лунцзин/ }).waitFor()
await field('Вид чая').selectOption('Белый')
assert.equal(await page.getByRole('heading', { name: /Лунцзин/ }).count(), 0)
await field('Вид чая').selectOption('Светлый улун')
await page.getByRole('heading', { name: /Лунцзин/ }).waitFor()
await page.getByText('Таблица вкусов', { exact: true }).click()
const preview = page.locator('.tasteTable .tastePreview button').first()
await preview.click()
await dialog.locator('.radar').waitFor()
await button('Закрыть', dialog)
await page.setViewportSize({ width: 1280, height: 910 })
await preview.hover()
await page.waitForTimeout(300)
await page.locator('.tasteTable .peek').waitFor()
await page.screenshot({ path: artifact('ppeek.png') })
await page.setViewportSize({ width: 390, height: 950 })
await button('Изменить')
await button('Общая оценка напитка 5', dialog)
await button('Сохранить в журнал', dialog)
await goto('recipes')
const recipeCard = page.locator('.recipe-cards article').first()
assert.equal(await recipeCard.locator('.bars').isVisible(), true)
assert.equal(await recipeCard.locator('details .bars').count(), 0)
assert.equal(await recipeCard.locator('details').evaluate((details) => details.open), false)
await button('Избранное: Prime Water')
await goto('calculator')
assert.equal(await field('Рецепт').locator('optgroup').first().getAttribute('label'), 'Избранное')
assert.equal(await field('Рецепт').locator('optgroup').first().locator('option').first().innerText(), 'Prime Water')
await field('Рецепт').selectOption('prime-green')
const recipeInfo = page.locator('.recipe-select .info-help')
await recipeInfo.locator('summary').focus()
await page.keyboard.press('Enter')
assert.equal(await recipeInfo.locator('.bars').isVisible(), true)
await page.keyboard.press('Enter')
await goto('recipes')
await button('Применить базовый профиль')
await page.waitForURL(/calculator/)
await goto('concentrates')
await button('Настроить Сульфат магния', page.locator('.salt-list article').first())
await field('Масса соли, г', page.locator('.salt-list article').first()).fill('10')
await button('Сохранить готовый раствор', page.locator('.salt-list article').first())
await button('Сохранить готовый раствор', page.locator('.salt-list article').first())
assert.equal(await page.getByText('Я приготовил раствор').count(), 0)
await goto('calculator')
assert(await page.locator('.dose').first().isVisible())
assert(await page.getByText('Демо-режим', { exact: true }).isVisible())
await button('Выключить демо')
assert.equal(await page.locator('.dose').count(), 1)
await goto('settings/data')
const dl = async (name) => {
  const wait = page.waitForEvent('download')
  await button(name)
  return (await wait).path()
}
await page.context().setOffline(true)
const json = await dl('Скачать резервную копию JSON')
const state = JSON.parse(await readFile(json, 'utf8'))
assert.equal(state.experiments.length, 1)
assert.equal(state.stocks.length, 1)
assert.equal(state.recipes.length, 1)
assert.equal(state.measurements.length, 1)
const book = new Excel.Workbook()
const xlsx = await dl('Скачать Excel')
await book.xlsx.readFile(xlsx)
await copyFile(xlsx, artifact('lab-check.xlsx'))
const csv = await dl('Скачать CSV')
assert((await readFile(csv, 'utf8')).includes('KH CaCO₃ мг/л'))
await page.context().setOffline(false)
assert.equal(book.worksheets.length, 6)
assert.equal(book.getWorksheet('Дозировки').rowCount, 4)
assert.equal(typeof book.getWorksheet('Дозировки').getCell('C2').value, 'number')
assert(book.getWorksheet('Эксперименты').getRow(2).values.includes('=1+2\nЗаметка'))
await page.locator('[type=file]').setInputFiles({
  name: 'invalid.json',
  mimeType: 'application/json',
  buffer: Buffer.from('{}'),
})
await page.getByText(/Файл повреждён/).waitFor()
await page.locator('[type=file]').setInputFiles({
  name: 'valid.json',
  mimeType: 'application/json',
  buffer: await readFile(json),
})
await dialog.getByText(/добавятся записи: 0/).waitFor()
await button('Объединить', dialog)
await page.getByText('Импорт завершён').waitFor()
await goto('journal')
await page
  .getByRole('heading', { name: /Лунцзин/ })
  .first()
  .waitFor()
assert.deepEqual(errors, [])
await button('Записать дегустацию с текущей водой')
await field('Напиток', dialog).fill('Бай Му Дань')
await dialog.getByText('Оценить вкус по 6 критериям').click()
for (const name of ['Аромат 5', 'Сладость 3', 'Тело 4', 'Терпкость 3', 'Горечь 2', 'Послевкусие 5'])
  await button(name, dialog)
await button('Сохранить в журнал', dialog)
await page.getByText('Таблица вкусов', { exact: true }).click()
for (const box of await page.locator('.tasteTable input').all()) await box.check()
await button('Сравнить вкусы (2)')
assert.equal(await dialog.locator('.radar circle').count(), 12)
await button('Закрыть', dialog)
await button('Сравнить 2')
assert.equal(await dialog.locator('.radar circle').count(), 12)
await page.screenshot({ path: artifact('pcompare.png') })
await dialog.locator('.legend button').first().click()
assert.equal(await dialog.locator('.radar circle').count(), 6)
await button('Закрыть', dialog)
console.log('Taste charts and journal OK')
await goto('settings/data')
await button('Полный сброс')
await goto('settings/general')
await button('Запустить мастер')
await dialog.getByLabel(/Гидрокарбонат калия/).check()
await button('К настройке растворов', dialog)
await page.waitForURL(/settings\/solutions/)
for (const card of await page.locator('.salt-list article').all()) {
  if (await card.getByLabel('В наборе').isChecked()) {
    if ((await card.locator('.salt-trigger').getAttribute('aria-expanded')) !== 'true')
      await card.locator('.salt-trigger').click()
    await field('Масса соли, г', card).fill('0,5')
    await button('Сохранить готовый раствор', card)
  }
}
await button('К калькулятору')
await page.waitForURL(/calculator/)
assert.equal(await page.locator('.dose').count(), 3)
await page
  .getByText(/Набор: \d+ × 2 мл/)
  .first()
  .waitFor()
await page.locator('summary').filter({ hasText: 'Растворы и шприцы' }).click()
await field('Показать теоретический расчёт без округления').check()
await page.getByRole('heading', { name: 'Теоретический расчёт' }).waitFor()
await field('Показать теоретический расчёт без округления').uncheck()
await goto('settings/general')
await field('Демо-режим: подставлять примеры вместо растворов').check()
await field('Тема').selectOption('Тёмная')
await goto('calculator')
assert.equal(await page.locator('.dose').count(), 3)
await page.locator('#water summary').first().click()
await button('Новый источник')
await button('Принять состав за нулевой')
await page.locator('summary').filter({ hasText: 'Все измерения' }).first().click()
await field('Mg²⁺').fill('2,5')
await button('Сохранить с допущением')
await goto('journal')
await page.getByRole('link', { name: 'Замеры воды' }).click()
await page
  .getByText(/допущение/, { exact: false })
  .first()
  .waitFor()
await button('Дублировать')
await button('Сохранить измерение', dialog)
await button('Сравнить последние')
await page.keyboard.press('Escape')
await goto('calculator')
await page.setViewportSize({ width: 1280, height: 840 })
await page.screenshot({ path: artifact('pdark.png') })
await page.reload()
await page.locator('.dose').first().waitFor()
assert.equal(await page.locator('.dose').count(), 3)
assert.deepEqual(errors, [])
console.log('Wizard completion, stock plans, dark mode and measurement history OK')
await goto('recipes')
await button('Создать рецепт')
await field('Название', dialog).fill('Проба GH')
await field('GH мг/л CaCO₃', dialog).fill('40')
await button('Сохранить рецепт', dialog)
await dialog.getByText('Выберите магний или кальций для цели GH').waitFor()
await field('За счёт чего поднять общую жёсткость?', dialog).selectOption('Mg')
await button('Сохранить рецепт', dialog)
const ghRecipe = page.locator('.recipe-cards article').filter({ hasText: 'Проба GH' })
await button('Применить рецепт', ghRecipe)
assert.equal(await field('Источник общей жёсткости, если задали только GH').inputValue(), 'Mg')
const recovery = await browser.newPage()
const rawBackup = '{"schemaVersion":2,"note":"Синтетические данные для проверки"}'
await recovery.addInitScript((raw) => {
  localStorage.setItem('tea-water-lab:v1:' + location.pathname, raw)
}, rawBackup)
await recovery.goto(url + '#/settings/data')
await recovery
  .getByRole('alert')
  .getByText(/не изменены/)
  .waitFor()
const original = recovery.waitForEvent('download')
await button('Скачать исходные данные', recovery)
assert.equal(await readFile(await (await original).path(), 'utf8'), rawBackup)
console.log('Unreadable data recovery OK')
await browser.close()
