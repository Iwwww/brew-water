import ExcelJS from 'exceljs'
import { salts, formula, num, keys, water, type Values } from './domain'
import { profiles } from './profiles'
import type { State, Bottle } from './state'
import { say } from './ui'
type Row = Record<string, string | number | null>
export function download(data: BlobPart, name: string, type: string) {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(new Blob([data], { type }))
  link.download = 'Brew-Water-' + new Date().toISOString().slice(0, 10) + '-' + name
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 30000)
}
function cols(v: Values, prefix = '', stock = false): Row {
  return Object.fromEntries(
    Object.entries(v).map(([k, n]) => [
      prefix +
        k +
        (['GH', 'KH'].includes(k) ? ' CaCO₃' : '') +
        (stock
          ? ' мг/мл'
          : k === 'TDS'
            ? ' ppm'
            : k === 'EC'
              ? ' мкСм/см'
              : keys.includes(k)
                ? ' мг/л'
                : ''),
      n,
    ]),
  )
}
function bottle(b: Bottle): Row {
  return {
    'ID бутылки': b.id,
    Соль: salts[b.i].name,
    Форма: formula(b.i, b.h),
    Дата: b.created,
    Статус: b.status,
    Метод: b.mode,
    'Масса г': b.g,
    'Объём мл': b.ml,
    'Чистота %': b.purity,
    'г/л': b.gl,
    'Крепость CaCO₃ мг/мл': b.strength,
    ...cols(b.c, '', true),
    Заметка: b.note,
  }
}
export function tables(a: State, builtin: boolean): Record<string, Row[]> {
  return {
    Измерения: a.measurements.map((x) => ({
      ID: x.id,
      Дата: x.created,
      Источник: x.source,
      ...cols(x.canonical),
      ...Object.fromEntries(Object.entries(x.basis).map(([k, v]) => [k + ' статус', v])),
      Прибор: x.raw.device || '',
      Комментарий: x.raw.comment || '',
    })),
    Эксперименты: a.experiments.map((e) => ({
      ID: e.id,
      Дата: e.created,
      Источник: e.draft.source,
      Профиль: e.draft.profile,
      Версия: e.engine,
      Режим: e.bottles.some((b) => b.status === 'Демо') ? 'Демо' : 'Реальные растворы',
      'Цели как добавки': keys
        .filter((k) => e.targets[k] != null && (e.draft.add.includes(k) || e.result.mix[k] == null))
        .join(', '),
      'Объём л': num(e.draft.volume),
      'Вода мл': e.result.src,
      'Осмос мл': e.result.osm,
      Статус: e.result.status,
      Предупреждения: e.result.warn.join('\n'),
      ...cols(e.base, 'База '),
      ...cols(e.targets, 'Цель '),
      ...cols(e.result.added, 'Вклад '),
      ...cols(e.result.ideal.final, 'Точно '),
      ...cols(e.result.final, 'Итог '),
      ...cols(e.result.delta, 'Ошибка '),
      ...cols(e.postValues, 'Факт '),
      ...Object.fromEntries(
        Object.entries(water(e.post).basis).map(([k, v]) => ['Факт ' + k + ' статус', v]),
      ),
      ...Object.fromEntries(
        Object.entries(e.data).map(([k, v]) => [
          k,
          ['Чай', 'Урожай', 'Категория', 'Комментарий', 'Время', 'Этап'].includes(k)
            ? v
            : (num(v) ?? v),
        ]),
      ),
      Примечание: e.post.comment || '',
    })),
    Дозировки: a.experiments.flatMap((e) =>
      e.bottles.map((b, j) => ({
        'ID эксперимента': e.id,
        'Точно мл': e.result.exact[j],
        'Отмерить мл': e.result.actual[j],
        'Шприц мл': num(b.cap),
        'Шаг мл': num(b.step),
        ...bottle(b),
      })),
    ),
    Рецепты: [...(builtin ? profiles : []), ...a.recipes].map((p) => ({
      ID: p.id,
      Название: p.name,
      Группа: p.group,
      Тип: p.origin,
      ...cols(p.targets),
      Добавки: 'add' in p ? p.add.join(', ') : '',
      Источник: p.url,
      Комментарий: p.aim,
      Описание: p.note,
    })),
    Концентраты: a.stocks.map(bottle),
    Справка: [
      {
        Пояснения:
          'Пустая ячейка означает отсутствие данных. GH, KH приведены в мг/л CaCO₃. Вклад учитывает только соли. TDS — показание прибора. Масса соли включает гидрат. Даты в UTC. Прогноз относится к воде до нагрева.',
      },
    ],
  }
}
export async function report(a: State, builtin: boolean, csv?: string) {
  try {
    const sheets = tables(a, builtin),
      book = new ExcelJS.Workbook()
    for (const [title, rows] of Object.entries(sheets)) {
      const headers = [...new Set(rows.flatMap((r) => Object.keys(r)))]
      if (!headers.length) headers.push('Нет записей')
      if (csv === title) {
        const safe = (v: unknown) =>
          typeof v === 'number'
            ? String(v).replace('.', ',')
            : '"' +
              String(v ?? '')
                .replace(/^([\s]*[=+@-])/, "'$1")
                .replaceAll('"', '""') +
              '"'
        download(
          '\uFEFF' +
            [headers, ...rows.map((r) => headers.map((k) => r[k]))]
              .map((r) => r.map(safe).join(';'))
              .join('\r\n'),
          title + '.csv',
          'text/csv;charset=utf-8',
        )
        return
      }
      const sheet = book.addWorksheet(title, { views: [{ state: 'frozen', ySplit: 1 }] })
      sheet.addRow(headers)
      rows.forEach((r) => sheet.addRow(headers.map((k) => r[k] ?? null)))
      sheet.columns.forEach((col, i) => {
        col.width = title === 'Справка' ? 85 : Math.max(headers[i].length + 5, 22)
        col.alignment = { wrapText: true, vertical: 'middle' }
      })
      const h = sheet.getRow(1)
      h.font = { bold: true, color: { argb: 'FFFFFFFF' } }
      h.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF286B56' } }
      h.height = 25
      if (title === 'Справка') sheet.getRow(2).height = 90
    }
    download(
      await book.xlsx.writeBuffer(),
      'Журнал.xlsx',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    )
    say('Файл Excel подготовлен')
  } catch {
    say('Не удалось создать отчёт. Сохраните JSON.')
  }
}
