import { createRoot } from 'react-dom/client'
import { useEffect, useState } from 'react'
import {
  Calculator as Calc,
  BookOpen,
  NotebookText,
  Settings as Gear,
  Download,
  FileSpreadsheet,
  PanelLeftClose,
  PanelLeftOpen,
} from 'lucide-react'
import { type Raw } from './domain'
import { initial, parseBackup, merge, storageKey, type State } from './state'
import {
  app,
  replace,
  save,
  open,
  update,
  say,
  warning,
  recovery,
  toast,
  modal,
  title,
  useStore,
  fresh,
  Dialog,
  Pick,
  Tick,
  go,
} from './ui'
import { Tools, Stocks, wizard } from './stocks'
import { Calculator } from './calculator'
import { Recipes } from './recipes'
import { Journal } from './journal'
import { loadMeasure, Source } from './water'
import { report, download } from './report'
import './styles.css'
function Import({ data, complete }: { data: State; complete?: () => void }) {
  const [combined] = useState(() => merge(app, data))
  const lists = ['measurements', 'experiments', 'recipes', 'stocks'] as const
  const added = lists.reduce((count, key) => count + combined[key].length - app[key].length, 0)
  function accept(add: boolean) {
    if (
      !add &&
      !confirm(
        'Заменить все текущие записи, настройки и черновик содержимым файла? Это действие нельзя отменить.',
      )
    )
      return
    const next = add ? combined : data
    try {
      localStorage.setItem(storageKey, JSON.stringify(next))
      replace(next)
      save('Импорт завершён')
      complete?.()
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
      {recovery !== null ? (
        <p>Перед заменой скачайте исходные данные в разделе «Данные».</p>
      ) : (
        <p>
          При объединении добавятся записи: {added}, источники:{' '}
          {combined.sources.length - app.sources.length}. Текущие настройки и черновик сохранятся.
        </p>
      )}
      <footer>
        {recovery === null && (
          <button className="primary" onClick={() => accept(true)}>
            Объединить
          </button>
        )}
        <button className="bad" onClick={() => accept(false)}>
          Заменить данные
        </button>
      </footer>
    </>
  )
}
function ImportFile({ complete }: { complete?: () => void }) {
  return (
    <label className="file-upload">
      <span className="file-button">Восстановить из JSON</span>
      <input
        aria-label="Восстановить из JSON"
        type="file"
        accept=".json,application/json"
        onChange={async (e) => {
          const file = e.target.files?.[0]
          e.target.value = ''
          if (!file) return
          if (!file.name.toLowerCase().endsWith('.json') || file.size > 10485760)
            return say('Нужен JSON до 10 МБ')
          try {
            open(
              'Импорт JSON',
              <Import data={parseBackup(await file.text())} complete={complete} />,
            )
          } catch {
            say('Файл повреждён или версия несовместима. Данные не изменены.')
          }
        }}
      />
    </label>
  )
}
function Settings() {
  const s = app.settings,
    [f] = useState<Raw>({ builtin: '1', csv: 'Измерения' })
  const path = location.hash.split('/')[2]
  const section = path === 'general' || path === 'data' ? path : 'solutions'
  const preparing = location.hash === '#/settings/solutions/prepare'
  const sections = [
    ['solutions', 'Соли и растворы'],
    ['general', 'Общие'],
    ['data', 'Данные'],
  ]
  return (
    <div className="settings-page">
      <div className="settings-tabs" role="navigation" aria-label="Разделы настроек">
        {sections.map(([key, name]) => (
          <a
            key={key}
            href={'#/settings/' + key}
            aria-current={section === key ? 'page' : undefined}
          >
            {name}
          </a>
        ))}
      </div>
      {section === 'solutions' && (
        <section className="settings-content settings-solutions" aria-labelledby="solutions-title">
          <h2 id="solutions-title">Соли и растворы</h2>
          <p className="settings-caption">
            Укажите состав готовых растворов. Только сохранённые растворы попадут в рабочую
            дозировку.
          </p>
          <Stocks key={String(preparing)} preparing={preparing} />
        </section>
      )}
      {section === 'general' && (
        <section className="settings-content" aria-labelledby="general-title">
          <h2 id="general-title">Общие настройки</h2>
          <section className="settings-group">
            <h3>Приборы и объём</h3>
            <Tools />
          </section>
          <section className="settings-group">
            <h3>Интерфейс и измерения</h3>
            <div className="grid">
              <Pick obj={s} k="theme" label="Тема" options={themes} />
              <Pick
                obj={s}
                k="format"
                label="Десятичный знак в интерфейсе"
                options={['Запятая', 'Точка']}
              />
              <Pick
                obj={s}
                k="unit"
                label="Единицы GH и KH для новых замеров"
                options={[
                  ['мг/л', 'мг/л CaCO₃'],
                  ['°d', '°dH'],
                ]}
              />
            </div>
            <Tick value={s.advanced} set={(x) => (s.advanced = x ? '1' : '')}>
              Раскрывать все измерения
            </Tick>
            <Tick value={s.demo} set={(x) => (s.demo = x ? '1' : '')}>
              Демо-режим: подставлять примеры вместо растворов
            </Tick>
          </section>
          <section className="settings-group">
            <h3>Исходная вода</h3>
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
          </section>
          <section className="settings-group">
            <button onClick={() => wizard()}>Запустить мастер</button>
            <a className="settings-link" href="#/journal/water">
              История замеров
            </a>
          </section>
        </section>
      )}
      {section === 'data' && (
        <section className="settings-content" aria-labelledby="data-title">
          <h2 id="data-title">Данные</h2>
          <p className="settings-caption">
            Данные хранятся в этом браузере. Сохраните копию для переноса или восстановления.
          </p>
          <section className="settings-group">
            <h3>Резервная копия</h3>
            {recovery !== null && (
              <button
                onClick={() => download(recovery!, 'исходные-данные.json', 'application/json')}
              >
                Скачать исходные данные
              </button>
            )}
            <div className="actions">
              <button
                onClick={() => download(JSON.stringify(app), 'backup.json', 'application/json')}
              >
                <Download /> {warning ? 'Скачать данные сеанса' : 'Скачать резервную копию JSON'}
              </button>
              <ImportFile />
            </div>
          </section>
          <section className="settings-group">
            <h3>Экспорт таблиц</h3>
            <Tick value={f.builtin} set={(v) => (f.builtin = v ? '1' : '')}>
              Включать встроенные рецепты
            </Tick>
            <div className="actions">
              <button onClick={() => report(app, !!f.builtin)}>
                <FileSpreadsheet /> Скачать Excel
              </button>
            </div>
            <Pick
              obj={f}
              k="csv"
              label="Таблица CSV"
              options={['Измерения', 'Эксперименты', 'Дозировки', 'Рецепты', 'Концентраты']}
            />
            <button onClick={() => report(app, !!f.builtin, f.csv)}>Скачать CSV</button>
            <small>
              CSV для Excel: разделитель — точка с запятой, дробная часть — через запятую.
            </small>
          </section>
          <section className="settings-group">
            <h3>Удаление данных</h3>
            <button
              className="bad"
              onClick={() => {
                if (confirm('Удалить все данные Brew Water в этом браузере?')) {
                  replace(initial())
                  go('calculator')
                }
              }}
            >
              Полный сброс
            </button>
          </section>
        </section>
      )}
    </div>
  )
}
const routes = ['calculator', 'recipes', 'journal', 'settings'],
  names = ['Калькулятор', 'Рецепты', 'Журнал', 'Настройки'],
  icons = [Calc, BookOpen, NotebookText, Gear],
  themes = ['Системная', 'Светлая', 'Тёмная']
const route = () => Math.max(0, routes.indexOf(location.hash.slice(2).split('/')[0]))
function App() {
  useStore()
  const [hash, setHash] = useState(location.hash)
  const page = route()
  const [welcome, setWelcome] = useState(fresh && !warning)
  useEffect(() => {
    const redirect = () => {
      if (location.hash === '#/concentrates') history.replaceState(null, '', '#/settings/solutions')
      setHash(location.hash)
      window.scrollTo(0, 0)
    }
    window.onhashchange = redirect
    redirect()
    return () => {
      window.onhashchange = null
    }
  }, [])
  document.documentElement.dataset.theme = app.settings.theme
  const hidden = !!app.settings.hideSidebar
  document.documentElement.dataset.sidebar = hidden ? 'hidden' : 'visible'
  const Page = [Calculator, Recipes, Journal, Settings][page]
  void hash
  if (welcome)
    return (
      <main className="welcome-screen">
        <h1>Brew Water</h1>
        <p>Вода для чая, кофе и других напитков</p>
        <div className="welcome-actions">
          <button
            className="primary"
            onClick={() => {
              wizard(() => {
                app.settings.demo = ''
                setWelcome(false)
              })
            }}
          >
            Настроить свои растворы
          </button>
          <button
            onClick={() => {
              app.done = true
              app.settings.demo = '1'
              save('Демо-расчёт')
              setWelcome(false)
              go('calculator')
            }}
          >
            Попробовать на примере
          </button>
          <ImportFile complete={() => setWelcome(false)} />
        </div>
        {modal && <Dialog key={title} />}
        {toast && !modal && (
          <div className="toast" role="status">
            {toast}
          </div>
        )}
      </main>
    )
  return (
    <>
      <nav id="navigation" aria-label="Разделы">
        <div className="brand">
          <span className="brand-name">Brew Water</span>
          <img className="brand-icon" src={import.meta.env.BASE_URL + 'leaf.svg'} alt="" />
          <button
            className="collapse"
            aria-label={hidden ? 'Показать меню' : 'Свернуть меню'}
            title={hidden ? 'Показать меню' : 'Свернуть меню'}
            aria-controls="navigation"
            aria-expanded={!hidden}
            onClick={() => {
              app.settings.hideSidebar = hidden ? '' : '1'
              update()
            }}
          >
            {hidden ? <PanelLeftOpen /> : <PanelLeftClose />}
          </button>
        </div>
        {icons.map((Icon, i) => (
          <a href={'#/' + routes[i]} key={i} aria-label={names[i]} title={names[i]} aria-current={page === i ? 'page' : undefined}>
            <Icon />
            <span>{names[i]}</span>
          </a>
        ))}
        <p className="sidebar-note">Все данные хранятся только в этом браузере</p>
      </nav>
      <main>
        <header>
          <div className="pageTitle">
            <h1>{names[page]}</h1>
            {app.settings.demo && (
              <span
                className="demo-flag"
                title="Часть расчёта построена на примерах и не предназначена для приготовления"
              >
                <b>Демо-режим</b>
                <button
                  onClick={() => {
                    app.settings.demo = ''
                    update()
                  }}
                >
                  Выключить демо
                </button>
              </span>
            )}
          </div>
        </header>
        {warning && (
          <p role="alert" className="bad">
            {warning}
          </p>
        )}
        <Page key={page === 2 ? hash : undefined} />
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
