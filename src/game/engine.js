// ─────────────────────────────────────────────────────────────
//  ИГРОВОЙ ДВИЖОК «ОСАДА ОСТРОВОВ: БИТВА ПУШЕК»
//  Three.js (рендер) + Cannon-es (честная 3D-физика)
// ─────────────────────────────────────────────────────────────
import * as THREE from 'three'
import * as CANNON from 'cannon-es'
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import {
  woodTexture, stoneTexture, obsidianTexture, tntTexture, goldTexture,
  sandTexture, grassTexture, snowTexture, rockTexture, robotFaceTexture,
  starTexture, fireballTexture, cloudTexture, smokeTexture, sparkTexture, waterTexture,
} from './textures.js'
import { audio } from './audio.js'

const HDR_URL = 'https://threejs.org/examples/textures/equirectangular/venice_sunset_1k.hdr'
const HDR_FALLBACK = 'https://raw.githubusercontent.com/mrdoob/three.js/dev/examples/textures/equirectangular/venice_sunset_1k.hdr'
const GROUND_Y = 1.0
const FIXED_DT = 1 / 60

const BIOME_THEME = {
  tropic: {
    skyTop: '#2a9df4', skyHorizon: '#b8f0ff', fog: '#a5e4ff',
    sun: 0xfff3d6, sunIntensity: 2.6, hemiSky: 0xbfe9ff, hemiGround: 0x2e7d5b, hemiIntensity: 0.9,
    water: 0x17a8d8, waterOpacity: 0.96, exposure: 1.1, ambient: 0.35,
  },
  ice: {
    skyTop: '#3d6ef7', skyHorizon: '#dff4ff', fog: '#c9ecff',
    sun: 0xf0f8ff, sunIntensity: 2.4, hemiSky: 0xdff2ff, hemiGround: 0x4a6a8a, hemiIntensity: 1.0,
    water: 0x2f7fbf, waterOpacity: 0.96, exposure: 1.05, ambient: 0.4,
  },
  volcano: {
    skyTop: '#2b1410', skyHorizon: '#ff7a2a', fog: '#572a1a',
    sun: 0xffc07a, sunIntensity: 2.0, hemiSky: 0xffb27a, hemiGround: 0x38120a, hemiIntensity: 0.75,
    water: 0x241a1a, waterOpacity: 0.97, exposure: 1.0, ambient: 0.28,
  },
  sky: {
    skyTop: '#3b1d6e', skyHorizon: '#ff9d5c', fog: '#a86a9d',
    sun: 0xffd9b0, sunIntensity: 2.3, hemiSky: 0xffc4e0, hemiGround: 0x4a2a6e, hemiIntensity: 0.85,
    water: null, waterOpacity: 0, exposure: 1.08, ambient: 0.35,
  },
}

const BLOCK_PROPS = {
  ice:      { hp: 1, mass: 4.5, debris: 0xbfe9ff },
  wood:     { hp: 3, mass: 7,   debris: 0xa9713a },
  stone:    { hp: 6, mass: 24,  debris: 0x9aa0aa },
  obsidian: { hp: 9, mass: 30,  debris: 0x332a44 },
  gold:     { hp: 9, mass: 30,  debris: 0xffd32e },
  tnt:      { hp: 1, mass: 3.5, debris: 0xd43a2a },
}

const ROBOT_COLORS = ['#e64545', '#3b82f6', '#f59e0b', '#10b981', '#a855f7', '#ec4899']

function makeGradientSky(top, horizon) {
  const c = document.createElement('canvas'); c.width = 4; c.height = 512
  const ctx = c.getContext('2d')
  const g = ctx.createLinearGradient(0, 0, 0, 512)
  g.addColorStop(0, top); g.addColorStop(0.62, horizon); g.addColorStop(1, horizon)
  ctx.fillStyle = g; ctx.fillRect(0, 0, 4, 512)
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

export class GameEngine {
  /**
   * @param {object} o
   * @param {HTMLCanvasElement} o.canvas
   * @param {object} o.level      — def уровня из levels.js
   * @param {string} o.difficulty — 'easy' | 'hero' | 'master'
   * @param {object} o.perks      — { mega: lvl, triple: lvl(0 locked), ... }
   * @param {object} o.callbacks  — onPhase, onShots, onMedals, onGold, onFloat, onWin, onLose, onWind, onAim
   */
  constructor(o) {
    this.canvas = o.canvas
    this.level = o.level
    this.difficulty = o.difficulty
    this.perks = o.perks
    this.cb = o.callbacks || {}
    this.theme = BIOME_THEME[this.level.biome] || BIOME_THEME.tropic
    this.isEasy = this.difficulty === 'easy'
    this.isMaster = this.difficulty === 'master'
    this.maxShots = this.difficulty === 'easy' ? Infinity : this.difficulty === 'hero' ? 6 : 8
    this.previewFrac = this.difficulty === 'easy' ? 1.0 : this.isMaster ? 0.27 : 0.45

    this.shotsFired = 0
    this.shotsLeft = this.maxShots
    this.medals = 0
    this.totalRobots = this.level.robots.length
    this.goldEarned = 0
    this.phase = 'aim'          // aim | flight | resolving | won | lost
    this.timeScale = 1
    this.slowmoT = 0
    this.shakeT = 0
    this.shakeMag = 0
    this.aim = { angle: 46, power: 0.42 }
    this.drag = null
    this.projectile = null
    this.projectileRestT = 0
    this.resolveT = 0
    this.time = 0
    this.wind = { strength: 0, dir: 1, phase: Math.random() * 10 }
    this.windPushAccum = 0
    this.projectiles = []
    this.pendingExplosions = []
    this.gravityZones = []
    this.debris = []
    this.confetti = []
    this.sprites = []
    this.starSprites = []
    this.winT = 0
    this.winSent = false
    this.slowmoT = 0
    this.shakeT = 0
    this.shakeMag = 0
    this.shakeMax = 1
    this.projectileTimer = 0
    this.pointerNDC = { x: 0, y: 0 }
    this.trailT = 0
    this.windEmitT = 0
    this.totalMedalGold = 0
    this.robots = []
    this.blockBodies = []       // { body, mesh, type, hp, maxHp }
    this.tntBodies = []
    this.bumpers = []
    this.windmills = []
    this.cannonBodies = new Map()
    this.disposables = []
    this._disposed = false

    this._initPhysics()
    this._initScene()
    this._buildEnvironment()
    this._buildCannon()
    this._buildFortress()
    this._buildTrajectory()
    this._bindInput()
    this._resizeObserve()

    this.clock = new THREE.Clock()
    this._animate()

    this.cb.onShots?.(this.shotsLeft)
    this.cb.onMedals?.(0, this.totalRobots)
    this.cb.onGold?.(0)
    this.cb.onPhase?.('aim')
    this.cb.onAim?.(this.aim.angle, this.aim.power)
  }

  // ═══════════════ ФИЗИКА ═══════════════
  _initPhysics() {
    this.world = new CANNON.World({ gravity: new CANNON.Vec3(0, -21, 0) })
    this.world.broadphase = new CANNON.SAPBroadphase(this.world)
    this.world.allowSleep = true
    this.world.solver.iterations = 14
    this.world.defaultContactMaterial.friction = 0.45
    this.world.defaultContactMaterial.restitution = 0.05

    this.matGround = new CANNON.Material('ground')
    this.matBlock = new CANNON.Material('block')
    this.matProjectile = new CANNON.Material('projectile')
    this.matBumper = new CANNON.Material('bumper')

    this.world.addContactMaterial(new CANNON.ContactMaterial(this.matGround, this.matBlock, { friction: 0.6, restitution: 0.02 }))
    this.world.addContactMaterial(new CANNON.ContactMaterial(this.matProjectile, this.matBlock, { friction: 0.25, restitution: 0.12 }))
    this.world.addContactMaterial(new CANNON.ContactMaterial(this.matProjectile, this.matBumper, { friction: 0.0, restitution: 1.35 }))
    this.world.addContactMaterial(new CANNON.ContactMaterial(this.matBlock, this.matBlock, { friction: 0.55, restitution: 0.02 }))

    // статические острова (два цилиндра-«таблетки»)
    const isle = (x, r) => {
      const body = new CANNON.Body({ mass: 0, material: this.matGround, shape: new CANNON.Box(new CANNON.Vec3(r, 1.6, r)) })
      body.position.set(x, GROUND_Y - 1.6, 0)
      this.world.addBody(body)
    }
    isle(-13.5, 8.6)   // остров пушки
    isle(14.6, 9.2)    // остров форта
    // столкновения обрабатываются через per-body обработчики 'collide' (_hookBody)
  }

  // ═══════════════ СЦЕНА ═══════════════
  _initScene() {
    const t = this.theme
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, powerPreference: 'high-performance' })
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping
    this.renderer.toneMappingExposure = t.exposure

    this.scene = new THREE.Scene()
    this.scene.background = makeGradientSky(t.skyTop, t.skyHorizon)
    this.scene.fog = new THREE.Fog(new THREE.Color(t.fog), 70, 230)

    this.camera = new THREE.PerspectiveCamera(52, 1, 0.1, 500)
    this.camera.position.set(-1.2, 7.9, 19.6)
    this.cameraTarget = new THREE.Vector3(1.6, 2.3, 0)

    this.hemi = new THREE.HemisphereLight(t.hemiSky, t.hemiGround, t.hemiIntensity)
    this.scene.add(this.hemi)
    this.amb = new THREE.AmbientLight(0xffffff, t.ambient)
    this.scene.add(this.amb)

    this.sun = new THREE.DirectionalLight(t.sun, t.sunIntensity)
    this.sun.position.set(-16, 26, 14)
    this.sun.castShadow = true
    this.sun.shadow.mapSize.set(2048, 2048)
    this.sun.shadow.camera.left = -30; this.sun.shadow.camera.right = 30
    this.sun.shadow.camera.top = 26; this.sun.shadow.camera.bottom = -14
    this.sun.shadow.camera.far = 80
    this.sun.shadow.bias = -0.0006
    this.sun.shadow.camera.updateProjectionMatrix()
    this.scene.add(this.sun)

    // HDRI для глянцевых отражений (ТЗ), с двумя запасными путями
    const pmrem = new THREE.PMREMGenerator(this.renderer)
    const setEnv = (tex) => {
      this.scene.environment = tex
      this.pmremSource = tex
    }
    const useRoomEnv = () => {
      try {
        const envScene = new RoomEnvironment()
        const rt = pmrem.fromScene(envScene, 0.06)
        this.scene.environment = rt.texture
      } catch { /* без отражений — не страшно */ }
    }
    new RGBELoader().load(
      HDR_URL,
      (tex) => { tex.mapping = THREE.EquirectangularReflectionMapping; try { setEnv(pmrem.fromEquirectangular(tex).texture) } catch { useRoomEnv() } tex.dispose(); pmrem.dispose() },
      undefined,
      () => {
        new RGBELoader().load(
          HDR_FALLBACK,
          (tex2) => { tex2.mapping = THREE.EquirectangularReflectionMapping; try { setEnv(pmrem.fromEquirectangular(tex2).texture) } catch { useRoomEnv() } tex2.dispose(); pmrem.dispose() },
          undefined,
          () => { useRoomEnv(); pmrem.dispose() },
        )
      },
    )
  }

  _track(obj) { this.disposables.push(obj); return obj }

  // ═══════════ ОКРУЖЕНИЕ: острова, вода, декорации ═══════════
  _buildEnvironment() {
    const t = this.theme
    const biome = this.level.biome

    // — ВОДА / ОБЛАЧНОЕ МОРЕ
    if (biome !== 'sky') {
      const wtex = waterTexture()
      const wmat = new THREE.MeshPhongMaterial({
        map: wtex, color: t.water, transparent: true, opacity: t.waterOpacity,
        shininess: 120, specular: 0xbfefff,
      })
      const water = new THREE.Mesh(this._track(new THREE.CircleGeometry(260, 48)), this._track(wmat))
      water.rotation.x = -Math.PI / 2
      water.position.y = 0
      water.receiveShadow = true
      this.scene.add(water)
      this.waterMat = wmat
      this.foamRings = []
      for (const ix of [-13.5, 14.6]) {
        const ring = new THREE.Mesh(
          this._track(new THREE.TorusGeometry(ix === -13.5 ? 8.2 : 8.8, 0.35, 8, 40)),
          this._track(new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55 })),
        )
        ring.rotation.x = Math.PI / 2
        ring.position.set(ix, 0.08, 0)
        this.scene.add(ring)
        this.foamRings.push(ring)
      }
    } else {
      // облачное море внизу
      this.cloudSea = []
      const cloudTex = cloudTexture()
      for (let i = 0; i < 26; i++) {
        const mat = new THREE.SpriteMaterial({ map: cloudTex, transparent: true, opacity: 0.95, depthWrite: false })
        this._track(mat)
        const s = new THREE.Sprite(mat)
        const scale = 14 + Math.random() * 16
        s.scale.set(scale, scale * 0.55, 1)
        s.position.set((Math.random() - 0.5) * 220, -5.5 - Math.random() * 3.5, (Math.random() - 0.5) * 220)
        this.scene.add(s)
        this.cloudSea.push(s)
      }
    }

    // — ОСТРОВА
    const mkIsland = (x, radius, kind) => {
      const group = new THREE.Group()
      let sideMat, topMat
      if (kind === 'tropic') {
        sideMat = new THREE.MeshStandardMaterial({ map: sandTexture(), roughness: 0.95 })
        topMat = new THREE.MeshStandardMaterial({ map: grassTexture(), roughness: 0.9 })
      } else if (kind === 'ice') {
        sideMat = new THREE.MeshStandardMaterial({ color: 0x9fd4f0, roughness: 0.35, metalness: 0.05, emissive: 0x1a3a55, emissiveIntensity: 0.25 })
        topMat = new THREE.MeshStandardMaterial({ map: snowTexture(), roughness: 0.75 })
      } else if (kind === 'volcano') {
        sideMat = new THREE.MeshStandardMaterial({ map: rockTexture(), roughness: 0.85, emissive: 0x903000, emissiveIntensity: 0.28 })
        topMat = new THREE.MeshStandardMaterial({ color: 0x2e2826, roughness: 0.9 })
      } else { // sky — летающий остров: травяная макушка + гранитный низ
        sideMat = new THREE.MeshStandardMaterial({ color: 0x6b5a4e, roughness: 0.9, flatShading: true })
        topMat = new THREE.MeshStandardMaterial({ map: grassTexture(), roughness: 0.85 })
      }
      this._track(sideMat); this._track(topMat)

      const side = new THREE.Mesh(this._track(new THREE.CylinderGeometry(radius, radius * 0.78, 3.2, 22)), sideMat)
      side.position.set(x, GROUND_Y - 1.6, 0)
      side.castShadow = true; side.receiveShadow = true
      group.add(side)

      const top = new THREE.Mesh(this._track(new THREE.CylinderGeometry(radius, radius, 0.32, 22)), topMat)
      top.position.set(x, GROUND_Y + 0.16, 0)
      top.receiveShadow = true
      group.add(top)

      if (kind === 'sky') {
        const rockBottom = new THREE.Mesh(
          this._track(new THREE.ConeGeometry(radius * 0.82, radius * 1.15, 9)),
          new THREE.MeshStandardMaterial({ color: 0x5d5044, roughness: 1, flatShading: true }),
        )
        rockBottom.rotation.x = Math.PI
        rockBottom.position.set(x, GROUND_Y - 3.2 - (radius * 1.15) / 2 + 0.4, 0)
        group.add(rockBottom)
        // водопад
        const fall = new THREE.Mesh(
          this._track(new THREE.PlaneGeometry(1.6, 7)),
          this._track(new THREE.MeshBasicMaterial({ color: 0x9fe4ff, transparent: true, opacity: 0.65, side: THREE.DoubleSide, depthWrite: false })),
        )
        fall.position.set(x + radius * 0.45, GROUND_Y - 4.6, radius * 0.55)
        group.add(fall)
      }
      this.scene.add(group)
      return group
    }

    mkIsland(-13.5, 8.4, biome)
    mkIsland(14.6, 9.0, biome)

    // — ПАЛЬМЫ (тропики)
    if (biome === 'tropic') {
      const palmAt = (x, z, s = 1) => this.scene.add(this._makePalm(x, GROUND_Y + 0.3, z, s))
      palmAt(-17.5, -3.6, 1.15); palmAt(-9.8, 3.4, 0.95); palmAt(-11.5, -4.6, 0.8)
      palmAt(17.6, 4.6, 1.1); palmAt(18.6, -3.2, 0.9); palmAt(9.7, -5.2, 0.85)
    }

    // — ЛЕДЯНЫЕ СКУЛЬПТУРЫ + СНЕГОПАД
    if (biome === 'ice') {
      const iceMat = new THREE.MeshPhysicalMaterial({ color: 0xcfeeff, roughness: 0.05, transparent: true, opacity: 0.8, clearcoat: 1, emissive: 0x3a6a8a, emissiveIntensity: 0.35 })
      this._track(iceMat)
      const spike = (x, z, h) => {
        const cone = new THREE.Mesh(this._track(new THREE.ConeGeometry(0.75, h, 6)), iceMat)
        cone.position.set(x, GROUND_Y + h / 2, z)
        this.scene.add(cone)
      }
      spike(-17, 3.2, 3.4); spike(-10.2, -3.8, 2.6); spike(19.6, 3.0, 3.8); spike(10.0, 4.8, 2.4); spike(8.6, -2.6, 1.7)
      this._makeSnowfall()
      // северное сияние — мягкие световые столбы
      for (const [x, hue] of [[-8, 0x66ffc2], [4, 0x77aaff], [18, 0xcc88ff]]) {
        const beam = new THREE.Mesh(
          this._track(new THREE.CylinderGeometry(1.6, 2.6, 34, 12, 1, true)),
          this._track(new THREE.MeshBasicMaterial({ color: hue, transparent: true, opacity: 0.1, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending })),
        )
        beam.position.set(x, 18, -16)
        this.scene.add(beam)
      }
    }

    // — ВУЛКАН + ИСКРЫ
    if (biome === 'volcano') {
      // большой вулкан на заднем плане
      const volcGroup = new THREE.Group()
      const cone = new THREE.Mesh(
        this._track(new THREE.ConeGeometry(13, 17, 14, 3)),
        new THREE.MeshStandardMaterial({ map: rockTexture(), roughness: 1, emissive: 0x551800, emissiveIntensity: 0.5, flatShading: true }),
      )
      cone.position.set(33, 6.2, -24)
      volcGroup.add(cone)
      const lavaDisc = new THREE.Mesh(
        this._track(new THREE.CircleGeometry(3.6, 18)),
        this._track(new THREE.MeshBasicMaterial({ color: 0xffcf4d })),
      )
      lavaDisc.rotation.x = -Math.PI / 2
      lavaDisc.position.set(33, 14.85, -24)
      volcGroup.add(lavaDisc)
      const lavaLight = new THREE.PointLight(0xff6a1a, 220, 60, 1.8)
      lavaLight.position.set(33, 17, -24)
      volcGroup.add(lavaLight)
      this.scene.add(volcGroup)
      // раскалённая кромка острова форта
      const lavaRing = new THREE.Mesh(
        this._track(new THREE.TorusGeometry(8.6, 0.5, 8, 34)),
        this._track(new THREE.MeshBasicMaterial({ color: 0xff7a1a })),
      )
      lavaRing.rotation.x = Math.PI / 2
      lavaRing.position.set(14.6, 0.15, 0)
      this.scene.add(lavaRing)
      this._makeEmbers()
      // дым над вулканом
      this.volcanoSmoke = { x: 33, y: 16.5, z: -24, t: 0 }
    }

    // — НЕБЕСНЫЕ ДЕКОРАЦИИ
    if (biome === 'sky') {
      const miniAt = (x, y, z, s) => {
        const g = new THREE.Group()
        const top = new THREE.Mesh(this._track(new THREE.CylinderGeometry(2.6 * s, 2.6 * s, 0.7, 9)), new THREE.MeshStandardMaterial({ map: grassTexture(), roughness: 0.9 }))
        const rock = new THREE.Mesh(this._track(new THREE.ConeGeometry(2.3 * s, 3.6 * s, 7)), new THREE.MeshStandardMaterial({ color: 0x655548, roughness: 1, flatShading: true }))
        rock.rotation.x = Math.PI
        rock.position.y = -2.1 * s
        g.add(top, rock)
        g.position.set(x, y, z)
        this.scene.add(g)
        ;(this.skyBobs = this.skyBobs || []).push({ g, baseY: y, speed: 0.5 + Math.random() * 0.4, phase: Math.random() * 6 })
      }
      miniAt(-4, 10.5, -13, 1.15); miniAt(9, 14.5, -19, 1.5); miniAt(-13, 13.0, -9, 0.8); miniAt(24, 12.0, -12, 1.0)
      // парящие облака
      const cloudTex = cloudTexture()
      this.skyClouds = []
      for (let i = 0; i < 12; i++) {
        const mat = new THREE.SpriteMaterial({ map: cloudTex, transparent: true, opacity: 0.9, depthWrite: false })
        this._track(mat)
        const s = new THREE.Sprite(mat)
        const sc = 8 + Math.random() * 9
        s.scale.set(sc, sc * 0.55, 1)
        s.position.set((Math.random() - 0.5) * 120, 4 + Math.random() * 12, -8 - Math.random() * 30)
        this.scene.add(s)
        this.skyClouds.push({ s, speed: 0.14 + Math.random() * 0.2 })
      }
      // солнечные лучи
      const ray = new THREE.Mesh(
        this._track(new THREE.CylinderGeometry(6, 16, 60, 16, 1, true)),
        this._track(new THREE.MeshBasicMaterial({ color: 0xffd9a0, transparent: true, opacity: 0.08, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending })),
      )
      ray.position.set(-20, 24, -30)
      ray.rotation.z = 0.35
      this.scene.add(ray)
    }

    // — КАМНИ/КУСТЫ для всех земных биомов
    if (biome !== 'sky') {
      const rockMat = this._track(new THREE.MeshStandardMaterial({ color: biome === 'ice' ? 0xb9dcef : 0x8a8a8a, roughness: 0.9, flatShading: true }))
      const bushMat = this._track(new THREE.MeshStandardMaterial({ color: biome === 'tropic' ? 0x2e8b47 : biome === 'ice' ? 0x9fd0e8 : 0x4a3a33, roughness: 0.9 }))
      const prop = (x, z, s, mat) => {
        const geo = this._track(new THREE.DodecahedronGeometry(s, 0))
        const m = new THREE.Mesh(geo, mat)
        m.position.set(x, GROUND_Y + s * 0.55, z)
        m.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3)
        m.castShadow = true
        this.scene.add(m)
      }
      prop(-18.6, 1.2, 0.75, rockMat); prop(-10.4, 5.6, 0.6, bushMat); prop(18.9, 0.8, 0.85, rockMat); prop(10.6, -6.1, 0.7, bushMat); prop(-15.8, 5.0, 0.55, bushMat)
    }
  }

  _makePalm(x, y, z, s) {
    const g = new THREE.Group()
    const trunkMat = this._track(new THREE.MeshStandardMaterial({ color: 0x8a5a2b, roughness: 0.95 }))
    const leafMat = this._track(new THREE.MeshStandardMaterial({ color: 0x2fae4f, roughness: 0.8, side: THREE.DoubleSide }))
    const lean = (Math.random() - 0.5) * 0.35
    const trunk = new THREE.Mesh(this._track(new THREE.CylinderGeometry(0.32 * s, 0.5 * s, 4.6 * s, 7)), trunkMat)
    trunk.position.y = 2.3 * s
    trunk.rotation.z = lean
    trunk.castShadow = true
    g.add(trunk)
    const topY = 4.6 * s + 0.1
    const topX = -Math.sin(lean) * 4.6 * s
    for (let i = 0; i < 6; i++) {
      const leaf = new THREE.Mesh(this._track(new THREE.ConeGeometry(0.55 * s, 2.9 * s, 4)), leafMat)
      const a = (i / 6) * Math.PI * 2
      leaf.position.set(topX + Math.cos(a) * 1.15 * s, topY - 0.15, Math.sin(a) * 1.15 * s)
      leaf.rotation.set(Math.sin(a) * 1.25, 0, -Math.cos(a) * 1.25)
      leaf.castShadow = true
      g.add(leaf)
    }
    const nutMat = this._track(new THREE.MeshStandardMaterial({ color: 0x5a3a1a, roughness: 0.7 }))
    for (const off of [[0.28, 0, 0.1], [-0.22, 0.05, -0.2]]) {
      const nut = new THREE.Mesh(this._track(new THREE.SphereGeometry(0.24 * s, 8, 8)), nutMat)
      nut.position.set(topX + off[0], topY - 0.35, off[2])
      g.add(nut)
    }
    g.position.set(x, y, z)
    g.rotation.y = Math.random() * Math.PI * 2
    return g
  }

  _makeSnowfall() {
    const N = 340
    const pos = new Float32Array(N * 3)
    const speed = new Float32Array(N)
    for (let i = 0; i < N; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 70
      pos[i * 3 + 1] = Math.random() * 26
      pos[i * 3 + 2] = (Math.random() - 0.5) * 70
      speed[i] = 1.1 + Math.random() * 1.6
    }
    const geo = this._track(new THREE.BufferGeometry())
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    const mat = this._track(new THREE.PointsMaterial({ color: 0xffffff, size: 0.22, transparent: true, opacity: 0.9, depthWrite: false }))
    const pts = new THREE.Points(geo, mat)
    this.scene.add(pts)
    this.snowfall = { pts, speed, N }
  }

  _makeEmbers() {
    const N = 170
    const pos = new Float32Array(N * 3)
    const speed = new Float32Array(N)
    for (let i = 0; i < N; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 46 + 6
      pos[i * 3 + 1] = Math.random() * 14
      pos[i * 3 + 2] = (Math.random() - 0.5) * 46
      speed[i] = 1.6 + Math.random() * 2.2
    }
    const geo = this._track(new THREE.BufferGeometry())
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    const mat = this._track(new THREE.PointsMaterial({ color: 0xffa030, size: 0.3, transparent: true, opacity: 0.95, depthWrite: false, blending: THREE.AdditiveBlending }))
    const pts = new THREE.Points(geo, mat)
    this.scene.add(pts)
    this.embers = { pts, speed, N }
  }

  // ═══════════════ ПУШКА ═══════════════
  _buildCannon() {
    const base = new THREE.Vector3(-13.5, GROUND_Y + 0.32, 0)
    this.cannonBase = base
    this.pivotOffset = new THREE.Vector3(0, 1.12, 0)

    const g = new THREE.Group()
    g.position.copy(base)

    const navy = this._track(new THREE.MeshStandardMaterial({ color: 0x24435c, roughness: 0.35, metalness: 0.75, envMapIntensity: 1.2 }))
    const bronze = this._track(new THREE.MeshStandardMaterial({ color: 0xc98f2e, roughness: 0.28, metalness: 0.9, emissive: 0x3a2400, emissiveIntensity: 0.4 }))
    const wood = this._track(new THREE.MeshStandardMaterial({ color: 0x6e4520, roughness: 0.85 }))
    const wheelM = this._track(new THREE.MeshStandardMaterial({ color: 0x3d2a14, roughness: 0.9 }))

    // лафет
    const carriage = new THREE.Mesh(this._track(new THREE.BoxGeometry(1.9, 0.75, 2.3)), wood)
    carriage.position.y = 0.52; carriage.castShadow = true
    g.add(carriage)
    const baseRing = new THREE.Mesh(this._track(new THREE.CylinderGeometry(0.95, 1.1, 0.5, 12)), navy)
    baseRing.position.y = 1.0; baseRing.castShadow = true
    g.add(baseRing)

    // колёса
    const wheelGeo = this._track(new THREE.CylinderGeometry(0.82, 0.82, 0.34, 14))
    for (const side of [-1, 1]) {
      const wheel = new THREE.Mesh(wheelGeo, wheelM)
      wheel.rotation.x = Math.PI / 2
      wheel.position.set(-0.35, 0.78, side * 1.28)
      wheel.castShadow = true
      g.add(wheel)
      const hub = new THREE.Mesh(this._track(new THREE.CylinderGeometry(0.34, 0.34, 0.4, 10)), bronze)
      hub.rotation.x = Math.PI / 2
      hub.position.copy(wheel.position)
      g.add(hub)
    }

    // ствол (группа вращается по углу места)
    this.barrelGroup = new THREE.Group()
    this.barrelGroup.position.copy(this.pivotOffset)
    this.barrelGroup.position.y += 0.0

    this.barrelInner = new THREE.Group()
    const barrel = new THREE.Mesh(this._track(new THREE.CylinderGeometry(0.52, 0.68, 3.6, 16)), navy)
    barrel.rotation.z = -Math.PI / 2   // ось → вдоль X
    barrel.position.x = 0.95
    barrel.castShadow = true
    this.barrelInner.add(barrel)
    const muzzle = new THREE.Mesh(this._track(new THREE.TorusGeometry(0.55, 0.14, 10, 18)), bronze)
    muzzle.rotation.y = Math.PI / 2
    muzzle.position.x = 2.72
    this.barrelInner.add(muzzle)
    const breech = new THREE.Mesh(this._track(new THREE.SphereGeometry(0.74, 14, 12)), bronze)
    breech.position.x = -0.88
    this.barrelInner.add(breech)
    for (const rx of [0.2, 1.3, 2.15]) {
      const band = new THREE.Mesh(this._track(new THREE.TorusGeometry(0.6 - (rx * 0.045), 0.09, 8, 16)), bronze)
      band.rotation.y = Math.PI / 2
      band.position.x = rx
      this.barrelInner.add(band)
    }
    this.barrelGroup.add(this.barrelInner)
    g.add(this.barrelGroup)
    this.scene.add(g)

    this.recoil = 0
    this.muzzleFlashT = 0
    this.muzzleFlash = new THREE.Sprite(new THREE.SpriteMaterial({ map: fireballTexture(), color: 0xffd27a, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }))
    this.muzzleFlash.scale.set(0.1, 0.1, 1)
    this.scene.add(this.muzzleFlash)

    this._updateBarrel()
  }

  _updateBarrel() {
    this.barrelGroup.rotation.z = THREE.MathUtils.degToRad(this.aim.angle)
    this.barrelInner.position.x = -this.recoil * 0.85
  }

  muzzleWorld() {
    const a = THREE.MathUtils.degToRad(this.aim.angle)
    const dir = new THREE.Vector3(Math.cos(a), Math.sin(a), 0)
    const pivot = this.cannonBase.clone().add(this.pivotOffset)
    return pivot.clone().add(dir.multiplyScalar(2.75))
  }

  // ═══════════════ ФОРТ ═══════════════
  _blockMaterial(type) {
    switch (type) {
      case 'ice': return this._track(new THREE.MeshPhysicalMaterial({ color: 0xa8dcf5, roughness: 0.06, metalness: 0.02, transparent: true, opacity: 0.78, clearcoat: 1, clearcoatRoughness: 0.08, envMapIntensity: 1.6, emissive: 0x14435c, emissiveIntensity: 0.5 }))
      case 'wood': return this._track(new THREE.MeshStandardMaterial({ map: woodTexture(), roughness: 0.82 }))
      case 'stone': return this._track(new THREE.MeshStandardMaterial({ map: stoneTexture(), roughness: 0.96 }))
      case 'obsidian': return this._track(new THREE.MeshStandardMaterial({ map: obsidianTexture(), roughness: 0.32, metalness: 0.4, envMapIntensity: 1.4 }))
      case 'gold': return this._track(new THREE.MeshStandardMaterial({ map: goldTexture(), roughness: 0.2, metalness: 0.95, envMapIntensity: 1.6, emissive: 0x553300, emissiveIntensity: 0.35 }))
      default: return this._track(new THREE.MeshStandardMaterial({ color: 0xcccccc }))
    }
  }

  _buildFortress() {
    this.blocks = []
    for (const def of this.level.blocks) {
      const props = BLOCK_PROPS[def.t]
      // немного случайного вращения для «ручной» постройки — но физика держит!
      const geo = this._track(new THREE.BoxGeometry(def.w, def.h, def.d))
      const mat = this._blockMaterial(def.t)
      const mesh = new THREE.Mesh(geo, mat)
      mesh.castShadow = true
      mesh.receiveShadow = true
      mesh.position.set(def.x, def.y, def.z)
      this.scene.add(mesh)

      const body = new CANNON.Body({
        mass: props.mass,
        material: this.matBlock,
        shape: new CANNON.Box(new CANNON.Vec3(def.w / 2, def.h / 2, def.d / 2)),
        allowSleep: true,
        sleepSpeedLimit: 0.35,
        sleepTimeLimit: 0.5,
      })
      body.position.set(def.x, def.y, def.z)
      body.userData = { kind: 'block' }
      this.world.addBody(body)
      this._hookBody(body)
      const entry = { body, mesh, type: def.t, hp: props.hp, maxHp: props.hp, halfHeight: def.h / 2 }
      body.userData.ref = entry
      this.blocks.push(entry)
    }

    // TNT-бочки
    const tntTex = tntTexture()
    for (const def of this.level.tnt) {
      const mat = this._track(new THREE.MeshStandardMaterial({ map: tntTex, roughness: 0.42, metalness: 0.15, emissive: 0x400000, emissiveIntensity: 0.5 }))
      const mesh = new THREE.Mesh(this._track(new THREE.CylinderGeometry(0.72, 0.72, 1.45, 14)), mat)
      mesh.castShadow = true
      mesh.position.set(def.x, def.y, def.z)
      this.scene.add(mesh)
      // крышка (дочерним объектом — следует за физикой бочки)
      const cap = new THREE.Mesh(this._track(new THREE.CylinderGeometry(0.74, 0.74, 0.14, 14)), this._track(new THREE.MeshStandardMaterial({ color: 0x571212, roughness: 0.4, metalness: 0.3 })))
      cap.position.y = 0.79
      mesh.add(cap)

      const body = new CANNON.Body({ mass: BLOCK_PROPS.tnt.mass, material: this.matBlock, shape: new CANNON.Box(new CANNON.Vec3(0.7, 0.72, 0.7)), allowSleep: true, sleepSpeedLimit: 0.3, sleepTimeLimit: 0.4 })
      body.position.set(def.x, def.y, def.z)
      body.userData = { kind: 'tnt' }
      this.world.addBody(body)
      this._hookBody(body)
      const entry = { body, mesh, cap, hp: 1, halfHeight: 0.72 }
      body.userData.ref = entry
      this.tntBodies.push(entry)
    }

    // РОБО-СТРАЖИ
    this.level.robots.forEach((def, i) => {
      const color = ROBOT_COLORS[i % ROBOT_COLORS.length]
      const group = this._makeRobot(color, i)
      group.position.set(def.x, def.y, def.z)
      this.scene.add(group)

      const body = new CANNON.Body({ mass: 3.2, material: this.matBlock, shape: new CANNON.Box(new CANNON.Vec3(0.55, 0.72, 0.55)), allowSleep: true, sleepSpeedLimit: 0.4, sleepTimeLimit: 0.6 })
      body.position.set(def.x, def.y, def.z)
      body.userData = { kind: 'robot' }
      this.world.addBody(body)
      this._hookBody(body)
      const robot = { body, group, alive: true, phase: Math.random() * 6.28, color }
      body.userData.ref = robot
      this.robots.push(robot)
    })

    // СНЕЖНЫЕ БАТУТЫ (ледяной биом)
    for (const def of this.level.bumpers || []) {
      const body = new CANNON.Body({ mass: 0, type: CANNON.Body.STATIC, material: this.matBumper, shape: new CANNON.Sphere(def.r) })
      body.position.set(def.x, def.y, def.z)
      body.userData = { kind: 'bumper' }
      this.world.addBody(body)
      const mat = this._track(new THREE.MeshStandardMaterial({ color: 0xeaf6ff, roughness: 0.12, emissive: 0x66b3e0, emissiveIntensity: 0.45, envMapIntensity: 1.3 }))
      const mesh = new THREE.Mesh(this._track(new THREE.SphereGeometry(def.r, 18, 14)), mat)
      mesh.position.set(def.x, def.y, def.z)
      mesh.castShadow = true
      this.scene.add(mesh)
      const spark = new THREE.Sprite(new THREE.SpriteMaterial({ map: sparkTexture(), color: 0xbfe8ff, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.9 }))
      spark.scale.set(def.r * 1.6, def.r * 1.6, 1)
      spark.position.set(def.x, def.y + def.r * 0.7, def.z)
      this.scene.add(spark)
      this.bumpers.push({ body, mesh, spark, phase: Math.random() * 6 })
    }

    // ВЕТРЯНЫЕ МЕЛЬНИЦЫ (небесный замок)
    for (const def of this.level.windmills || []) {
      const body = new CANNON.Body({ mass: 0, type: CANNON.Body.KINEMATIC, material: this.matBlock })
      body.addShape(new CANNON.Box(new CANNON.Vec3(0.2, def.span / 2, 0.62)))
      body.addShape(new CANNON.Box(new CANNON.Vec3(0.2, 0.62, def.span / 2)))
      body.position.set(def.x, def.y, def.z)
      body.angularVelocity.set(def.speed, 0, 0)
      body.userData = { kind: 'windmill' }
      this.world.addBody(body)

      const group = new THREE.Group()
      const bladeMat = this._track(new THREE.MeshStandardMaterial({ map: goldTexture(), metalness: 0.85, roughness: 0.3, envMapIntensity: 1.4, emissive: 0x442200, emissiveIntensity: 0.4 }))
      const bladeV = new THREE.Mesh(this._track(new THREE.BoxGeometry(0.42, def.span, 1.25)), bladeMat)
      const bladeH = new THREE.Mesh(this._track(new THREE.BoxGeometry(0.42, 1.25, def.span)), bladeMat)
      const hub = new THREE.Mesh(this._track(new THREE.CylinderGeometry(0.72, 0.72, 0.8, 14)), this._track(new THREE.MeshStandardMaterial({ color: 0x8a5a20, metalness: 0.7, roughness: 0.35 })))
      hub.rotation.z = Math.PI / 2
      const gem = new THREE.Mesh(this._track(new THREE.OctahedronGeometry(0.45)), this._track(new THREE.MeshStandardMaterial({ color: 0x66ffe0, emissive: 0x18ffa8, emissiveIntensity: 1.6, roughness: 0.2 })))
      gem.position.x = -0.62
      bladeV.castShadow = bladeH.castShadow = true
      group.add(bladeV, bladeH, hub, gem)
      group.position.set(def.x, def.y, def.z)
      this.scene.add(group)
      this.windmills.push({ body, group, gem, speed: def.speed })
    }
  }

  _makeRobot(color, idx) {
    const g = new THREE.Group()
    const bodyMat = this._track(new THREE.MeshStandardMaterial({ color, roughness: 0.32, metalness: 0.55, envMapIntensity: 1.1 }))
    const darkMat = this._track(new THREE.MeshStandardMaterial({ color: 0x22262e, roughness: 0.4, metalness: 0.6 }))
    const faceTex = robotFaceTexture(color)
    this._track(faceTex)

    // ноги
    for (const side of [-1, 1]) {
      const leg = new THREE.Mesh(this._track(new THREE.BoxGeometry(0.3, 0.34, 0.34)), darkMat)
      leg.position.set(-0.18 * 0, -0.55, side * 0.24)
      leg.castShadow = true
      g.add(leg)
    }
    // торс
    const torso = new THREE.Mesh(this._track(new THREE.BoxGeometry(0.95, 0.72, 0.72)), bodyMat)
    torso.position.y = -0.02
    torso.castShadow = true
    g.add(torso)
    // сердечко-реактор на груди
    const core = new THREE.Mesh(this._track(new THREE.CylinderGeometry(0.14, 0.14, 0.06, 12)), this._track(new THREE.MeshStandardMaterial({ color: 0xffe14d, emissive: 0xffc21a, emissiveIntensity: 2.2 })))
    core.rotation.z = Math.PI / 2
    core.position.set(-0.49, -0.02, 0)
    g.add(core)
    // руки
    for (const side of [-1, 1]) {
      const arm = new THREE.Mesh(this._track(new THREE.BoxGeometry(0.24, 0.56, 0.24)), bodyMat)
      arm.position.set(0, -0.05, side * 0.5)
      arm.rotation.x = side * 0.3
      arm.castShadow = true
      g.add(arm)
    }
    // голова с лицом, повёрнутым к пушке (−X)
    const sideMat = bodyMat
    const faceMat = this._track(new THREE.MeshStandardMaterial({ map: faceTex, roughness: 0.35, emissive: 0xffffff, emissiveMap: faceTex, emissiveIntensity: 0.28 }))
    const head = new THREE.Mesh(this._track(new THREE.BoxGeometry(0.72, 0.58, 0.68)), [sideMat, faceMat, sideMat, sideMat, sideMat, sideMat])
    head.position.y = 0.6
    head.castShadow = true
    g.add(head)
    // антенна
    const antenna = new THREE.Mesh(this._track(new THREE.CylinderGeometry(0.045, 0.045, 0.34, 6)), darkMat)
    antenna.position.y = 1.04
    g.add(antenna)
    const tipMat = this._track(new THREE.MeshStandardMaterial({ color: 0xff5a5a, emissive: 0xff2020, emissiveIntensity: 1.8 }))
    const tip = new THREE.Mesh(this._track(new THREE.SphereGeometry(0.11, 8, 8)), tipMat)
    tip.position.y = 1.26
    g.add(tip)
    g.userData.tipMat = tipMat
    return g
  }

  // ═══════════════ ТРАЕКТОРИЯ ═══════════════
  _buildTrajectory() {
    this.trajDots = []
    const geo = this._track(new THREE.SphereGeometry(0.16, 10, 10))
    for (let i = 0; i < 46; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: 0xffe066, transparent: true, opacity: 0.95, depthWrite: false, blending: THREE.AdditiveBlending })
      this._track(mat)
      const dot = new THREE.Mesh(geo, mat)
      dot.visible = false
      this.scene.add(dot)
      this.trajDots.push(dot)
    }
    this.updateTrajectory()
  }

  _speedFromPower(p) { return 14 + 26 * THREE.MathUtils.clamp(p, 0, 1) }

  updateTrajectory() {
    if (this.phase !== 'aim') { for (const d of this.trajDots) d.visible = false; return }
    const a = THREE.MathUtils.degToRad(this.aim.angle)
    const speed = this._speedFromPower(this.aim.power)
    const g = 21
    let pos = this.muzzleWorld()
    const vel = new THREE.Vector3(Math.cos(a) * speed, Math.sin(a) * speed, 0)
    const dt = 1 / 30
    const points = []
    for (let i = 0; i < 130; i++) {
      vel.y -= g * dt
      pos = pos.clone().addScaledVector(vel, dt)
      if (pos.y < 0.15) break
      points.push(pos.clone())
    }
    if (points.length === 0) { for (const d of this.trajDots) d.visible = false; return }
    const shown = Math.min(this.trajDots.length, Math.max(4, Math.floor(points.length * this.previewFrac)))
    const stride = points.length / shown
    for (let i = 0; i < this.trajDots.length; i++) {
      const dot = this.trajDots[i]
      if (i < shown) {
        const idx = Math.min(points.length - 1, Math.floor(i * stride))
        dot.position.copy(points[idx])
        dot.visible = true
        const s = 1 + 0.4 * Math.sin(this.time * 5 + i * 0.55)
        dot.scale.setScalar(s)
      } else dot.visible = false
    }
  }

  // ═══════════════ ВВОД (мышь/тач) ═══════════════
  _bindInput() {
    this._onPointerDown = (e) => {
      const rect = this.canvas.getBoundingClientRect()
      const x = e.clientX - rect.left, y = e.clientY - rect.top
      if (this.phase === 'aim') {
        this.drag = { x0: x, y0: y, angle0: this.aim.angle, power0: this.aim.power, moved: 0, mode: 'aim' }
      } else if (this.phase === 'flight') {
        this.drag = { x0: x, y0: y, moved: 0, mode: 'tap' }
      }
      try { this.canvas.setPointerCapture(e.pointerId) } catch { /* noop */ }
    }
    this._onPointerMove = (e) => {
      const rect = this.canvas.getBoundingClientRect()
      const x = e.clientX - rect.left, y = e.clientY - rect.top
      this.pointerNDC = { x: (x / rect.width) * 2 - 1, y: -((y / rect.height) * 2 - 1) }
      if (!this.drag) return
      const dx = x - this.drag.x0, dy = y - this.drag.y0
      this.drag.moved += Math.abs(dx) + Math.abs(dy)
      if (this.drag.mode === 'aim') {
        this.aim.power = THREE.MathUtils.clamp(this.drag.power0 + dx * 0.0024, 0.05, 1)
        this.aim.angle = THREE.MathUtils.clamp(this.drag.angle0 - dy * 0.16, 8, 80)
        this._updateBarrel()
        this.updateTrajectory()
        this.cb.onAim?.(this.aim.angle, this.aim.power)
      }
    }
    this._onPointerUp = (e) => {
      if (this.drag && this.drag.mode === 'tap' && this.drag.moved < 14) this.tapInAir()
      this.drag = null
    }
    this._onContextMenu = (e) => e.preventDefault()
    this.canvas.addEventListener('pointerdown', this._onPointerDown)
    this.canvas.addEventListener('pointermove', this._onPointerMove)
    this.canvas.addEventListener('pointerup', this._onPointerUp)
    this.canvas.addEventListener('pointercancel', this._onPointerUp)
    this.canvas.addEventListener('contextmenu', this._onContextMenu)
  }

  _resizeObserve() {
    this._resize = () => {
      const parent = this.canvas.parentElement
      if (!parent) return
      const w = parent.clientWidth || window.innerWidth
      const h = parent.clientHeight || window.innerHeight
      this.renderer.setSize(w, h, false)
      this.camera.aspect = w / h
      this.camera.updateProjectionMatrix()
    }
    this._ro = new ResizeObserver(this._resize)
    if (this.canvas.parentElement) this._ro.observe(this.canvas.parentElement)
    window.addEventListener('resize', this._resize)
    this._resize()
  }

  setAim(angleDeg, power01) {
    this.aim.angle = THREE.MathUtils.clamp(angleDeg, 8, 80)
    this.aim.power = THREE.MathUtils.clamp(power01, 0.05, 1)
    this._updateBarrel()
    this.updateTrajectory()
    this.cb.onAim?.(this.aim.angle, this.aim.power)
  }

  setPerk(id) { this.selectedPerk = id }

  // ═══════════════ СТРЕЛЬБА ═══════════════
  _perkSpec() {
    const id = this.selectedPerk || 'mega'
    const lvl = Math.max(1, this.perks[id] || 1)
    switch (id) {
      case 'triple': return { id, lvl, radius: 0.44, mass: 4.6, dmg: 1.7 + 0.55 * (lvl - 1), pierce: false, color: 0x55b0ff }
      case 'bur': return { id, lvl, radius: 0.5, mass: 6.2, dmg: 2.5 + 0.9 * (lvl - 1), pierce: true, color: 0xff8a3a }
      case 'meteor': return { id, lvl, radius: 0.6, mass: 9.5, dmg: 5 + 1.6 * (lvl - 1), pierce: false, color: 0xff7a1a, meteor: true }
      case 'gravity': return { id, lvl, radius: 0.55, mass: 5.6, dmg: 1.2, pierce: false, color: 0xa86bff, gravity: true }
      case 'mega':
      default: return { id: 'mega', lvl, radius: 0.55 + 0.075 * (lvl - 1), mass: 8 + 5 * (lvl - 1), dmg: 3 + 1.25 * (lvl - 1), pierce: false, color: 0x2b2f38, miniBoom: lvl >= 3 }
    }
  }

  fire() {
    if (this.phase !== 'aim') return
    const spec = this._perkSpec()
    const a = THREE.MathUtils.degToRad(this.aim.angle)
    const speed = this._speedFromPower(this.aim.power)
    const muzzle = this.muzzleWorld()
    this._spawnProjectile(spec, muzzle, new THREE.Vector3(Math.cos(a), Math.sin(a), 0).multiplyScalar(speed), true)

    this.shotsFired += 1
    if (this.maxShots !== Infinity) this.shotsLeft = Math.max(0, this.shotsLeft - 1)
    this.cb.onShots?.(this.shotsLeft)

    this.recoil = 1
    this.muzzleFlashT = 0.18
    this.muzzleFlash.position.copy(muzzle)
    audio.play('fire', 1)
    this.shake(0.22, 0.35)

    this.phase = 'flight'
    this.projectileRestT = 0
    this.projectileTimer = 0
    this.cb.onPhase?.('flight')
    this.updateTrajectory() // прячет точки
  }

  _spawnProjectile(spec, position, velocity, isMain) {
    const mesh = this._makeProjectileMesh(spec)
    mesh.position.copy(position)
    this.scene.add(mesh)
    const body = new CANNON.Body({ mass: spec.mass, material: this.matProjectile, shape: new CANNON.Sphere(spec.radius), allowSleep: false })
    body.position.set(position.x, position.y, position.z)
    body.velocity.set(velocity.x, velocity.y, velocity.z)
    body.linearDamping = 0.015
    body.userData = { kind: 'projectile' }
    this.world.addBody(body)
    const proj = { body, mesh, spec, isMain, perkUsed: false, spin: 0, dead: false }
    body.userData.ref = proj
    this._hookBody(body)
    this.projectiles.push(proj)
    return proj
  }

  _makeProjectileMesh(spec) {
    const g = new THREE.Group()
    if (spec.id === 'bur') {
      const bodyMat = this._track(new THREE.MeshStandardMaterial({ color: 0xff8a3a, roughness: 0.3, metalness: 0.4, emissive: 0x903000, emissiveIntensity: 0.6 }))
      const nose = new THREE.Mesh(this._track(new THREE.ConeGeometry(spec.radius * 0.85, spec.radius * 1.6, 12)), bodyMat)
      nose.rotation.z = -Math.PI / 2
      nose.position.x = spec.radius * 1.1
      const tube = new THREE.Mesh(this._track(new THREE.CylinderGeometry(spec.radius * 0.78, spec.radius * 0.78, spec.radius * 1.9, 12)), bodyMat)
      tube.rotation.z = -Math.PI / 2
      const finMat = this._track(new THREE.MeshStandardMaterial({ color: 0xc2410c, roughness: 0.5 }))
      for (const s of [0, 1, 2, 3]) {
        const fin = new THREE.Mesh(this._track(new THREE.BoxGeometry(spec.radius * 0.9, 0.08, spec.radius * 0.6)), finMat)
        fin.position.x = -spec.radius * 0.9
        fin.rotation.x = (s * Math.PI) / 2
        fin.translateZ(spec.radius * 0.75)
        g.add(fin)
      }
      g.add(nose, tube)
    } else if (spec.id === 'gravity') {
      const core = new THREE.Mesh(this._track(new THREE.SphereGeometry(spec.radius, 16, 12)), this._track(new THREE.MeshStandardMaterial({ color: 0x2a1245, roughness: 0.15, metalness: 0.7, emissive: 0x7c3aed, emissiveIntensity: 1.5 })))
      const ringMat = this._track(new THREE.MeshBasicMaterial({ color: 0xa78bfa, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }))
      const ring1 = new THREE.Mesh(this._track(new THREE.TorusGeometry(spec.radius * 1.45, 0.07, 8, 26)), ringMat)
      const ring2 = ring1.clone()
      ring2.rotation.x = Math.PI / 2.3
      g.add(core, ring1, ring2)
      g.userData.rings = [ring1, ring2]
    } else if (spec.id === 'meteor') {
      const core = new THREE.Mesh(this._track(new THREE.SphereGeometry(spec.radius, 16, 12)), this._track(new THREE.MeshStandardMaterial({ color: 0x3a1c08, roughness: 0.55, emissive: 0xff6a00, emissiveIntensity: 2.4 })))
      g.add(core)
      const light = new THREE.PointLight(0xff7a1e, 90, 14, 1.9)
      g.add(light)
      g.userData.light = light
    } else {
      const core = new THREE.Mesh(
        this._track(new THREE.SphereGeometry(spec.radius, 18, 14)),
        this._track(new THREE.MeshStandardMaterial({ color: spec.color, roughness: spec.id === 'mega' ? 0.28 : 0.35, metalness: spec.id === 'mega' ? 0.85 : 0.5, emissive: spec.id === 'triple' ? 0x0d3f66 : 0x000000, emissiveIntensity: 0.8, envMapIntensity: 1.3 })),
      )
      g.add(core)
      if (spec.id === 'mega') {
        const band = new THREE.Mesh(this._track(new THREE.TorusGeometry(spec.radius * 0.98, spec.radius * 0.14, 8, 22)), this._track(new THREE.MeshStandardMaterial({ color: 0x454b58, roughness: 0.3, metalness: 0.9 })))
        band.rotation.x = Math.PI / 2
        g.add(band)
      }
    }
    g.traverse?.((m) => { if (m.isMesh) m.castShadow = true })
    return g
  }

  // тап в полёте — раскол / самонаведение
  tapInAir() {
    if (this.phase !== 'flight') return false
    const target = this.projectiles.find((p) => p.isMain && !p.perkUsed && p.body)
    if (!target) return false
    const spec = target.spec
    if (spec.id === 'triple') {
      target.perkUsed = true
      const vel = target.body.velocity.clone()
      const speed = vel.length()
      const dir = vel.normalize()
      const axis = new CANNON.Vec3(0, 0, 1)
      for (const ang of [0, -0.23, 0.23]) {
        const v = new THREE.Vector3(dir.x, dir.y, dir.z)
        const cos = Math.cos(ang), sin = Math.sin(ang)
        const rx = v.x * cos - v.y * sin, ry = v.x * sin + v.y * cos
        const nv = new THREE.Vector3(rx, ry, v.z).multiplyScalar(speed * 0.97)
        this._spawnProjectile({ id: 'tripleShell', lvl: spec.lvl, radius: 0.36, mass: spec.mass * 0.42, dmg: spec.dmg, pierce: false, color: 0x55b0ff }, target.mesh.position.clone(), nv, true)
      }
      this._impactFX(target.mesh.position.clone(), 0x7cc4ff, 10)
      audio.play('sword', 0.9)
      this._removeProjectile(target)
      this.updateTrajectory()
      return true
    }
    if (spec.id === 'bur') {
      target.perkUsed = true
      const pos = target.body.position
      let best = null, bestD = Infinity
      for (const r of this.robots) {
        if (!r.alive) continue
        const d = r.body.position.distanceToSquared(pos)
        if (d < bestD) { bestD = d; best = r.body.position }
      }
      if (!best) {
        for (const b of this.blocks) {
          const d = b.body.position.distanceToSquared(pos)
          if (d < bestD) { bestD = d; best = b.body.position }
        }
      }
      const speed = Math.max(target.body.velocity.length() * 1.7, 36 + spec.lvl * 5)
      if (best) {
        const dir = new CANNON.Vec3(best.x - pos.x, best.y - pos.y, best.z - pos.z)
        dir.normalize()
        target.body.velocity.set(dir.x * speed, dir.y * speed, dir.z * speed)
      } else {
        const v = target.body.velocity
        const s = v.length() || 1
        target.body.velocity.set((v.x / s) * speed, (v.y / s) * speed, (v.z / s) * speed)
      }
      target.spec = { ...target.spec, pierce: true, dmg: target.spec.dmg + 1.2 }
      this._impactFX(target.mesh.position.clone(), 0xffa030, 12)
      audio.play('sword', 1)
      return true
    }
    return false
  }

  // ═══════════════ СТОЛКНОВЕНИЯ ═══════════════
  _hookBody(body) {
    body.addEventListener('collide', (e) => {
      const self = e.target
      const other = e.body
      if (!self || !other || !other.userData) return
      if ((self.id ?? 0) > (other.id ?? 0)) return // каждая пара один раз
      const impact = Math.abs(e.contact?.getImpactVelocityAlongNormal?.() ?? 0)
      this._handleCollision(self, other, impact)
    })
  }

  _handleCollision(a, b, impact) {
    const ka = a.userData.kind, kb = b.userData.kind
    if (ka === 'projectile' && kb === 'projectile') return
    const pa = ka === 'projectile' ? a : kb === 'projectile' ? b : null
    if (pa) {
      const proj = pa.userData.ref
      if (!proj || proj.dead) return
      const other = pa === a ? b : a
      const oKind = other.userData.kind
      const hitP = new THREE.Vector3(pa.position.x, pa.position.y, pa.position.z)

      // отскок от ветряной мельницы / снежного батута
      if (oKind === 'windmill' || oKind === 'bumper') {
        this._impactFX(hitP, oKind === 'bumper' ? 0xbfe8ff : 0xffe066, 8)
        audio.play('bounce', 0.95)
        this.shake(0.09, 0.18)
        return
      }
      if (oKind === 'block') {
        const ref = other.userData.ref
        if (proj.spec.meteor) { this._meteorImpact(proj); return }
        if (proj.spec.gravity) { this._gravityImpact(proj); return }
        if (ref) this.applyBlockDamage(ref, proj.spec.dmg + impact * 0.2)
        if (proj.spec.miniBoom) this.explode(hitP, 2.4, { dmgStone: 3, knock: 22, shake: 0.35 })
        this._impactFX(hitP, 0xffe9a0, 9)
        audio.play('hit', 0.9)
        if (!proj.spec.pierce) this._removeProjectile(proj)
        return
      }
      if (oKind === 'tnt') {
        if (proj.spec.meteor) { this._meteorImpact(proj); return }
        if (proj.spec.gravity) { this._gravityImpact(proj); return }
        this.detonateTNT(other.userData.ref, 0)
        if (!proj.spec.pierce) this._removeProjectile(proj)
        return
      }
      if (oKind === 'robot') {
        if (proj.spec.meteor) { this._meteorImpact(proj); return }
        if (proj.spec.gravity) { this._gravityImpact(proj); return }
        this.popRobot(other.userData.ref, 'hit')
        if (!proj.spec.pierce) this._removeProjectile(proj)
        return
      }
      // земля / неизвестно
      if (proj.spec.meteor) { this._meteorImpact(proj); return }
      if (proj.spec.gravity) { this._gravityImpact(proj); return }
      this._impactFX(hitP, 0xd8c9a8, 7)
      if (impact > 6.5) { audio.play('hit', 0.65); this.shake(0.1, 0.18) }
      if (!proj.spec.pierce) this._removeProjectile(proj)
      return
    }
    // обычные столкновения тел форта при большом ударе
    const BLOCKISH = new Set(['block', 'tnt', 'robot'])
    if (BLOCKISH.has(ka) && BLOCKISH.has(kb) && impact > 5.0) {
      for (const body of [a, b]) {
        const ud = body.userData
        if (ud.kind === 'block' && ud.ref && !ud.ref.dead) {
          const heavy = ud.ref.type === 'stone' || ud.ref.type === 'obsidian' || ud.ref.type === 'gold'
          if (impact > (heavy ? 11.5 : 6.3)) this.applyBlockDamage(ud.ref, 1)
        } else if (ud.kind === 'tnt' && ud.ref && impact > 9.0) {
          this.detonateTNT(ud.ref, 0.06)
        } else if (ud.kind === 'robot' && ud.ref && impact > 5.2) {
          this.popRobot(ud.ref, 'knock')
        }
      }
    }
  }

  applyBlockDamage(b, dmg) {
    if (!b || b.dead) return
    b.hp -= dmg
    b.popT = 0.22
    if (b.hp <= 0) this.destroyBlock(b)
    else this._impactFX(b.body.position.clone(), 0xfff2b0, 4)
  }

  destroyBlock(b, opts = {}) {
    if (!b || b.dead) return
    b.dead = true
    this.world.removeBody(b.body)
    this.scene.remove(b.mesh)
    const idx = this.blocks.indexOf(b)
    if (idx >= 0) this.blocks.splice(idx, 1)
    const props = BLOCK_PROPS[b.type]
    const p = b.body.position
    this._debrisBurst(new THREE.Vector3(p.x, p.y, p.z), props.debris, b.type === 'ice' ? 12 : 9)
    if (!opts.silent) {
      if (b.type === 'ice') audio.play('glass', 0.85)
      else { audio.play('hit', b.type === 'wood' ? 1.15 : 0.7); if (b.type === 'gold') audio.play('coin', 0.7) }
    }
  }

  detonateTNT(entry, delay = 0) {
    if (!entry || entry.dead) return
    entry.dead = true
    this.world.removeBody(entry.body)
    this.scene.remove(entry.mesh) // крышка — дочерняя, уйдёт вместе с бочкой
    const idx = this.tntBodies.indexOf(entry)
    if (idx >= 0) this.tntBodies.splice(idx, 1)
    if (delay < 0) return // утонул — без взрыва
    const p = entry.body.position
    const pos = new THREE.Vector3(p.x, p.y, p.z)
    this._sparkBurst(pos, 0xff7040, 10)
    this.pendingExplosions.push({ t: Math.max(0, delay), pos, radius: 4.7, dmgStone: 99, knock: 46 })
  }

  explode(posV3, radius, { dmgStone = 5, knock = 34, shake = 0.6 } = {}) {
    const center = posV3.clone()
    // визуал: огненный шар
    const fireTex = fireballTexture()
    const fireMat = new THREE.SpriteMaterial({ map: fireTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })
    const fire = new THREE.Sprite(fireMat)
    fire.position.copy(center)
    fire.scale.set(radius * 0.9, radius * 0.9, 1)
    this.scene.add(fire)
    this.sprites.push({ sprite: fire, t: 0, life: 0.62, s0: radius * 0.9, s1: radius * 2.35, vy: 1.2, fadePow: 1.6 })
    // ударная волна (кольцо)
    const ringMat = new THREE.MeshBasicMaterial({ color: 0xffe9a8, transparent: true, opacity: 0.95, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending })
    const ring = new THREE.Mesh(this._track(new THREE.RingGeometry(0.55, 1.0, 36)), this._track(ringMat))
    ring.rotation.x = -Math.PI / 2
    ring.position.copy(center); ring.position.y = Math.max(0.4, center.y - 0.4)
    this.scene.add(ring)
    this.sprites.push({ ring, t: 0, life: 0.7, s0: 1, s1: radius * 3.1, vy: 0, fadePow: 1.2, isRing: true })
    // искры
    this._sparkBurst(center, 0xffc04d, 15)
    // дым
    const smokeTex = smokeTexture()
    for (let i = 0; i < 6; i++) {
      const mat = new THREE.SpriteMaterial({ map: smokeTex, transparent: true, opacity: 0.85, depthWrite: false })
      const s = new THREE.Sprite(mat)
      s.position.copy(center).add(new THREE.Vector3((Math.random() - 0.5) * radius, Math.random() * 1.5, (Math.random() - 0.5) * radius))
      const sc = 1.2 + Math.random() * 1.2
      s.scale.set(sc, sc, 1)
      this.scene.add(s)
      this.sprites.push({ sprite: s, t: 0, life: 1.25, s0: sc, s1: sc * 2.6, vy: 1.6 + Math.random(), fadePow: 1.1 })
    }
    // вспышка света
    const light = new THREE.PointLight(0xffa03a, 160, radius * 5, 1.8)
    light.position.copy(center)
    this.scene.add(light)
    this.sprites.push({ light, t: 0, life: 0.55, s0: 160, s1: 0, vy: 0, fadePow: 1, isLight: true })
    // урон блокам
    for (const b of [...this.blocks]) {
      const d = b.body.position.distanceTo(new CANNON.Vec3(center.x, center.y, center.z))
      if (d < radius) {
        if (b.type === 'ice' || b.type === 'wood') this.destroyBlock(b)
        else this.applyBlockDamage(b, dmgStone)
      } else if (d < radius * 1.3 && (b.type === 'ice' || b.type === 'wood')) {
        this.destroyBlock(b)
      }
    }
    // цепная реакция TNT
    for (const t of [...this.tntBodies]) {
      const d = t.body.position.distanceTo(new CANNON.Vec3(center.x, center.y, center.z))
      if (d < radius * 1.2) this.detonateTNT(t, 0.13 + Math.random() * 0.22)
    }
    // роботы
    for (const r of this.robots) {
      if (!r.alive) continue
      const d = r.body.position.distanceTo(new CANNON.Vec3(center.x, center.y, center.z))
      if (d < radius * 1.05) this.popRobot(r, 'boom')
    }
    // физический разлёт
    for (const body of this.world.bodies) {
      if (body.type !== CANNON.Body.DYNAMIC || body.mass === 0) continue
      const bp = body.position
      const d = bp.distanceTo(new CANNON.Vec3(center.x, center.y, center.z))
      if (d < radius * 1.7) {
        const falloff = 1 - d / (radius * 1.7)
        const dir = new CANNON.Vec3(bp.x - center.x, bp.y - center.y + 2.2, bp.z - center.z)
        const len = Math.max(dir.length(), 0.35)
        dir.scale(1 / len, dir)
        body.applyImpulse(new CANNON.Vec3(dir.x * knock * falloff, dir.y * knock * falloff + knock * 0.32 * falloff, dir.z * knock * falloff))
        body.wakeUp()
      }
    }
    audio.play('explosion', 1)
    this.shake(shake, 0.6 + radius * 0.06)
  }

  _meteorImpact(proj) {
    const p = proj.mesh.position.clone()
    const spec = proj.spec
    const radius = 3.9 + 1.15 * (spec.lvl - 1)
    this._removeProjectile(proj)
    this.explode(p, radius, { dmgStone: 99, knock: 40, shake: 0.75 })
  }

  _gravityImpact(proj) {
    const p = proj.mesh.position.clone()
    const spec = proj.spec
    const radius = 5.2 + 1.15 * (spec.lvl - 1)
    this._removeProjectile(proj)
    const geo = this._track(new THREE.SphereGeometry(radius, 20, 16))
    const mat = this._track(new THREE.MeshBasicMaterial({ color: 0x8b5cf6, transparent: true, opacity: 0.32, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }))
    const mesh = new THREE.Mesh(geo, mat)
    mesh.position.copy(p)
    this.scene.add(mesh)
    const ringGeo = this._track(new THREE.TorusGeometry(radius * 0.72, 0.1, 8, 30))
    const ring = new THREE.Mesh(ringGeo, mat)
    ring.position.copy(p)
    this.scene.add(ring)
    this.gravityZones.push({ pos: p, radius, t: 1.18, mesh, ring, popped: false })
    this._impactFX(p, 0xa78bfa, 14)
    audio.play('hit', 0.6)
    this.shake(0.3, 0.4)
  }

  _updateGravityZones(dt) {
    for (const zone of this.gravityZones) {
      zone.t -= dt
      zone.mesh.scale.setScalar(0.92 + 0.13 * Math.sin(this.time * 16))
      zone.ring.rotation.y += dt * 5
      zone.ring.rotation.x += dt * 2.4
      const c = new CANNON.Vec3(zone.pos.x, zone.pos.y, zone.pos.z)
      for (const body of this.world.bodies) {
        if (body.type !== CANNON.Body.DYNAMIC || body.mass === 0) continue
        const bp = body.position
        const d = bp.distanceTo(c)
        if (d < zone.radius && d > 0.15) {
          const dir = new CANNON.Vec3(c.x - bp.x, c.y - bp.y, c.z - bp.z)
          dir.normalize()
          const f = body.mass * (30 * (1 - d / zone.radius) + 9)
          body.applyForce(new CANNON.Vec3(dir.x * f, dir.y * f, dir.z * f))
          body.wakeUp()
        }
      }
      if (zone.t < 0.42 && !zone.popped) {
        zone.popped = true
        for (const r of this.robots) {
          if (!r.alive) continue
          const d = r.body.position.distanceTo(c)
          if (d < zone.radius) this.popRobot(r, 'grav')
        }
        for (const body of this.world.bodies) {
          if (body.type !== CANNON.Body.DYNAMIC || body.mass === 0) continue
          const d = body.position.distanceTo(c)
          if (d < zone.radius) {
            body.applyImpulse(new CANNON.Vec3((Math.random() - 0.5) * body.mass * 7, body.mass * 13.5, (Math.random() - 0.5) * body.mass * 7))
            body.wakeUp()
          }
        }
        audio.play('explosion', 0.5)
        this.shake(0.45, 0.5)
      }
      if (zone.t <= 0) {
        this.scene.remove(zone.mesh)
        this.scene.remove(zone.ring)
      }
    }
    this.gravityZones = this.gravityZones.filter((z) => z.t > 0)
  }

  // ═══════════════ УДАЛЕНИЕ СНАРЯДОВ ═══════════════
  _removeProjectile(proj) {
    if (!proj || proj.dead) return
    proj.dead = true
    this.world.removeBody(proj.body)
    this.scene.remove(proj.mesh)
    const idx = this.projectiles.indexOf(proj)
    if (idx >= 0) this.projectiles.splice(idx, 1)
    if (this.projectiles.length === 0 && this.phase === 'flight') {
      this.phase = 'resolving'
      this.resolveT = 1.2
      this.updateTrajectory()
    }
  }

  // ═══════════════ ЧАСТИЦЫ / ЭФФЕКТЫ ═══════════════
  _impactFX(pos, color, count) {
    this._sparkBurst(pos, color, count)
  }

  _sparkBurst(pos, color, count) {
    const tex = sparkTexture()
    for (let i = 0; i < count; i++) {
      const mat = new THREE.SpriteMaterial({ map: tex, color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })
      const s = new THREE.Sprite(mat)
      const sc = 0.35 + Math.random() * 0.55
      s.scale.set(sc, sc, 1)
      s.position.copy(pos)
      const vel = new THREE.Vector3((Math.random() - 0.5) * 9, Math.random() * 7.5 + 1.5, (Math.random() - 0.5) * 9)
      this.scene.add(s)
      this.sprites.push({ sprite: s, t: 0, life: 0.55 + Math.random() * 0.4, s0: sc, s1: sc * 0.35, vy: 0, fadePow: 1.4, vel, gravity: 14 })
    }
  }

  _debrisBurst(pos, colorHex, count) {
    const color = new THREE.Color(colorHex)
    for (let i = 0; i < count; i++) {
      const size = 0.16 + Math.random() * 0.24
      const geo = this._track(new THREE.TetrahedronGeometry(size))
      const mat = this._track(new THREE.MeshStandardMaterial({ color, roughness: 0.7, transparent: true }))
      const mesh = new THREE.Mesh(geo, mat)
      mesh.position.copy(pos)
      mesh.castShadow = true
      this.scene.add(mesh)
      this.debris.push({
        mesh,
        vel: new THREE.Vector3((Math.random() - 0.5) * 10, Math.random() * 8 + 2, (Math.random() - 0.5) * 10),
        spin: new THREE.Vector3(Math.random() * 9, Math.random() * 9, Math.random() * 9),
        t: 0, life: 1.15,
      })
    }
  }

  confettiBurst(pos, count = 26, spread = 1) {
    const palette = [0xff5a5a, 0xffd23e, 0x4ade80, 0x60a5fa, 0xc084fc, 0xff8ad4, 0x7fffd4]
    for (let i = 0; i < count; i++) {
      const geo = this._track(new THREE.PlaneGeometry(0.3, 0.2))
      const mat = this._track(new THREE.MeshBasicMaterial({ color: palette[(Math.random() * palette.length) | 0], side: THREE.DoubleSide, transparent: true }))
      const mesh = new THREE.Mesh(geo, mat)
      mesh.position.set(pos.x + (Math.random() - 0.5) * 1.4 * spread, pos.y + Math.random() * 0.8, pos.z + (Math.random() - 0.5) * 1.4 * spread)
      this.scene.add(mesh)
      this.confetti.push({
        mesh,
        vel: new THREE.Vector3((Math.random() - 0.5) * 7, Math.random() * 6.5 + 3, (Math.random() - 0.5) * 7),
        spin: new THREE.Vector3((Math.random() - 0.5) * 11, (Math.random() - 0.5) * 11, (Math.random() - 0.5) * 11),
        swayPhase: Math.random() * 6.28,
        t: 0, life: 2.3 + Math.random() * 0.8,
      })
    }
  }

  _spawnStar(pos) {
    const mat = new THREE.SpriteMaterial({ map: starTexture(), transparent: true, depthWrite: false })
    this._track(mat)
    const s = new THREE.Sprite(mat)
    s.scale.set(1.5, 1.5, 1)
    s.position.copy(pos)
    this.scene.add(s)
    this.starSprites.push({ sprite: s, vel: new THREE.Vector3((Math.random() - 0.5) * 4.5, 8.2 + Math.random() * 2, (Math.random() - 0.5) * 4.5), t: 0, life: 1.65 })
  }

  _splash(pos) {
    const p = new THREE.Vector3(pos.x, 0.15, pos.z)
    this._sparkBurst(p.clone().add(new THREE.Vector3(0, 0.6, 0)), 0xffffff, 9)
    const ringMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false })
    const ring = new THREE.Mesh(this._track(new THREE.RingGeometry(0.3, 0.75, 24)), this._track(ringMat))
    ring.rotation.x = -Math.PI / 2
    ring.position.copy(p)
    this.scene.add(ring)
    this.sprites.push({ ring, t: 0, life: 0.75, s0: 1, s1: 4.6, vy: 0, fadePow: 1.3, isRing: true })
    audio.play('bounce', 0.55)
    this._floatTextAt(p.clone().add(new THREE.Vector3(0, 1.2, 0)), 'Бултых! 💦', 'splash')
  }

  // ═══════════════ РОБОТЫ: попадание / падение ═══════════════
  robotsLeft() { return this.robots.reduce((n, r) => n + (r.alive ? 1 : 0), 0) }

  popRobot(robot, cause) {
    if (!robot || !robot.alive) return
    robot.alive = false
    this.world.removeBody(robot.body)
    this.scene.remove(robot.group)
    const bp = robot.body.position
    const pos = new THREE.Vector3(bp.x, bp.y, bp.z)
    this.confettiBurst(pos, 30, 1.15)
    this._spawnStar(pos.clone().add(new THREE.Vector3(0, 0.8, 0)))
    this.medals += 1
    this.goldEarned += 50
    this.cb.onMedals?.(this.medals, this.totalRobots)
    this.cb.onGold?.(this.goldEarned)
    this._floatTextAt(pos, '+50 🪙', 'gold')
    if (cause === 'knock') this._floatTextAt(pos.clone().add(new THREE.Vector3(0, 1.6, 0)), 'Сбит! 🤸', 'hit')
    audio.play('coin', 0.95)
    this.shake(0.16, 0.28)
    if (this.robotsLeft() === 0) this.startWin()
  }

  startWin() {
    if (this.phase === 'won') return
    this.phase = 'won'
    this.winT = 0
    this.slowmoT = 1.2
    this.cb.onPhase?.('won')
    // конфетти дождём над фортом
    for (let i = 0; i < 70; i++) {
      const pos = new THREE.Vector3(10 + Math.random() * 12, 11 + Math.random() * 7, (Math.random() - 0.5) * 10)
      this.confettiBurst(pos, 1, 0.4)
    }
    audio.play('victory', 1)
    this.updateTrajectory()
  }

  _computeStars() {
    if (this.isEasy) return 3
    const used = this.shotsFired
    const par = this.level.par || 4
    if (used <= par) return 3
    if (used <= par + 2) return 2
    return 1
  }

  lose() {
    if (this.phase === 'lost' || this.phase === 'won') return
    this.phase = 'lost'
    this.loseT = 1.1
    this.loseSent = false
    this.cb.onPhase?.('lost')
    this.updateTrajectory()
  }

  // ═══════════════ КАМЕРА ═══════════════
  _updateCamera(rawDt) {
    const AIM_POS = new THREE.Vector3(-1.2, 7.9, 19.6)
    const AIM_TGT = new THREE.Vector3(1.7, 2.2, 0)
    let desired, target, lerpK
    if (this.phase === 'flight' && this.projectiles.length > 0) {
      const p = this.projectiles[0].mesh.position
      const lead = this.projectiles[0].body.velocity.clone().scale(0.14)
      desired = new THREE.Vector3(p.x - 3.6, Math.max(p.y + 3.6, 3.1), p.z + 8.6)
      target = new THREE.Vector3(p.x + lead.x, p.y + lead.y * 0.4, p.z + lead.z)
      lerpK = 0.17
    } else if (this.phase === 'won') {
      const ang = this.winT * 0.52 + 2.1
      desired = new THREE.Vector3(15 + Math.cos(ang) * 12.8, 6.4 + Math.sin(this.time * 0.85) * 1.5, Math.sin(ang) * 12.8)
      target = new THREE.Vector3(15, 4.5, 0)
      lerpK = 0.07
    } else if (this.phase === 'resolving' || this.phase === 'lost') {
      desired = AIM_POS.clone()
      target = new THREE.Vector3(14.6, 3.2, 0)
      lerpK = 0.055
    } else {
      const px = this.pointerNDC.x * 1.25
      const py = -this.pointerNDC.y * 0.7
      desired = AIM_POS.clone().add(new THREE.Vector3(px, py, 0))
      target = AIM_TGT.clone()
      lerpK = 0.1
    }
    this.camera.position.lerp(desired, lerpK)
    this.cameraTarget.lerp(target, lerpK)
    if (this.shakeT > 0) {
      const k = this.shakeT / this.shakeMax
      const amp = this.shakeMag * k * k
      this.camera.position.x += (Math.random() - 0.5) * amp
      this.camera.position.y += (Math.random() - 0.5) * amp
      this.camera.position.z += (Math.random() - 0.5) * amp * 0.6
      this.cameraTarget.x += (Math.random() - 0.5) * amp * 0.5
      this.cameraTarget.y += (Math.random() - 0.5) * amp * 0.5
      this.shakeT -= rawDt
    }
    this.camera.lookAt(this.cameraTarget)
  }

  shake(mag, dur) {
    this.shakeMag = Math.max(this.shakeMag, mag)
    this.shakeMax = dur
    this.shakeT = Math.max(this.shakeT, dur)
  }

  // ═══════════════ УТИЛИТЫ ═══════════════
  worldToScreen(v3) {
    const rect = this.canvas.getBoundingClientRect()
    const v = v3.clone().project(this.camera)
    return { x: ((v.x + 1) / 2) * rect.width, y: ((1 - v.y) / 2) * rect.height }
  }

  _floatTextAt(v3, text, kind) {
    if (!this.cb.onFloat) return
    this.cb.onFloat({ ...this.worldToScreen(v3), text, kind, id: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}` })
  }

  _updateWind(dt) {
    this.wind.phase += dt
    let strength = 0
    let dir = 1
    if (this.isMaster) {
      const base = this.level.windBase || 2
      const gust = 0.5 + 0.5 * Math.sin(this.wind.phase * 0.62 + this.level.id * 1.3)
      dir = Math.sin(this.wind.phase * 0.23 + this.level.id * 1.7) >= -0.15 ? 1 : -1
      strength = THREE.MathUtils.clamp(base * (0.35 + 1.2 * gust), 0.3, base * 1.4)
    }
    this.wind.strength = strength
    this.wind.dir = dir
    this.windEmitT -= dt
    if (this.windEmitT <= 0) {
      this.windEmitT = 0.25
      this.cb.onWind?.({ strength, dir })
    }
  }

  // ═══════════════ ГЛАВНЫЙ ЦИКЛ ═══════════════
  _animate() {
    if (this._disposed) return
    this._raf = requestAnimationFrame(() => this._animate())
    const rawDt = Math.min(this.clock.getDelta(), 0.05)
    // slow-mo
    const targetScale = this.slowmoT > 0 ? 0.27 : 1
    this.slowmoT = Math.max(0, this.slowmoT - rawDt)
    this.timeScale += (targetScale - this.timeScale) * Math.min(1, rawDt * 6)
    const dt = rawDt * this.timeScale
    this.time += dt

    // физика
    this.world.step(FIXED_DT, dt, 3)

    // синхронизация мешей блоков
    for (const b of [...this.blocks]) {
      if (b.dead) continue
      b.mesh.position.copy(b.body.position)
      b.mesh.quaternion.copy(b.body.quaternion)
      if (b.popT && b.popT > 0) {
        b.popT -= rawDt
        b.mesh.scale.setScalar(1 + 0.16 * Math.max(0, b.popT / 0.22))
      } else if (b.mesh.scale.x !== 1) b.mesh.scale.setScalar(1)
      // упал в воду?
      if (b.body.position.y < 0.25) { this._splash(b.body.position); this.destroyBlock(b, { silent: true }) }
    }
    // TNT синхрон + вода
    for (const t of [...this.tntBodies]) {
      if (t.dead) continue
      t.mesh.position.copy(t.body.position)
      t.mesh.quaternion.copy(t.body.quaternion)
      if (t.body.position.y < 0.2) { this._splash(t.body.position); this.detonateTNT(t, -1) } // -1 = просто удалить без взрыва
    }
    // роботы синхрон + антенны
    for (const r of this.robots) {
      if (!r.alive) continue
      r.group.position.copy(r.body.position)
      r.group.quaternion.copy(r.body.quaternion)
      const tip = r.group.userData.tipMat
      if (tip) tip.emissiveIntensity = 1.3 + Math.sin(this.time * 3.4 + r.phase) * 0.9
      if (r.body.position.y < 0.32) { this._splash(r.body.position); this.popRobot(r, 'splash') }
    }
    // ветряные мельницы (кинематика вращается сама)
    for (const w of this.windmills) {
      w.group.quaternion.copy(w.body.quaternion)
      w.gem.rotation.y += rawDt * 2.4
      w.gem.rotation.x += rawDt * 1.3
    }
    // батутные искры
    for (const b of this.bumpers) {
      const s = 1 + 0.3 * Math.sin(this.time * 3.1 + b.phase)
      b.spark.scale.set(b.mesh.geometry.parameters.radius * 1.6 * s, b.mesh.geometry.parameters.radius * 1.6 * s, 1)
    }

    // снаряды: синхрон, след, покой
    this.trailT -= rawDt
    const dropTrail = this.trailT <= 0
    if (dropTrail) this.trailT = 0.03
    for (const p of [...this.projectiles]) {
      p.mesh.position.copy(p.body.position)
      if (p.spec.id === 'gravity' && p.mesh.userData.rings) {
        p.mesh.userData.rings[0].rotation.y += rawDt * 6
        p.mesh.userData.rings[1].rotation.z += rawDt * 4.4
      }
      const speed = Math.hypot(p.body.velocity.x, p.body.velocity.y, p.body.velocity.z)
      if (dropTrail) this._spawnTrail(p)
      // ветер (только мастер)
      if (this.isMaster) {
        p.body.velocity.x += this.wind.strength * this.wind.dir * 0.85 * dt
      }
      if (p.body.position.y < 0.22) { this._splash(p.body.position); this._removeProjectile(p) }
      else if (Math.abs(p.body.position.x) > 95 || Math.abs(p.body.position.z) > 95 || p.body.position.y > 130) this._removeProjectile(p)
      else if (speed < 0.55) {
        this.projectileRestT += rawDt
        if (this.projectileRestT > 1.15) this._removeProjectile(p)
      } else this.projectileRestT = 0
    }
    // таймаут полёта
    if (this.phase === 'flight') {
      this.projectileTimer += rawDt
      if (this.projectileTimer > 17) for (const p of [...this.projectiles]) this._removeProjectile(p)
    }

    // цепочные взрывы
    for (const ex of [...this.pendingExplosions]) {
      ex.t -= rawDt
      if (ex.t <= 0) {
        if (ex.t > -99) this.explode(ex.pos, ex.radius, { dmgStone: ex.dmgStone, knock: ex.knock, shake: 0.7 })
        this.pendingExplosions.splice(this.pendingExplosions.indexOf(ex), 1)
      }
    }

    // грави-зоны
    this._updateGravityZones(dt)

    // осколки
    for (const d of [...this.debris]) {
      d.t += rawDt
      d.vel.y -= 30 * rawDt
      d.mesh.position.addScaledVector(d.vel, rawDt)
      d.mesh.rotation.x += d.spin.x * rawDt
      d.mesh.rotation.y += d.spin.y * rawDt
      d.mesh.rotation.z += d.spin.z * rawDt
      if (d.t > d.life * 0.55) d.mesh.material.opacity = Math.max(0, 1 - (d.t - d.life * 0.55) / (d.life * 0.45))
      if (d.t > d.life) { this.scene.remove(d.mesh); this.debris.splice(this.debris.indexOf(d), 1) }
    }

    // конфетти
    for (const c of [...this.confetti]) {
      c.t += rawDt
      c.vel.y -= 6.5 * rawDt
      c.mesh.position.addScaledVector(c.vel, rawDt)
      c.mesh.position.x += Math.sin(c.t * 7 + c.swayPhase) * 1.1 * rawDt
      c.mesh.rotation.x += c.spin.x * rawDt
      c.mesh.rotation.y += c.spin.y * rawDt
      c.mesh.rotation.z += c.spin.z * rawDt
      if (c.t > c.life * 0.7) c.mesh.material.opacity = Math.max(0, 1 - (c.t - c.life * 0.7) / (c.life * 0.3))
      if (c.t > c.life) { this.scene.remove(c.mesh); this.confetti.splice(this.confetti.indexOf(c), 1) }
    }

    // звёздные медали
    for (const s of [...this.starSprites]) {
      s.t += rawDt
      s.vel.y -= 13 * rawDt
      s.sprite.position.addScaledVector(s.vel, rawDt)
      s.sprite.material.rotation += 5.5 * rawDt
      if (s.t > s.life * 0.6) s.sprite.material.opacity = Math.max(0, 1 - (s.t - s.life * 0.6) / (s.life * 0.4))
      if (s.t > s.life) { this.scene.remove(s.sprite); this.starSprites.splice(this.starSprites.indexOf(s), 1) }
    }

    // спрайты (огонь/дым/искры/кольца/свет)
    for (const fx of [...this.sprites]) {
      fx.t += rawDt
      const k = Math.min(1, fx.t / fx.life)
      if (fx.isRing && fx.ring) {
        const s = fx.s0 + (fx.s1 - fx.s0) * k
        fx.ring.scale.set(s, s, s)
        fx.ring.material.opacity = Math.max(0, (1 - k) * 0.95)
      } else if (fx.isLight && fx.light) {
        fx.light.intensity = fx.s0 + (fx.s1 - fx.s0) * k
      } else if (fx.sprite) {
        const s = fx.s0 + (fx.s1 - fx.s0) * k
        fx.sprite.scale.set(s, s, 1)
        fx.sprite.material.opacity = Math.max(0, Math.pow(1 - k, fx.fadePow))
        if (fx.vel) {
          fx.vel.y -= (fx.gravity ?? 0) * rawDt
          fx.sprite.position.addScaledVector(fx.vel, rawDt)
        } else {
          fx.sprite.position.y += fx.vy * rawDt
        }
      }
      if (k >= 1) {
        if (fx.sprite) this.scene.remove(fx.sprite)
        if (fx.ring) this.scene.remove(fx.ring)
        if (fx.light) this.scene.remove(fx.light)
        this.sprites.splice(this.sprites.indexOf(fx), 1)
      }
    }

    // разрешение хода после полёта
    if (this.phase === 'resolving') {
      this.resolveT -= rawDt
      if (this.resolveT <= 0) {
        if (this.robotsLeft() === 0) { /* победа уже идёт */ }
        else if (this.shotsLeft <= 0 && this.maxShots !== Infinity) this.lose()
        else { this.phase = 'aim'; this.cb.onPhase?.('aim'); this.updateTrajectory() }
      }
    }

    // победа: таймер и выплата награды
    if (this.phase === 'won') {
      this.winT += rawDt
      if (this.winT > 2.35 && !this.winSent) {
        this.winSent = true
        const stars = this._computeStars()
        const bonusGold = (stars === 3 ? 150 : stars === 2 ? 100 : 60) + (this.maxShots !== Infinity ? this.shotsLeft * 25 : 0)
        this.goldEarned += bonusGold
        this.cb.onGold?.(this.goldEarned)
        this.cb.onWin?.({ stars, bonusGold, goldEarned: this.goldEarned, medals: this.medals, shotsUsed: this.shotsFired, par: this.level.par })
      }
    }
    // поражение: таймер
    if (this.phase === 'lost') {
      this.loseT -= rawDt
      if (this.loseT <= 0 && !this.loseSent) {
        this.loseSent = true
        this.cb.onLose?.({ medals: this.medals, shotsUsed: this.shotsFired })
      }
    }

    // отдача и вспышка выстрела
    if (this.recoil > 0) { this.recoil = Math.max(0, this.recoil - rawDt * 2.3); this._updateBarrel() }
    if (this.muzzleFlashT > 0) {
      this.muzzleFlashT -= rawDt
      const k = Math.max(0, this.muzzleFlashT / 0.18)
      const s = 0.7 + (1 - k) * 3.1
      this.muzzleFlash.scale.set(s, s, 1)
      this.muzzleFlash.material.opacity = k
      this.muzzleFlash.position.copy(this.muzzleWorld())
    } else {
      this.muzzleFlash.material.opacity = 0
    }

    // ветер
    this._updateWind(rawDt)

    // живая вода / брызги / декор
    if (this.waterMat?.map) { this.waterMat.map.offset.x += rawDt * 0.012; this.waterMat.map.offset.y += rawDt * 0.007 }
    if (this.foamRings) for (const r of this.foamRings) {
      const s = 1 + 0.045 * Math.sin(this.time * 1.7 + r.position.x)
      r.scale.set(s, s, 1)
    }
    if (this.snowfall) {
      const attr = this.snowfall.pts.geometry.attributes.position
      const arr = attr.array
      for (let i = 0; i < this.snowfall.N; i++) {
        arr[i * 3 + 1] -= this.snowfall.speed[i] * dt
        arr[i * 3] += Math.sin(this.time * 1.8 + i) * 0.0035
        if (arr[i * 3 + 1] < 0.4) arr[i * 3 + 1] = 24 + Math.random() * 3
      }
      attr.needsUpdate = true
    }
    if (this.embers) {
      const attr = this.embers.pts.geometry.attributes.position
      const arr = attr.array
      for (let i = 0; i < this.embers.N; i++) {
        arr[i * 3 + 1] += this.embers.speed[i] * dt
        arr[i * 3] += Math.sin(this.time * 2.1 + i * 1.7) * 0.006
        if (arr[i * 3 + 1] > 22) { arr[i * 3 + 1] = 1 + Math.random() * 2; arr[i * 3] = (Math.random() - 0.5) * 46 + 6 }
      }
      attr.needsUpdate = true
    }
    if (this.skyBobs) for (const b of this.skyBobs) b.g.position.y = b.baseY + Math.sin(this.time * b.speed + b.phase) * 0.55
    if (this.skyClouds) for (const c of this.skyClouds) {
      c.s.position.x += c.speed * rawDt
      if (c.s.position.x > 70) c.s.position.x = -70
    }
    if (this.volcanoSmoke) {
      this.volcanoSmoke.t += rawDt
      if (this.volcanoSmoke.t > 0.22) {
        this.volcanoSmoke.t = 0
        const mat = new THREE.SpriteMaterial({ map: smokeTexture(), transparent: true, opacity: 0.7, depthWrite: false })
        const s = new THREE.Sprite(mat)
        const sc = 2 + Math.random() * 1.6
        s.scale.set(sc, sc, 1)
        s.position.set(this.volcanoSmoke.x + (Math.random() - 0.5) * 2, this.volcanoSmoke.y, this.volcanoSmoke.z + (Math.random() - 0.5) * 2)
        this.scene.add(s)
        this.sprites.push({ sprite: s, t: 0, life: 2.6, s0: sc, s1: sc * 3.4, vy: 2.1, fadePow: 1.15 })
      }
    }

    // пульсация точек траектории
    if (this.phase === 'aim' && this.trajDots) {
      for (let i = 0; i < this.trajDots.length; i++) {
        const dot = this.trajDots[i]
        if (dot.visible) dot.scale.setScalar(1 + 0.4 * Math.sin(this.time * 5 + i * 0.55))
      }
    }

    // камера
    this._updateCamera(rawDt)

    this.renderer.render(this.scene, this.camera)
  }

  _spawnTrail(p) {
    const pos = p.mesh.position.clone()
    let color = 0xcfd6e4, size = 0.34, life = 0.5
    if (p.spec.id === 'meteor') { color = 0xffa030; size = 0.75; life = 0.62 }
    else if (p.spec.id === 'bur') { color = 0xffd23e; size = 0.4; life = 0.4 }
    else if (p.spec.id === 'gravity') { color = 0xa78bfa; size = 0.42; life = 0.5 }
    else if (p.spec.id === 'triple' || p.spec.id === 'tripleShell') { color = 0x7cc4ff; size = 0.3; life = 0.42 }
    const mat = new THREE.SpriteMaterial({ map: sparkTexture(), color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.9 })
    const s = new THREE.Sprite(mat)
    s.scale.set(size, size, 1)
    s.position.copy(pos).add(new THREE.Vector3((Math.random() - 0.5) * 0.2, (Math.random() - 0.5) * 0.2, (Math.random() - 0.5) * 0.2))
    this.scene.add(s)
    this.sprites.push({ sprite: s, t: 0, life, s0: size, s1: size * 0.2, vy: 0.4, fadePow: 1.5 })
  }

  // ═══════════════ УБОРКА ═══════════════
  dispose() {
    this._disposed = true
    if (this._raf) cancelAnimationFrame(this._raf)
    if (this._ro) this._ro.disconnect()
    window.removeEventListener('resize', this._resize)
    if (this.canvas) {
      this.canvas.removeEventListener('pointerdown', this._onPointerDown)
      this.canvas.removeEventListener('pointermove', this._onPointerMove)
      this.canvas.removeEventListener('pointerup', this._onPointerUp)
      this.canvas.removeEventListener('pointercancel', this._onPointerUp)
      this.canvas.removeEventListener('contextmenu', this._onContextMenu)
    }
    this.scene?.traverse((obj) => {
      if (obj.geometry) obj.geometry.dispose?.()
      const mats = Array.isArray(obj.material) ? obj.material : obj.material ? [obj.material] : []
      for (const m of mats) {
        if (m.map) m.map.dispose?.()
        if (m.emissiveMap) m.emissiveMap.dispose?.()
        m.dispose?.()
      }
    })
    this.renderer?.dispose()
    if (this.world) this.world.bodies.length = 0
  }
}
