import { createRoot } from 'react-dom/client'
import { useEffect, useState } from 'react'
import {
  Calculator as Calc,
  FlaskConical,
  BookOpen,
  NotebookText,
  Settings as Gear,
  Sun,
  Moon,
  Monitor,
  HardDrive,
  Download,
  FileSpreadsheet,
  FlaskRound,
  PanelLeftClose,
  PanelLeftOpen,
} from 'lucide-react'
import { salts, basic, type Raw } from './domain'
import { initial, parseBackup, merge, storageKey, type State } from './state'
import {
  app,
  replace,
  save,
  open,
  update,
  say,
  warning,
  toast,
  modal,
  title,
  useStore,
  Dialog,
  Pick,
  Tick,
  go,
} from './ui'
import { Inventory, Tools, Stocks, wizard } from './stocks'
import { Calculator } from './calculator'
import { Recipes } from './recipes'
import { Journal } from './journal'
import { loadMeasure, Source } from './water'
import { report, download } from './report'
import './styles.css'
function Import({ data }: { data: State }) {
  function accept(add: boolean) {
    if (
      !confirm(
        add
          ? 'Объединить записи? При совпадении ID разные записи получат новые ID. Текущие настройки и черновик сохранятся.'
          : 'Полностью заменить текущие данные?',
      )
    )
      return
    const next = add ? merge(app, data) : data
    try {
      localStorage.setItem(storageKey, JSON.stringify(next))
      replace(next)
      save('Импорт завершён')
    } catch {
      say('Не удалось записать данные, проверьте свободное место')
    }
  }
  return (
    <>
      <p>
        Источников {data.sources.length}, измерений {data.measurements.length}, экспериментов{' '}
        {data.experiments.length}, рецептов {data.recipes.length}, растворов {data.stocks.length}.
      </p>
      <footer>
        <button onClick={() => accept(true)}>Объединить</button>
        <button onClick={() => accept(false)}>Заменить</button>
      </footer>
    </>
  )
}
function Settings() {
  const s = app.settings,
    [f] = useState<Raw>({ builtin: '1', csv: 'Измерения' })
  return (
    <section className="cards">
      <section>
        <article>
          <h2>Параметры лаборатории</h2>
          <Tools />
          <div className="grid">
            <Pick obj={s} k="theme" label="Тема" options={themes} />
            <Pick obj={s} k="format" label="Десятичный знак" options={['Запятая', 'Точка']} />
            <Pick obj={s} k="unit" label="GH и KH новых замеров" options={['мг/л', '°d']} />
          </div>
          <Tick value={s.advanced} set={(x) => (s.advanced = x ? '1' : '')}>
            Раскрывать все измерения
          </Tick>
          <Tick value={s.demo} set={(x) => (s.demo = x ? '1' : '')}>
            Демо для отсутствующих растворов
          </Tick>
          <Source label="Источник по умолчанию" source={s.source} set={(x) => (s.source = x)} />
          <button
            onClick={() => {
              loadMeasure(s.source)
              app.draft.volume = s.volume
              update()
              go('calculator')
            }}
          >
            Использовать источник и объём по умолчанию
          </button>
          <footer>
            <button onClick={wizard}>Запустить мастер</button>
            <a href="#/journal">История замеров</a>
          </footer>
        </article>
        <article>
          <h2>Данные и экспорт</h2>
          <p>
            Данные хранятся только в этом браузере и могут быть очищены. Периодически скачивайте
            резервную копию.
          </p>
          <Tick value={f.builtin} set={(v) => (f.builtin = v ? '1' : '')}>
            Включать встроенные рецепты
          </Tick>
          <footer>
            <button className="primary" onClick={() => report(app, !!f.builtin)}>
              <FileSpreadsheet />
              Скачать Excel
            </button>
            <button onClick={() => download(JSON.stringify(app), 'backup.json', 'application/json')}>
              <Download />
              Экспорт JSON
            </button>
          </footer>
          <Pick
            obj={f}
            k="csv"
            label="Таблица CSV"
            options={['Измерения', 'Эксперименты', 'Дозировки', 'Рецепты', 'Концентраты']}
          />
          <button onClick={() => report(app, !!f.builtin, f.csv)}>Скачать CSV</button>
          <label className="field">
            Импорт JSON
            <input
              type="file"
              accept=".json,application/json"
              onChange={async (e) => {
                const file = e.target.files?.[0]
                e.target.value = ''
                if (!file) return
                if (!file.name.toLowerCase().endsWith('.json') || file.size > 10485760)
                  return say('Нужен JSON до 10 МБ')
                try {
                  open('Импорт JSON', <Import data={parseBackup(await file.text())} />)
                } catch {
                  say('Файл повреждён или версия несовместима. Данные не изменены.')
                }
              }}
            />
          </label>
          <button
            className="bad"
            onClick={() => {
              if (confirm('Удалить все данные Tea Water Lab в этом браузере?')) {
                replace(initial())
                go('calculator')
              }
            }}
          >
            Полный сброс
          </button>
        </article>
      </section>
      <article>
        <h2>Набор солей</h2>
        <div className="grid">
          {basic.map((k) => (
            <Pick
              key={k}
              obj={s}
              k={k}
              label={'Источник ' + k}
              options={salts.flatMap((v, i) => (v.key === k ? [[String(i), v.label]] : []))}
            />
          ))}
        </div>
        <Inventory />
      </article>
    </section>
  )
}
const routes = ['calculator', 'concentrates', 'recipes', 'journal', 'settings'],
  names = ['Калькулятор', 'Концентраты', 'Рецепты', 'Журнал', 'Настройки'],
  icons = [Calc, FlaskConical, BookOpen, NotebookText, Gear],
  themes = ['Системная', 'Светлая', 'Тёмная']
const route = () => Math.max(0, routes.indexOf(location.hash.slice(2)))
function App() {
  useStore()
  const [page, set] = useState(route)
  useEffect(() => {
    window.onhashchange = () => {
      set(route())
      window.scrollTo(0, 0)
    }
  }, [])
  document.documentElement.dataset.theme = app.settings.theme
  const hidden = !!app.settings.hideSidebar
  document.documentElement.dataset.sidebar = hidden ? 'hidden' : 'visible'
  const Page = [Calculator, Stocks, Recipes, Journal, Settings][page]
  return (
    <>
      <nav id="navigation" aria-label="Разделы">
        <div className="brand">
          <img src="./seal.svg" alt="" />
          Tea Water Lab
        </div>
        {icons.map((Icon, i) => (
          <a href={'#/' + routes[i]} key={i} aria-current={page === i ? 'page' : undefined}>
            <Icon />
            {names[i]}
          </a>
        ))}
        <div className="engraving" aria-hidden="true" />
        <div className="local">
          <HardDrive />
          <div>
            {warning ? 'Временный режим' : 'Локальное хранение'}
            <small>Только в этом браузере</small>
          </div>
        </div>
      </nav>
      <main>
        <header>
          <div className="pageTitle">
            <button
              className="collapse"
              aria-label={hidden ? 'Показать меню' : 'Скрыть меню'}
              title={hidden ? 'Показать меню' : 'Скрыть меню'}
              aria-controls="navigation"
              aria-expanded={!hidden}
              onClick={() => {
                app.settings.hideSidebar = hidden ? '' : '1'
                update()
              }}
            >
              {hidden ? <PanelLeftOpen /> : <PanelLeftClose />}
            </button>
            <h1>{names[page]}</h1>
          </div>
          <div className="rule" aria-hidden="true">
            <span>✦</span>
          </div>
          <div className="actions">
            {page === 0 && app.settings.demo && (
              <span className="demo">
                <FlaskRound />
                Демо-режим
              </span>
            )}
            <div className="themes">
              {[Monitor, Sun, Moon].map((Icon, i) => (
                <button
                  aria-label={themes[i] + ' тема'}
                  title={themes[i]}
                  key={i}
                  className={app.settings.theme === themes[i] ? 'active' : ''}
                  onClick={() => {
                    app.settings.theme = themes[i]
                    update()
                  }}
                >
                  <Icon />
                </button>
              ))}
            </div>
          </div>
        </header>
        {warning && (
          <p role="alert" className="bad">
            {warning}
          </p>
        )}
        <Page />
      </main>
      {modal && <Dialog key={title} />}
      {toast && !modal && (
        <div className="toast" role="status">
          {toast}
        </div>
      )}
    </>
  )
}
createRoot(document.getElementById('root')!).render(<App />)
