<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import AppButton from './ui/AppButton.vue'
import Avatar from './ui/Avatar.vue'
import GameFrame from './ui/GameFrame.vue'
import { gsap } from '@/lib/motion'
import { createDrum, exitPoint, SPIN_SPEED, stepDrum, stopAngle, VANE_LENGTH, VANES } from '@/lib/drum'
import { personColor } from '@/lib/palette'
import { randomInt } from '@/lib/random'
import { useTimeouts } from '@/lib/useTimeouts'

const props = defineProps<{
  participants: string[]
}>()

const emit = defineEmits<{
  'winner-selected': [winner: string]
}>()

// Scene in fixed "world" units; everything is scaled by `scale` to fit the screen.
const W = 600
const H = 590
const CX = 250
const CY = 215
const R = 175
const RAMP = { x1: 232, y1: 424, x2: 478, y2: 470 }
const CUP = { x: 532, y: 494 }

const later = useTimeouts()
const names = props.participants
const r = names.length <= 6 ? 30 : names.length <= 9 ? 26 : 22
const drum = createDrum(names.length, R, r)
const chosen = randomInt(names.length)
const winner = names[chosen]!

const phase = ref<'ready' | 'spinning' | 'drawing' | 'out' | 'done'>('ready')
const scale = ref(1)

const vanes = Array.from({ length: VANES }, (_, k) => (k * 360) / VANES)
const spokes = Array.from({ length: 24 }, (_, k) => k * 15)
const rampY = (x: number) => RAMP.y1 + ((x - RAMP.x1) / (RAMP.x2 - RAMP.x1)) * (RAMP.y2 - RAMP.y1)

const readout = computed(
  () =>
    ({
      ready: 'Give the drum a spin',
      spinning: 'Mixing the balls…',
      drawing: 'Drawing a ball…',
      out: 'Here it comes…',
      done: '',
    })[phase.value],
)

const root = ref<HTMLElement | null>(null)
const cage = ref<SVGGElement | null>(null)
const fx = ref<HTMLCanvasElement | null>(null)
let ballEls: HTMLElement[] = []

const motor = { omega: 0 }
const stop = { angle: 0 }
const steer = { index: chosen, strength: 0 }
const out = { x: 0, y: 0, spin: 0 }
let flight: 'drum' | 'out' = 'drum'
let idle: gsap.core.Tween | null = null

// ── Sparks ─────────────────────────────────────────────────────────────────
interface Spark { x: number; y: number; vx: number; vy: number; life: number; color: string; size: number }
let sparks: Spark[] = []
let ctx: CanvasRenderingContext2D | null = null

const burst = (x: number, y: number, color: string, amount: number, speed: number) => {
  for (let i = 0; i < amount; i++) {
    const angle = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 1.4
    const v = speed * (0.4 + Math.random() * 0.8)
    sparks.push({ x, y, vx: Math.cos(angle) * v, vy: Math.sin(angle) * v, life: 1, color, size: 2 + Math.random() * 3 })
  }
}

const drawFx = (dt: number) => {
  const c = ctx
  const canvas = fx.value
  if (!c || !canvas) return
  c.clearRect(0, 0, W, H)
  for (const s of sparks) {
    s.vy += dt * 1100
    s.x += s.vx * dt
    s.y += s.vy * dt
    s.life -= dt * 1.3
    c.globalAlpha = Math.max(s.life, 0)
    c.fillStyle = s.color
    c.beginPath()
    c.arc(s.x, s.y, s.size, 0, Math.PI * 2)
    c.fill()
  }
  sparks = sparks.filter((s) => s.life > 0)
  c.globalAlpha = 1
}

// ── Loop ───────────────────────────────────────────────────────────────────
const tick = (_time: number, deltaMs: number) => {
  const dt = Math.min(deltaMs / 1000, 0.25)
  if (phase.value === 'drawing') {
    drum.omega = dt > 0 ? (stop.angle - drum.angle) / dt : 0
    stepDrum(drum, dt, steer)
  } else if (phase.value !== 'done' || drum.balls.some((b) => !b.fixed && !b.gone && Math.abs(b.vy) > 1)) {
    drum.omega = phase.value === 'out' || phase.value === 'done' ? 0 : motor.omega
    stepDrum(drum, dt)
  }

  cage.value?.setAttribute('transform', `rotate(${(drum.angle * 180) / Math.PI} ${CX} ${CY})`)
  const s = scale.value
  drum.balls.forEach((b, i) => {
    const el = ballEls[i]
    if (!el) return
    const [x, y, spin] = i === chosen && flight === 'out' ? [out.x, out.y, out.spin] : [CX + b.x, CY + b.y, b.spin]
    el.style.transform = `translate3d(${(x - r) * s}px, ${(y - r) * s}px, 0) rotate(${spin}rad)`
  })
  drawFx(Math.min(dt, 0.05))
}

const measure = () => {
  scale.value = Math.max(Math.min(1, (window.innerWidth * 0.94) / W, (window.innerHeight - 440) / H), 0.45)
  const canvas = fx.value
  if (!canvas) return
  const dpr = Math.min(window.devicePixelRatio || 1, 2)
  canvas.width = W * scale.value * dpr
  canvas.height = H * scale.value * dpr
  ctx = canvas.getContext('2d')
  ctx?.setTransform(dpr * scale.value, 0, 0, dpr * scale.value, 0, 0)
}

// ── The draw ───────────────────────────────────────────────────────────────
const spin = () => {
  if (phase.value !== 'ready') return
  phase.value = 'spinning'
  idle?.kill()
  gsap
    .timeline()
    .to(motor, { omega: SPIN_SPEED, duration: 0.9, ease: 'power2.in' })
    .to({}, { duration: 2.2 })
    .call(startDraw)
}

const startDraw = () => {
  phase.value = 'drawing'
  stop.angle = drum.angle
  const duration = 1.7
  gsap.to(stop, { angle: stopAngle(drum, 2), duration, ease: 'power2.out' })
  gsap.to(steer, { strength: 1, duration, ease: 'power2.in', onComplete: () => later(capture, 250) })
}

const capture = () => {
  const ball = drum.balls[chosen]!
  const exit = exitPoint(drum)
  ball.fixed = true
  phase.value = 'out'
  const q = gsap.utils.selector(root.value)
  const top = rampY(CX) - r
  gsap
    .timeline()
    .to(ball, { x: exit.x, y: exit.y, duration: 0.2, ease: 'power2.out' })
    .to(q('.gate__flap'), { rotation: 80, svgOrigin: `${CX - r - 10} ${CY + R + 6}`, duration: 0.35, ease: 'back.out(2.5)' }, '+=0.25')
    .call(() => {
      out.x = CX + ball.x
      out.y = CY + ball.y
      out.spin = ball.spin
      flight = 'out'
      ball.gone = true
    })
    .to(out, { y: top, duration: 0.3, ease: 'power2.in' })
    .to(out, { x: RAMP.x2, y: rampY(RAMP.x2) - r, spin: `+=${(RAMP.x2 - CX) / r}`, duration: 0.85, ease: 'power1.in' })
    .to(out, { x: CUP.x, spin: `+=${(CUP.x - RAMP.x2) / r}`, duration: 0.32, ease: 'none' })
    .to(out, { y: CUP.y - r * 0.4, duration: 0.32, ease: 'power2.in' }, '<')
    .call(land)
    .to(out, { y: CUP.y - r * 0.4 - 18, duration: 0.14, ease: 'power2.out' })
    .to(out, { y: CUP.y - r * 0.4, duration: 0.14, ease: 'power2.in' })
    .to(out, { y: CUP.y - r * 0.4 - 6, duration: 0.08, ease: 'power2.out' })
    .to(out, { y: CUP.y - r * 0.4, duration: 0.08, ease: 'power2.in' })
    .to(q('.gate__flap'), { rotation: 0, svgOrigin: `${CX - r - 10} ${CY + R + 6}`, duration: 0.3, ease: 'power2.inOut' }, '<')
}

const land = () => {
  phase.value = 'done'
  const color = personColor(winner)
  burst(CUP.x, CUP.y - r, color, 30, 520)
  burst(CUP.x, CUP.y - r, '#ffce74', 18, 420)
  const q = gsap.utils.selector(root.value)
  gsap
    .timeline()
    .fromTo(q('.spot'), { autoAlpha: 0, scale: 0.4 }, { autoAlpha: 1, scale: 1, duration: 0.6, ease: 'power3.out' })
    .fromTo(q('.tag'), { autoAlpha: 0, y: -12, scale: 0.7 }, { autoAlpha: 1, y: 0, scale: 1, duration: 0.6, ease: 'back.out(2.5)' }, 0.1)
    .fromTo(ballEls[chosen]!.firstElementChild, { scale: 1.3 }, { scale: 1, duration: 0.7, ease: 'elastic.out(1, 0.35)' }, 0)
  later(() => emit('winner-selected', winner), 2600)
}

const onKeydown = (event: KeyboardEvent) => {
  if ((event.key === ' ' || event.key === 'Enter') && !(event.target instanceof HTMLButtonElement)) {
    event.preventDefault()
    spin()
  }
}

onMounted(() => {
  measure()
  ballEls = Array.from(root.value?.querySelectorAll<HTMLElement>('.ball') ?? [])
  motor.omega = -0.5
  idle = gsap.to(motor, { omega: 0.5, duration: 1.3, ease: 'sine.inOut', yoyo: true, repeat: -1 })
  gsap.ticker.add(tick)
  window.addEventListener('resize', measure)
  window.addEventListener('keydown', onKeydown)
})

onUnmounted(() => {
  gsap.ticker.remove(tick)
  gsap.killTweensOf([motor, stop, steer, out, ...drum.balls])
  window.removeEventListener('resize', measure)
  window.removeEventListener('keydown', onKeydown)
})
</script>

<template>
  <GameFrame emoji="🎰" title="Lottery Drum" subtitle="Everyone's ball goes in the drum. Spin it and draw one to see who opens standup.">
    <template #status>
      <div class="readout" :class="{ 'readout--done': phase === 'done' }" :style="{ '--glow': personColor(winner) }">
        <template v-if="phase !== 'done'">{{ readout }}</template>
        <template v-else>
          <span class="readout__name">{{ winner }}</span>
          <span class="readout__label">opens standup</span>
        </template>
      </div>
    </template>

    <div ref="root" class="lottery" :style="{ width: `${W * scale}px`, height: `${H * scale}px` }">
      <svg class="layer" :viewBox="`0 0 ${W} ${H}`" aria-hidden="true">
        <defs>
          <radialGradient id="drum-glass" cx="45%" cy="35%" r="70%">
            <stop offset="0%" stop-color="#1d2b4a" />
            <stop offset="100%" stop-color="#0a1020" />
          </radialGradient>
          <linearGradient id="drum-metal" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#f4f7fb" />
            <stop offset="45%" stop-color="#8d9bb0" />
            <stop offset="100%" stop-color="#d6dde8" />
          </linearGradient>
          <linearGradient id="drum-gold" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#fff1c9" />
            <stop offset="50%" stop-color="#f2a93b" />
            <stop offset="100%" stop-color="#ffce74" />
          </linearGradient>
          <radialGradient id="drum-spot">
            <stop offset="0%" :stop-color="personColor(winner)" stop-opacity="0.75" />
            <stop offset="100%" :stop-color="personColor(winner)" stop-opacity="0" />
          </radialGradient>
        </defs>

        <ellipse :cx="CX + 30" :cy="H - 42" rx="230" ry="16" fill="rgba(0,0,0,0.45)" />
        <g stroke="url(#drum-metal)" stroke-width="12" stroke-linecap="round">
          <line :x1="CX" :y1="CY" :x2="CX - 150" :y2="H - 46" />
          <line :x1="CX" :y1="CY" :x2="CX + 150" :y2="H - 46" />
        </g>
        <circle :cx="CX" :cy="CY" :r="R" fill="url(#drum-glass)" />
        <circle :cx="CX" :cy="CY" :r="R - 10" fill="none" stroke="rgba(255,255,255,0.05)" stroke-width="18" />

        <circle class="spot" :cx="CUP.x" :cy="CUP.y - r * 0.4" :r="r * 3" fill="url(#drum-spot)" />

        <g stroke-linecap="round">
          <line :x1="RAMP.x1" :y1="RAMP.y1 + 4" :x2="RAMP.x2" :y2="RAMP.y2 + 4" stroke="rgba(0,0,0,0.5)" stroke-width="10" />
          <line :x1="RAMP.x1" :y1="RAMP.y1" :x2="RAMP.x2" :y2="RAMP.y2" stroke="url(#drum-metal)" stroke-width="7" />
        </g>
        <line :x1="CUP.x" :y1="CUP.y + r * 0.7" :x2="CUP.x" :y2="H - 46" stroke="#a9b6c8" stroke-width="8" />
        <ellipse :cx="CUP.x" :cy="H - 46" rx="34" ry="7" fill="#8d9bb0" />
        <path :d="`M ${CUP.x - r - 8} ${CUP.y - 4} A ${r + 8} ${r + 8} 0 0 0 ${CUP.x + r + 8} ${CUP.y - 4}`" fill="rgba(0,0,0,0.35)" />
      </svg>

      <div
        v-for="(name, i) in names"
        :key="name"
        class="ball"
        :class="{ 'ball--chosen': i === chosen && phase !== 'ready' && phase !== 'spinning' }"
        :style="{ width: `${r * 2 * scale}px`, height: `${r * 2 * scale}px` }"
      >
        <span class="ball__shell">
          <Avatar :name="name" :size="Math.round(r * 1.3 * scale)" :dim="phase === 'done' && i !== chosen" />
        </span>
      </div>

      <svg class="layer" :viewBox="`0 0 ${W} ${H}`" aria-hidden="true">
        <g ref="cage">
          <g stroke="rgba(220, 230, 245, 0.22)" stroke-width="1.4">
            <line v-for="a in spokes" :key="a" :x1="CX + 26" :y1="CY" :x2="CX + R" :y2="CY" :transform="`rotate(${a} ${CX} ${CY})`" />
          </g>
          <circle :cx="CX" :cy="CY" :r="R * 0.5" fill="none" stroke="rgba(220, 230, 245, 0.16)" stroke-width="1.2" />
          <circle :cx="CX" :cy="CY" :r="R * 0.78" fill="none" stroke="rgba(220, 230, 245, 0.16)" stroke-width="1.2" />
          <line
            v-for="a in vanes"
            :key="a"
            :x1="CX + R * (1 - VANE_LENGTH)"
            :y1="CY"
            :x2="CX + R - 4"
            :y2="CY"
            :transform="`rotate(${a} ${CX} ${CY})`"
            stroke="#f2b54a"
            stroke-width="10"
            stroke-linecap="round"
          />
          <line :x1="CX" :y1="CY" :x2="CX + 62" :y2="CY" stroke="#c9d3e0" stroke-width="9" stroke-linecap="round" :transform="`rotate(60 ${CX} ${CY})`" />
          <circle :cx="CX + 31" :cy="CY + 53.7" r="11" fill="url(#drum-gold)" />
          <circle :cx="CX" :cy="CY" r="22" fill="url(#drum-metal)" />
          <circle v-for="a in [0, 90, 180, 270]" :key="a" :cx="CX + 12 * Math.cos((a * Math.PI) / 180)" :cy="CY + 12 * Math.sin((a * Math.PI) / 180)" r="2.6" fill="#5b6a80" />
        </g>
        <circle :cx="CX" :cy="CY" :r="R + 4" fill="none" stroke="url(#drum-metal)" stroke-width="9" />
        <circle :cx="CX" :cy="CY" :r="R + 4" fill="none" stroke="rgba(255,255,255,0.5)" stroke-width="1" stroke-dasharray="2 10" />

        <g class="gate">
          <rect :x="CX - r - 14" :y="CY + R - 6" :width="2 * r + 28" height="22" rx="8" fill="#232f45" stroke="url(#drum-metal)" stroke-width="3" />
          <rect class="gate__flap" :x="CX - r - 10" :y="CY + R + 3" :width="2 * r + 20" height="7" rx="3.5" fill="url(#drum-gold)" />
        </g>

        <path :d="`M ${CUP.x - r - 10} ${CUP.y - 4} A ${r + 10} ${r + 10} 0 0 0 ${CUP.x + r + 10} ${CUP.y - 4} Z`" fill="url(#drum-metal)" />
        <path :d="`M ${CUP.x - r - 10} ${CUP.y - 4} L ${CUP.x + r + 10} ${CUP.y - 4}`" stroke="#f2b54a" stroke-width="5" stroke-linecap="round" />
      </svg>

      <canvas ref="fx" class="layer fx"></canvas>

      <div class="tag" :style="{ left: `${CUP.x * scale}px`, top: `${(CUP.y + r * 0.7 + 14) * scale}px`, '--glow': personColor(winner) }">
        {{ winner }}
      </div>
    </div>

    <template #actions>
      <AppButton size="lg" icon="launch" :disabled="phase !== 'ready'" @click="spin">
        {{ phase === 'ready' ? 'Spin the drum' : phase === 'done' ? `${winner} it is` : 'Drawing…' }}
      </AppButton>
    </template>
  </GameFrame>
</template>

<style scoped>
.readout {
  display: inline-flex;
  align-items: center;
  gap: 0.55rem;
  min-height: 34px;
  padding: 4px 16px;
  border-radius: 999px;
  font-weight: 700;
  background: rgba(0, 0, 0, 0.35);
  box-shadow: inset 0 0 0 1px var(--stroke);
  transition: box-shadow 0.3s var(--ease-out);
}

.readout--done {
  box-shadow:
    inset 0 0 0 2px var(--glow),
    0 0 28px -4px var(--glow);
}

.readout__label {
  color: var(--text-dim);
  font-size: 0.85rem;
  text-transform: uppercase;
  letter-spacing: 0.1em;
}

.readout__name {
  color: var(--glow);
  font-size: 1.05rem;
  filter: brightness(1.25);
}

.lottery {
  position: relative;
  user-select: none;
}

.layer {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  overflow: visible;
  pointer-events: none;
}

.spot {
  opacity: 0;
  visibility: hidden;
}

.ball {
  position: absolute;
  top: 0;
  left: 0;
  will-change: transform;
}

.ball--chosen {
  z-index: 1;
}

.ball__shell {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  height: 100%;
  border-radius: 50%;
  background:
    radial-gradient(circle at 32% 26%, #fff 0 14%, transparent 42%),
    radial-gradient(circle at 50% 50%, #f7f9fc 55%, #b9c4d4 100%);
  box-shadow:
    inset 0 -4px 8px rgba(30, 45, 70, 0.35),
    0 6px 12px -4px rgba(0, 0, 0, 0.55);
}

.ball__shell :deep(.avatar) {
  box-shadow: inset 0 -2px 4px rgba(0, 0, 0, 0.2);
}

.fx {
  z-index: 2;
}

.tag {
  position: absolute;
  z-index: 3;
  max-width: 150px;
  padding: 4px 14px;
  border-radius: 999px;
  translate: -50% 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-weight: 800;
  color: #fff;
  background: var(--glow);
  box-shadow: 0 8px 24px -6px var(--glow);
  opacity: 0;
  visibility: hidden;
}
</style>
