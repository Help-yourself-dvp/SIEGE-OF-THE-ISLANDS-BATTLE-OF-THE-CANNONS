// ─────────────────────────────────────────────────────────────
//  «ОСАДА ОСТРОВОВ: БИТВА ПУШЕК» — конфигурация, сохранения, баланс
// ─────────────────────────────────────────────────────────────

export const SAVE_KEY = 'siege_islands_save_v1'

export const DEFAULT_SAVE = {
  gold: 150,               // стартовый набор монет для тюнинга
  stars: {},               // { [levelId]: 1..3 }
  perks: { mega: 1, triple: 0, bur: 0, meteor: 0, gravity: 0 }, // 0 = не открыто
  difficulty: 'hero',
  sound: true,
  seenIntro: false,
}

export function loadSave() {
  try {
    const raw = localStorage.getItem(SAVE_KEY)
    if (!raw) return { ...DEFAULT_SAVE }
    const parsed = JSON.parse(raw)
    return {
      ...DEFAULT_SAVE,
      ...parsed,
      perks: { ...DEFAULT_SAVE.perks, ...(parsed.perks || {}) },
      stars: { ...(parsed.stars || {}) },
    }
  } catch {
    return { ...DEFAULT_SAVE }
  }
}

export function storeSave(s) {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(s)) } catch { /* private mode */ }
}

export function resetProgress() {
  try { localStorage.removeItem(SAVE_KEY) } catch { /* noop */ }
  return { ...DEFAULT_SAVE }
}

export const totalStars = (save) =>
  Object.values(save.stars).reduce((a, b) => a + (b || 0), 0)

// ───────────────────────── СЛОЖНОСТЬ ─────────────────────────
export const DIFFICULTIES = [
  {
    id: 'easy',
    emoji: '🟢',
    label: 'ЛЁГКИЙ',
    sub: 'Песочница',
    desc: 'Бесконечные ядра · полная траектория · без ветра',
    shots: Infinity,
    preview: 1.0,          // доля показываемой дуги
    starRules: 'Звёзды за каждую победу',
    gradient: 'from-lime-400 via-emerald-400 to-teal-500',
    border: 'border-lime-300',
  },
  {
    id: 'hero',
    emoji: '🟡',
    label: 'ГЕРОЙ',
    sub: 'Приключение',
    desc: '6 выстрелов · частичная траектория · 3 звезды за меткость',
    shots: 6,
    preview: 0.45,
    starRules: '★★★ — уложишься в пар уровня по выстрелам',
    gradient: 'from-amber-300 via-orange-400 to-red-400',
    border: 'border-amber-300',
  },
  {
    id: 'master',
    emoji: '🔴',
    label: 'МАСТЕР АРТИЛЛЕРИИ',
    sub: 'Хардкор',
    desc: 'Динамический ветер · движущиеся препятствия · 8 выстрелов',
    shots: 8,
    preview: 0.27,
    starRules: '★★★ — уложишься в пар уровня против ветра',
    gradient: 'from-rose-500 via-red-600 to-purple-700',
    border: 'border-rose-400',
  },
]

// ───────────────────────── ПЕРКИ / СНАРЯДЫ ─────────────────────────
// level 0 — заперт, 1..3 — уровень прокачки
export const PERKS = [
  {
    id: 'mega',
    icon: '💣',
    name: 'Мега-Ядро',
    desc: 'Классика: тяжёлое чёрное ядро с дикой отдачей. Чем выше уровень — тем больше разлёт.',
    unlock: 0,
    upgrades: [120, 240],
    color: 'from-slate-600 to-slate-800',
  },
  {
    id: 'triple',
    icon: '⚡',
    name: 'Тройной Залп',
    desc: 'Ткни по экрану в полёте — снаряд расколется на 3 железных ядра!',
    unlock: 150,
    upgrades: [200, 320],
    color: 'from-sky-500 to-blue-700',
  },
  {
    id: 'bur',
    icon: '🚀',
    name: 'Реактивный Бур',
    desc: 'Ткни в полёте — снаряд сам найдёт ближайшего врага и прошьёт стены насквозь!',
    unlock: 250,
    upgrades: [240, 360],
    color: 'from-orange-500 to-red-700',
  },
  {
    id: 'meteor',
    icon: '🌋',
    name: 'Огненный Метеор',
    desc: 'Падает как звезда и взрывается при ударе: плавит камень, лёд и золото!',
    unlock: 320,
    upgrades: [300, 420],
    color: 'from-amber-500 to-orange-800',
  },
  {
    id: 'gravity',
    icon: '🧲',
    name: 'Грави-Сфера',
    desc: 'Магнит-шар: стягивает блоки и роботов в кучу, а потом швыряет их в небо!',
    unlock: 420,
    upgrades: [340, 460],
    color: 'from-violet-500 to-purple-800',
  },
]
export const PERK_BY_ID = Object.fromEntries(PERKS.map((p) => [p.id, p]))

// ───────────────────────── БИОМЫ ─────────────────────────
export const BIOMES = [
  { id: 'tropic', name: 'Тропический Остров', emoji: '🌴', tag: 'Пиратские форты и пальмы' },
  { id: 'ice', name: 'Ледяная Крепость', emoji: '❄️', tag: 'Хрустальный лёд и снежные батуты' },
  { id: 'volcano', name: 'Вулканический Кратер', emoji: '🌋', tag: 'Обсидиан и цепочки из TNT' },
  { id: 'sky', name: 'Небесный Замок Босса', emoji: '👑', tag: 'Золотые стены и ветряные мельницы' },
]
