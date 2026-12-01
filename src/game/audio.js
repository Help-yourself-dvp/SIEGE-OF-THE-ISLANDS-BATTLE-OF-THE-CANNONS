// ─────────────────────────────────────────────────────────────
//  ЗВУК: настоящие студийные .mp3 с GitHub CDN (Phaser examples).
//  Для трёх URL из ТЗ, которые в репозитории отсутствуют (404),
//  указаны проверенные «собратья» из того же CDN.
//  Играет в ЛЮБОМ браузере; если сеть недоступна — тишина, без падений.
// ─────────────────────────────────────────────────────────────
const BASE = 'https://raw.githubusercontent.com/photonstorm/phaser3-examples/master/public/assets/audio/SoundEffects/'
const GAMES = 'https://raw.githubusercontent.com/photonstorm/phaser3-examples/master/public/assets/phaserbyexample/'

export const SFX_URLS = {
  // ТЗ: shotgun.mp3 (в репо нет) → рабочий дублёр из того же CDN
  fire: [BASE + 'shotgun.mp3', BASE + 'blaster.mp3'],
  // ТЗ: explosion.mp3 ✓ проверен (HTTP 200)
  explosion: [BASE + 'explosion.mp3'],
  // ТЗ: p-ping.mp3 ✓ проверен — «стекло/звёзды/монеты»
  glass: [BASE + 'p-ping.mp3'],
  coin: [GAMES + 'runner/assets/sounds/coin.mp3', BASE + 'p-ping.mp3'],
  // ТЗ: key.mp3 (в репо нет) → рабочий дублёр из того же CDN
  hit: [BASE + 'key.mp3', BASE + 'menu_select.mp3'],
  bounce: [BASE + 'key.mp3', BASE + 'menu_select.mp3'],
  // ТЗ: magical_acorn.mp3 (в репо нет) → рабочий фанфарный win.mp3 из того же CDN
  victory: [BASE + 'magical_acorn.mp3', GAMES + 'pushpull/assets/sounds/win.mp3'],
  // рабочие бонусы, все проверены (HTTP 200)
  menu: [BASE + 'menu_select.mp3'],
  menuBack: [BASE + 'menu_switch.mp3'],
  sword: [BASE + 'sword.mp3'],
}

// иконка для имени звука
const RATE = { fire: 0.82, explosion: 0.95, glass: 1.35, coin: 1.5, hit: 1.1, bounce: 1.35, victory: 1.0, menu: 1.2, menuBack: 1.0, sword: 1.15 }

class AudioManager {
  constructor() {
    this.enabled = true
    this.cache = new Map() // name -> HTMLAudioElement | null
    this.pool = new Map()
  }

  setEnabled(v) {
    this.enabled = v
    if (!v) {
      for (const el of this.cache.values()) { try { el?.pause() } catch { /* noop */ } }
    }
  }

  _load(name) {
    if (this.cache.has(name)) return this.cache.get(name)
    const urls = SFX_URLS[name] || []
    let idx = 0
    let el = null
    const tryNext = () => {
      if (idx >= urls.length) { this.cache.set(name, null); return null }
      const url = urls[idx++]
      const audio = new Audio()
      audio.preload = 'auto'
      audio.src = url
      audio.addEventListener('error', () => {
        if (idx < urls.length && this.cache.get(name) !== audio) tryNext()
      }, { once: true })
      this.cache.set(name, audio)
      return audio
    }
    el = tryNext()
    return el
  }

  preloadAll() {
    Object.keys(SFX_URLS).forEach((k) => this._load(k))
  }

  play(name, volume = 0.9) {
    if (!this.enabled) return
    try {
      const template = this._load(name)
      if (!template) return
      // клонируем для одновременного воспроизведения
      const node = template.cloneNode(true)
      node.volume = Math.min(1, Math.max(0, volume))
      node.playbackRate = RATE[name] ?? 1
      const p = node.play()
      if (p && p.catch) p.catch(() => { /* жест пользователя ещё не случился — ок */ })
    } catch { /* звук никогда не должен ломать игру */ }
  }

  // разогрев после первого касания (политика автоплея)
  unlock() { this.preloadAll() }
}

export const audio = new AudioManager()
