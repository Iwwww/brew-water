import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import Excel from 'exceljs'
import { readFile, copyFile } from 'node:fs/promises'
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
const url = 'http://localhost:4173/tea/'
const goto = async (route) => {
  await page.goto(url + '#/' + route)
  await page.waitForTimeout(140)
}
const button = (name, root = page) => root.getByRole('button', { name, exact: true }).first().click()
const field = (name, root = page) => root.getByLabel(name, { exact: true }).first()
const dialog = page.locator('dialog')
const sizes = [1440, 360, 768, 1024, 390]
for (const width of sizes) {
  await page.setViewportSize({ width, height: 950 })
  for (const r of ['calculator', 'concentrates', 'recipes', 'journal', 'settings']) {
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
    if (r === 'calculator') await page.screenshot({ path: '/tmp/p' + width + '.png' })
    assert.equal(overflow, 0)
  }
}
console.log('Responsive layout OK')
await goto('calculator')
page.on('dialog', (d) =>
  d.accept(d.message().includes('Название источника') ? 'Тестовый источник' : d.defaultValue()),
)
await button('Начать настройку')
assert.equal(await dialog.locator(':checked').count(), 3)
await button('Далее', dialog)
await button('Далее', dialog)
await button('Назад', dialog)
await page.keyboard.press('Escape')
await button('Пропустить')
await field('KH').fill('80')
await button('Сохранить измерение')
await field('Разбавить осмосом при избытке').check()
await button('Нулевой осмос')
await button('Сохранить эксперимент')
await field('Чай', dialog).fill('Лунцзин')
await field('Комментарий', dialog).fill('=1+2\nЗаметка')
await button('Сохранить эксперимент', dialog)
await button('В рецепты')
await button('Сохранить рецепт', dialog)
await page.reload()
await page.getByText('Дозировка', { exact: true }).waitFor()
assert.equal(await page.locator('.welcome').count(), 0)
await goto('journal')
await page.getByText('Лунцзин', { exact: true }).waitFor()
await button('Изменить')
await field('Оценка от 1 до 5', dialog).selectOption('5')
await button('Сохранить эксперимент', dialog)
await goto('recipes')
await button('Применить')
await page.waitForURL(/calculator/)
await goto('concentrates')
await field('Форма подтверждена по упаковке').check()
await button('Сохранить план')
await button('Я приготовил раствор')
await goto('calculator')
assert.equal(await page.locator('.dose').count(), 1)
await goto('settings')
const dl = async (name) => {
  const wait = page.waitForEvent('download')
  await button(name)
  return (await wait).path()
}
await page.context().setOffline(true)
const json = await dl('Экспорт JSON')
const state = JSON.parse(await readFile(json, 'utf8'))
assert.equal(state.experiments.length, 1)
assert.equal(state.stocks.length, 2)
assert.equal(state.recipes.length, 1)
assert.equal(state.measurements.length, 1)
const book = new Excel.Workbook()
const xlsx = await dl('Скачать Excel')
await book.xlsx.readFile(xlsx)
await copyFile(xlsx, '/tmp/lab-check.xlsx')
await page.context().setOffline(false)
assert.equal(book.worksheets.length, 6)
assert.equal(book.getWorksheet('Дозировки').rowCount, 4)
assert.equal(typeof book.getWorksheet('Дозировки').getCell('C2').value, 'number')
assert(book.getWorksheet('Эксперименты').getRow(2).values.includes('=1+2\nЗаметка'))
await page
  .locator('[type=file]')
  .setInputFiles({ name: 'invalid.json', mimeType: 'application/json', buffer: Buffer.from('{}') })
await page.getByText(/Файл повреждён/).waitFor()
await page
  .locator('[type=file]')
  .setInputFiles({ name: 'valid.json', mimeType: 'application/json', buffer: await readFile(json) })
await button('Заменить', dialog)
await goto('journal')
await page
  .getByText(/Лунцзин/)
  .first()
  .waitFor()
assert.deepEqual(errors, [])
console.log('Wizard, journal, stocks, recipes, Excel and JSON OK')
await goto('settings')
await button('Полный сброс')
await button('Начать настройку')
await dialog.getByLabel(/Гидрокарбонат калия/).check()
await button('Далее', dialog)
await button('Далее', dialog)
await button('Создать планы', dialog)
await page.waitForURL(/concentrates/)
await page.reload()
await page.getByText('Гидрокарбонат калия').first().waitFor()
await goto('calculator')
assert.equal(await page.locator('.dose').count(), 0)
await goto('settings')
await field('Демо для отсутствующих растворов').check()
await field('Тема').selectOption('Тёмная')
await goto('calculator')
assert.equal(await page.locator('.dose').count(), 4)
await button('Новый источник')
await button('Нулевой осмос')
await page.locator('summary').filter({ hasText: 'Все измерения' }).first().click()
await field('Mg²⁺').fill('2,5')
await button('Сохранить измерение')
await goto('journal')
await button('Источники воды')
await button('Дублировать')
await button('Сохранить измерение', dialog)
await button('Сравнить последние')
await page.keyboard.press('Escape')
await goto('calculator')
await page.setViewportSize({ width: 1280, height: 840 })
await page.screenshot({ path: '/tmp/pdark.png' })
await page.reload()
await page.locator('.dose').first().waitFor()
assert.equal(await page.locator('.dose').count(), 4)
assert.deepEqual(errors, [])
console.log('Wizard completion, stock plans, dark mode and measurement history OK')
await browser.close()
