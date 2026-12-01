import { BIOMES } from '../game/config.js'
import { levelsByBiome } from '../game/levels.js'
import { totalStars } from '../game/config.js'
import biomeTropic from '../assets/biome-tropic.jpg'
import biomeIce from '../assets/biome-ice.jpg'
import biomeVolcano from '../assets/biome-volcano.jpg'
import biomeSky from '../assets/biome-sky.jpg'

const BIOME_IMG = { tropic: biomeTropic, ice: biomeIce, volcano: biomeVolcano, sky: biomeSky }

export default function LevelSelect({ save, onBack, onPick }) {
  const stars = totalStars(save)
  return (
    <div className="relative h-full w-full overflow-y-auto overflow-x-hidden bg-[#06283c] font-body text-white">
      {/* Фоновые свечения */}
      <div className="pointer-events-none absolute -left-32 top-10 h-96 w-96 rounded-full bg-cyan-500/15 blur-3xl" />
      <div className="pointer-events-none absolute right-[-8rem] top-72 h-96 w-96 rounded-full bg-orange-500/10 blur-3xl" />
      <div className="pointer-events-none absolute bottom-10 left-1/3 h-96 w-96 rounded-full bg-violet-500/10 blur-3xl" />

      {/* Шапка */}
      <div className="sticky top-0 z-20 border-b border-cyan-900/60 bg-[#06283c]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-5xl items-center gap-3 px-4 py-3">
          <button onClick={onBack} className="btn-3d border-slate-700 bg-slate-800 px-4 py-2 text-lg text-white">
            ← Меню
          </button>
          <div className="min-w-0">
            <h1 className="font-display text-xl leading-none text-amber-300 sm:text-2xl">🗺️ КАРТА ОСТРОВОВ</h1>
            <div className="text-[11px] font-semibold uppercase tracking-wider text-cyan-300/80">4 биома · 10 сражений</div>
          </div>
          <div className="ml-auto flex items-center gap-2 rounded-2xl border border-yellow-300/40 bg-black/50 px-3 py-1.5">
            <span className="text-lg">⭐</span>
            <span className="font-display text-base text-yellow-200">{stars}<span className="text-yellow-200/60">/30</span></span>
          </div>
          <div className="flex items-center gap-2 rounded-2xl border border-amber-300/40 bg-black/50 px-3 py-1.5">
            <span className="text-lg">🪙</span>
            <span className="font-display text-base text-amber-300">{save.gold}</span>
          </div>
        </div>
      </div>

      {/* Секции биомов */}
      <div className="mx-auto flex max-w-5xl flex-col gap-5 p-4 pb-10">
        {BIOMES.map((biome) => {
          const levels = levelsByBiome(biome.id)
          const biomeStars = levels.reduce((n, l) => n + (save.stars[l.id] || 0), 0)
          return (
            <section key={biome.id} className="overflow-hidden rounded-3xl border border-cyan-800/50 bg-[#0a324a] shadow-2xl shadow-black/40">
              {/* Баннер биома */}
              <div className="relative h-24 w-full sm:h-28">
                <img src={BIOME_IMG[biome.id]} alt={biome.name} className="absolute inset-0 h-full w-full object-cover" draggable={false} />
                <div className="absolute inset-0 bg-gradient-to-r from-black/80 via-black/35 to-transparent" />
                <div className="absolute inset-0 flex flex-col justify-center gap-0.5 p-4">
                  <div className="font-display text-lg text-white [text-shadow:0_2px_6px_rgba(0,0,0,.8)] sm:text-2xl">
                    {biome.emoji} {biome.name}
                  </div>
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-cyan-200/85 sm:text-[11px]">{biome.tag}</div>
                </div>
                <div className="absolute right-3 top-3 rounded-xl border border-yellow-300/40 bg-black/60 px-2 py-1 font-display text-[11px] text-yellow-200">
                  ⭐ {biomeStars}/{levels.length * 3}
                </div>
              </div>
              {/* Уровни */}
              <div className="grid grid-cols-2 gap-3 p-3 sm:grid-cols-3 sm:p-4">
                {levels.map((level) => {
                  const earned = save.stars[level.id] || 0
                  return (
                    <button
                      key={level.id}
                      onClick={() => onPick(level.id)}
                      className="card-level group relative flex flex-col items-start gap-1 rounded-2xl p-3 text-left"
                    >
                      <div className="flex w-full items-center justify-between">
                        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-orange-400 to-red-600 font-display text-lg text-white shadow-inner shadow-black/40">
                          {level.id}
                        </div>
                        <div className="flex gap-0.5 text-lg leading-none">
                          {[1, 2, 3].map((s) => (
                            <span key={s} className={s <= earned ? 'text-amber-300 drop-shadow-[0_0_4px_rgba(253,224,71,.7)]' : 'text-slate-600'}>★</span>
                          ))}
                        </div>
                      </div>
                      <div className="mt-1 font-display text-[13px] leading-tight text-white group-hover:text-amber-200 sm:text-sm">
                        {level.name}
                      </div>
                      <div className="text-[9px] font-semibold uppercase tracking-wider text-cyan-300/70">{level.sub}</div>
                      <div className="mt-auto pt-1 text-[10px] font-bold text-slate-300/80">🎯 Пар: {level.par} выстрел(а)</div>
                    </button>
                  )
                })}
              </div>
            </section>
          )
        })}
      </div>
    </div>
  )
}
