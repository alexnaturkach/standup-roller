<script setup lang="ts">
import { computed, onMounted, onUnmounted, reactive, ref } from 'vue'
import AppButton from './ui/AppButton.vue'
import Avatar from './ui/Avatar.vue'
import GameFrame from './ui/GameFrame.vue'
import Icon from './ui/Icon.vue'
import { gsap } from '@/lib/motion'
import { randomInt, shuffle } from '@/lib/random'
import { useTimeouts } from '@/lib/useTimeouts'

const props = defineProps<{
  participants: string[]
}>()

const emit = defineEmits<{
  'winner-selected': [winner: string]
}>()

interface Pt { x: number; y: number }
type WireState = 'intact' | 'cut' | 'safe' | 'live'
interface Wire {
  id: number
  color: string
  label: string
  p: Pt[]
  halves: Pt[][] | null
  state: WireState
  cutBy: string | null
}

const TURN_SECONDS = 12
const W = 720
const LEFT = 150
const RIGHT = 690
const WIRE_COLORS = ['#ff4d4d', '#3d8bff', '#ffce3d', '#22c55e', '#f1f3f6', '#ff8a3d', '#a66bff', '#22c3e6', '#ff5fa2', '#9a6a3a', '#7ed957', '#56606e']

const later = useTimeouts()
const order = shuffle(props.participants)
const count = order.length
const spacing = count > 7 ? 38 : 50
const H = 70 + (count - 1) * spacing + 50
const liveWire = randomInt(count)

const wireY = (i: number) => 60 + i * spacing
const rightSlots = shuffle(Array.from({ length: count }, (_, i) => i))

const wires = reactive<Wire[]>(
  Array.from({ length: count }, (_, i) => {
    const y0 = wireY(i)
    const y1 = wireY(rightSlots[i]!)
    const sag = 14 + Math.random() * 22
    return {
      id: i,
      color: WIRE_COLORS[i % WIRE_COLORS.length]!,
      label: String.fromCharCode(65 + i),
      p: [
        { x: LEFT, y: y0 },
        { x: LEFT + 180, y: y0 + sag },
        { x: RIGHT - 180, y: y1 + sag },
        { x: RIGHT, y: y1 },
      ],
      halves: null,
      state: 'intact' as WireState,
      cutBy: null,
    }
  }),
)

const turn = ref(0)
const phase = ref<'arming' | 'choosing' | 'cutting' | 'boom'>('arming')
const remaining = ref(TURN_SECONDS)
const ledOverride = ref<string | null>(null)
const ledTone = ref<'red' | 'green' | 'amber' | 'off'>('red')
const results = reactive<Record<string, 'safe' | 'boom'>>({})
const loser = ref('')

const current = computed(() => order[turn.value] ?? '')
const ledText = computed(() => ledOverride.value ?? `0:${String(Math.ceil(remaining.value)).padStart(2, '0')}`)
const urgent = computed(() => phase.value === 'choosing' && remaining.value <= 3)

const root = ref<HTMLElement | null>(null)
const bomb = ref<HTMLElement | null>(null)
const bay = ref<HTMLElement | null>(null)
const svg = ref<SVGSVGElement | null>(null)
const fx = ref<HTMLCanvasElement | null>(null)
const snips = ref<HTMLElement | null>(null)
const snipsBlade = ref<HTMLElement | null>(null)
const led = ref<HTMLElement | null>(null)
const flash = ref<HTMLElement | null>(null)

// ── Bezier helpers ─────────────────────────────────────────────────────────
const lerp = (a: Pt, b: Pt, t: number): Pt => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t })
const bez = (p: Pt[], t: number): Pt => {
  const [a, b, c, d] = p as [Pt, Pt, Pt, Pt]
  return lerp(lerp(lerp(a, b, t), lerp(b, c, t), t), lerp(lerp(b, c, t), lerp(c, d, t), t), t)
}
const split = (p: Pt[], t: number): [Pt[], Pt[]] => {
  const [a, b, c, d] = p as [Pt, Pt, Pt, Pt]
  const ab = lerp(a, b, t)
  const bc = lerp(b, c, t)
  const cd = lerp(c, d, t)
  const abc = lerp(ab, bc, t)
  const bcd = lerp(bc, cd, t)
  const m = lerp(abc, bcd, t)
  // Each half starts at its terminal so the hang animation can treat point 0 as the anchor.
  return [
    [{ ...a }, ab, abc, { ...m }],
    [{ ...d }, cd, bcd, { ...m }],
  ]
}
const nearestT = (p: Pt[], target: Pt) => {
  let best = 0.5
  let bestDistance = Infinity
  for (let i = 8; i <= 52; i++) {
    const q = bez(p, i / 60)
    const distance = (q.x - target.x) ** 2 + (q.y - target.y) ** 2
    if (distance < bestDistance) {
      bestDistance = distance
      best = i / 60
    }
  }
  return best
}
const pathD = (p: Pt[]) => {
  const [a, b, c, d] = p as [Pt, Pt, Pt, Pt]
  return `M ${a.x} ${a.y} C ${b.x} ${b.y}, ${c.x} ${c.y}, ${d.x} ${d.y}`
}

const toSvg = (clientX: number, clientY: number): Pt => {
  const point = svg.value!.createSVGPoint()
  point.x = clientX
  point.y = clientY
  const local = point.matrixTransform(svg.value!.getScreenCTM()!.inverse())
  return { x: local.x, y: local.y }
}

const toFx = (p: Pt): Pt => {
  const point = svg.value!.createSVGPoint()
  point.x = p.x
  point.y = p.y
  const screen = point.matrixTransform(svg.value!.getScreenCTM()!)
  const rect = fx.value!.getBoundingClientRect()
  return { x: screen.x - rect.left, y: screen.y - rect.top }
}

// ── Particles ──────────────────────────────────────────────────────────────
interface Particle {
  x: number; y: number; vx: number; vy: number
  life: number; decay: number; size: number; color: string; streak: boolean
}
let particles: Particle[] = []
let fxCtx: CanvasRenderingContext2D | null = null

const emitParticles = (at: Pt, count: number, colors: string[], power: number, streak: boolean) => {
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2
    const speed = (0.3 + Math.random()) * power
    particles.push({
      x: at.x,
      y: at.y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - power * 0.25,
      life: 1,
      decay: 0.015 + Math.random() * 0.025,
      size: streak ? 1.5 + Math.random() * 1.5 : 3 + Math.random() * 9,
      color: colors[Math.floor(Math.random() * colors.length)]!,
      streak,
    })
  }
}

const sizeFx = () => {
  const canvas = fx.value
  if (!canvas) return
  const dpr = Math.min(window.devicePixelRatio || 1, 2)
  canvas.width = canvas.clientWidth * dpr
  canvas.height = canvas.clientHeight * dpr
  fxCtx = canvas.getContext('2d')
  fxCtx?.setTransform(dpr, 0, 0, dpr, 0, 0)
}

const drawParticles = (dt: number) => {
  const c = fxCtx
  const canvas = fx.value
  if (!c || !canvas) return
  c.clearRect(0, 0, canvas.width, canvas.height)
  for (const p of particles) {
    p.x += p.vx * dt
    p.y += p.vy * dt
    p.vy += (p.streak ? 0.3 : 0.22) * dt
    p.vx *= 0.985
    p.life -= p.decay * dt
    c.globalAlpha = Math.max(p.life, 0)
    if (p.streak) {
      c.strokeStyle = p.color
      c.lineWidth = p.size
      c.lineCap = 'round'
      c.beginPath()
      c.moveTo(p.x, p.y)
      c.lineTo(p.x - p.vx * 2.2, p.y - p.vy * 2.2)
      c.stroke()
    } else {
      c.fillStyle = p.color
      c.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size * 0.7)
    }
  }
  c.globalAlpha = 1
  particles = particles.filter((p) => p.life > 0)
}

// ── Turn timer ─────────────────────────────────────────────────────────────
let lastWhole = TURN_SECONDS

const pulseLed = () => {
  gsap.fromTo(led.value, { scale: 1.06 }, { scale: 1, duration: 0.35, ease: 'power3.out' })
}

const tick = (_time: number, deltaMs: number) => {
  drawParticles(Math.min(deltaMs / 16.67, 3))
  if (phase.value !== 'choosing') return
  remaining.value = Math.max(0, remaining.value - deltaMs / 1000)
  const whole = Math.ceil(remaining.value)
  if (whole !== lastWhole) {
    lastWhole = whole
    pulseLed()
  }
  if (remaining.value <= 0) cutForMe()
}

const startTurn = () => {
  remaining.value = TURN_SECONDS
  lastWhole = TURN_SECONDS
  ledOverride.value = null
  ledTone.value = 'red'
  phase.value = 'choosing'
}

// ── Cutting ────────────────────────────────────────────────────────────────
const hang = (half: Pt[], dir: 1 | -1) => {
  const [anchor, c1, c2, end] = half as [Pt, Pt, Pt, Pt]
  const reach = Math.min(Math.abs(end.x - anchor.x), 220)
  const target = { x: anchor.x + dir * reach * 0.26, y: anchor.y + Math.min(84, 38 + reach * 0.24) }
  const spring = { duration: 1.4, ease: 'elastic.out(1, 0.3)' }
  gsap.to(end, { ...target, ...spring })
  gsap.to(c1, { x: anchor.x + dir * reach * 0.32, y: anchor.y + 4, ...spring })
  gsap.to(c2, { x: target.x + dir * 8, y: target.y - 36, ...spring })
}

const cutWire = (wire: Wire, at?: Pt) => {
  if (phase.value !== 'choosing' || wire.state !== 'intact') return
  phase.value = 'cutting'
  const who = current.value
  const t = at ? nearestT(wire.p, at) : 0.35 + Math.random() * 0.3
  const halves = split(wire.p, t)
  wire.state = 'cut'
  wire.cutBy = who
  wire.halves = halves
  const cutPoint = halves[0][3]!

  gsap.fromTo(snipsBlade.value, { rotation: -30, scale: 1.25 }, { rotation: 0, scale: 1, duration: 0.35, ease: 'back.out(4)' })
  const spot = toFx(cutPoint)
  emitParticles(spot, 26, ['#fff6c2', '#ffce3d', '#ff8a3d', '#ffffff'], 6, true)
  gsap.fromTo(bomb.value, { y: 3 }, { y: 0, duration: 0.3, ease: 'elastic.out(1, 0.3)' })

  // The wire halves are reactive, so tweening their points redraws the paths.
  const live = wires.find((w) => w.id === wire.id)!
  hang(live.halves![0]!, 1)
  hang(live.halves![1]!, -1)

  ledOverride.value = '- -'
  ledTone.value = 'amber'
  later(() => (wire.id === liveWire ? detonate(live, who) : defuse(live, who)), 700)
}

const cutForMe = () => {
  const intact = wires.filter((w) => w.state === 'intact')
  const pick = intact[randomInt(intact.length)]
  if (pick) cutWire(pick)
}

const defuse = (wire: Wire, who: string) => {
  wire.state = 'safe'
  results[who] = 'safe'
  ledOverride.value = 'SAFE'
  ledTone.value = 'green'
  pulseLed()
  later(() => {
    turn.value++
    startTurn()
  }, 1000)
}

const detonate = (wire: Wire, who: string) => {
  ledTone.value = 'red'
  const steps = ['0:03', '0:02', '0:01']
  steps.forEach((text, i) => later(() => {
    ledOverride.value = text
    pulseLed()
    gsap.fromTo(bomb.value, { x: -3 }, { x: 0, duration: 0.25, ease: 'elastic.out(1, 0.2)' })
  }, i * 330))
  later(() => boom(wire, who), steps.length * 330 + 120)
}

const boom = (wire: Wire, who: string) => {
  phase.value = 'boom'
  wire.state = 'live'
  results[who] = 'boom'
  loser.value = who
  ledOverride.value = ''
  ledTone.value = 'off'

  const rect = fx.value!.getBoundingClientRect()
  const center = { x: rect.width / 2, y: rect.height / 2 }
  emitParticles(center, 90, ['#ff4d4d', '#ff8a3d', '#ffce3d', '#3a3f47', '#20252c'], 15, false)
  emitParticles(center, 60, ['#fff6c2', '#ffce3d', '#ffffff'], 18, true)

  const q = gsap.utils.selector(root.value)
  gsap
    .timeline()
    .fromTo(flash.value, { autoAlpha: 1 }, { autoAlpha: 0, duration: 0.7, ease: 'power2.out' })
    .fromTo(
      bomb.value,
      { x: 0 },
      {
        keyframes: Array.from({ length: 10 }, (_, i) => ({
          x: (Math.random() - 0.5) * 36 * (1 - i / 10),
          y: (Math.random() - 0.5) * 24 * (1 - i / 10),
          rotation: (Math.random() - 0.5) * 4 * (1 - i / 10),
        })).concat([{ x: 0, y: 0, rotation: 0 }]),
        duration: 0.7,
        ease: 'none',
      },
      0,
    )
    .fromTo(
      q('.smoke'),
      { scale: 0.2, autoAlpha: 0.9, x: 0, y: 0 },
      {
        scale: () => 2.5 + Math.random() * 2.5,
        x: () => (Math.random() - 0.5) * 420,
        y: () => -60 - Math.random() * 220,
        autoAlpha: 0,
        duration: () => 1.6 + Math.random() * 1.2,
        ease: 'power2.out',
        stagger: 0.03,
      },
      0,
    )
    .fromTo(q('.verdict'), { autoAlpha: 0, y: 24, scale: 0.9 }, { autoAlpha: 1, y: 0, scale: 1, duration: 0.6, ease: 'back.out(2)' }, 0.5)

  later(() => emit('winner-selected', who), 2800)
}

// ── Input ──────────────────────────────────────────────────────────────────
const onWireClick = (wire: Wire, event: PointerEvent) => cutWire(wire, toSvg(event.clientX, event.clientY))

let moveX: ((v: number) => void) | null = null
let moveY: ((v: number) => void) | null = null

const onBayMove = (event: PointerEvent) => {
  const rect = bay.value!.getBoundingClientRect()
  moveX?.(event.clientX - rect.left)
  moveY?.(event.clientY - rect.top)
}

const showSnips = (visible: boolean) => gsap.to(snips.value, { autoAlpha: visible ? 1 : 0, duration: 0.15 })

const onKeydown = (event: KeyboardEvent) => {
  if (event.key === ' ' && !(event.target instanceof HTMLButtonElement)) {
    event.preventDefault()
    cutForMe()
  }
}

onMounted(() => {
  sizeFx()
  moveX = gsap.quickTo(snips.value, 'x', { duration: 0.1, ease: 'power2.out' })
  moveY = gsap.quickTo(snips.value, 'y', { duration: 0.1, ease: 'power2.out' })
  gsap.set(snips.value, { autoAlpha: 0 })
  gsap.ticker.add(tick)
  window.addEventListener('keydown', onKeydown)
  window.addEventListener('resize', sizeFx)

  const q = gsap.utils.selector(root.value)
  gsap
    .timeline({ delay: 0.5, onComplete: startTurn })
    .fromTo(q('.wire__draw'), { strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: 0.7, ease: 'power2.inOut', stagger: 0.07 })
    .fromTo(q('.plate'), { autoAlpha: 0, x: -14 }, { autoAlpha: 1, x: 0, duration: 0.4, ease: 'back.out(2)', stagger: 0.05 }, 0.2)
    .set(q('.wire__draw'), { clearProps: 'strokeDasharray,strokeDashoffset' })
})

onUnmounted(() => {
  gsap.ticker.remove(tick)
  window.removeEventListener('keydown', onKeydown)
  window.removeEventListener('resize', sizeFx)
})
</script>

<template>
  <GameFrame emoji="💣" title="Cut the Wire" subtitle="Take turns cutting a wire. One of them is live. Whoever cuts it opens standup.">
    <template #status>
      <div class="order">
        <div
          v-for="(name, i) in order"
          :key="name"
          class="order__person"
          :class="{
            'order__person--current': name === current && phase !== 'boom',
            'order__person--safe': results[name] === 'safe',
            'order__person--boom': results[name] === 'boom',
            'order__person--waiting': i > turn,
          }"
        >
          <Avatar :name="name" :size="name === current ? 40 : 32" :dim="results[name] === 'safe'" />
          <span v-if="results[name] === 'safe'" class="order__badge"><Icon type="check" /></span>
        </div>
      </div>
    </template>

    <div ref="root" class="arena">
      <canvas ref="fx" class="fx"></canvas>

      <div ref="bomb" class="bomb" :class="{ 'bomb--scorched': phase === 'boom' }">
        <span class="rivet rivet--tl"></span>
        <span class="rivet rivet--tr"></span>
        <span class="rivet rivet--bl"></span>
        <span class="rivet rivet--br"></span>

        <header class="bomb__top">
          <div class="bomb__label">
            <span class="bomb__model">Standup device</span>
            <span class="bomb__sub">Model PP-{{ count }} · do not shake</span>
          </div>
          <div ref="led" class="led" :class="`led--${ledTone}`">
            <span class="led__ghost">8:88</span>
            <span class="led__text">{{ ledText }}</span>
          </div>
          <span class="beacon" :class="{ 'beacon--urgent': urgent || ledOverride === '0:01', 'beacon--off': phase === 'boom' }">
            <span class="beacon__light"></span>
          </span>
        </header>

        <div
          ref="bay"
          class="bay"
          :class="{ 'bay--armed': phase === 'choosing' }"
          @pointermove="onBayMove"
          @pointerenter="showSnips(phase === 'choosing')"
          @pointerleave="showSnips(false)"
        >
          <div class="plates">
            <div
              v-for="wire in wires"
              :key="wire.id"
              class="plate"
              :class="`plate--${wire.state}`"
              :style="{ top: `${(wire.p[0]!.y / H) * 100}%` }"
            >
              <Transition name="flip" mode="out-in">
                <span v-if="wire.state === 'safe' || wire.state === 'live'" :key="'who'" class="plate__who">
                  <Avatar :name="wire.cutBy!" :size="22" />
                  <span>{{ wire.cutBy }}</span>
                </span>
                <span v-else :key="'label'" class="plate__label">
                  <span class="plate__swatch" :style="{ background: wire.color }"></span>
                  Wire {{ wire.label }}
                </span>
              </Transition>
            </div>
          </div>

          <svg ref="svg" class="wires" :viewBox="`0 0 ${W} ${H}`">
            <rect :x="LEFT - 22" y="20" width="26" :height="H - 40" rx="7" class="terminal" />
            <rect :x="RIGHT - 4" y="20" width="26" :height="H - 40" rx="7" class="terminal" />

            <g
              v-for="wire in wires"
              :key="wire.id"
              class="wire"
              :class="`wire--${wire.state}`"
              :style="{ '--wire': wire.color }"
            >
              <template v-for="(segment, s) in wire.halves ?? [wire.p]" :key="s">
                <path :d="pathD(segment)" class="wire__shadow wire__draw" pathLength="1" />
                <path :d="pathD(segment)" class="wire__main wire__draw" pathLength="1" />
                <path :d="pathD(segment)" class="wire__shine wire__draw" pathLength="1" />
                <circle v-if="wire.halves" :cx="segment[3]!.x" :cy="segment[3]!.y" r="4.5" class="wire__copper" />
              </template>
              <path
                v-if="!wire.halves"
                :d="pathD(wire.p)"
                class="wire__hit"
                @pointerdown="onWireClick(wire, $event)"
              />
            </g>

            <g v-for="wire in wires" :key="`screws-${wire.id}`">
              <circle :cx="LEFT - 9" :cy="wire.p[0]!.y" r="6" class="screw" />
              <circle :cx="RIGHT + 9" :cy="wire.p[3]!.y" r="6" class="screw" />
            </g>
          </svg>

          <div ref="snips" class="snips"><span ref="snipsBlade" class="snips__blade">✂️</span></div>
        </div>
      </div>

      <span v-for="n in 14" :key="n" class="smoke"></span>

      <div class="verdict">
        <Avatar v-if="loser" :name="loser" :size="40" />
        <span><strong>{{ loser }}</strong> cut the live wire</span>
      </div>
    </div>

    <template #actions>
      <p v-if="phase !== 'boom'" class="turn-line">
        <strong>{{ current }}</strong>, pick a wire
      </p>
      <AppButton variant="secondary" size="lg" icon="lightning" :disabled="phase !== 'choosing'" @click="cutForMe">
        Cut one for me
      </AppButton>
    </template>

    <Teleport to="body">
      <div ref="flash" class="flash"></div>
    </Teleport>
  </GameFrame>
</template>

<style scoped>
.order {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  min-height: 48px;
}

.order__person {
  position: relative;
  display: inline-flex;
  border-radius: 50%;
  transition:
    opacity 0.3s ease,
    box-shadow 0.3s ease;
}

.order__person--waiting {
  opacity: 0.55;
}

.order__person--current {
  box-shadow:
    0 0 0 3px var(--bg-0),
    0 0 0 5px var(--brand-red),
    0 0 24px rgba(255, 99, 99, 0.6);
}

.order__person--boom {
  box-shadow:
    0 0 0 3px var(--bg-0),
    0 0 0 5px var(--brand-red);
}

.order__badge {
  position: absolute;
  right: -4px;
  bottom: -4px;
  width: 18px;
  height: 18px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 11px;
  color: #04261b;
  background: var(--brand-green);
  box-shadow: 0 0 0 2px var(--bg-0);
}

.arena {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  user-select: none;
  -webkit-user-select: none;
}

.fx {
  position: absolute;
  inset: -140px;
  width: calc(100% + 280px);
  height: calc(100% + 280px);
  pointer-events: none;
  z-index: 3;
}

.bomb {
  position: relative;
  width: min(780px, 92vw);
  padding: 14px;
  border-radius: 22px;
  background:
    linear-gradient(180deg, rgba(255, 255, 255, 0.08), transparent 30%),
    linear-gradient(160deg, #2c333d, #1a1f26 60%, #14181e);
  box-shadow:
    inset 0 0 0 1px rgba(255, 255, 255, 0.08),
    inset 0 -6px 14px rgba(0, 0, 0, 0.5),
    0 40px 80px -30px rgba(0, 0, 0, 0.9),
    0 0 80px -30px rgba(255, 59, 59, 0.45);
  will-change: transform;
}

/* Hazard stripes along the top edge */
.bomb::before {
  content: '';
  position: absolute;
  left: 22px;
  right: 22px;
  top: 0;
  height: 6px;
  border-radius: 0 0 4px 4px;
  background: repeating-linear-gradient(-45deg, #ffce3d 0 10px, #1a1f26 10px 20px);
  opacity: 0.85;
}

.bomb--scorched {
  filter: saturate(0.4) brightness(0.65);
  transition: filter 1.2s ease;
}

.rivet {
  position: absolute;
  width: 9px;
  height: 9px;
  border-radius: 50%;
  background: radial-gradient(circle at 35% 30%, #a9b3bf, #4b5563 70%);
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.6);
}

.rivet--tl { top: 10px; left: 10px; }
.rivet--tr { top: 10px; right: 10px; }
.rivet--bl { bottom: 10px; left: 10px; }
.rivet--br { bottom: 10px; right: 10px; }

.bomb__top {
  display: flex;
  align-items: center;
  gap: 1rem;
  padding: 0.6rem 1.2rem 0.9rem;
}

.bomb__label {
  display: flex;
  flex-direction: column;
  text-align: left;
  margin-right: auto;
}

.bomb__model {
  font-weight: 800;
  font-size: 0.95rem;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: #d5dbe3;
}

.bomb__sub {
  font-size: 0.72rem;
  letter-spacing: 0.06em;
  color: var(--text-faint);
}

.led {
  position: relative;
  min-width: 132px;
  padding: 6px 14px;
  border-radius: 10px;
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 2.1rem;
  font-weight: 700;
  line-height: 1;
  text-align: right;
  background: #0b0d10;
  box-shadow:
    inset 0 2px 8px rgba(0, 0, 0, 0.9),
    0 0 0 2px #39414b;
  color: var(--led);
  --led: #ff3b3b;
}

.led--green { --led: #2bff88; }
.led--amber { --led: #ffb020; }
.led--off { --led: transparent; }

.led__ghost {
  position: absolute;
  inset: 6px 14px;
  color: rgba(255, 255, 255, 0.04);
}

.led__text {
  position: relative;
  text-shadow:
    0 0 6px var(--led),
    0 0 18px var(--led);
}

.beacon {
  width: 26px;
  height: 26px;
  border-radius: 50%;
  padding: 4px;
  background: #3a424c;
  box-shadow: inset 0 2px 4px rgba(0, 0, 0, 0.7);
}

.beacon__light {
  display: block;
  width: 100%;
  height: 100%;
  border-radius: 50%;
  background: radial-gradient(circle at 35% 30%, #ffb3b3, #ff2b2b 60%);
  animation: blink 1s steps(1, end) infinite;
}

.beacon--urgent .beacon__light {
  animation-duration: 0.25s;
}

.beacon--off .beacon__light {
  animation: none;
  background: #3a1d1d;
}

.bay {
  position: relative;
  border-radius: 14px;
  background:
    radial-gradient(120% 90% at 50% 0%, rgba(255, 255, 255, 0.04), transparent 60%),
    #0e1217;
  box-shadow:
    inset 0 3px 14px rgba(0, 0, 0, 0.85),
    inset 0 0 0 1px rgba(255, 255, 255, 0.04);
}

.bay--armed {
  cursor: none;
}

.plates {
  position: absolute;
  left: 0;
  top: 0;
  bottom: 0;
  width: calc(122 / 720 * 100%);
  pointer-events: none;
}

.plate {
  position: absolute;
  left: 12px;
  right: 6px;
  translate: 0 -50%;
  height: 30px;
  display: flex;
  align-items: center;
  perspective: 300px;
}

.plate__label,
.plate__who {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  width: 100%;
  height: 100%;
  padding: 0 8px;
  border-radius: 8px;
  font-size: 0.78rem;
  font-weight: 700;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.plate__label {
  color: var(--text-dim);
  background: rgba(255, 255, 255, 0.04);
  box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.06);
}

.plate__swatch {
  width: 10px;
  height: 10px;
  flex-shrink: 0;
  border-radius: 3px;
}

.plate--cut .plate__label {
  color: var(--banana);
}

.plate__who {
  padding-left: 4px;
}

.plate--safe .plate__who {
  color: #b9ffd9;
  background: rgba(0, 181, 132, 0.22);
  box-shadow: inset 0 0 0 1px rgba(0, 181, 132, 0.6);
}

.plate--live .plate__who {
  color: #fff;
  background: rgba(255, 59, 59, 0.4);
  box-shadow:
    inset 0 0 0 1px #ff6363,
    0 0 18px rgba(255, 59, 59, 0.6);
}

.flip-enter-active,
.flip-leave-active {
  transition:
    transform 0.22s var(--ease-out),
    opacity 0.22s ease;
}

.flip-enter-from {
  transform: rotateX(-90deg);
  opacity: 0;
}

.flip-leave-to {
  transform: rotateX(90deg);
  opacity: 0;
}

.wires {
  display: block;
  width: 100%;
  height: auto;
  overflow: visible;
}

.terminal {
  fill: #2a3039;
  stroke: rgba(255, 255, 255, 0.08);
}

.screw {
  fill: #9aa4b1;
  stroke: #2a3039;
  stroke-width: 2;
}

.wire path {
  fill: none;
  stroke-linecap: round;
}

.wire__draw {
  stroke-dasharray: 1;
}

.wire__shadow {
  stroke: rgba(0, 0, 0, 0.55);
  stroke-width: 11;
  transform: translateY(4px);
}

.wire__main {
  stroke: var(--wire);
  stroke-width: 9;
  transition:
    stroke-width 0.15s ease,
    filter 0.15s ease;
}

.wire__shine {
  stroke: rgba(255, 255, 255, 0.4);
  stroke-width: 2.5;
  transform: translateY(-2px);
  pointer-events: none;
}

.wire__hit {
  stroke: transparent;
  stroke-width: 26;
  cursor: none;
}

.bay--armed .wire--intact:hover .wire__main {
  stroke-width: 12;
  filter: drop-shadow(0 0 8px var(--wire));
}

.wire--safe .wire__main {
  filter: saturate(0.5) brightness(0.75);
}

.wire--live .wire__main {
  stroke: #ff3b3b;
  filter: drop-shadow(0 0 10px #ff3b3b);
}

.wire__copper {
  fill: #e5a253;
  stroke: #8a5414;
  stroke-width: 1.5;
}

.snips {
  position: absolute;
  left: -20px;
  top: -20px;
  width: 40px;
  height: 40px;
  pointer-events: none;
  z-index: 2;
}

.snips__blade {
  display: block;
  font-size: 34px;
  line-height: 40px;
  filter: drop-shadow(0 4px 6px rgba(0, 0, 0, 0.6));
}

.smoke {
  position: absolute;
  left: 50%;
  top: 50%;
  width: 120px;
  height: 120px;
  margin: -60px 0 0 -60px;
  border-radius: 50%;
  background: radial-gradient(circle, rgba(120, 126, 135, 0.85), rgba(60, 64, 70, 0.4) 55%, transparent 70%);
  filter: blur(6px);
  pointer-events: none;
  visibility: hidden;
  z-index: 4;
}

.verdict {
  position: absolute;
  left: 50%;
  top: 50%;
  translate: -50% -50%;
  display: inline-flex;
  align-items: center;
  gap: 0.7rem;
  padding: 0.8rem 1.4rem 0.8rem 0.8rem;
  border-radius: 999px;
  font-size: 1.3rem;
  white-space: nowrap;
  color: #fff;
  background: rgba(30, 8, 8, 0.85);
  box-shadow:
    inset 0 0 0 1px rgba(255, 99, 99, 0.7),
    0 20px 60px -10px rgba(255, 59, 59, 0.6);
  backdrop-filter: blur(8px);
  visibility: hidden;
  z-index: 5;
}

.turn-line {
  font-size: 1.05rem;
  color: var(--text-dim);
}

.turn-line strong {
  color: var(--text);
}

.flash {
  position: fixed;
  inset: 0;
  background: radial-gradient(circle, #fff, #ffe0b0 60%, #ff8a3d);
  pointer-events: none;
  visibility: hidden;
  z-index: 100;
}

@keyframes blink {
  50% {
    opacity: 0.15;
  }
}

@media (max-width: 640px) {
  .bomb__sub {
    display: none;
  }

  .led {
    min-width: 96px;
    font-size: 1.5rem;
  }

  .plate__label {
    font-size: 0;
    gap: 0;
  }

  .plate__who > span:last-child {
    display: none;
  }

  /* The wires render at about 40% size on a phone, so give fingers a wider target. */
  .wire__hit {
    stroke-width: 46;
  }
}
</style>
