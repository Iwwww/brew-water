// Скриншоты для визуальной приёмки редизайна: node tests/shots.mjs seed | shoot
// Требует запущенного `npm run preview -- --base /tea/`. Артефакты вне репозитория: ~/vibespace/brew-water/shots.
import { chromium } from 'playwright'
import { mkdir, writeFile, readFile } from 'node:fs/promises'
import { homedir } from 'node:os'
const url = process.env.TEST_URL || 'http://localhost:4173/tea/'
const out = process.env.SHOTS || homedir() + '/vibespace/brew-water/shots'
const key = 'tea-water-lab:v1:' + new URL(url).pathname
const mode = process.argv[2] || 'shoot'
await mkdir(out, { recursive: true })
// Chromium пишет профиль в os.tmpdir(); на переполненном /tmp он падает при снимке страницы
process.env.TMPDIR = out + '/tmp'
await mkdir(out + '/tmp', { recursive: true })
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
  args: ['--no-sandbox', '--disable-dev-shm-usage'],
})
const errors = []
async function session(seed) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 950 } })
  if (seed) await ctx.addInitScript(([k, v]) => localStorage.setItem(k, v), [key, seed])
  const page = await ctx.newPage()
  page.on('pageerror', (e) => errors.push(String(e.message).slice(0, 160)))
  page.on('dialog', (d) => d.accept(d.message().includes('Название') ? 'Дача' : d.defaultValue()))
  page.setDefaultTimeout(6000)
  return { ctx, page }
}
const go = async (page, route) => {
  await page.goto(url + '#/' + route)
  await page.waitForTimeout(200)
}
const btn = (page, name, root = page) => root.getByRole('button', { name, exact: true }).first().click()
const box = (page, name, root = page) => root.getByLabel(name, { exact: true }).first()
const dlg = (page) => page.locator('dialog')

if (mode === 'seed') {
  const { page } = await session()
  await go(page, 'calculator')
  await btn(page, 'Попробовать на примере')
  await go(page, 'journal/water')
  for (const [i, tds] of [42, 58, 36].entries()) {
    await btn(page, 'Добавить замер')
    const d = dlg(page)
    await box(page, 'Источник', d).selectOption('Работа')
    await box(page, 'TDS', d).fill(String(tds))
    await box(page, 'pH', d).fill(String(7.4 + i * 0.3))
    await box(page, 'KH', d).fill(String(12 + i * 6))
    await box(page, 'Дата и время', d).fill(
      new Date(Date.now() - i * 10 * 864e5 - i * 36e5).toISOString().slice(0, 16),
    )
    await box(page, 'Комментарий', d).fill(['после замены фильтра', 'пробка', ''][2 - i])
    await btn(page, 'Сохранить измерение', dlg(page))
    await page.waitForTimeout(150)
  }
  const tastings = [
    ['Гуанбэ Лаочжай', 'Шэн пуэр', 3, [4, 3, 4, 4, 2, 4], 'Кислинку убрал бы KH.'],
    ['Лунцзин', 'Светлый улун', 5, [5, 5, 3, 2, 1, 5], 'Сладость на просвет, тело тонкое.'],
    ['Шу', 'Шу пуэр', 4, [3, 4, 5, 2, 3, 4], ''],
  ]
  for (const [tea, kind, score, taste, note] of tastings) {
    await go(page, 'calculator')
    await btn(page, 'Записать дегустацию')
    await box(page, 'Напиток', dlg(page)).fill(tea)
    await box(page, 'Вид чая (если применимо)', dlg(page)).selectOption(kind)
    await box(page, 'Общая оценка напитка ' + score, dlg(page)).click()
    await box(page, 'Вкус воды 4', dlg(page)).click()
    await dlg(page).getByText('Профиль вкуса').click()
    for (const [i, v] of taste.entries())
      await box(
        page,
        ['Аромат', 'Сладость', 'Тело', 'Терпкость', 'Горечь', 'Послевкусие'][i] + ' ' + v,
        dlg(page),
      ).click()
    await box(page, 'Комментарий', dlg(page)).fill(note)
    await btn(page, 'Сохранить в журнал', dlg(page))
    await page.waitForTimeout(200)
  }
  await go(page, 'recipes')
  await btn(page, 'Избранное: Prime Water')
  await btn(page, 'Избранное: Tea Curious')
  const state = await page.evaluate((k) => localStorage.getItem(k), key)
  await writeFile(out + '/seed.json', state)
  console.log('seed →', out + '/seed.json')
} else {
  const seed = await readFile(out + '/seed.json', 'utf8')
  const dark = JSON.stringify({
    ...JSON.parse(seed),
    settings: { ...JSON.parse(seed).settings, theme: 'Тёмная' },
  })
  // Один контекст: создание нового на каждый кадр упиралось в таймауты
  const { ctx, page } = await session()
  const show = async (route, data, name, mobile = false, fullPage = true) => {
    await page.setViewportSize(mobile ? { width: 390, height: 844 } : { width: 1440, height: 950 })
    await page.goto(url + '#/' + route)
    await page.evaluate(([k, v]) => localStorage.setItem(k, v), [key, data])
    await page.reload()
    await page.locator('h1').first().waitFor()
    console.log('снимаю', name)
    await page.screenshot({ path: `${out}/${name}.png`, fullPage })
  }
  for (const [route, data] of [
    ['calculator', seed],
    ['recipes', seed],
    ['journal', seed],
    ['journal/water', seed],
    ['settings/solutions', seed],
    ['settings/general', seed],
    ['settings/data', seed],
    ['calculator', dark],
    ['journal', dark],
    ['journal/water', dark],
  ])
    await show(route, data, route.replace('/', '-') + (data === dark ? '-dark' : ''))
  for (const route of ['calculator', 'recipes', 'journal', 'settings/solutions'])
    await show(route, seed, 'm-' + route.replace('/', '-'), true)
  // Бланк дегустации и первый запуск
  await page.setViewportSize({ width: 1440, height: 950 })
  await page.goto(url + '#/journal')
  await page.evaluate(([k, v]) => localStorage.setItem(k, v), [key, seed])
  await page.reload()
  await page.getByRole('button', { name: /Новая дегустация/ }).first().click()
  await dlg(page).getByText('Профиль вкуса').click()
  console.log('снимаю d-tasting')
  await page.screenshot({ path: out + '/d-tasting.png' })
  await page.keyboard.press('Escape')
  // Сравнение рецептов
  await page.goto(url + '#/recipes')
  await page.reload()
  for (const name of ['Prime Water', 'Tea Curious', 'Шу пуэр и хэйча'])
    await page.getByLabel('Отметить ' + name).check()
  await page.getByRole('button', { name: /Сравнить рецепты/ }).click()
  console.log('снимаю d-compare')
  await page.screenshot({ path: out + '/d-compare.png' })
  await page.keyboard.press('Escape')
  await page.evaluate((k) => localStorage.removeItem(k), key)
  await page.goto(url + '#/calculator')
  await page.reload()
  await page.screenshot({ path: out + '/welcome.png' })
  await ctx.close()
  console.log('shots →', out, errors.length ? 'ОШИБКИ: ' + errors.join(' | ') : 'без ошибок консоли')
}
await browser.close()
