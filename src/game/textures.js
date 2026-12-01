// Процедурные canvas-текстуры — никаких внешних файлов, всё рисуем в коде.
import * as THREE from 'three'

/** @returns {[HTMLCanvasElement, CanvasRenderingContext2D]} */
function makeCanvas(w, h) {
  const c = document.createElement('canvas')
  c.width = w; c.height = h
  // @ts-ignore getContext('2d') всегда возвращает контекст в браузере
  return [c, c.getContext('2d')]
}

function toTexture(c, repeat = [1, 1]) {
  const tex = new THREE.CanvasTexture(c)
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping
  tex.repeat.set(repeat[0], repeat[1])
  tex.anisotropy = 4
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

export function woodTexture() {
  const [c, ctx] = makeCanvas(256, 256)
  const g = ctx.createLinearGradient(0, 0, 256, 0)
  g.addColorStop(0, '#a0632c'); g.addColorStop(0.5, '#c08040'); g.addColorStop(1, '#8a5424')
  ctx.fillStyle = g; ctx.fillRect(0, 0, 256, 256)
  // доски
  ctx.strokeStyle = 'rgba(60,32,8,0.85)'; ctx.lineWidth = 5
  for (let y = 32; y < 256; y += 42) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(256, y); ctx.stroke() }
  // волокна
  for (let i = 0; i < 46; i++) {
    ctx.strokeStyle = `rgba(${60 + Math.random() * 40},${30 + Math.random() * 25},10,${0.25 + Math.random() * 0.3})`
    ctx.lineWidth = 1 + Math.random() * 2
    const y = Math.random() * 256
    ctx.beginPath(); ctx.moveTo(0, y)
    for (let x = 0; x <= 256; x += 16) ctx.lineTo(x, y + Math.sin(x * 0.05 + i) * 4)
    ctx.stroke()
  }
  // сучки
  for (let i = 0; i < 5; i++) {
    const x = Math.random() * 256, y = Math.random() * 256
    ctx.fillStyle = 'rgba(70,38,12,0.8)'
    ctx.beginPath(); ctx.ellipse(x, y, 6 + Math.random() * 5, 4 + Math.random() * 3, 0, 0, Math.PI * 2); ctx.fill()
  }
  return toTexture(c)
}

export function stoneTexture(base = '#8d9199', dark = '#5d6168', light = '#b9bec7') {
  const [c, ctx] = makeCanvas(256, 256)
  ctx.fillStyle = base; ctx.fillRect(0, 0, 256, 256)
  // кирпичная кладка
  const rows = 5
  const rh = 256 / rows
  ctx.lineWidth = 6
  for (let r = 0; r < rows; r++) {
    const offset = r % 2 ? 64 : 0
    for (let x = -64; x < 320; x += 128) {
      const x0 = x + offset
      ctx.fillStyle = `rgb(${128 + Math.random() * 35},${132 + Math.random() * 35},${140 + Math.random() * 35})`
      ctx.fillRect(x0 + 2, r * rh + 2, 124, rh - 4)
      ctx.strokeStyle = dark
      ctx.strokeRect(x0 + 2, r * rh + 2, 124, rh - 4)
      // блик сверху каждого кирпича
      ctx.fillStyle = light
      ctx.globalAlpha = 0.35
      ctx.fillRect(x0 + 6, r * rh + 6, 116, 5)
      ctx.globalAlpha = 1
    }
  }
  // крап
  for (let i = 0; i < 350; i++) {
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(0,0,0,0.18)' : 'rgba(255,255,255,0.13)'
    ctx.fillRect(Math.random() * 256, Math.random() * 256, 2.5, 2.5)
  }
  return toTexture(c)
}

export function obsidianTexture() {
  const [c, ctx] = makeCanvas(256, 256)
  ctx.fillStyle = '#191423'; ctx.fillRect(0, 0, 256, 256)
  for (let i = 0; i < 26; i++) {
    ctx.fillStyle = `rgba(${90 + Math.random() * 60}, ${60 + Math.random() * 40}, ${150 + Math.random() * 80}, ${0.25 + Math.random() * 0.4})`
    ctx.beginPath()
    const x = Math.random() * 256, y = Math.random() * 256
    ctx.moveTo(x, y)
    ctx.lineTo(x + (Math.random() - 0.5) * 90, y + (Math.random() - 0.5) * 90)
    ctx.lineTo(x + (Math.random() - 0.5) * 90, y + (Math.random() - 0.5) * 90)
    ctx.closePath(); ctx.fill()
  }
  ctx.strokeStyle = 'rgba(150,110,255,0.35)'
  for (let i = 0; i < 12; i++) {
    ctx.beginPath(); ctx.moveTo(Math.random() * 256, Math.random() * 256)
    ctx.lineTo(Math.random() * 256, Math.random() * 256); ctx.stroke()
  }
  return toTexture(c)
}

export function tntTexture() {
  const [c, ctx] = makeCanvas(256, 256)
  const g = ctx.createLinearGradient(0, 0, 0, 256)
  g.addColorStop(0, '#e03434'); g.addColorStop(0.5, '#c01f1f'); g.addColorStop(1, '#8f1414')
  ctx.fillStyle = g; ctx.fillRect(0, 0, 256, 256)
  ctx.fillStyle = '#fdf0d0'
  ctx.fillRect(0, 44, 256, 20); ctx.fillRect(0, 192, 256, 20)
  ctx.fillStyle = '#fdf0d0'
  ctx.font = '900 96px "Russo One", Arial, sans-serif'
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
  ctx.fillText('TNT', 128, 128)
  ctx.font = '900 34px Arial'
  ctx.fillText('★ ★ ★', 128, 224)
  return toTexture(c)
}

export function goldTexture() {
  const [c, ctx] = makeCanvas(256, 256)
  const g = ctx.createLinearGradient(0, 0, 256, 256)
  g.addColorStop(0, '#fff6b0'); g.addColorStop(0.35, '#ffd32e'); g.addColorStop(0.6, '#e0a818'); g.addColorStop(0.85, '#ffe97a'); g.addColorStop(1, '#c8860a')
  ctx.fillStyle = g; ctx.fillRect(0, 0, 256, 256)
  ctx.strokeStyle = 'rgba(120,70,0,0.6)'; ctx.lineWidth = 6
  // заклёпки по углам
  const corners = [[34, 34], [222, 34], [34, 222], [222, 222]]
  for (const [x, y] of corners) {
    ctx.beginPath(); ctx.arc(x, y, 14, 0, Math.PI * 2)
    ctx.fillStyle = '#b87b0e'; ctx.fill()
    ctx.fillStyle = 'rgba(255,255,255,0.65)'
    ctx.beginPath(); ctx.arc(x - 4, y - 4, 5, 0, Math.PI * 2); ctx.fill()
  }
  ctx.strokeStyle = 'rgba(120,70,0,0.45)'
  ctx.strokeRect(12, 12, 232, 232)
  return toTexture(c)
}

export function sandTexture() {
  const [c, ctx] = makeCanvas(256, 256)
  ctx.fillStyle = '#e8d08a'; ctx.fillRect(0, 0, 256, 256)
  for (let i = 0; i < 900; i++) {
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(160,120,60,0.35)' : 'rgba(255,245,200,0.5)'
    ctx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2)
  }
  return toTexture(c, [4, 4])
}

export function grassTexture() {
  const [c, ctx] = makeCanvas(256, 256)
  ctx.fillStyle = '#4fae4e'; ctx.fillRect(0, 0, 256, 256)
  for (let i = 0; i < 500; i++) {
    ctx.fillStyle = `rgba(${20 + Math.random() * 60}, ${120 + Math.random() * 80}, ${40 + Math.random() * 30}, 0.6)`
    const x = Math.random() * 256, y = Math.random() * 256
    ctx.beginPath(); ctx.ellipse(x, y, 3, 9, Math.random() * 0.6 - 0.3, 0, Math.PI * 2); ctx.fill()
  }
  return toTexture(c, [3, 3])
}

export function snowTexture() {
  const [c, ctx] = makeCanvas(256, 256)
  ctx.fillStyle = '#eef7ff'; ctx.fillRect(0, 0, 256, 256)
  for (let i = 0; i < 400; i++) {
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(160,200,240,0.4)' : 'rgba(255,255,255,0.9)'
    ctx.fillRect(Math.random() * 256, Math.random() * 256, 3, 3)
  }
  return toTexture(c, [3, 3])
}

export function rockTexture() {
  const [c, ctx] = makeCanvas(256, 256)
  ctx.fillStyle = '#3a3230'; ctx.fillRect(0, 0, 256, 256)
  for (let i = 0; i < 40; i++) {
    ctx.fillStyle = `rgba(${40 + Math.random() * 60}, ${32 + Math.random() * 45}, ${28 + Math.random() * 40}, 0.8)`
    ctx.beginPath()
    ctx.moveTo(Math.random() * 256, Math.random() * 256)
    ctx.lineTo(Math.random() * 256, Math.random() * 256)
    ctx.lineTo(Math.random() * 256, Math.random() * 256)
    ctx.closePath(); ctx.fill()
  }
  // лавовые прожилки
  ctx.strokeStyle = 'rgba(255,120,20,0.75)'; ctx.lineWidth = 3
  ctx.shadowColor = '#ff7b1c'; ctx.shadowBlur = 10
  for (let i = 0; i < 5; i++) {
    ctx.beginPath(); ctx.moveTo(Math.random() * 256, Math.random() * 256)
    for (let s = 0; s < 4; s++) ctx.lineTo(Math.random() * 256, Math.random() * 256)
    ctx.stroke()
  }
  ctx.shadowBlur = 0
  return toTexture(c)
}

export function robotFaceTexture(color = '#e64545') {
  const [c, ctx] = makeCanvas(256, 256)
  // голова робота: цветная пластина + глаза + улыбка
  const g = ctx.createLinearGradient(0, 0, 0, 256)
  g.addColorStop(0, color); g.addColorStop(1, 'rgba(0,0,0,0.45)')
  ctx.fillStyle = g; ctx.fillRect(0, 0, 256, 256)
  ctx.fillStyle = '#fff'
  ctx.beginPath(); ctx.arc(84, 108, 30, 0, Math.PI * 2); ctx.arc(172, 108, 30, 0, Math.PI * 2); ctx.fill()
  ctx.fillStyle = '#1e293b'
  ctx.beginPath(); ctx.arc(88, 112, 13, 0, Math.PI * 2); ctx.arc(168, 112, 13, 0, Math.PI * 2); ctx.fill()
  ctx.fillStyle = '#fff'
  ctx.beginPath(); ctx.arc(92, 107, 4.5, 0, Math.PI * 2); ctx.arc(172, 107, 4.5, 0, Math.PI * 2); ctx.fill()
  // улыбка
  ctx.strokeStyle = '#1e293b'; ctx.lineWidth = 9; ctx.lineCap = 'round'
  ctx.beginPath(); ctx.arc(128, 168, 44, 0.25, Math.PI - 0.25); ctx.stroke()
  return toTexture(c)
}

export function starTexture() {
  const [c, ctx] = makeCanvas(128, 128)
  ctx.translate(64, 64)
  ctx.shadowColor = '#ffd700'; ctx.shadowBlur = 22
  ctx.fillStyle = '#ffd94d'
  ctx.strokeStyle = '#b8860b'; ctx.lineWidth = 5; ctx.lineJoin = 'round'
  ctx.beginPath()
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? 52 : 23
    const a = (Math.PI / 5) * i - Math.PI / 2
    ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r)
  }
  ctx.closePath(); ctx.fill(); ctx.stroke()
  ctx.shadowBlur = 0
  ctx.fillStyle = 'rgba(255,255,255,0.85)'
  ctx.beginPath(); ctx.ellipse(-12, -14, 13, 8, -0.5, 0, Math.PI * 2); ctx.fill()
  return toTexture(c)
}

export function fireballTexture() {
  const [c, ctx] = makeCanvas(128, 128)
  const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 64)
  g.addColorStop(0, 'rgba(255,255,230,1)')
  g.addColorStop(0.25, 'rgba(255,214,90,0.95)')
  g.addColorStop(0.55, 'rgba(255,120,20,0.8)')
  g.addColorStop(0.85, 'rgba(220,50,10,0.25)')
  g.addColorStop(1, 'rgba(180,30,0,0)')
  ctx.fillStyle = g; ctx.fillRect(0, 0, 128, 128)
  return toTexture(c)
}

export function cloudTexture() {
  const [c, ctx] = makeCanvas(256, 128)
  ctx.clearRect(0, 0, 256, 128)
  const blob = (x, y, r) => {
    const g = ctx.createRadialGradient(x, y, 1, x, y, r)
    g.addColorStop(0, 'rgba(255,255,255,0.95)')
    g.addColorStop(0.7, 'rgba(255,255,255,0.75)')
    g.addColorStop(1, 'rgba(255,255,255,0)')
    ctx.fillStyle = g
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill()
  }
  blob(70, 80, 42); blob(120, 60, 52); blob(176, 78, 46); blob(120, 92, 55); blob(220, 95, 30)
  return toTexture(c)
}

export function smokeTexture() {
  const [c, ctx] = makeCanvas(128, 128)
  const g = ctx.createRadialGradient(64, 64, 2, 64, 64, 64)
  g.addColorStop(0, 'rgba(90,90,100,0.85)')
  g.addColorStop(0.6, 'rgba(70,70,80,0.45)')
  g.addColorStop(1, 'rgba(60,60,70,0)')
  ctx.fillStyle = g; ctx.fillRect(0, 0, 128, 128)
  return toTexture(c)
}

export function sparkTexture() {
  const [c, ctx] = makeCanvas(64, 64)
  const g = ctx.createRadialGradient(32, 32, 1, 32, 32, 32)
  g.addColorStop(0, 'rgba(255,255,255,1)')
  g.addColorStop(0.4, 'rgba(255,240,150,0.9)')
  g.addColorStop(1, 'rgba(255,200,60,0)')
  ctx.fillStyle = g; ctx.fillRect(0, 0, 64, 64)
  return toTexture(c)
}

export function waterTexture() {
  const [c, ctx] = makeCanvas(256, 256)
  ctx.fillStyle = '#1b9ed6'; ctx.fillRect(0, 0, 256, 256)
  for (let i = 0; i < 60; i++) {
    ctx.strokeStyle = `rgba(255,255,255,${0.08 + Math.random() * 0.22})`
    ctx.lineWidth = 1 + Math.random() * 3
    const y = Math.random() * 256
    ctx.beginPath()
    ctx.moveTo(0, y)
    for (let x = 0; x <= 256; x += 32) ctx.lineTo(x, y + Math.sin(x * 0.09 + i) * 5)
    ctx.stroke()
  }
  return toTexture(c, [8, 8])
}
