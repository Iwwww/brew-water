export type Profile = {
  id: string
  name: string
  group: string
  aim: string
  origin: string
  url: string
  note: string
  targets: Record<string, number>
  formula?: {
    litres: number
    dilution: number
    // Индексы соли и гидрата по каталогу ТЗ § 4.1, затем масса в граммах.
    grams: [number, number, number][]
  }
  published?: Record<string, number>
}

export const profiles: Profile[] = [
  {
    id: 'prime-green',
    name: 'Prime Water',
    group: 'Зелёные и белые',
    aim: 'Мягкая вода для японского зелёного чая.',
    origin: 'Адаптация',
    url: 'https://obubutea.com/wazuka-water-the-prime-water-experiment/',
    note: 'Формы солей в короткой формуле не указаны. В расчёте приняты MgSO₄·7H₂O и CaCl₂·2H₂O. По ТЗ 1.0.',
    targets: { Mg: 1.2, Ca: 6.1, KH: 16 },
    formula: {
      litres: 1,
      dilution: 1,
      grams: [
        [0, 2, 0.0125],
        [1, 1, 0.0225],
        [2, 0, 0.027],
      ],
    },
  },
  {
    id: 'tea-curious',
    name: 'Tea Curious',
    group: 'Зелёные и белые',
    aim: 'Стартовый профиль для зелёного и белого чая.',
    origin: 'Адаптация',
    url: 'https://www.teacurious.com/water-recipe',
    note: 'Исходная формула включает KHCO₃ и пересчитана с допущением о безводном CaCl₂. Замена KHCO₃ на NaHCO₃ меняет доли калия и натрия. По ТЗ 1.0.',
    targets: { Mg: 2.5, Ca: 6.5, KH: 16.7 },
    formula: {
      litres: 18.9,
      dilution: 1,
      grams: [
        [0, 2, 0.472],
        [1, 0, 0.34],
        [2, 0, 0.34],
        [3, 0, 0.226],
      ],
    },
  },
  {
    id: 'original',
    name: 'Empirical Original',
    group: 'Светлые улуны',
    aim: 'Мягкий универсальный профиль для дегустации.',
    origin: 'Адаптация',
    url: 'https://empiricaltea.com/water-recipe-original/',
    note: 'В исходной формуле есть гипс и NaCl. При адаптации основным набором меняются сульфаты, хлориды и натрий. Формула солей сверена 19.12.2026.',
    targets: { Mg: 2.1, Ca: 6.4, KH: 18.4 },
    formula: {
      litres: 3.7854,
      dilution: 10,
      grams: [
        [0, 2, 0.818],
        [1, 0, 0.537],
        [2, 0, 1.169],
        [5, 1, 0.208],
        [6, 0, 0.038],
      ],
    },
  },
  {
    id: 'dancong',
    name: 'Ароматный Дань Цун',
    group: 'Ароматные и тёмные улуны',
    aim: 'Проверить влияние низкой щёлочности и небольшого количества кальция на аромат.',
    origin: 'Экспериментальный',
    url: 'https://www.reddit.com/r/tea/comments/1b36iqb/',
    note: 'Авторская отправная точка по мотивам обсуждения мягкой воды для Дань Цун. По ТЗ 1.0.',
    targets: { Mg: 3, Ca: 5, KH: 12 },
  },
  {
    id: 'reddit-mg',
    name: 'Магниевый профиль',
    group: 'Светлые улуны',
    aim: 'Сравнить светлый улун на воде с магнием и низкой щёлочностью.',
    origin: 'Опубликованный',
    url: 'https://www.reddit.com/r/tea/comments/hy5wf9/',
    note: 'KH пересчитана из 11,32 мг/л HCO₃⁻. По ТЗ 1.0.',
    targets: { Mg: 4.62, Ca: 0, KH: 9.3 },
    published: { Mg: 4.62, HCO3: 11.32 },
  },
  {
    id: 'truth-serum',
    name: 'Empirical Truth Serum',
    group: 'Аналитические',
    aim: 'Сравнивать образцы чая, в том числе молодого шэна.',
    origin: 'Адаптация',
    url: 'https://empiricaltea.com/water-recipe-truth-serum/',
    note: 'В исходной формуле есть MgCl₂, гипс и NaCl. При адаптации основным набором меняются сульфаты, хлориды и натрий. Формула сверена 19.12.2026.',
    targets: { Mg: 2.8, Ca: 10.3, KH: 26.3 },
    formula: {
      litres: 3.7854,
      dilution: 5,
      grams: [
        [0, 2, 0.077],
        [2, 0, 0.836],
        [4, 1, 0.386],
        [5, 1, 0.836],
        [6, 0, 0.172],
      ],
    },
  },
  {
    id: 'aged-heavy',
    name: '2/3 Heavy',
    group: 'Шэн',
    aim: 'Попробовать профиль из дегустации выдержанного шэна.',
    origin: 'Адаптация',
    url: 'https://teasecrets.home.blog/2021/01/02/water-recipe-2-2-3-heavy/',
    note: 'Исходная формула включает KHCO₃, MgCl₂ и гипс. При адаптации основным набором меняются калий, натрий, сульфаты и хлориды. Сверено 19.12.2026.',
    targets: { Mg: 3, Ca: 10, KH: 24 },
    formula: {
      litres: 3.785,
      dilution: 1,
      grams: [
        [1, 0, 0.0268],
        [2, 0, 0.1334],
        [3, 0, 0.0227],
        [4, 1, 0.0922],
        [5, 1, 0.1195],
      ],
    },
    published: { Mg: 3, Ca: 10, Na: 10, K: 2, HCO3: 29, SO4: 17, Cl: 13 },
  },
  {
    id: 'complex-syrup',
    name: 'Empirical Complex Syrup',
    group: 'Ароматные и тёмные улуны',
    aim: 'Оценить плотность настоя и сладость.',
    origin: 'Адаптация',
    url: 'https://empiricaltea.com/water-recipe-complex-syrup/',
    note: 'Использовано стандартное разбавление 1:5 по итоговому объёму. При замене гипса на CaCl₂ меняется соотношение сульфатов и хлоридов. Формула солей сверена 19.12.2026.',
    targets: { Mg: 3.7, Ca: 12.3, KH: 34.8 },
    formula: {
      litres: 3.7854,
      dilution: 5,
      grams: [
        [0, 2, 0.708],
        [1, 0, 0.498],
        [2, 0, 1.105],
        [5, 1, 0.228],
      ],
    },
  },
  {
    id: 'roasted-red',
    name: 'Уишаньский улун и красный чай',
    group: 'Красные',
    aim: 'Сравнить плотность настоя уишаньского улуна и красного чая.',
    origin: 'Адаптация',
    url: 'https://teasecrets.home.blog/2021/06/28/water-recipe-4-simple-syrup-vs-nyc-tap-water/',
    note: 'Цель KH по ТЗ 1.0 составляет 34,5 мг/л CaCO₃, а в источнике указано 34,7. При замене гипса меняется соотношение сульфатов и хлоридов. Сверено 19.12.2026.',
    targets: { Mg: 4, Ca: 12, KH: 34.5 },
    formula: {
      litres: 3.785,
      dilution: 1,
      grams: [
        [0, 2, 0.1415],
        [1, 0, 0.0996],
        [2, 0, 0.221],
        [5, 1, 0.0457],
      ],
    },
    published: { Mg: 4, Ca: 12, Na: 16, K: 0, HCO3: 42, SO4: 21, Cl: 17 },
  },
  {
    id: 'shu',
    name: 'Шу пуэр и хэйча',
    group: 'Шу/хэйча',
    aim: 'Стартовая вода для шу пуэра и хэйча.',
    origin: 'Экспериментальный',
    url: 'https://www.teacurious.com/collections/p/tc-autumn',
    note: 'Авторский профиль по мотивам Tea Curious Autumn. Состав коммерческой формулы закрыт. По ТЗ 1.0.',
    targets: { Mg: 5, Ca: 12, KH: 35 },
  },
  {
    id: 'strong',
    name: 'Повышенная минерализация',
    group: 'Экспериментальные',
    aim: 'Сравнить настой на воде с повышенными Ca и Mg.',
    origin: 'Экспериментальный',
    url: 'https://www.reddit.com/r/tea/comments/1j9xrs3/',
    note: 'Ca и Mg выбраны из диапазона, обсуждавшегося в r/tea. KH задана для сравнения. По ТЗ 1.0.',
    targets: { Mg: 17.5, Ca: 35, KH: 35 },
  },
]
