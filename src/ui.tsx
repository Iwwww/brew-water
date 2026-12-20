import { useEffect, useRef, useSyncExternalStore, type ReactNode } from 'react'
import { X, ChevronDown, Check } from 'lucide-react'
import { load, storageKey, type State } from './state'
import { num, invalid, type Raw } from './domain'
const loaded = load()
export let app = loaded.state,
  warning = loaded.error,
  toast = '',
  modal: ReactNode = null,
  title = ''
let version = 0,
  timer: number,
  notice: number,
  dirty = false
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
  clearTimeout(notice)
  toast = ''
  title = label
  modal = body
  render()
}
export function close() {
  modal = null
  render()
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
  new Date(iso).toLocaleString('ru-RU', { dateStyle: 'short', timeStyle: 'short' })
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
}) {
  const bad = !text && !multi && !type && invalid(obj[k], max, min)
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
    <label className="field">
      {label}
      {multi ? (
        <textarea
          placeholder={placeholder}
          value={obj[k] ?? ''}
          onChange={(e) => edit(e.target.value)}
        />
      ) : (
        <span className="input">
          <input
            aria-label={label}
            aria-invalid={bad}
            type={type || 'text'}
            placeholder={placeholder ?? (text ? '' : '—')}
            inputMode={text || type ? undefined : 'decimal'}
            value={obj[k] ?? ''}
            onChange={(e) => edit(e.target.value)}
          />
          {unit && <small>{unit}</small>}
        </span>
      )}
      {bad && (
        <small className="bad">
          От {min ?? 0} до {max ?? 100000}
        </small>
      )}
    </label>
  )
}
export function Select({
  value,
  label,
  options,
  set,
}: {
  value: string
  label: string
  options: (string | string[])[]
  set: (v: string) => void
}) {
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
          {options.map((x) => {
            const [key, name] = typeof x === 'string' ? [x, x] : x
            return (
              <option value={key} key={key}>
                {name}
              </option>
            )
          })}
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
