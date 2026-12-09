<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import AppButton from './ui/AppButton.vue'
import Avatar from './ui/Avatar.vue'
import GameFrame from './ui/GameFrame.vue'
import logoUrl from '@/assets/pocket-prep-logo.svg'
import { gsap } from '@/lib/motion'
import { personColor } from '@/lib/palette'
import { pickRandom } from '@/lib/random'
import { useTimeouts } from '@/lib/useTimeouts'

const props = defineProps<{
  participants: string[]
}>()

const emit = defineEmits<{
  'winner-selected': [winner: string]
}>()

const BRUSH = 46
const REVEAL_AT = 0.5

const later = useTimeouts()
// Printed on the ticket before anyone scratches.
const winner = pickRandom(props.participants) ?? ''
const serial = `No. ${String(Math.floor(Math.random() * 9000) + 1000)}-${new Date().getMonth() + 1}${new Date().getDate()}`

const wrap = ref<HTMLElement | null>(null)
const ticket = ref<HTMLElement | null>(null)
const spot = ref<HTMLElement | null>(null)
const foil = ref<HTMLCanvasElement | null>(null)
const fx = ref<HTMLCanvasElement | null>(null)
const coin = ref<HTMLElement | null>(null)
const prize = ref<HTMLElement | null>(null)

const cleared = ref(0)
const revealed = ref(false)
const autoScratching = ref(false)
const nameSize = computed(() => (winner.length > 8 ? '2rem' : winner.length > 5 ? '2.6rem' : '3.2rem'))

let foilCtx: CanvasRenderingContext2D | null = null
let fxCtx: CanvasRenderingContext2D | null = null
let dpr = 1
let scratching = false
let last: { x: number; y: number } | null = null
let lastMeasure = 0
let auto: gsap.core.Timeline | null = null
let moveCoinX: ((v: number) => void) | null = null
let moveCoinY: ((v: number) => void) | null = null

interface Flake {
  x: number; y: number; vx: number; vy: number
  rot: number; vr: number; life: number; size: number; color: string
}
let flakes: Flake[] = []

// ── Foil ───────────────────────────────────────────────────────────────────
const drawFoil = () => {
  const canvas = foil.value
  const box = spot.value
  if (!canvas || !box) return
  dpr = Math.min(window.devicePixelRatio || 1, 2)
  const w = box.clientWidth
  const h = box.clientHeight
  canvas.width = w * dpr
  canvas.height = h * dpr
  foilCtx = canvas.getContext('2d', { willReadFrequently: true })
  const c = foilCtx
  if (!c) return
  c.setTransform(dpr, 0, 0, dpr, 0, 0)

  const base = c.createLinearGradient(0, 0, w, h)
  base.addColorStop(0, '#b9c0cb')
  base.addColorStop(0.35, '#eef1f5')
  base.addColorStop(0.55, '#a7afbb')
  base.addColorStop(0.8, '#e2e6eb')
  base.addColorStop(1, '#9aa3b0')
  c.fillStyle = base
  c.fillRect(0, 0, w, h)

  // Brushed-metal grain
  for (let i = 0; i < 900; i++) {
    c.fillStyle = `rgba(${Math.random() > 0.5 ? '255,255,255' : '60,70,85'}, ${Math.random() * 0.12})`
    c.fillRect(Math.random() * w, Math.random() * h, Math.random() * 14 + 2, 1)
  }

  // Repeating watermark
  c.save()
  c.rotate(-0.35)
  c.font = `800 13px 'Avenir Next', system-ui, sans-serif`
  c.fillStyle = 'rgba(60, 70, 90, 0.16)'
  for (let y = -40; y < h + 160; y += 26) {
    for (let x = -160; x < w + 120; x += 92) c.fillText('SCRATCH', x + ((y / 26) % 2) * 46, y)
  }
  c.restore()

  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.font = `800 26px 'Avenir Next', system-ui, sans-serif`
  c.fillStyle = 'rgba(255, 255, 255, 0.85)'
  c.fillText('SCRATCH HERE', w / 2, h / 2 + 1.5)
  c.fillStyle = 'rgba(40, 50, 66, 0.75)'
  c.fillText('SCRATCH HERE', w / 2, h / 2)
}

const sizeFx = () => {
  if (!fx.value || !wrap.value) return
  fx.value.width = wrap.value.clientWidth * dpr
  fx.value.height = wrap.value.clientHeight * dpr
  fxCtx = fx.value.getContext('2d')
  fxCtx?.setTransform(dpr, 0, 0, dpr, 0, 0)
}

// ── Scratching ─────────────────────────────────────────────────────────────
const spotOffset = () => {
  const s = spot.value?.getBoundingClientRect()
  const w = wrap.value?.getBoundingClientRect()
  return s && w ? { x: s.left - w.left, y: s.top - w.top } : { x: 0, y: 0 }
}

const scratchTo = (x: number, y: number) => {
  const c = foilCtx
  if (!c || revealed.value) return
  const from = last ?? { x, y }
  c.globalCompositeOperation = 'destination-out'
  c.lineWidth = BRUSH
  c.lineCap = 'round'
  c.lineJoin = 'round'
  c.beginPath()
  c.moveTo(from.x, from.y)
  c.lineTo(x + 0.01, y)
  c.stroke()
  c.globalCompositeOperation = 'source-over'

  const distance = Math.hypot(x - from.x, y - from.y)
  const offset = spotOffset()
  spawnFlakes(offset.x + x, offset.y + y, Math.min(6, 1 + Math.floor(distance / 8)), ['#d5dae2', '#a9b1bd', '#f4f6f9'])
  last = { x, y }

  const now = performance.now()
  if (now - lastMeasure > 140) {
    lastMeasure = now
    measure()
  }
}

const measure = () => {
  const canvas = foil.value
  if (!foilCtx || !canvas) return
  const { data } = foilCtx.getImageData(0, 0, canvas.width, canvas.height)
  const stride = 10
  let clear = 0
  let total = 0
  for (let y = 0; y < canvas.height; y += stride) {
    for (let x = 0; x < canvas.width; x += stride) {
      total++
      if (data[(y * canvas.width + x) * 4 + 3]! < 128) clear++
    }
  }
  cleared.value = clear / total
  if (cleared.value >= REVEAL_AT) reveal()
}

const pointInSpot = (event: PointerEvent) => {
  const rect = spot.value!.getBoundingClientRect()
  return { x: event.clientX - rect.left, y: event.clientY - rect.top }
}

const followCoin = (event: PointerEvent) => {
  const rect = wrap.value!.getBoundingClientRect()
  moveCoinX?.(event.clientX - rect.left)
  moveCoinY?.(event.clientY - rect.top)
}

const onPointerDown = (event: PointerEvent) => {
  if (revealed.value || autoScratching.value) return
  scratching = true
  foil.value?.setPointerCapture(event.pointerId)
  last = null
  const p = pointInSpot(event)
  scratchTo(p.x, p.y)
  gsap.to(coin.value, { rotation: -28, scale: 0.92, duration: 0.15, ease: 'power2.out' })
}

const onPointerMove = (event: PointerEvent) => {
  if (autoScratching.value) return
  followCoin(event)
  if (!scratching) return
  const p = pointInSpot(event)
  scratchTo(p.x, p.y)
}

const onPointerUp = () => {
  scratching = false
  last = null
  gsap.to(coin.value, { rotation: 0, scale: 1, duration: 0.4, ease: 'back.out(3)' })
}

const showCoin = (visible: boolean) => {
  if (revealed.value) return
  gsap.to(coin.value, { autoAlpha: visible ? 1 : 0, duration: 0.2 })
}

// ── Auto scratch ───────────────────────────────────────────────────────────
const scratchForMe = () => {
  if (revealed.value || autoScratching.value || !spot.value || !wrap.value) return
  autoScratching.value = true
  const w = spot.value.clientWidth
  const h = spot.value.clientHeight
  const offset = spotOffset()
  const pad = BRUSH * 0.4
  const rows = Math.ceil(h / (BRUSH * 0.8))
  const proxy = { x: pad, y: pad }
  last = null

  gsap.set(coin.value, { x: offset.x + proxy.x, y: offset.y + proxy.y, rotation: -28, scale: 0.92 })
  showCoin(true)
  auto = gsap.timeline({ onComplete: () => reveal() })
  for (let r = 0; r <= rows; r++) {
    auto.to(proxy, {
      x: r % 2 === 0 ? w - pad : pad,
      y: pad + (r * (h - 2 * pad)) / rows,
      duration: 0.32,
      ease: 'sine.inOut',
      onUpdate: () => {
        scratchTo(proxy.x, proxy.y)
        gsap.set(coin.value, { x: offset.x + proxy.x, y: offset.y + proxy.y })
      },
    })
  }
}

// ── Reveal ─────────────────────────────────────────────────────────────────
const reveal = () => {
  if (revealed.value) return
  revealed.value = true
  scratching = false
  auto?.kill()
  autoScratching.value = false

  const offset = spotOffset()
  const w = spot.value?.clientWidth ?? 0
  const h = spot.value?.clientHeight ?? 0
  for (let i = 0; i < 4; i++) {
    spawnFlakes(offset.x + Math.random() * w, offset.y + Math.random() * h, 14, ['#ffce74', '#fff1cc', '#f2a93b', '#ffffff'], 5)
  }

  const q = gsap.utils.selector(wrap.value)
  gsap
    .timeline()
    .to(coin.value, { autoAlpha: 0, scale: 0.4, duration: 0.25, ease: 'power2.in' })
    .to(foil.value, { autoAlpha: 0, scale: 1.06, duration: 0.45, ease: 'power2.out' }, 0)
    .fromTo(ticket.value, { scale: 1.05 }, { scale: 1, duration: 0.9, ease: 'elastic.out(1, 0.4)' }, 0)
    .fromTo(prize.value, { scale: 0.75 }, { scale: 1, duration: 0.9, ease: 'elastic.out(1, 0.45)' }, 0.05)
    .fromTo(q('.sheen'), { xPercent: -130 }, { xPercent: 130, duration: 1.1, ease: 'power2.inOut' }, 0.15)
    .fromTo(q('.stamp'), { scale: 2.4, autoAlpha: 0, rotation: -30 }, { scale: 1, autoAlpha: 1, rotation: -12, duration: 0.45, ease: 'back.out(2)' }, 0.5)

  later(() => emit('winner-selected', winner), 2400)
}

// ── Flakes ─────────────────────────────────────────────────────────────────
const spawnFlakes = (x: number, y: number, count: number, colors: string[], power = 2.2) => {
  for (let i = 0; i < count; i++) {
    flakes.push({
      x, y,
      vx: (Math.random() - 0.5) * power * 2,
      vy: -Math.random() * power,
      rot: Math.random() * Math.PI,
      vr: (Math.random() - 0.5) * 0.4,
      life: 1,
      size: 2 + Math.random() * 4,
      color: colors[Math.floor(Math.random() * colors.length)]!,
    })
  }
  if (flakes.length > 400) flakes.splice(0, flakes.length - 400)
}

const tick = (_time: number, deltaMs: number) => {
  const c = fxCtx
  const canvas = fx.value
  if (!c || !canvas) return
  const dt = Math.min(deltaMs / 16.67, 3)
  c.clearRect(0, 0, canvas.width, canvas.height)
  for (const f of flakes) {
    f.x += f.vx * dt
    f.y += f.vy * dt
    f.vy += 0.25 * dt
    f.rot += f.vr * dt
    f.life -= 0.018 * dt
    c.save()
    c.globalAlpha = Math.max(f.life, 0)
    c.translate(f.x, f.y)
    c.rotate(f.rot)
    c.fillStyle = f.color
    c.fillRect(-f.size / 2, -f.size / 4, f.size, f.size / 2)
    c.restore()
  }
  flakes = flakes.filter((f) => f.life > 0)
}

const onKeydown = (event: KeyboardEvent) => {
  if (event.key === ' ' && !(event.target instanceof HTMLButtonElement)) {
    event.preventDefault()
    scratchForMe()
  }
}

onMounted(() => {
  drawFoil()
  sizeFx()
  moveCoinX = gsap.quickTo(coin.value, 'x', { duration: 0.08, ease: 'power2.out' })
  moveCoinY = gsap.quickTo(coin.value, 'y', { duration: 0.08, ease: 'power2.out' })
  gsap.set(coin.value, { autoAlpha: 0 })
  gsap.ticker.add(tick)
  window.addEventListener('keydown', onKeydown)
})

onUnmounted(() => {
  gsap.ticker.remove(tick)
  auto?.kill()
  window.removeEventListener('keydown', onKeydown)
})
</script>

<template>
  <GameFrame emoji="🎟️" title="Scratch Card" subtitle="Scratch off the foil to see who opens standup. The name was printed before you started.">
    <template #status>
      <div class="meter" :class="{ 'meter--done': revealed }">
        <span class="meter__fill" :style="{ width: `${Math.min(cleared / REVEAL_AT, 1) * 100}%` }"></span>
      </div>
    </template>

    <div ref="wrap" class="wrap">
      <div ref="ticket" class="ticket" :class="{ 'ticket--revealed': revealed }">
        <div class="ticket__edge ticket__edge--left"></div>
        <div class="ticket__edge ticket__edge--right"></div>

        <header class="ticket__header">
          <img :src="logoUrl" alt="" class="ticket__logo" />
          <span class="ticket__brand">Standup Scratcher</span>
          <span class="ticket__serial">{{ serial }}</span>
        </header>

        <div class="ticket__body">
          <div class="ticket__copy">
            <span class="ticket__kicker">Today's prize</span>
            <span class="ticket__headline">Opening standup</span>
            <span class="ticket__fine">One winner per ticket. No purchase necessary. Prize cannot be exchanged for a day off.</span>
          </div>

          <div
            ref="spot"
            class="spot"
            @pointerenter="showCoin(true)"
            @pointerleave="showCoin(false)"
          >
            <div ref="prize" class="prize" :style="{ '--hero': personColor(winner) }">
              <Avatar :name="winner" :size="72" />
              <span class="prize__name display" :style="{ fontSize: nameSize }">{{ winner }}</span>
              <span class="prize__line">opens standup</span>
              <span class="stamp">Winner</span>
            </div>
            <canvas
              ref="foil"
              class="foil"
              @pointerdown="onPointerDown"
              @pointermove="onPointerMove"
              @pointerup="onPointerUp"
              @pointercancel="onPointerUp"
            ></canvas>
          </div>
        </div>

        <div class="sheen"></div>
      </div>

      <canvas ref="fx" class="fx"></canvas>
      <div ref="coin" class="coin"><img :src="logoUrl" alt="" /></div>
    </div>

    <template #actions>
      <AppButton variant="secondary" size="lg" icon="lightning" :disabled="revealed || autoScratching" @click="scratchForMe">
        Scratch it for me
      </AppButton>
    </template>
  </GameFrame>
</template>

<style scoped>
.meter {
  width: 220px;
  height: 6px;
  border-radius: 3px;
  background: rgba(255, 255, 255, 0.1);
  overflow: hidden;
}

.meter__fill {
  display: block;
  height: 100%;
  border-radius: 3px;
  background: linear-gradient(90deg, var(--brand-green), var(--banana));
  transition: width 0.25s var(--ease-out);
}

.meter--done .meter__fill {
  width: 100% !important;
}

.wrap {
  position: relative;
  padding: 24px;
  user-select: none;
  -webkit-user-select: none;
}

.ticket {
  position: relative;
  width: min(680px, 88vw);
  border-radius: 22px;
  overflow: hidden;
  color: #2a1c00;
  background:
    radial-gradient(120% 140% at 0% 0%, rgba(255, 255, 255, 0.55), transparent 45%),
    repeating-linear-gradient(-45deg, rgba(255, 255, 255, 0.08) 0 10px, transparent 10px 20px),
    linear-gradient(135deg, #ffe2a6 0%, var(--banana) 40%, #f2a93b 100%);
  box-shadow:
    inset 0 0 0 2px rgba(255, 255, 255, 0.5),
    inset 0 0 0 8px rgba(242, 169, 59, 0.35),
    0 40px 80px -24px rgba(0, 0, 0, 0.75),
    0 0 60px -20px rgba(255, 206, 116, 0.6);
  will-change: transform;
}

/* Perforated punch-outs on both sides */
.ticket__edge {
  position: absolute;
  top: 0;
  bottom: 0;
  width: 14px;
  background: radial-gradient(circle at center, var(--bg-0) 5px, transparent 5.5px) 0 0 / 14px 22px repeat-y;
}

.ticket__edge--left {
  left: -7px;
}

.ticket__edge--right {
  right: -7px;
}

.ticket__header {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  padding: 0.9rem 1.6rem;
  border-bottom: 2px dashed rgba(42, 28, 0, 0.25);
}

.ticket__logo {
  width: 26px;
  height: 26px;
  padding: 4px;
  border-radius: 50%;
  background: #2a1c00;
}

.ticket__brand {
  font-weight: 800;
  font-size: 1.05rem;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

.ticket__serial {
  margin-left: auto;
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 0.8rem;
  opacity: 0.65;
}

.ticket__body {
  display: grid;
  grid-template-columns: 1fr 1.35fr;
  gap: 1.4rem;
  align-items: center;
  padding: 1.4rem 1.6rem 1.6rem;
}

.ticket__copy {
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
  text-align: left;
}

.ticket__kicker {
  font-size: 0.75rem;
  font-weight: 800;
  letter-spacing: 0.16em;
  text-transform: uppercase;
  opacity: 0.7;
}

.ticket__headline {
  font-size: 1.8rem;
  font-weight: 800;
  letter-spacing: -0.02em;
  line-height: 1.05;
}

.ticket__fine {
  margin-top: 0.5rem;
  font-size: 0.72rem;
  line-height: 1.4;
  opacity: 0.6;
}

.spot {
  position: relative;
  height: 210px;
  border-radius: 16px;
  overflow: hidden;
  background: #fffaf0;
  box-shadow:
    inset 0 2px 8px rgba(0, 0, 0, 0.25),
    0 0 0 3px rgba(42, 28, 0, 0.15);
  cursor: none;
}

.prize {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 0.2rem;
  background:
    radial-gradient(circle at 50% 40%, color-mix(in srgb, var(--hero) 22%, transparent), transparent 70%),
    #fffaf0;
}

.prize__name {
  margin-top: 0.3rem;
  color: #13202d;
}

.prize__line {
  font-size: 0.85rem;
  font-weight: 700;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: #8a6a2a;
}

.stamp {
  position: absolute;
  top: 14px;
  right: 14px;
  padding: 4px 10px;
  border: 3px solid #d6343c;
  border-radius: 8px;
  color: #d6343c;
  font-weight: 800;
  font-size: 0.85rem;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  visibility: hidden;
}

.foil {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  touch-action: none;
}

.sheen {
  position: absolute;
  inset: -20% -30%;
  background: linear-gradient(105deg, transparent 40%, rgba(255, 255, 255, 0.7) 50%, transparent 60%);
  pointer-events: none;
  transform: translateX(-130%);
}

.fx {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
}

.coin {
  position: absolute;
  left: -26px;
  top: -26px;
  width: 52px;
  height: 52px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  background:
    radial-gradient(circle at 35% 30%, #fff1cc, var(--banana) 45%, #c98a22 100%);
  box-shadow:
    inset 0 0 0 3px rgba(255, 255, 255, 0.45),
    inset 0 -4px 6px rgba(120, 70, 0, 0.4),
    0 8px 18px rgba(0, 0, 0, 0.45);
  pointer-events: none;
  z-index: 3;
}

.coin img {
  width: 24px;
  height: 24px;
  filter: brightness(0) saturate(100%) opacity(0.55);
}

@media (max-width: 640px) {
  .ticket__body {
    grid-template-columns: 1fr;
  }

  .ticket__copy {
    text-align: center;
  }

  .ticket__fine,
  .ticket__serial {
    display: none;
  }
}
</style>
