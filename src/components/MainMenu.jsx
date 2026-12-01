import { DIFFICULTIES, totalStars } from '../game/config.js'
import keyart from '../assets/keyart.jpg'

export default function MainMenu({ save, onPlay, onSelectDifficulty, onToggleSound, onReset }) {
  const stars = totalStars(save)

  return (
    <div className="relative h-full w-full overflow-hidden font-body text-white">
      {/* Ключевой арт */}
      <img
        src={keyart}
        alt="Острова с пушкой и крепостью"
        className="pointer-events-none absolute inset-0 h-full w-full object-cover"
        draggable={false}
      />
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#04263b]/85 via-[#04263b]/35 to-transparent" />
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#021a29]/95 via-transparent to-[#021a29]/40" />
      <div className="vignette pointer-events-none absolute inset-0" />

      {/* Верхняя полоса: золото, звёзды, звук */}
      <div className="absolute right-4 top-4 flex items-center gap-2 md:right-6 md:top-6">
        <div className="flex items-center gap-2 rounded-2xl border border-amber-300/40 bg-black/55 px-4 py-2 backdrop-blur-sm">
          <span className="text-xl">🪙</span>
          <span className="font-display text-lg text-amber-300">{save.gold}</span>
        </div>
        <div className="flex items-center gap-2 rounded-2xl border border-yellow-200/40 bg-black/55 px-4 py-2 backdrop-blur-sm">
          <span className="text-xl">⭐</span>
          <span className="font-display text-lg text-yellow-200">{stars}<span className="text-yellow-200/60">/30</span></span>
        </div>
        <button
          onClick={onToggleSound}
          aria-label="Звук"
          className="btn-3d border-sky-700 bg-sky-600 px-4 py-2 text-xl text-white"
        >
          {save.sound ? '🔊' : '🔇'}
        </button>
      </div>

      {/* Плавающие бомбочки-декор */}
      <div className="pointer-events-none absolute left-[46%] top-[16%] hidden animate-bob select-none text-4xl opacity-90 md:block">💣</div>
      <div className="pointer-events-none absolute left-[60%] top-[8%] hidden animate-bob select-none text-3xl opacity-80 [animation-delay:.7s] md:block">⭐</div>
      <div className="pointer-events-none absolute left-[52%] top-[30%] hidden animate-bob select-none text-3xl opacity-80 [animation-delay:1.3s] lg:block">🏴‍☠️</div>

      {/* Левый нижний блок: логотип + кнопка */}
      <div className="absolute inset-x-0 bottom-0 flex flex-col gap-3 p-4 pb-5 sm:gap-4 sm:p-6 lg:left-10 lg:max-w-2xl">
        <div className="select-none">
          <div className="font-display text-[13px] uppercase tracking-[0.35em] text-amber-300 subtitle-glow sm:text-sm">
            Островная Аркада
          </div>
          <h1 className="font-display leading-[0.95]">
            <span className="block text-6xl text-white title-glow sm:text-7xl lg:text-8xl">ОСАДА</span>
            <span className="block text-6xl text-white title-glow sm:text-7xl lg:text-8xl">ОСТРОВОВ</span>
          </h1>
          <div className="mt-2 inline-flex -rotate-1 items-center gap-3 rounded-2xl border-4 border-red-900 bg-gradient-to-r from-red-600 via-orange-500 to-amber-400 px-5 py-2 shadow-[0_10px_30px_rgba(255,80,0,.45)]">
            <span className="text-2xl">💣</span>
            <span className="font-display text-2xl tracking-wide text-white [text-shadow:0_3px_0_#7f1d1d] sm:text-3xl">БИТВА ПУШЕК</span>
            <span className="text-2xl">💥</span>
          </div>
          <p className="mt-2 max-w-md text-sm font-semibold text-sky-100/90 sm:text-base">
            Хитрые роботы захватили острова! Заряжай пушку, круши крепости и собери все 30 звёзд. 🏝️
          </p>
        </div>

        {/* Выбор сложности */}
        <div>
          <div className="mb-1.5 flex items-center gap-2 font-display text-[11px] uppercase tracking-widest text-cyan-200/80">
            <span>🎯</span> Выбери сложность:
          </div>
          <div className="flex flex-col gap-2 sm:flex-row">
            {DIFFICULTIES.map((d) => {
              const active = save.difficulty === d.id
              return (
                <button
                  key={d.id}
                  onClick={() => onSelectDifficulty(d.id)}
                  className={`group relative flex flex-1 items-center gap-2 rounded-2xl border-2 p-2 text-left backdrop-blur-md transition-all duration-150 sm:flex-col sm:items-center sm:gap-0 sm:p-3 sm:text-center ${
                    active
                      ? 'border-yellow-300 bg-gradient-to-br from-yellow-400/25 to-orange-500/25 shadow-[0_0_24px_rgba(253,224,71,.35)]'
                      : 'border-white/15 bg-black/45 hover:border-white/35 hover:bg-black/60'
                  }`}
                >
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-black/40 text-2xl sm:h-12 sm:w-12">
                    {d.emoji}
                  </div>
                  <div className="min-w-0">
                    <div className="font-display text-[13px] leading-tight text-white sm:mt-1.5 sm:text-[15px]">{d.label}</div>
                    <div className="text-[10px] font-bold uppercase tracking-wide text-amber-200/90 sm:text-[10px]">{d.sub}</div>
                    <div className="mt-0.5 hidden text-[10px] leading-snug text-cyan-100/75 md:block">{d.desc}</div>
                  </div>
                  {active && <div className="ml-auto text-xl sm:absolute sm:right-2 sm:top-2 sm:ml-0">✅</div>}
                </button>
              )
            })}
          </div>
        </div>

        {/* Кнопка ИГРАТЬ */}
        <div className="flex items-center gap-3">
          <button
            onClick={onPlay}
            className="btn-3d animate-pulse-glow border-green-800 bg-gradient-to-b from-lime-400 via-green-500 to-emerald-600 px-10 py-4 text-4xl text-white sm:px-14 sm:text-5xl"
          >
            ИГРАТЬ ▶
          </button>
          <button
            onClick={() => {
              if (window.confirm('Стереть весь прогресс и начать сначала?')) onReset()
            }}
            title="Сбросить прогресс"
            aria-label="Сброс прогресса"
            className="btn-3d border-slate-700 bg-slate-800/80 px-3 py-3 text-xl text-slate-300"
          >
            🗑️
          </button>
        </div>

        <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400/80">
          Three.js + React · физика Cannon-es · 10 островов · для детей 7–10 лет 🕊️
        </div>
      </div>
    </div>
  )
}
