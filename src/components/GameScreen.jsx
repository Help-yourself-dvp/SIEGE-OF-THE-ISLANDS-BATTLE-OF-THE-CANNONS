import { useCallback, useEffect, useRef, useState } from 'react'
import { GameEngine } from '../game/engine.js'
import { LEVEL_BY_ID, LEVELS } from '../game/levels.js'
import { DIFFICULTIES, PERKS } from '../game/config.js'
import { audio } from '../game/audio.js'

const DIFF = Object.fromEntries(DIFFICULTIES.map((d) => [d.id, d]))
const PERK_TAP = { triple: { label: '⚡ РАСКОЛОТЬ НА 3!', }, bur: { label: '🚀 НАВЕДИСЬ НА ЦЕЛЬ!' } }

const CONFETTI_COLORS = ['#ff5a5a', '#ffd23e', '#4ade80', '#60a5fa', '#c084fc', '#ff8ad4', '#7fffd4']

function AimSlider({ label, value, min, max, format, onChange }) {
  return (
    <label className="block">
      <div className="mb-0.5 flex items-center justify-between text-[10px] font-extrabold uppercase tracking-wider text-cyan-100/90">
        <span>{label}</span>
        <span className="text-amber-300">{format(value)}</span>
      </div>
      <input
        type="range"
        className="kid-slider w-full"
        min={min} max={max} value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        aria-label={label}
      />
    </label>
  )
}

export default function GameScreen({ levelId, save, onUpdateSave, onExit, onBankWin, onBankLose, onNextLevel }) {
  const level = LEVEL_BY_ID[levelId]
  const difficulty = save.difficulty || 'hero'
  const maxShots = DIFF[difficulty]?.shots ?? 6
  const nextLevel = LEVELS.find((l) => l.id === levelId + 1)

  const canvasRef = useRef(null)
  const engineRef = useRef(null)
  const goldRunRef = useRef(0)
  const [restartKey, setRestartKey] = useState(0)

  const [phase, setPhase] = useState('aim')
  const [shotsLeft, setShotsLeft] = useState(maxShots === Infinity ? '∞' : maxShots)
  const [medals, setMedals] = useState(0)
  const [goldRun, setGoldRun] = useState(0)
  const [wind, setWind] = useState({ strength: 0, dir: 1 })
  const [floats, setFloats] = useState([])
  const [aimAngle, setAimAngle] = useState(46)
  const [aimPower, setAimPower] = useState(42)
  const [selectedPerk, setSelectedPerk] = useState('mega')
  const [tapUsed, setTapUsed] = useState(false)
  const [winData, setWinData] = useState(null)
  const [loseData, setLoseData] = useState(null)
  const [showIntro, setShowIntro] = useState(true)

  // ─────────── жизненный цикл движка ───────────
  useEffect(() => {
    setFloats([]); setWinData(null); setLoseData(null); setMedals(0)
    goldRunRef.current = 0; setGoldRun(0)
    setPhase('aim'); setTapUsed(false); setSelectedPerk('mega')
    setShotsLeft(maxShots === Infinity ? '∞' : maxShots)
    setShowIntro(true)
    const introTimer = window.setTimeout(() => setShowIntro(false), 5200)

    const engine = new GameEngine({
      canvas: canvasRef.current,
      level,
      difficulty,
      perks: save.perks,
      callbacks: {
        onPhase: (p) => { setPhase(p); if (p === 'flight') setTapUsed(false) },
        onShots: (n) => setShotsLeft(maxShots === Infinity ? '∞' : n),
        onMedals: (m) => setMedals(m),
        onGold: (g) => { goldRunRef.current = g; setGoldRun(g) },
        onFloat: (f) => setFloats((prev) => [...prev.slice(-13), f]),
        onWind: (w) => setWind(w),
        onAim: (a, p) => { setAimAngle(Math.round(a)); setAimPower(Math.round(p * 100)) },
        onWin: (data) => {
          setWinData(data)
          onBankWin(level.id, data.stars, data.goldEarned)
          goldRunRef.current = 0; setGoldRun(0)
        },
        onLose: (data) => {
          setLoseData(data)
          onBankLose(data.medals)
          goldRunRef.current = 0; setGoldRun(0)
        },
      },
    })
    engine.setPerk('mega')
    engineRef.current = engine
    return () => {
      window.clearTimeout(introTimer)
      engineRef.current = null
      engine.dispose()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [levelId, difficulty, restartKey])

  // синхронизация перков с движком
  useEffect(() => { engineRef.current?.setPerk(selectedPerk) }, [selectedPerk])
  useEffect(() => { if (engineRef.current) engineRef.current.perks = save.perks }, [save.perks])

  const removeFloat = useCallback((id) => setFloats((prev) => prev.filter((f) => f.id !== id)), [])

  const handleFire = () => engineRef.current?.fire()
  const handleTapInAir = () => {
    const ok = engineRef.current?.tapInAir()
    if (ok) setTapUsed(true)
  }
  const handleSliderAim = (angle, powerPct) => {
    setAimAngle(angle); setAimPower(powerPct)
    engineRef.current?.setAim(angle, powerPct / 100)
  }

  // ─────────── покупка/прокачка перков ───────────
  const trySelectPerk = (def) => {
    const lvl = save.perks[def.id] || 0
    if (lvl > 0) { setSelectedPerk(def.id); audio.play('menu', 0.6); return }
    if (phase !== 'aim') return
    if (save.gold >= def.unlock) {
      onUpdateSave((s) => ({ gold: s.gold - def.unlock, perks: { ...s.perks, [def.id]: 1 } }))
      setSelectedPerk(def.id)
      audio.play('menu', 0.9)
    } else {
      audio.play('menuBack', 0.6)
    }
  }
  const tryUpgradePerk = (def, e) => {
    e.stopPropagation()
    const lvl = save.perks[def.id] || 0
    if (lvl === 0 || lvl >= 3 || phase !== 'aim') return
    const cost = def.upgrades[lvl - 1]
    if (save.gold >= cost) {
      onUpdateSave((s) => ({ gold: s.gold - cost, perks: { ...s.perks, [def.id]: lvl + 1 } }))
      audio.play('coin', 0.8)
    }
  }

  const toggleSound = () => onUpdateSave((s) => ({ sound: !s.sound }))
  const restart = () => setRestartKey((k) => k + 1)

  const tapPerk = PERK_TAP[selectedPerk]
  const goldTotal = save.gold + goldRun

  return (
    <div className="relative h-full w-full overflow-hidden font-body text-white">
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full cursor-crosshair touch-none" />
      <div className="vignette pointer-events-none absolute inset-0" />

      {/* ═══ ВЕРХНЯЯ ПАНЕЛЬ ═══ */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-10 flex items-start justify-between gap-2 bg-gradient-to-b from-black/65 via-black/25 to-transparent p-2 sm:p-3">
        <div className="pointer-events-auto flex items-center gap-2">
          <button onClick={onExit} aria-label="К карте островов" className="btn-3d border-slate-700 bg-slate-800/90 px-3 py-2 text-xl text-white">🗺️</button>
          <div className="rounded-2xl border border-cyan-400/30 bg-black/60 px-3 py-1.5 backdrop-blur-sm">
            <div className="font-display text-[13px] leading-tight text-amber-300 sm:text-sm">Ур. {level.id} · {level.name}</div>
            <div className="text-[9px] font-semibold uppercase tracking-wider text-cyan-300/80">{DIFF[difficulty].emoji} {DIFF[difficulty].label} · {DIFF[difficulty].sub}</div>
          </div>
        </div>

        {/* Ветер (только мастер) */}
        {difficulty === 'master' && (
          <div className="pointer-events-auto absolute left-1/2 top-2 hidden -translate-x-1/2 items-center gap-2 rounded-2xl border border-sky-300/40 bg-black/65 px-4 py-1.5 backdrop-blur-sm min-[420px]:flex">
            <span className="text-2xl">🌬️</span>
            <span
              className="inline-block text-2xl transition-transform duration-500"
              style={{ transform: wind.dir >= 0 ? 'rotate(0deg)' : 'rotate(180deg)' }}
            >➡️</span>
            <div className="leading-none">
              <div className="font-display text-base text-sky-200">{wind.strength.toFixed(1)} <span className="text-[10px]">м/с</span></div>
              <div className="flex gap-0.5 pt-0.5">
                {[0, 1, 2, 3].map((i) => (
                  <div key={i} className={`h-1.5 w-4 rounded-full ${wind.strength > 0.9 + i * 0.9 ? 'bg-sky-300' : 'bg-slate-600'}`} />
                ))}
              </div>
            </div>
          </div>
        )}

        <div className="pointer-events-auto flex items-center gap-1.5 sm:gap-2">
          <div className="flex items-center gap-1.5 rounded-2xl border border-rose-300/40 bg-black/60 px-2.5 py-1.5 backdrop-blur-sm" title="Роботы сбиты">
            <span className="text-lg">🤖</span>
            <span className="font-display text-base text-rose-200">{medals}<span className="text-rose-200/60">/{level.robots.length}</span></span>
          </div>
          <div className="flex items-center gap-1.5 rounded-2xl border border-amber-300/40 bg-black/60 px-2.5 py-1.5 backdrop-blur-sm" title="Золотые монеты">
            <span className="text-lg">🪙</span>
            <span className="font-display text-base text-amber-300">{goldTotal}</span>
          </div>
          <button onClick={restart} aria-label="Заново" className="btn-3d border-slate-700 bg-slate-800/90 px-3 py-2 text-lg text-white">↻</button>
          <button onClick={toggleSound} aria-label="Звук" className="btn-3d border-slate-700 bg-slate-800/90 px-3 py-2 text-lg text-white">{save.sound ? '🔊' : '🔇'}</button>
        </div>
      </div>

      {/* ═══ СЧЁТЧИК ЯДЕР (правый верх) ═══ */}
      <div className="pointer-events-none absolute right-2 top-[4.4rem] z-10 rounded-2xl border border-orange-300/40 bg-black/60 px-3 py-1.5 text-center backdrop-blur-sm sm:right-3">
        <div className="text-[9px] font-extrabold uppercase tracking-widest text-orange-300/90">Ядра</div>
        <div className="font-display text-2xl leading-none text-orange-300">{shotsLeft}</div>
      </div>

      {/* ═══ ВСПЛЫВАЮЩИЕ ТЕКСТЫ ═══ */}
      <div className="pointer-events-none absolute inset-0 z-10 overflow-hidden">
        {floats.map((f) => (
          <div
            key={f.id}
            onAnimationEnd={() => removeFloat(f.id)}
            className={`animate-float-up absolute font-display text-xl drop-shadow-[0_2px_3px_rgba(0,0,0,.8)] ${
              f.kind === 'gold' ? 'text-amber-300' : f.kind === 'splash' ? 'text-cyan-200' : f.kind === 'boom' ? 'text-orange-400' : 'text-lime-300'
            }`}
            style={{ left: f.x, top: f.y, transform: 'translate(-50%,-50%)' }}
          >
            {f.text}
          </div>
        ))}
      </div>

      {/* ═══ ИНТРО-ПОДСКАЗКА УРОВНЯ ═══ */}
      {showIntro && (
        <div className="pointer-events-none absolute inset-x-0 top-[17%] z-10 flex justify-center px-4">
          <div className="panel-glass max-w-lg animate-pop-in rounded-3xl px-6 py-4 text-center">
            <div className="font-display text-[11px] uppercase tracking-[0.3em] text-cyan-300">Уровень {level.id}</div>
            <div className="font-display text-2xl text-amber-300">{level.name}</div>
            <div className="mt-1 text-[12px] font-semibold leading-snug text-cyan-50/90">💡 {level.hint}</div>
            <div className="mt-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-300/70">Тяни по экрану: ↕ угол · ↔ сила · целься по дуге!</div>
          </div>
        </div>
      )}

      {/* ═══ НИЖНЯЯ ПАНЕЛЬ: прицел · перки · огонь ═══ */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 flex items-end justify-between gap-2 bg-gradient-to-t from-black/75 via-black/30 to-transparent p-2 sm:p-3">
        {/* Слайдеры прицела (планшет и десктоп) */}
        <div className="pointer-events-auto hidden w-44 flex-col gap-2 rounded-2xl border border-white/15 bg-black/60 p-3 backdrop-blur-sm md:flex lg:w-52">
          <AimSlider label="Угол 🎯" value={aimAngle} min={8} max={80} format={(v) => `${v}°`} onChange={(v) => handleSliderAim(v, aimPower)} />
          <AimSlider label="Сила 💪" value={aimPower} min={5} max={100} format={(v) => `${v}%`} onChange={(v) => handleSliderAim(aimAngle, v)} />
          <div className="text-center text-[9px] font-bold uppercase tracking-wider text-slate-400">или тяни прямо по экрану</div>
        </div>

        {/* Перки */}
        <div className="pointer-events-auto flex max-w-[62%] flex-col items-center gap-1 sm:max-w-none">
          <div className="flex w-full items-center justify-between gap-2 px-1">
            <span className="text-[9px] font-extrabold uppercase tracking-[0.25em] text-amber-200/80">Снаряды</span>
            <span className="text-[9px] font-bold uppercase tracking-wider text-slate-400">тапни — выбрать · ⬆ — прокачать</span>
          </div>
          <div className="flex max-w-full gap-1.5 overflow-x-auto pb-1 sm:gap-2">
            {PERKS.map((def) => {
              const lvl = save.perks[def.id] || 0
              const locked = lvl === 0
              const maxed = lvl >= 3
              const nextCost = locked ? def.unlock : maxed ? null : def.upgrades[lvl - 1]
              const selected = selectedPerk === def.id
              const affordable = nextCost != null && save.gold >= nextCost
              return (
                <div
                  key={def.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => trySelectPerk(def)}
                  onKeyDown={(e) => e.key === 'Enter' && trySelectPerk(def)}
                  className={`perk-card relative flex w-[4.6rem] shrink-0 cursor-pointer select-none flex-col items-center rounded-2xl border-2 border-white/15 bg-gradient-to-b ${def.color} p-1.5 shadow-lg shadow-black/40 sm:w-[5.4rem] sm:p-2 ${selected ? 'selected' : ''} ${locked ? 'saturate-[.35]' : ''}`}
                  title={`${def.name}: ${def.desc}`}
                >
                  <div className="text-2xl leading-none drop-shadow sm:text-3xl">{def.icon}</div>
                  <div className="mt-0.5 text-center font-display text-[8px] leading-tight text-white [text-shadow:0_1px_2px_rgba(0,0,0,.7)] sm:text-[9px]">{def.name}</div>
                  {/* пипсы уровня */}
                  <div className="mt-0.5 flex gap-0.5">
                    {[1, 2, 3].map((i) => (
                      <div key={i} className={`h-1.5 w-2.5 rounded-full ${lvl >= i ? 'bg-yellow-300 shadow-[0_0_4px_rgba(253,224,71,.8)]' : 'bg-black/45'}`} />
                    ))}
                  </div>
                  {/* цена / апгрейд */}
                  {locked ? (
                    <div className={`mt-1 flex items-center gap-0.5 rounded-lg px-1.5 py-0.5 font-display text-[9px] ${affordable ? 'bg-amber-400 text-amber-950' : 'bg-black/50 text-amber-200/70'}`}>
                      🔒🪙{def.unlock}
                    </div>
                  ) : maxed ? (
                    <div className="mt-1 rounded-lg bg-yellow-400/90 px-1.5 py-0.5 font-display text-[9px] text-yellow-950">МАКС ✨</div>
                  ) : (
                    <button
                      onClick={(e) => tryUpgradePerk(def, e)}
                      className={`mt-1 flex items-center gap-0.5 rounded-lg px-1.5 py-0.5 font-display text-[9px] transition-colors ${affordable ? 'bg-lime-400 text-lime-950 hover:bg-lime-300' : 'bg-black/50 text-lime-200/60'}`}
                    >
                      ⬆🪙{nextCost}
                    </button>
                  )}
                </div>
              )
            })}
          </div>
        </div>

        {/* Кнопка выстрела */}
        {phase === 'aim' && (
          <button
            onClick={handleFire}
            aria-label="Огонь!"
            className="btn-3d pointer-events-auto flex h-20 w-20 shrink-0 flex-col items-center justify-center rounded-full border-red-900 bg-[radial-gradient(circle_at_35%_35%,#ffb03a,#f97316_45%,#dc2626_85%)] text-white sm:h-24 sm:w-24"
            style={{ borderBottomWidth: 8 }}
          >
            <span className="text-3xl leading-none sm:text-4xl">💥</span>
            <span className="font-display text-[10px] leading-none [text-shadow:0_2px_0_#7f1d1d] sm:text-xs">СТРЕЛЯЙ!</span>
          </button>
        )}
      </div>

      {/* ═══ КНОПКА ТАПА В ПОЛЁТЕ ═══ */}
      {phase === 'flight' && tapPerk && !tapUsed && (
        <div className="pointer-events-none absolute inset-x-0 bottom-28 z-10 flex justify-center sm:bottom-32">
          <button
            onClick={handleTapInAir}
            className="btn-3d animate-pulse-glow pointer-events-auto animate-blink-soft border-yellow-700 bg-gradient-to-b from-yellow-300 to-amber-500 px-6 py-3 font-display text-lg text-amber-950"
          >
            {tapPerk.label}
          </button>
        </div>
      )}

      {/* ═══ МОДАЛКИ ═══ */}
      {winData && (
        <div className="absolute inset-0 z-30 flex items-center justify-center overflow-hidden bg-black/55 p-4 backdrop-blur-[3px]">
          {/* бумажное конфетти */}
          {Array.from({ length: 26 }).map((_, i) => {
            const left = (i * 37.7 + 13) % 100
            const size = 8 + ((i * 29) % 10)
            return (
              <div
                key={i}
                className="animate-confetti-fall absolute top-[-20px] rounded-sm"
                style={{ left: `${left}%`, width: size, height: size * 0.62, background: CONFETTI_COLORS[i % CONFETTI_COLORS.length], animationDelay: `${(i * 0.13) % 1.6}s`, animationDuration: `${2 + (i % 5) * 0.33}s` }}
              />
            )
          })}
          <div className="panel-wood animate-pop-in relative w-full max-w-md rounded-3xl p-5 text-center sm:p-6">
            <div className="text-5xl drop-shadow-[0_4px_8px_rgba(0,0,0,.6)]">🏆</div>
            <h2 className="mt-1 font-display text-4xl text-yellow-300 [text-shadow:0_3px_0_#7c2d12,0_6px_18px_rgba(0,0,0,.6)]">ПОБЕДА!</h2>
            <div className="mt-2 flex items-center justify-center gap-2">
              {[1, 2, 3].map((s) => (
                <span
                  key={s}
                  className={`animate-pop-in text-6xl ${s <= winData.stars ? 'text-amber-300 drop-shadow-[0_0_14px_rgba(253,224,71,.8)]' : 'text-[#3a2a10]'}`}
                  style={{ animationDelay: `${0.25 + s * 0.22}s` }}
                >★</span>
              ))}
            </div>
            <div className="mx-auto mt-3 max-w-xs space-y-1 rounded-2xl bg-black/35 p-3 text-left text-sm font-semibold text-amber-100/95">
              <div className="flex justify-between"><span>🎯 Ядер использовано</span><span>{winData.shotsUsed}{winData.par ? ` (пар ${winData.par})` : ''}</span></div>
              <div className="flex justify-between"><span>🤖 Роботов сбито</span><span>{winData.medals}/{level.robots.length}</span></div>
              <div className="flex justify-between"><span>💰 Бонус</span><span className="text-lime-300">+{winData.bonusGold} 🪙</span></div>
              <div className="flex justify-between border-t border-amber-700/50 pt-1"><span>🪙 Добыто за бой</span><span className="font-display text-amber-300">{winData.goldEarned}</span></div>
            </div>
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
              <button onClick={restart} className="btn-3d border-amber-700 bg-gradient-to-b from-amber-400 to-orange-500 px-5 py-3 text-lg text-amber-950">🔁 Ещё раз</button>
              <button onClick={onExit} className="btn-3d border-slate-700 bg-slate-800 px-5 py-3 text-lg text-white">🗺️ Острова</button>
              {nextLevel && (
                <button onClick={() => onNextLevel(nextLevel.id)} className="btn-3d border-green-800 bg-gradient-to-b from-lime-400 to-green-600 px-6 py-3 text-lg text-white">Дальше ➜</button>
              )}
            </div>
          </div>
        </div>
      )}

      {loseData && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/60 p-4 backdrop-blur-[3px]">
          <div className="panel-wood animate-pop-in w-full max-w-md rounded-3xl p-6 text-center">
            <div className="text-5xl">😵</div>
            <h2 className="mt-1 font-display text-3xl text-red-300 [text-shadow:0_3px_0_#450a0a]">ЯДРА КОНЧИЛИСЬ!</h2>
            <p className="mt-1 text-sm font-semibold text-amber-100/90">Форт устоял… на этот раз! 😜 Попробуй другую дугу — или бочку TNT!</p>
            <div className="mx-auto mt-3 flex max-w-[16rem] items-center justify-between rounded-2xl bg-black/35 p-3 text-sm font-semibold text-amber-100/95">
              <span>🤖 Роботов сбито</span>
              <span>{loseData.medals}/{level.robots.length}</span>
            </div>
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
              <button onClick={restart} className="btn-3d border-green-800 bg-gradient-to-b from-lime-400 to-green-600 px-6 py-3 text-lg text-white">🔁 Ещё разок!</button>
              <button onClick={onExit} className="btn-3d border-slate-700 bg-slate-800 px-5 py-3 text-lg text-white">🗺️ Острова</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
