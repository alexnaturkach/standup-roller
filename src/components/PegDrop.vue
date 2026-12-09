<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import AppButton from './ui/AppButton.vue'
import Avatar from './ui/Avatar.vue'
import GameFrame from './ui/GameFrame.vue'
import Icon from './ui/Icon.vue'
import { gsap } from '@/lib/motion'
import { personColor } from '@/lib/palette'
import { pegPath, rowsFor } from '@/lib/pegs'
import { randomInt, shuffle } from '@/lib/random'
import { useTimeouts } from '@/lib/useTimeouts'

const props = defineProps<{
  participants: string[]
}>()

const emit = defineEmits<{
  'winner-selected': [winner: string]
}>()

// Layout in "slot widths", so the whole board scales with one number (`unit`, px per slot).
const TOP = 0.8
const ROW = 0.36
const PEG_R = 0.06
const CHIP_R = 0.17
const LAUNCH_Y = 0.3
const AVATAR = 0.42
const CHIP_COLOR = '#ffce74'

const later = useTimeouts()
const slots = shuffle(props.participants)
const count = slots.length
const rows = rowsFor(count)
const target = randomInt(count)
const path = pegPath(count, rows, target)
const winner = slots[target]!

const BIN_TOP = TOP + (rows - 1) * ROW + 0.45
const HEIGHT = BIN_TOP + 1.05
// Resting on top of the winner's avatar, which pops to 1.2×.
const BIN_REST = HEIGHT - 0.08 - AVATAR * 1.2 - CHIP_R - 0.03

const pegs = Array.from({ length: rows }, (_, row) =>
  Array.from({ length: 2 * count - 1 }, (_, i) => i + 1)
    .filter((h) => (h + count + row) % 2 === 0)
    .map((h) => ({ id: `${row}:${h}`, row, h })),
).flat()

const phase = ref<'ready' | 'dropping' | 'done'>('ready')
const unit = ref(80)
const hover = ref(-1)
const lit = ref(new Set<string>())

const hovered = computed(() => slots[hover.value] ?? '')
const avatarPx = computed(() => Math.round(unit.value * AVATAR))

const root = ref<HTMLElement | null>(null)
const fx = ref<HTMLCanvasElement | null>(null)
const chipEl = ref<HTMLElement | null>(null)

const chip = { h: count, y: LAUNCH_Y, rot: 0 }
let drop: gsap.core.Timeline | null = null
let idle: gsap.core.Tween | null = null

const restOn = (row: number) => TOP + row * ROW - PEG_R - CHIP_R
const px = (h: number) => (h / 2) * unit.value

// ── Effects canvas: trail, peg rings, sparks ───────────────────────────────
interface Spark { x: number; y: number; vx: number; vy: number; life: number; color: string; size: number }
interface Ring { x: number; y: number; r: number; life: number; color: string }
let trail: { x: number; y: number; life: number }[] = []
let sparks: Spark[] = []
let rings: Ring[] = []
let ctx: CanvasRenderingContext2D | null = null

const burst = (x: number, y: number, color: string, amount: number, speed: number) => {
  for (let i = 0; i < amount; i++) {
    const angle = Math.random() * Math.PI * 2
    const v = speed * (0.4 + Math.random() * 0.8)
    sparks.push({ x, y, vx: Math.cos(angle) * v, vy: Math.sin(angle) * v - speed * 0.4, life: 1, color, size: 1.5 + Math.random() * 2 })
  }
}

const drawFx = (dt: number) => {
  const c = ctx
  const canvas = fx.value
  if (!c || !canvas) return
  c.clearRect(0, 0, canvas.width, canvas.height)

  trail.forEach((p) => (p.life -= dt * 4))
  trail = trail.filter((p) => p.life > 0)
  c.lineCap = 'round'
  c.globalCompositeOperation = 'lighter'
  for (let i = 1; i < trail.length; i++) {
    const a = trail[i - 1]!
    const b = trail[i]!
    c.globalAlpha = b.life * b.life * 0.4
    c.strokeStyle = CHIP_COLOR
    c.lineWidth = CHIP_R * unit.value * 0.9 * b.life
    c.beginPath()
    c.moveTo(a.x, a.y)
    c.lineTo(b.x, b.y)
    c.stroke()
  }
  c.globalCompositeOperation = 'source-over'

  for (const ring of rings) {
    ring.life -= dt * 2.6
    ring.r += dt * unit.value * 0.9
    c.globalAlpha = Math.max(ring.life, 0) * 0.8
    c.strokeStyle = ring.color
    c.lineWidth = 2
    c.beginPath()
    c.arc(ring.x, ring.y, ring.r, 0, Math.PI * 2)
    c.stroke()
  }
  rings = rings.filter((r) => r.life > 0)

  for (const s of sparks) {
    s.vy += dt * 900
    s.x += s.vx * dt
    s.y += s.vy * dt
    s.life -= dt * 1.8
    c.globalAlpha = Math.max(s.life, 0)
    c.fillStyle = s.color
    c.beginPath()
    c.arc(s.x, s.y, s.size, 0, Math.PI * 2)
    c.fill()
  }
  sparks = sparks.filter((s) => s.life > 0)
  c.globalAlpha = 1
}

// ── Render loop ────────────────────────────────────────────────────────────
const render = (_time: number, deltaMs: number) => {
  const x = px(chip.h)
  const y = chip.y * unit.value
  const r = CHIP_R * unit.value
  if (chipEl.value) chipEl.value.style.transform = `translate3d(${x - r}px, ${y - r}px, 0) rotate(${chip.rot}deg)`
  if (phase.value === 'dropping') {
    trail.push({ x, y, life: 1 })
    const under = Math.min(Math.max(Math.floor(chip.h / 2), 0), count - 1)
    if (under !== hover.value && chip.y > TOP) hover.value = under
  }
  drawFx(Math.min(deltaMs / 1000, 0.05))
}

// Fits the board in the viewport by width and by height, whichever is tighter.
const measure = () => {
  const canvas = fx.value
  if (!canvas) return
  unit.value = Math.max(Math.min(110, (window.innerWidth * 0.94) / count, (window.innerHeight - 460) / HEIGHT), 40)
  const dpr = Math.min(window.devicePixelRatio || 1, 2)
  canvas.width = count * unit.value * dpr
  canvas.height = HEIGHT * unit.value * dpr
  ctx = canvas.getContext('2d')
  ctx?.setTransform(dpr, 0, 0, dpr, 0, 0)
}

// ── The drop ───────────────────────────────────────────────────────────────
const hitPeg = (row: number, h: number) => {
  const id = `${row}:${h}`
  lit.value = new Set(lit.value).add(id)
  const x = px(h)
  const y = (TOP + row * ROW) * unit.value
  rings.push({ x, y, r: PEG_R * unit.value, life: 1, color: CHIP_COLOR })
  burst(x, y - PEG_R * unit.value, Math.random() < 0.5 ? '#ffffff' : CHIP_COLOR, 6, 160)
  const q = gsap.utils.selector(root.value)
  gsap.fromTo(q(`[data-peg="${id}"]`), { scale: 2.1 }, { scale: 1, duration: 0.6, ease: 'elastic.out(1, 0.35)' })
  gsap.fromTo(q('.chip__squash'), { scaleX: 1.18, scaleY: 0.82 }, { scaleX: 1, scaleY: 1, duration: 0.35, ease: 'elastic.out(1, 0.4)' })
}

// One bounce: straight line sideways, parabola downwards, like a real throw.
const hop = (tl: gsap.core.Timeline, toH: number, toY: number, duration: number, kick: number) => {
  const from = { h: 0, y: 0 }
  const s = { t: 0 }
  const spin = (toH > chip.h ? 1 : -1) * (60 + Math.random() * 60)
  tl.call(() => {
    from.h = chip.h
    from.y = chip.y
  })
  tl.to(s, {
    t: 1,
    duration,
    ease: 'none',
    immediateRender: false,
    onStart: () => {
      s.t = 0
    },
    onUpdate: () => {
      const dy = toY - from.y
      const up = Math.max(dy, 0.2) * kick
      chip.h = from.h + (toH - from.h) * s.t
      chip.y = from.y - up * s.t + (dy + up) * s.t * s.t
    },
  })
  tl.to(chip, { rot: `+=${spin}`, duration, ease: 'power1.out' }, '<')
}

const start = () => {
  if (phase.value !== 'ready') return
  phase.value = 'dropping'
  idle?.kill()

  const tl = gsap.timeline()
  drop = tl
  tl.to(chip, { y: restOn(0), duration: 0.34, ease: 'power2.in' })

  for (let row = 0; row < rows; row++) {
    const h = path[row]!
    tl.call(() => hitPeg(row, h))

    if (row === rows - 1) {
      // Last peg: the chip teeters before choosing a side.
      const lean = path[rows]! > h ? 1 : -1
      tl.to(chip, {
        keyframes: [
          { h: h - lean * 0.14, rot: `-=${lean * 14}`, duration: 0.2 },
          { h: h + lean * 0.11, rot: `+=${lean * 22}`, duration: 0.22 },
          { h: h - lean * 0.07, rot: `-=${lean * 14}`, duration: 0.22 },
          { h: h + lean * 0.05, rot: `+=${lean * 8}`, duration: 0.24 },
        ],
        ease: 'sine.inOut',
      })
      hop(tl, path[rows]!, BIN_REST, 0.5, 0.15)
    } else {
      const slow = row >= rows - 3 ? 0.06 : 0
      hop(tl, path[row + 1]!, restOn(row + 1), 0.25 + slow + Math.random() * 0.03, 0.45 + Math.random() * 0.5)
    }
  }

  tl.call(land)
    .to(chip, { y: BIN_REST - 0.22, duration: 0.16, ease: 'power2.out' })
    .to(chip, { y: BIN_REST, duration: 0.16, ease: 'power2.in' })
    .to(chip, { y: BIN_REST - 0.07, duration: 0.09, ease: 'power2.out' })
    .to(chip, { y: BIN_REST, duration: 0.09, ease: 'power2.in' })
}

const land = () => {
  phase.value = 'done'
  hover.value = target
  const color = personColor(winner)
  const x = px(2 * target + 1)
  const y = (BIN_TOP + 0.3) * unit.value
  burst(x, y, color, 26, 420)
  burst(x, y, CHIP_COLOR, 14, 320)
  rings.push({ x, y, r: CHIP_R * unit.value, life: 1, color })

  const q = gsap.utils.selector(root.value)
  gsap.fromTo(q('.chip__squash'), { scaleX: 1.35, scaleY: 0.65 }, { scaleX: 1, scaleY: 1, duration: 0.6, ease: 'elastic.out(1, 0.3)' })
  gsap
    .timeline()
    .fromTo(q('.bin__pop')[target]!, { scale: 0.7 }, { scale: 1.2, duration: 0.7, ease: 'elastic.out(1, 0.35)' })
    .fromTo(q('.bin__glow')[target]!, { autoAlpha: 0, scaleY: 0.2 }, { autoAlpha: 1, scaleY: 1, duration: 0.5, ease: 'power3.out' }, 0)
    .fromTo(q('.name')[target]!, { y: 8 }, { y: 0, duration: 0.5, ease: 'back.out(3)' }, 0.05)
  later(() => emit('winner-selected', winner), 2600)
}

const onKeydown = (event: KeyboardEvent) => {
  if ((event.key === ' ' || event.key === 'Enter') && !(event.target instanceof HTMLButtonElement)) {
    event.preventDefault()
    start()
  }
}

onMounted(() => {
  measure()
  idle = gsap.to(chip, { y: LAUNCH_Y - 0.08, duration: 0.9, ease: 'sine.inOut', yoyo: true, repeat: -1 })
  gsap.ticker.add(render)
  window.addEventListener('resize', measure)
  window.addEventListener('keydown', onKeydown)
})

onUnmounted(() => {
  drop?.kill()
  idle?.kill()
  gsap.killTweensOf(chip)
  gsap.ticker.remove(render)
  window.removeEventListener('resize', measure)
  window.removeEventListener('keydown', onKeydown)
})
</script>

<template>
  <GameFrame emoji="🪙" title="Peg Drop" subtitle="Shuffled slots, equal odds. Where the chip lands opens standup.">
    <template #status>
      <div class="readout" :class="{ 'readout--done': phase === 'done' }" :style="{ '--glow': hovered ? personColor(hovered) : 'transparent' }">
        <template v-if="phase === 'ready'">Drop the chip and watch it bounce</template>
        <template v-else-if="phase === 'dropping'">
          <span class="readout__label">Over</span>
          <span class="readout__name">{{ hovered || '…' }}</span>
        </template>
        <template v-else>
          <span class="readout__name">{{ winner }}</span>
          <span class="readout__label">opens standup</span>
        </template>
      </div>
    </template>

    <div ref="root" class="peg-drop" :style="{ width: `${count * unit}px` }">
      <div class="board" :style="{ height: `${HEIGHT * unit}px`, '--unit': `${unit}px` }">
        <span class="launcher" :class="{ 'launcher--gone': phase !== 'ready' }" :style="{ left: `${(count / 2) * unit}px`, top: `${LAUNCH_Y * unit}px`, width: `${CHIP_R * unit * 3.2}px` }"></span>

        <span
          v-for="peg in pegs"
          :key="peg.id"
          class="peg"
          :class="{ 'peg--lit': lit.has(peg.id) }"
          :data-peg="peg.id"
          :style="{
            left: `${(peg.h / 2) * unit}px`,
            top: `${(TOP + peg.row * ROW) * unit}px`,
            '--r': `${PEG_R * unit}px`,
          }"
        ></span>

        <div class="bins" :style="{ top: `${BIN_TOP * unit}px` }">
          <div
            v-for="(name, i) in slots"
            :key="name"
            class="bin"
            :class="{
              'bin--hover': phase === 'dropping' && hover === i,
              'bin--winner': phase === 'done' && i === target,
            }"
            :style="{ '--glow': personColor(name) }"
          >
            <span class="bin__glow"></span>
            <span class="bin__pop"><Avatar :name="name" :size="avatarPx" :dim="phase === 'done' && i !== target" /></span>
          </div>
        </div>

        <canvas ref="fx" class="fx"></canvas>

        <div ref="chipEl" class="chip" :style="{ width: `${CHIP_R * unit * 2}px`, height: `${CHIP_R * unit * 2}px` }">
          <span class="chip__squash">
            <span class="chip__face" :style="{ fontSize: `${CHIP_R * unit}px` }"><Icon type="star" /></span>
          </span>
        </div>
      </div>

      <div class="names">
        <span
          v-for="(name, i) in slots"
          :key="name"
          class="name"
          :class="{ 'name--winner': phase === 'done' && i === target, 'name--lost': phase === 'done' && i !== target }"
          :style="{ '--glow': personColor(name) }"
        >{{ name }}</span>
      </div>
    </div>

    <template #actions>
      <AppButton size="lg" icon="launch" :disabled="phase !== 'ready'" @click="start">
        {{ phase === 'ready' ? 'Drop the chip' : phase === 'dropping' ? 'Bouncing…' : `${winner} it is` }}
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
  box-shadow:
    inset 0 0 0 1px var(--stroke),
    0 0 0 0 var(--glow);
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

.peg-drop {
  user-select: none;
}

.board {
  position: relative;
  border-radius: var(--radius-lg) var(--radius-lg) var(--radius-sm) var(--radius-sm);
  background:
    radial-gradient(90% 60% at 50% 0%, rgba(155, 107, 255, 0.16), transparent 70%),
    linear-gradient(180deg, rgba(14, 20, 38, 0.92), rgba(8, 12, 24, 0.96));
  box-shadow:
    inset 0 0 0 1px rgba(255, 255, 255, 0.08),
    inset 0 1px 0 rgba(255, 255, 255, 0.12),
    var(--shadow-lg);
}

.launcher {
  position: absolute;
  height: 10px;
  transform: translate(-50%, 14px);
  border-radius: 999px;
  background: linear-gradient(90deg, transparent, rgba(255, 206, 116, 0.55), transparent);
  filter: blur(3px);
  transition: opacity 0.4s ease;
}

.launcher--gone {
  opacity: 0;
}

.peg {
  position: absolute;
  width: calc(var(--r) * 2);
  height: calc(var(--r) * 2);
  margin: calc(var(--r) * -1) 0 0 calc(var(--r) * -1);
  border-radius: 50%;
  background: radial-gradient(circle at 35% 30%, #fff, #9fb0c8 70%);
  box-shadow: 0 0 0 3px rgba(255, 255, 255, 0.04);
  transition:
    background 0.3s ease,
    box-shadow 0.3s ease;
}

.peg--lit {
  background: radial-gradient(circle at 35% 30%, #fff, #ffce74 65%);
  box-shadow:
    0 0 0 3px rgba(255, 206, 116, 0.18),
    0 0 14px 2px rgba(255, 206, 116, 0.55);
}

.bins {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  display: flex;
}

.bin {
  position: relative;
  flex: 1;
  display: flex;
  align-items: flex-end;
  justify-content: center;
  padding-bottom: calc(var(--unit) * 0.08);
  border-left: 2px solid rgba(255, 255, 255, 0.14);
  background: linear-gradient(180deg, transparent, rgba(255, 255, 255, 0.035));
  overflow: hidden;
}

.bin:first-child {
  border-left: none;
}

.bin__glow {
  position: absolute;
  inset: 0;
  transform-origin: bottom;
  background: linear-gradient(0deg, color-mix(in srgb, var(--glow) 55%, transparent), transparent 85%);
  opacity: 0;
  visibility: hidden;
}

.bin--hover {
  background: linear-gradient(180deg, transparent, color-mix(in srgb, var(--glow) 22%, transparent));
}

.bin__pop {
  position: relative;
  display: inline-flex;
  transform-origin: bottom;
}

.fx {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
}

.chip {
  position: absolute;
  top: 0;
  left: 0;
  will-change: transform;
  filter: drop-shadow(0 6px 10px rgba(0, 0, 0, 0.5)) drop-shadow(0 0 12px rgba(255, 206, 116, 0.45));
}

.chip__squash {
  display: block;
  width: 100%;
  height: 100%;
}

.chip__face {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  height: 100%;
  border-radius: 50%;
  color: #8a5a00;
  background:
    radial-gradient(circle at 32% 28%, #fff7e0 0 18%, transparent 45%),
    radial-gradient(circle, #ffd98c 0 52%, #f2a93b 53% 60%, #ffce74 61% 100%);
  box-shadow:
    inset 0 -3px 5px rgba(138, 90, 0, 0.35),
    inset 0 0 0 2px rgba(255, 255, 255, 0.35);
}

.names {
  display: flex;
  margin-top: 0.6rem;
}

.name {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  text-align: center;
  font-size: 0.85rem;
  font-weight: 700;
  color: var(--text-dim);
  transition:
    color 0.35s ease,
    opacity 0.35s ease;
}

.name--winner {
  color: var(--glow);
  filter: brightness(1.3);
}

.name--lost {
  opacity: 0.4;
}

@media (max-width: 640px) {
  .name {
    font-size: 0.72rem;
  }
}
</style>
