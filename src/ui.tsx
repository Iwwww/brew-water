import { useEffect, useId, useRef, useSyncExternalStore, type ReactNode } from 'react'
import { X, ChevronDown, Check } from 'lucide-react'
import { load, storageKey, type State } from './state'
import { num, invalid, type Raw } from './domain'
const loaded = load()
export const fresh = loaded.fresh
export let app = loaded.state,
  warning = loaded.error,
  recovery = loaded.recovery,
  toast = '',
  modal: ReactNode = null,
  title = ''
let version = 0,
  timer: number,
  notice: number,
  dirty = false
let modalTrigger: HTMLElement | null = null
const listeners = new Set<() => void>()
export function useStore() {
  useSyncExternalStore(
    (fn) => {
      listeners.add(fn)
      return () => {
        listeners.delete(fn)
      }
    },
    () => version,
  )
}
function render() {
  version++
  listeners.forEach((f) => f())
}
export function flush() {
  if (warning || !dirty) return
  try {
    localStorage.setItem(storageKey, JSON.stringify(app))
    dirty = false
  } catch {
    warning = 'Не удалось сохранить данные. Выгрузите JSON в настройках.'
    render()
  }
}
window.addEventListener('pagehide', flush)
document.addEventListener('visibilitychange', () => {
  if (document.hidden) flush()
})
export function update() {
  dirty = true
  clearTimeout(timer)
  timer = window.setTimeout(flush, 260)
  render()
}
export function replace(a: State) {
  app = a
  warning = ''
  recovery = null
  update()
  flush()
}
export function say(text: string) {
  toast = text
  render()
  clearTimeout(notice)
  notice = window.setTimeout(() => {
    toast = ''
    render()
  }, 3500)
}
export function open(label: string, body: ReactNode) {
  if (!modal) modalTrigger = document.activeElement as HTMLElement | null
  clearTimeout(notice)
  toast = ''
  title = label
  modal = body
  render()
}
export function close() {
  askDone?.(false)
  askDone = null
  const trigger = modalTrigger
  modalTrigger = null
  modal = null
  render()
  if (trigger)
    requestAnimationFrame(() => {
      if (!modal && trigger.isConnected) trigger.focus({ preventScroll: true })
    })
}
let askDone: ((v: boolean) => void) | null = null
export function ask(title: string, text: string, yes = 'Подтвердить', danger = true): Promise<boolean> {
  return new Promise<boolean>((done) => {
    askDone = done
    open(
      title,
      <>
        <p>{text}</p>
        <div className="dialogActions">
          <button onClick={close}>Отмена</button>
          <button
            className={danger ? 'bad' : undefined}
            autoFocus
            onClick={() => {
              const d = askDone
              askDone = null
              close()
              d?.(true)
            }}
          >
            {yes}
          </button>
        </div>
      </>,
    )
  })
}
export function go(path: string) {
  close()
  location.hash = '/' + path
  window.scrollTo(0, 0)
}
export function Dialog() {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const el = ref.current!
    el.showModal()
    return () => el.close()
  }, [])
  return (
    <dialog ref={ref} aria-label={title} onCancel={close}>
      <header>
        <h2>{title}</h2>
        <button aria-label="Закрыть" onClick={close}>
          <X />
        </button>
      </header>
      <div className="dialogBody">{modal}</div>
      {toast && <p role="status">{toast}</p>}
    </dialog>
  )
}
export const fmt = (n: number | null | undefined, d = 2, min = 0) =>
  n == null || !isFinite(n)
    ? '—'
    : n.toLocaleString(app.settings.format === 'Точка' ? 'en-US' : 'ru-RU', {
        useGrouping: false,
        maximumFractionDigits: d,
        minimumFractionDigits: min,
      })
export const local = (iso: string) =>
  new Date(iso).toLocaleString('ru-RU', {
    dateStyle: 'short',
    timeStyle: 'short',
  })
export function Field({
  obj,
  k,
  label,
  max,
  min,
  text = false,
  multi = false,
  change,
  placeholder,
  unit,
  type,
  cls = '',
  unitPick,
}: {
  obj: Raw
  k: string
  label: string
  max?: number
  min?: number
  text?: boolean
  multi?: boolean
  change?: (v: string) => void
  placeholder?: string
  unit?: string
  type?: string
  cls?: string
  unitPick?: { value: string; options: [string, string][]; set: (v: string) => void }
}) {
  const bad = !text && !multi && !type && invalid(obj[k], max, min)
  const numeric = !text && !multi && !type
  const help = useId()
  function edit(v: string) {
    if (v.length > 50000) {
      say('Максимум 50 000 символов')
      return
    }
    obj[k] = v
    change?.(v)
    update()
  }
  return (
    <label className={'field' + (cls ? ' ' + cls : '')}>
      {label}
      {multi ? (
        <textarea
          placeholder={placeholder}
          value={obj[k] ?? ''}
          onChange={(e) => edit(e.target.value)}
        />
      ) : (
        <span className={numeric ? "input num" : "input"}>
          <input
            aria-label={label}
            aria-invalid={bad}
            aria-describedby={unit || bad ? help : undefined}
            type={type || 'text'}
            placeholder={placeholder ?? (text ? '' : '—')}
            inputMode={text || type ? undefined : 'decimal'}
            value={obj[k] ?? ''}
            onChange={(e) => edit(e.target.value)}
          />
          {unitPick ? (
            <select
              className="unit-pick"
              aria-label={'Единицы: ' + label}
              value={unitPick.value}
              onChange={(e) => unitPick.set(e.target.value)}
            >
              {unitPick.options.map(([v, n]) => (
                <option key={v} value={v}>
                  {n}
                </option>
              ))}
            </select>
          ) : (
            unit && <small id={!bad ? help : undefined}>{unit}</small>
          )}
        </span>
      )}
      {bad && (
        <small id={help} className="bad">
          Введите число от {fmt(min ?? 0, 9)} до {fmt(max ?? 100000, 9)} {unit}
        </small>
      )}
    </label>
  )
}
export function Lcd({
  obj,
  k,
  label,
  unit,
  change,
  max,
  min,
  big = false,
}: {
  obj: Raw
  k: string
  label: string
  unit?: string
  change?: (v: string) => void
  max?: number
  min?: number
  big?: boolean
}) {
  const bad = invalid(obj[k], max, min)
  return (
    <span className={'lcd' + (big ? ' big' : '')}>
      <input
        aria-label={label}
        aria-invalid={bad}
        inputMode="decimal"
        placeholder="—"
        value={obj[k] ?? ''}
        onChange={(e) => {
          obj[k] = e.target.value
          change?.(obj[k])
          update()
        }}
      />
      {unit && <small>{unit}</small>}
    </span>
  )
}
export function Select({
  value,
  label,
  options,
  set,
  favorites = [],
}: {
  value: string
  label: string
  options: (string | string[])[]
  set: (v: string) => void
  favorites?: string[]
}) {
  const option = (x: string | string[]) => {
    const [key, name] = typeof x === 'string' ? [x, x] : x
    return <option value={key} key={key}>{name}</option>
  }
  const favoriteOptions = options.filter((x) => favorites.includes(typeof x === 'string' ? x : x[0]))
  const otherOptions = options.filter((x) => !favorites.includes(typeof x === 'string' ? x : x[0]))
  return (
    <label className="field">
      {label}
      <span className="select">
        <select
          aria-label={label}
          value={value}
          onChange={(e) => {
            set(e.target.value)
            update()
          }}
        >
          {favoriteOptions.length ? (
            <>
              <optgroup label="Избранное" className="favorite-options">{favoriteOptions.map(option)}</optgroup>
              <optgroup label="Остальные рецепты">{otherOptions.map(option)}</optgroup>
            </>
          ) : options.map(option)}
        </select>
        <ChevronDown size={16} />
      </span>
    </label>
  )
}
export function Pick({
  obj,
  k,
  label,
  options,
  change,
}: {
  obj: Raw
  k: string
  label: string
  options: (string | string[])[]
  change?: (x: string) => void
}) {
  return (
    <Select
      value={obj[k] ?? ''}
      label={label}
      options={options}
      set={(x) => {
        obj[k] = x
        change?.(x)
      }}
    />
  )
}
export function Tick({
  value,
  set,
  children,
}: {
  value: unknown
  set: (v: boolean) => void
  children: ReactNode
}) {
  return (
    <label className="tick">
      <input
        type="checkbox"
        checked={!!value}
        onChange={(e) => {
          set(e.target.checked)
          update()
        }}
      />
      {children}
    </label>
  )
}
export function toggle<T>(list: T[], x: T) {
  return list.includes(x) ? list.filter((v) => v !== x) : [...list, x]
}
export function Chips({
  obj,
  k,
  options,
  unit = '',
  change,
}: {
  obj: Raw
  k: string
  options: number[]
  unit?: string
  change?: () => void
}) {
  return (
    <div className="chips">
      {options.map((x) => (
        <button
          key={x}
          aria-pressed={num(obj[k]) === x}
          className={num(obj[k]) === x ? 'selected' : ''}
          onClick={() => {
            obj[k] = fmt(x, 4)
            change?.()
            update()
          }}
        >
          {fmt(x, 4)}
          {unit}
        </button>
      ))}
    </div>
  )
}
export function save(text = 'Сохранено') {
  update()
  flush()
  close()
  say(warning ? 'Сохранено только в памяти' : text)
}
export async function copy(text: string) {
  try {
    await navigator.clipboard.writeText(text)
    say('Скопировано')
  } catch {
    open(
      'Скопируйте текст',
      <textarea readOnly autoFocus onFocus={(e) => e.target.select()} value={text} />,
    )
  }
}
export function Submit({ click, children }: { click: () => void; children: ReactNode }) {
  return (
    <button className="primary" onClick={click}>
      <Check />
      {children}
    </button>
  )
}
export function Time({ obj }: { obj: { created: string } }) {
  return (
    <label className="field">
      Дата и время
      <input
        type="datetime-local"
        value={new Date(Date.parse(obj.created) - new Date(obj.created).getTimezoneOffset() * 60000)
          .toISOString()
          .slice(0, 16)}
        onChange={(e) => {
          if (e.target.value) {
            obj.created = new Date(e.target.value).toISOString()
            update()
          }
        }}
      />
    </label>
  )
}
