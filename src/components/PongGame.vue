<script setup lang="ts">
import { computed, ref, onMounted, onUnmounted, reactive } from 'vue'
import AppButton from './ui/AppButton.vue'
import Avatar from './ui/Avatar.vue'
import { gsap } from '@/lib/motion'
import { inkOn, personColor } from '@/lib/palette'
import { shuffle } from '@/lib/random'
import { useTimeouts } from '@/lib/useTimeouts'

const props = defineProps<{
  participants: string[]
}>()

const emit = defineEmits<{
  'winner-selected': [winner: string]
}>()

// ── Constants ──────────────────────────────────────────────────────────────
const CW = 1300
const CH = 800
const BR = 12
const PW = 160
const PH = 14
const PY = CH - 50
const BLK_Y = 50
const BLK_H = 38
const BLK_GAP = 6
const COLS = 7
const BLOCKS_PER_PERSON = 7
const REVEAL_MS = 1800
const BASE_SPEED = 6
const MAX_SPEED = 16
const TRAIL = 14

// ── State ──────────────────────────────────────────────────────────────────
const canvas = ref<HTMLCanvasElement | null>(null)
const scoreRows = ref<Record<string, HTMLElement>>({})
const allNames = props.participants
const later = useTimeouts()

const scores = reactive<Record<string, number>>(Object.fromEntries(allNames.map((n) => [n, 0])))
const winTarget = ref(5)
const activeNames = ref<string[]>([...allNames])
const phase = ref<'idle' | 'playing' | 'paused' | 'done'>('idle')
const overlayMsg = ref('')
const winner = ref('')

const ranking = computed(() => [...allNames].sort((a, b) => (scores[b] ?? 0) - (scores[a] ?? 0)))

// ── Mutable game objects ───────────────────────────────────────────────────
let raf = 0
let lastTs = 0
let dpr = 1
let shake = 0
let paddleHitAt = -1e9
const ball = { x: CW / 2, y: CH / 2, vx: 0, vy: 0 }
const paddle = { x: CW / 2 - PW / 2 }
const trail: { x: number; y: number }[] = []

interface Block {
  x: number; y: number; w: number; h: number
  pIdx: number
  hidden: boolean
  hitAt: number
  revealEnd: number
  destroyed: boolean
}
interface Particle {
  x: number; y: number; vx: number; vy: number
  life: number; size: number; color: string; spin: number; angle: number
}
interface FloatText {
  x: number; y: number; born: number; text: string; color: string
}
let blocks: Block[] = []
let particles: Particle[] = []
let floats: FloatText[] = []

// ── Setup ──────────────────────────────────────────────────────────────────
const buildBlocks = () => {
  const n = activeNames.value.length
  const bw = (CW - BLK_GAP * (COLS + 1)) / COLS

  // Each participant gets BLOCKS_PER_PERSON blocks, in random positions
  const assignments = shuffle(
    Array.from({ length: n * BLOCKS_PER_PERSON }, (_, i) => Math.floor(i / BLOCKS_PER_PERSON)),
  )

  blocks = []
  for (let row = 0; row < n; row++) {
    for (let col = 0; col < COLS; col++) {
      blocks.push({
        x: BLK_GAP + col * (bw + BLK_GAP),
        y: BLK_Y + row * (BLK_H + BLK_GAP),
        w: bw,
        h: BLK_H,
        pIdx: assignments[row * COLS + col] ?? 0,
        hidden: true,
        hitAt: 0,
        revealEnd: 0,
        destroyed: false,
      })
    }
  }
}

const launch = () => {
  ball.x = CW / 2
  ball.y = PY - 150
  const speed = BASE_SPEED + (winTarget.value === 3 ? 0.8 : 0)
  const spread = (Math.random() * 40 - 20) * (Math.PI / 180)
  const side = Math.random() > 0.5 ? 1 : -1
  ball.vx = Math.sin(spread) * speed + side * speed * 0.15
  ball.vy = -Math.cos(spread) * speed
  trail.length = 0
}

const startRound = (names: string[], target: number) => {
  activeNames.value = names
  winTarget.value = target
  allNames.forEach((n) => (scores[n] = 0))
  buildBlocks()
  paddle.x = CW / 2 - PW / 2
  launch()
  overlayMsg.value = ''
  phase.value = 'playing'
}

// ── Input ──────────────────────────────────────────────────────────────────
const movePaddleTo = (clientX: number) => {
  if (phase.value !== 'playing' || !canvas.value) return
  const rect = canvas.value.getBoundingClientRect()
  const mx = (clientX - rect.left) * (CW / rect.width)
  paddle.x = Math.max(0, Math.min(CW - PW, mx - PW / 2))
}

const onMouseMove = (e: MouseEvent) => movePaddleTo(e.clientX)

const onTouchMove = (e: TouchEvent) => {
  if (phase.value !== 'playing') return
  e.preventDefault()
  const touch = e.touches[0]
  if (touch) movePaddleTo(touch.clientX)
}

// ── Effects ────────────────────────────────────────────────────────────────
const burst = (x: number, y: number, color: string, count: number, power: number) => {
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2
    const speed = (0.4 + Math.random()) * power
    particles.push({
      x, y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - power * 0.3,
      life: 1,
      size: 3 + Math.random() * 5,
      color,
      spin: (Math.random() - 0.5) * 0.4,
      angle: Math.random() * Math.PI,
    })
  }
}

const bumpScore = (name: string) => {
  const num = scoreRows.value[name]?.querySelector('.score-num')
  if (num) gsap.fromTo(num, { scale: 1.7, color: '#ffce74' }, { scale: 1, color: '#f3f6fa', duration: 0.6, ease: 'elastic.out(1, 0.45)' })
}

// ── Block collision ────────────────────────────────────────────────────────
const hitBlocks = (now: number) => {
  for (const b of blocks) {
    if (b.destroyed || !b.hidden) continue
    if (
      ball.x + BR > b.x && ball.x - BR < b.x + b.w &&
      ball.y + BR > b.y && ball.y - BR < b.y + b.h
    ) {
      const ol = ball.x + BR - b.x
      const or_ = b.x + b.w - (ball.x - BR)
      const ot = ball.y + BR - b.y
      const ob = b.y + b.h - (ball.y - BR)
      const min = Math.min(ol, or_, ot, ob)
      if (min === ot || min === ob) ball.vy = -ball.vy
      else ball.vx = -ball.vx

      // Reveal duration shrinks as speed increases so fast balls don't linger
      const hitSpeed = Math.sqrt(ball.vx ** 2 + ball.vy ** 2)
      const revealDuration = Math.max(300, REVEAL_MS / (hitSpeed / BASE_SPEED))
      b.hidden = false
      b.hitAt = now
      b.revealEnd = now + revealDuration

      const name = activeNames.value[b.pIdx]
      if (!name) return
      const color = personColor(name)
      scores[name] = (scores[name] ?? 0) + 1
      burst(b.x + b.w / 2, b.y + b.h / 2, color, 18, 7)
      floats.push({ x: b.x + b.w / 2, y: b.y + b.h, born: now, text: `+1 ${name}`, color })
      shake = Math.min(shake + 7, 16)
      bumpScore(name)

      if ((scores[name] ?? 0) >= winTarget.value) endGame(name)
      return
    }
  }
}

// ── End conditions ─────────────────────────────────────────────────────────
const endGame = (name: string) => {
  phase.value = 'done'
  winner.value = name
  shake = 22
  burst(ball.x, ball.y, '#ffce74', 60, 12)
  later(() => emit('winner-selected', name), 2200)
}

const onBallLost = () => {
  phase.value = 'paused'
  shake = 14
  burst(ball.x, CH - 4, '#ff6363', 30, 9)

  const maxSc = Math.max(...activeNames.value.map((n) => scores[n] ?? 0))
  const tied = activeNames.value.filter((n) => (scores[n] ?? 0) === maxSc)

  if (tied.length === 1) {
    const sole = tied[0]
    if (sole) endGame(sole)
    return
  }

  const nextTarget = winTarget.value === 5 ? 3 : winTarget.value
  overlayMsg.value = `Tiebreaker! ${tied.join(' vs ')}, first to ${nextTarget}`
  later(() => startRound(tied, nextTarget), 3000)
}

// ── Render ─────────────────────────────────────────────────────────────────
const easeOutBack = (t: number) => {
  const c1 = 2.2
  return 1 + (c1 + 1) * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2)
}

const draw = (now: number) => {
  const c = canvas.value?.getContext('2d')
  if (!c) return

  c.setTransform(dpr, 0, 0, dpr, 0, 0)
  c.fillStyle = '#050a14'
  c.fillRect(0, 0, CW, CH)

  // Perspective-ish floor grid
  c.strokeStyle = 'rgba(0, 229, 255, 0.05)'
  c.lineWidth = 1
  for (let x = 0; x <= CW; x += 50) {
    c.beginPath(); c.moveTo(x, 0); c.lineTo(x, CH); c.stroke()
  }
  for (let y = 0; y <= CH; y += 50) {
    c.beginPath(); c.moveTo(0, y); c.lineTo(CW, y); c.stroke()
  }

  const sx = shake ? (Math.random() - 0.5) * shake : 0
  const sy = shake ? (Math.random() - 0.5) * shake : 0
  c.translate(sx, sy)

  // Blocks
  for (const b of blocks) {
    if (b.destroyed) continue
    const revealed = !b.hidden && now < b.revealEnd
    const name = activeNames.value[b.pIdx]
    if (!name) continue
    const color = personColor(name)

    c.save()
    const cx = b.x + b.w / 2
    const cy = b.y + b.h / 2
    c.translate(cx, cy)
    if (revealed) {
      const t = Math.min((now - b.hitAt) / 260, 1)
      const fadeOut = Math.max(0, 1 - (b.revealEnd - now) / 200)
      const s = (0.7 + 0.3 * easeOutBack(t)) * (1 - fadeOut * 0.4)
      c.scale(s, s)
      c.globalAlpha = 1 - fadeOut
      c.shadowColor = color
      c.shadowBlur = 24
      c.fillStyle = color
    } else {
      const grad = c.createLinearGradient(0, -b.h / 2, 0, b.h / 2)
      grad.addColorStop(0, '#1d2a45')
      grad.addColorStop(1, '#141d33')
      c.fillStyle = grad
    }
    c.beginPath()
    c.roundRect(-b.w / 2, -b.h / 2, b.w, b.h, 7)
    c.fill()
    c.shadowBlur = 0
    c.strokeStyle = revealed ? 'rgba(255,255,255,0.45)' : 'rgba(120, 150, 210, 0.18)'
    c.lineWidth = 1.5
    c.stroke()

    c.fillStyle = revealed ? inkOn(color) : 'rgba(140, 165, 220, 0.45)'
    c.font = `800 ${revealed && name.length > 7 ? 14 : 16}px 'Avenir Next', system-ui, sans-serif`
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.fillText(revealed ? name : '?', 0, 1, b.w - 10)
    c.restore()
  }

  // Ball trail
  trail.forEach((p, i) => {
    const t = (i + 1) / trail.length
    c.beginPath()
    c.arc(p.x, p.y, BR * t * 0.9, 0, Math.PI * 2)
    c.fillStyle = `rgba(255, 99, 99, ${t * 0.35})`
    c.fill()
  })

  // Paddle (squashes on hit)
  const squash = Math.max(0, 1 - (now - paddleHitAt) / 180)
  const pw = PW * (1 + squash * 0.12)
  const ph = PH * (1 - squash * 0.35)
  const px = paddle.x - (pw - PW) / 2
  const paddleGrad = c.createLinearGradient(px, 0, px + pw, 0)
  paddleGrad.addColorStop(0, '#3d8bff')
  paddleGrad.addColorStop(1, '#00e5ff')
  c.shadowColor = '#00e5ff'
  c.shadowBlur = 22 + squash * 20
  c.fillStyle = paddleGrad
  c.beginPath()
  c.roundRect(px, PY + (PH - ph), pw, ph, 8)
  c.fill()
  c.shadowBlur = 0

  // Ball
  if (phase.value !== 'idle') {
    const glow = c.createRadialGradient(ball.x, ball.y, 0, ball.x, ball.y, BR * 3)
    glow.addColorStop(0, 'rgba(255, 120, 120, 0.55)')
    glow.addColorStop(1, 'rgba(255, 99, 99, 0)')
    c.fillStyle = glow
    c.beginPath()
    c.arc(ball.x, ball.y, BR * 3, 0, Math.PI * 2)
    c.fill()
    c.beginPath()
    c.arc(ball.x, ball.y, BR, 0, Math.PI * 2)
    c.fillStyle = '#fff4f4'
    c.fill()
  }

  // Particles
  for (const p of particles) {
    c.save()
    c.globalAlpha = Math.max(p.life, 0)
    c.translate(p.x, p.y)
    c.rotate(p.angle)
    c.fillStyle = p.color
    c.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.6)
    c.restore()
  }

  // Floating "+1 Name"
  for (const f of floats) {
    const age = (now - f.born) / 900
    c.globalAlpha = Math.max(0, 1 - age)
    c.fillStyle = f.color
    c.font = `800 22px 'Avenir Next', system-ui, sans-serif`
    c.textAlign = 'center'
    c.fillText(f.text, f.x, f.y + 26 - age * 50)
  }
  c.globalAlpha = 1
}

// ── Game loop ──────────────────────────────────────────────────────────────
const stepBall = (dt: number, now: number) => {
  ball.x += ball.vx * dt
  ball.y += ball.vy * dt

  if (ball.x - BR <= 0) { ball.x = BR; ball.vx = Math.abs(ball.vx) }
  if (ball.x + BR >= CW) { ball.x = CW - BR; ball.vx = -Math.abs(ball.vx) }
  if (ball.y - BR <= 0) { ball.y = BR; ball.vy = Math.abs(ball.vy) }

  if (
    ball.vy > 0 &&
    ball.y + BR >= PY && ball.y + BR <= PY + PH + 4 &&
    ball.x + BR >= paddle.x && ball.x - BR <= paddle.x + PW
  ) {
    const rel = (ball.x - paddle.x) / PW
    const angle = (rel - 0.5) * 2.2
    const spd = Math.sqrt(ball.vx ** 2 + ball.vy ** 2)
    ball.vx = Math.sin(angle) * spd
    ball.vy = -Math.abs(Math.cos(angle) * spd)
    ball.y = PY - BR
    if (Math.abs(ball.vy) < 2.5) ball.vy = -2.5
    paddleHitAt = now
    burst(ball.x, PY, '#00e5ff', 8, 4)
  }

  hitBlocks(now)
}

const physics = (dt: number, now: number) => {
  // Revealed blocks are destroyed once the reveal timer expires
  for (const b of blocks) {
    if (!b.hidden && now >= b.revealEnd) b.destroyed = true
  }

  // Speed scales with blocks destroyed: +1.5 per every 2 blocks
  const destroyedCount = blocks.filter((b) => b.destroyed).length
  const targetSpeed = Math.min(
    MAX_SPEED,
    BASE_SPEED + (winTarget.value === 3 ? 0.8 : 0) + Math.floor(destroyedCount / 2) * 1.5,
  )
  const curSpd = Math.sqrt(ball.vx ** 2 + ball.vy ** 2)
  if (curSpd > 0.01) {
    ball.vx = (ball.vx / curSpd) * targetSpeed
    ball.vy = (ball.vy / curSpd) * targetSpeed
  }

  // Move in steps no longer than the ball's radius so a fast ball can't skip over the paddle or a block.
  const steps = Math.max(1, Math.ceil((targetSpeed * dt) / (BR / 2)))
  for (let i = 0; i < steps && phase.value === 'playing'; i++) {
    stepBall(dt / steps, now)
  }

  trail.push({ x: ball.x, y: ball.y })
  if (trail.length > TRAIL) trail.shift()

  if (phase.value === 'playing' && ball.y - BR > CH) onBallLost()
}

// One loop for the component's lifetime: physics only while playing, effects always.
const loop = (now: number) => {
  const dt = Math.min((now - lastTs) / 16.67, 3)
  lastTs = now

  if (phase.value === 'playing') physics(dt, now)

  for (const p of particles) {
    p.x += p.vx * dt
    p.y += p.vy * dt
    p.vy += 0.35 * dt
    p.vx *= 0.98
    p.angle += p.spin * dt
    p.life -= 0.022 * dt
  }
  particles = particles.filter((p) => p.life > 0)
  floats = floats.filter((f) => now - f.born < 900)
  shake = shake > 0.3 ? shake * Math.pow(0.86, dt) : 0

  draw(now)
  raf = requestAnimationFrame(loop)
}

// ── Lifecycle ──────────────────────────────────────────────────────────────
const sizeCanvas = () => {
  if (!canvas.value) return
  dpr = Math.min(window.devicePixelRatio || 1, 2)
  canvas.value.width = CW * dpr
  canvas.value.height = CH * dpr
}

onMounted(() => {
  sizeCanvas()
  canvas.value?.addEventListener('mousemove', onMouseMove)
  canvas.value?.addEventListener('touchmove', onTouchMove, { passive: false })
  window.addEventListener('resize', sizeCanvas)
  lastTs = performance.now()
  raf = requestAnimationFrame(loop)
})

onUnmounted(() => {
  cancelAnimationFrame(raf)
  window.removeEventListener('resize', sizeCanvas)
  if (canvas.value) {
    canvas.value.removeEventListener('mousemove', onMouseMove)
    canvas.value.removeEventListener('touchmove', onTouchMove)
  }
})
</script>

<template>
  <div class="pong-game">
    <div class="game-header" data-reveal>
      <h1 class="display">🏓 Pong</h1>
      <span class="target-info">
        First to <strong>{{ winTarget }}</strong>
        <span v-if="winTarget === 3" class="tiebreaker-badge">Tiebreaker</span>
      </span>
    </div>

    <div class="game-body" data-reveal>
      <div class="canvas-wrap">
        <canvas ref="canvas" />

        <Transition name="banner">
          <div v-if="overlayMsg" class="overlay-banner">🔥 {{ overlayMsg }}</div>
        </Transition>

        <Transition name="fade">
          <div v-if="phase === 'idle'" class="overlay-start">
            <p class="start-hint">Hit the mystery blocks. Each hit scores for whoever's hiding inside.</p>
            <AppButton size="lg" icon="launch" @click="startRound([...allNames], 5)">Start game</AppButton>
            <p class="start-sub">Move your mouse (or finger) to steer the paddle</p>
          </div>
        </Transition>
      </div>

      <aside class="scoreboard">
        <h2 class="eyebrow">Scoreboard</h2>
        <TransitionGroup name="rank" tag="div" class="score-list">
          <div
            v-for="name in ranking"
            :key="name"
            :ref="(el) => { if (el) scoreRows[name] = el as HTMLElement }"
            class="score-row"
            :class="{
              inactive: !activeNames.includes(name),
              leader: (scores[name] ?? 0) > 0 && ranking[0] === name,
              winner: winner === name,
            }"
          >
            <Avatar :name="name" :size="34" :dim="!activeNames.includes(name)" />
            <div class="score-main">
              <div class="score-name">{{ name }}</div>
              <div class="bar-track">
                <div
                  class="bar-fill"
                  :style="{
                    width: `${Math.min(((scores[name] ?? 0) / winTarget) * 100, 100)}%`,
                    backgroundColor: personColor(name),
                  }"
                />
              </div>
            </div>
            <div class="score-num">{{ scores[name] ?? 0 }}</div>
          </div>
        </TransitionGroup>
      </aside>
    </div>
  </div>
</template>

<style scoped>
.pong-game {
  width: 100%;
  height: 100dvh;
  padding: 80px 1.5rem 1.5rem;
  display: flex;
  flex-direction: column;
  gap: 0.8rem;
}

.game-header {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 1.2rem;
}

.game-header h1 {
  font-size: 2rem;
}

.target-info {
  font-size: 0.95rem;
  color: var(--text-dim);
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
}

.target-info strong {
  color: var(--text);
}

.tiebreaker-badge {
  font-size: 0.7rem;
  font-weight: 800;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  padding: 3px 9px;
  border-radius: 999px;
  color: #2a1c00;
  background: var(--banana);
  animation: pulse 0.8s ease-in-out infinite alternate;
}

.game-body {
  flex: 1;
  min-height: 0;
  display: flex;
  gap: 1rem;
  align-items: center;
  justify-content: center;
}

.canvas-wrap {
  position: relative;
  height: 100%;
  max-width: calc(100% - 250px);
  aspect-ratio: 1300 / 800;
  border-radius: var(--radius-lg);
  overflow: hidden;
  box-shadow:
    0 0 0 1px rgba(0, 229, 255, 0.18),
    0 0 60px -10px rgba(0, 229, 255, 0.25),
    var(--shadow-lg);
}

.canvas-wrap canvas {
  display: block;
  width: 100%;
  height: 100%;
  cursor: none;
}

.overlay-banner {
  position: absolute;
  top: 50%;
  left: 50%;
  translate: -50% -50%;
  padding: 1rem 1.8rem;
  border-radius: var(--radius-md);
  font-size: 1.3rem;
  font-weight: 800;
  white-space: nowrap;
  color: #2a1c00;
  background: linear-gradient(180deg, #fff1cc, var(--banana));
  box-shadow: 0 20px 60px -10px rgba(255, 206, 116, 0.6);
}

.overlay-start {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 1.2rem;
  text-align: center;
  background: radial-gradient(circle, rgba(5, 10, 20, 0.6), rgba(5, 10, 20, 0.9));
  backdrop-filter: blur(3px);
}

.start-hint {
  font-size: 1.2rem;
  font-weight: 600;
  max-width: 440px;
}

.start-sub {
  font-size: 0.9rem;
  color: var(--text-dim);
}

.scoreboard {
  width: 240px;
  flex-shrink: 0;
  align-self: stretch;
  padding: 1.2rem 1rem;
  border-radius: var(--radius-lg);
  background: linear-gradient(180deg, rgba(255, 255, 255, 0.06), rgba(255, 255, 255, 0.02));
  box-shadow: inset 0 0 0 1px var(--stroke);
  display: flex;
  flex-direction: column;
  gap: 0.9rem;
  overflow-y: auto;
}

.score-list {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.score-row {
  display: flex;
  align-items: center;
  gap: 0.7rem;
  padding: 0.5rem;
  border-radius: var(--radius-md);
  transition:
    opacity 0.3s ease,
    background 0.3s ease,
    box-shadow 0.3s ease;
}

.score-row.leader {
  background: rgba(255, 255, 255, 0.05);
}

.score-row.winner {
  background: rgba(255, 206, 116, 0.14);
  box-shadow: inset 0 0 0 1px rgba(255, 206, 116, 0.6);
}

.score-row.inactive {
  opacity: 0.4;
}

.score-main {
  flex: 1;
  min-width: 0;
}

.score-name {
  font-weight: 700;
  font-size: 0.95rem;
  margin-bottom: 5px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.bar-track {
  height: 6px;
  border-radius: 3px;
  background: rgba(255, 255, 255, 0.08);
  overflow: hidden;
}

.bar-fill {
  height: 100%;
  border-radius: 3px;
  transition: width 0.45s var(--ease-spring);
  box-shadow: 0 0 10px currentColor;
}

.score-num {
  width: 22px;
  text-align: right;
  font-weight: 800;
  font-size: 1.15rem;
  font-variant-numeric: tabular-nums;
}

.rank-move {
  transition: transform 0.5s var(--ease-out);
}

.banner-enter-active {
  transition:
    opacity 0.3s ease,
    scale 0.5s var(--ease-spring);
}

.banner-leave-active {
  transition: opacity 0.2s ease;
}

.banner-enter-from {
  opacity: 0;
  scale: 0.6;
}

.banner-leave-to {
  opacity: 0;
}

.fade-leave-active {
  transition: opacity 0.35s ease;
}

.fade-leave-to {
  opacity: 0;
}

@keyframes pulse {
  to { opacity: 0.6; }
}

@media (max-width: 900px) {
  .game-body {
    flex-direction: column;
  }

  .canvas-wrap {
    height: auto;
    width: 100%;
    max-width: 100%;
  }

  .scoreboard {
    width: 100%;
  }
}
</style>
