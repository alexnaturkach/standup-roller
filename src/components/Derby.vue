<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import AppButton from './ui/AppButton.vue'
import Avatar from './ui/Avatar.vue'
import GameFrame from './ui/GameFrame.vue'
import { gsap } from '@/lib/motion'
import { personColor } from '@/lib/palette'
import { shuffle } from '@/lib/random'
import { BASE_SPEED, createRunners, stepRace, type Runner } from '@/lib/race'
import { useTimeouts } from '@/lib/useTimeouts'

const props = defineProps<{
  participants: string[]
}>()

const emit = defineEmits<{
  'winner-selected': [winner: string]
}>()

const ORDINALS = ['1st', '2nd', '3rd']

const later = useTimeouts()
const lanes = shuffle(props.participants)
const laneHeight = lanes.length <= 6 ? 66 : lanes.length <= 9 ? 50 : 42
const runnerSize = Math.round(laneHeight * 0.68)

const runners = createRunners(lanes)

const phase = ref<'ready' | 'gate' | 'racing' | 'photo' | 'done'>('ready')
const lights = ref(0)
const ranking = ref<string[]>([...lanes])
const finishOrder = ref<string[]>([])
const surging = ref<string[]>([])
const commentary = ref('Runners are in the gate')
const commentaryKey = ref(0)
const photoMargin = ref('')

const winner = computed(() => finishOrder.value[0] ?? '')
const placeOf = (name: string) => {
  const done = finishOrder.value.indexOf(name)
  return done >= 0 ? done : ranking.value.indexOf(name)
}

const root = ref<HTMLElement | null>(null)
const track = ref<HTMLElement | null>(null)
const dust = ref<HTMLCanvasElement | null>(null)

let startX = 0
let finishX = 0
const timeScale = { value: 1 }
let elapsed = 0
let lastCommentary = -10
let leader = ''
let saidHalfway = false
let saidStretch = false
let runnerEls: HTMLElement[] = []
let bobEls: HTMLElement[] = []

// ── Commentary ─────────────────────────────────────────────────────────────
const say = (text: string, force = false) => {
  if (!force && elapsed - lastCommentary < 1.1) return
  lastCommentary = elapsed
  commentary.value = text
  commentaryKey.value++
}

// ── Dust ───────────────────────────────────────────────────────────────────
interface Puff { x: number; y: number; vx: number; vy: number; r: number; life: number }
let puffs: Puff[] = []
let dustCtx: CanvasRenderingContext2D | null = null

const measure = () => {
  const el = track.value
  const canvas = dust.value
  if (!el || !canvas) return
  startX = 14
  finishX = el.clientWidth - 30 - runnerSize
  const dpr = Math.min(window.devicePixelRatio || 1, 2)
  canvas.width = el.clientWidth * dpr
  canvas.height = el.clientHeight * dpr
  dustCtx = canvas.getContext('2d')
  dustCtx?.setTransform(dpr, 0, 0, dpr, 0, 0)
}

const xOf = (r: Runner) => startX + Math.min(r.pos, 1.06) * (finishX - startX)

const drawDust = (dt: number) => {
  const c = dustCtx
  const canvas = dust.value
  if (!c || !canvas) return
  c.clearRect(0, 0, canvas.width, canvas.height)
  for (const p of puffs) {
    p.x += p.vx * dt * 60
    p.y += p.vy * dt * 60
    p.r += dt * 18
    p.life -= dt * 1.6
    c.globalAlpha = Math.max(p.life, 0) * 0.35
    c.fillStyle = '#d9c9a3'
    c.beginPath()
    c.arc(p.x, p.y, p.r, 0, Math.PI * 2)
    c.fill()
  }
  c.globalAlpha = 1
  puffs = puffs.filter((p) => p.life > 0)
}

// ── Race simulation ────────────────────────────────────────────────────────
const step = (dt: number) => {
  const { surgeStarted, surgeEnded, crossed } = stepRace(runners, elapsed, dt)
  for (const r of surgeStarted) {
    surging.value = [...surging.value, r.name]
    if (r.pos > 0.1 && r.pos < 0.9) say(`${r.name} is surging!`)
  }
  if (surgeEnded.length) surging.value = surging.value.filter((n) => !surgeEnded.some((r) => r.name === n))

  for (const r of runners) {
    if (r.finished || Math.random() >= r.speed * dt * 40) continue
    puffs.push({
      x: xOf(r) + 4,
      y: r.lane * laneHeight + laneHeight * 0.78,
      vx: -1 - Math.random() * 1.5,
      vy: -0.3 - Math.random() * 0.4,
      r: 2 + Math.random() * 3,
      life: 1,
    })
  }

  crossed.forEach(cross)
}

const cross = (r: Runner) => {
  surging.value = surging.value.filter((n) => n !== r.name)
  finishOrder.value = [...finishOrder.value, r.name]
  if (finishOrder.value.length > 1) return

  const chasers = runners.filter((o) => !o.finished).sort((a, b) => b.pos - a.pos)
  const gap = chasers[0] ? 1 - chasers[0].pos : 1
  photoMargin.value = gap < 0.012 ? 'by a nose' : gap < 0.03 ? 'by a head' : gap < 0.07 ? 'by a length' : 'by a mile'
  breakRibbon()

  if (phase.value === 'photo') {
    photoFinish(r.name)
  } else {
    phase.value = 'done'
    say(`${r.name} wins it ${photoMargin.value}!`, true)
    later(() => emit('winner-selected', r.name), 2800)
  }
}

const photoFinish = (name: string) => {
  timeScale.value = 0
  const q = gsap.utils.selector(root.value)
  say(`Photo finish… ${name}!`, true)
  gsap
    .timeline()
    .fromTo(q('.flash'), { autoAlpha: 0.95 }, { autoAlpha: 0, duration: 0.6, ease: 'power2.out' })
    .fromTo(q('.photo'), { autoAlpha: 0, scale: 1.15, rotation: -4 }, { autoAlpha: 1, scale: 1, rotation: -2, duration: 0.5, ease: 'back.out(2)' }, 0.1)
    .to(timeScale, { value: 1, duration: 0.8, ease: 'power2.in' }, 1.6)
    .call(() => {
      phase.value = 'done'
    }, [], 1.6)
  later(() => emit('winner-selected', name), 3800)
}

const breakRibbon = () => {
  const q = gsap.utils.selector(root.value)
  gsap.to(q('.ribbon__half--top'), { rotation: -62, duration: 1.2, ease: 'elastic.out(1, 0.35)' })
  gsap.to(q('.ribbon__half--bottom'), { rotation: 58, duration: 1.2, ease: 'elastic.out(1, 0.35)' })
}

const updateRanking = () => {
  const order = [...runners].sort((a, b) => b.pos - a.pos).map((r) => r.name)
  ranking.value = order
  const top = runners.find((r) => r.name === order[0])
  const second = runners.find((r) => r.name === order[1])
  if (!top) return

  if (order[0] !== leader && top.pos > 0.06 && !top.finished) {
    leader = order[0]!
    say(`${leader} takes the lead!`)
  }
  if (!saidHalfway && top.pos > 0.5) {
    saidHalfway = true
    say(`Halfway, and it's ${leader} in front`, true)
  }
  if (!saidStretch && top.pos > 0.8) {
    saidStretch = true
    say('Into the final stretch!', true)
  }
  if (second && top.pos > 0.3 && top.pos - second.pos < 0.008) say(`Neck and neck: ${top.name} and ${second.name}!`)

  // A tight finish switches to slow motion until someone crosses.
  if (phase.value === 'racing' && second && top.pos > 0.94 && top.pos - second.pos < 0.022) {
    phase.value = 'photo'
    gsap.to(timeScale, { value: 0.22, duration: 0.35, ease: 'power2.out' })
  }
}

let rankTimer = 0
const tick = (_time: number, deltaMs: number) => {
  // Long frames are split into small steps so a slow device doesn't slow the race down.
  const dt = Math.min(deltaMs / 1000, 0.5) * timeScale.value
  const steps = Math.ceil(dt / (1 / 60))
  for (let i = 0; i < steps; i++) {
    if (!(phase.value === 'racing' || phase.value === 'photo' || (phase.value === 'done' && runners.some((r) => r.pos < 1.06)))) break
    const slice = dt / steps
    elapsed += slice
    step(slice)
    rankTimer += slice
    if (rankTimer > 0.15 && !finishOrder.value.length) {
      rankTimer = 0
      updateRanking()
    }
  }
  runners.forEach((r, i) => {
    const el = runnerEls[i]
    const bob = bobEls[i]
    if (!el || !bob) return
    el.style.transform = `translate3d(${xOf(r)}px, 0, 0)`
    const gallop = r.speed > 0.01 ? Math.abs(Math.sin(r.stride)) : 0
    bob.style.transform = `translateY(${-gallop * laneHeight * 0.12}px) rotate(${(gallop - 0.5) * 8 * Math.min(r.speed / BASE_SPEED, 1)}deg)`
  })
  drawDust(Math.min(dt, 0.05))
}

// ── Start ──────────────────────────────────────────────────────────────────
const start = () => {
  if (phase.value !== 'ready') return
  phase.value = 'gate'
  commentary.value = 'And they’re under starter’s orders…'
  commentaryKey.value++
  const q = gsap.utils.selector(root.value)
  const tl = gsap.timeline()
  ;[1, 2, 3].forEach((n) => {
    tl.call(() => {
      lights.value = n
    }).fromTo(q(`.light:nth-child(${n})`), { scale: 1.35 }, { scale: 1, duration: 0.3, ease: 'back.out(3)' })
      .to({}, { duration: 0.45 })
  })
  tl.call(() => {
    lights.value = 4
    phase.value = 'racing'
    say('And they’re off!', true)
  })
    .to(q('.gate__bar'), { y: (i: number) => -(i + 1) * laneHeight - 8, duration: 0.35, ease: 'power3.in', stagger: 0.02 }, '<')
    .fromTo(q('.lights'), { scale: 1.1 }, { scale: 1, duration: 0.4, ease: 'elastic.out(1, 0.4)' }, '<')
}

const onKeydown = (event: KeyboardEvent) => {
  if (event.key === ' ' && !(event.target instanceof HTMLButtonElement)) {
    event.preventDefault()
    start()
  }
}

onMounted(() => {
  measure()
  runnerEls = Array.from(root.value?.querySelectorAll<HTMLElement>('.runner') ?? [])
  bobEls = Array.from(root.value?.querySelectorAll<HTMLElement>('.runner__bob') ?? [])
  gsap.ticker.add(tick)
  window.addEventListener('resize', measure)
  window.addEventListener('keydown', onKeydown)
})

onUnmounted(() => {
  gsap.ticker.remove(tick)
  gsap.killTweensOf(timeScale)
  window.removeEventListener('resize', measure)
  window.removeEventListener('keydown', onKeydown)
})
</script>

<template>
  <GameFrame emoji="🏇" title="Standup Derby" subtitle="Everyone gets a lane and the same odds. The winner opens standup.">
    <template #status>
      <div class="broadcast">
        <span class="broadcast__live">Live</span>
        <Transition name="line" mode="out-in">
          <span :key="commentaryKey" class="broadcast__line">{{ commentary }}</span>
        </Transition>
      </div>
    </template>

    <div ref="root" class="derby" :class="{ 'derby--photo': phase === 'photo' }" :style="{ '--lane-h': `${laneHeight}px` }">
      <div class="labels">
        <div
          v-for="(name, lane) in lanes"
          :key="name"
          class="label"
          :class="{
            'label--leader': phase !== 'ready' && placeOf(name) === 0,
            'label--winner': winner === name,
          }"
        >
          <span class="label__number">{{ lane + 1 }}</span>
          <span class="label__name">{{ name }}</span>
          <span class="label__place">{{ phase === 'ready' || phase === 'gate' ? '' : ORDINALS[placeOf(name)] ?? `${placeOf(name) + 1}th` }}</span>
        </div>
      </div>

      <div ref="track" class="track">
        <div v-for="name in lanes" :key="name" class="lane" :class="{ 'lane--winner': winner === name }"></div>
        <div class="marker" style="left: 25%"><span>¼</span></div>
        <div class="marker" style="left: 50%"><span>½</span></div>
        <div class="marker" style="left: 75%"><span>¾</span></div>
        <div class="finish"></div>
        <div class="ribbon">
          <span class="ribbon__half ribbon__half--top"></span>
          <span class="ribbon__half ribbon__half--bottom"></span>
        </div>

        <canvas ref="dust" class="dust"></canvas>

        <div
          v-for="name in lanes"
          :key="name"
          class="runner"
          :class="{ 'runner--surge': surging.includes(name), 'runner--winner': winner === name }"
          :style="{ top: `${lanes.indexOf(name) * laneHeight + (laneHeight - runnerSize) / 2}px`, '--glow': personColor(name) }"
        >
          <span class="runner__trail"></span>
          <span class="runner__bob"><Avatar :name="name" :size="runnerSize" /></span>
        </div>

        <div class="gate">
          <span v-for="name in lanes" :key="name" class="gate__bar"></span>
        </div>

        <div class="lights" :class="{ 'lights--go': lights === 4 }">
          <span v-for="n in 3" :key="n" class="light" :class="{ 'light--on': lights >= n }"></span>
        </div>

        <div class="flash"></div>
        <div class="photo">
          <span class="photo__kicker">Photo finish</span>
          <span class="photo__name display">{{ winner }}</span>
          <span class="photo__margin">{{ photoMargin }}</span>
        </div>
      </div>
    </div>

    <template #actions>
      <AppButton size="lg" icon="launch" :disabled="phase !== 'ready'" @click="start">
        {{ phase === 'ready' ? 'Start the race' : phase === 'done' ? `${winner} wins ${photoMargin}` : 'Racing…' }}
      </AppButton>
    </template>
  </GameFrame>
</template>

<style scoped>
.broadcast {
  display: inline-flex;
  align-items: center;
  gap: 0.7rem;
  min-height: 34px;
  padding: 4px 16px 4px 6px;
  border-radius: 999px;
  background: rgba(0, 0, 0, 0.35);
  box-shadow: inset 0 0 0 1px var(--stroke);
  overflow: hidden;
}

.broadcast__live {
  padding: 3px 8px;
  border-radius: 999px;
  font-size: 0.68rem;
  font-weight: 800;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: #fff;
  background: var(--brand-red);
  animation: live 1.4s ease-in-out infinite;
}

.broadcast__line {
  display: inline-block;
  font-weight: 700;
  font-size: 0.98rem;
  white-space: nowrap;
}

.line-enter-active,
.line-leave-active {
  transition:
    transform 0.28s var(--ease-out),
    opacity 0.28s ease;
}

.line-enter-from {
  transform: translateY(100%);
  opacity: 0;
}

.line-leave-to {
  transform: translateY(-100%);
  opacity: 0;
}

.derby {
  display: flex;
  width: min(1180px, 95vw);
  border-radius: var(--radius-lg);
  overflow: hidden;
  box-shadow:
    0 0 0 1px rgba(255, 255, 255, 0.08),
    var(--shadow-lg);
  user-select: none;
}

.labels {
  flex-shrink: 0;
  width: 150px;
  background: #0f1a14;
  border-right: 3px solid #e9efe9;
}

.label {
  height: var(--lane-h);
  display: flex;
  align-items: center;
  gap: 0.55rem;
  padding: 0 0.7rem;
  border-bottom: 1px solid rgba(255, 255, 255, 0.06);
  transition: background 0.3s ease;
}

.label__number {
  width: 22px;
  height: 22px;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 6px;
  font-size: 0.75rem;
  font-weight: 800;
  color: #0f1a14;
  background: #e9efe9;
}

.label__name {
  flex: 1;
  min-width: 0;
  font-weight: 700;
  font-size: 0.92rem;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.label__place {
  font-size: 0.72rem;
  font-weight: 800;
  color: var(--text-faint);
  font-variant-numeric: tabular-nums;
}

.label--leader {
  background: rgba(255, 206, 116, 0.1);
}

.label--leader .label__place,
.label--winner .label__place {
  color: var(--banana);
}

.label--winner {
  background: rgba(255, 206, 116, 0.2);
}

.track {
  position: relative;
  flex: 1;
  min-width: 0;
  background:
    repeating-linear-gradient(90deg, rgba(255, 255, 255, 0.025) 0 60px, transparent 60px 120px),
    linear-gradient(180deg, #1f6b43, #18573a);
  overflow: hidden;
}

.lane {
  height: var(--lane-h);
  border-bottom: 2px dashed rgba(255, 255, 255, 0.22);
  transition: background 0.4s ease;
}

.lane:nth-child(even) {
  background: rgba(0, 0, 0, 0.08);
}

.lane--winner {
  background: linear-gradient(90deg, transparent, rgba(255, 206, 116, 0.25)) !important;
}

.marker {
  position: absolute;
  top: 0;
  bottom: 0;
  width: 2px;
  background: rgba(255, 255, 255, 0.12);
}

.marker span {
  position: absolute;
  top: 4px;
  left: 6px;
  font-size: 0.7rem;
  font-weight: 800;
  color: rgba(255, 255, 255, 0.35);
}

.finish {
  position: absolute;
  top: 0;
  bottom: 0;
  right: 18px;
  width: 14px;
  background: repeating-conic-gradient(#fff 0 25%, #111 0 50%) 0 0 / 14px 14px;
  box-shadow: 0 0 20px rgba(255, 255, 255, 0.25);
}

.ribbon {
  position: absolute;
  top: 0;
  bottom: 0;
  right: 30px;
  width: 4px;
  pointer-events: none;
}

.ribbon__half {
  position: absolute;
  left: 0;
  width: 4px;
  height: 50%;
  border-radius: 2px;
  background: linear-gradient(90deg, #ff5f5f, #ffb0b0);
  box-shadow: 0 0 8px rgba(255, 99, 99, 0.6);
}

.ribbon__half--top {
  top: 0;
  transform-origin: 50% 0;
}

.ribbon__half--bottom {
  bottom: 0;
  transform-origin: 50% 100%;
}

.dust {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
}

.runner {
  position: absolute;
  left: 0;
  will-change: transform;
  z-index: 2;
}

.runner__bob {
  position: relative;
  display: block;
  border-radius: 50%;
  box-shadow: 0 6px 10px -4px rgba(0, 0, 0, 0.6);
  z-index: 1;
}

.runner__trail {
  position: absolute;
  right: 50%;
  top: 22%;
  height: 56%;
  width: 0;
  border-radius: 999px;
  background: linear-gradient(90deg, transparent, var(--glow));
  opacity: 0;
  transition:
    width 0.25s ease,
    opacity 0.25s ease;
}

.runner--surge .runner__trail {
  width: 90px;
  opacity: 0.85;
}

.runner--surge .runner__bob {
  box-shadow:
    0 0 0 3px #fff,
    0 0 18px var(--glow);
}

.runner--winner .runner__bob {
  box-shadow:
    0 0 0 3px var(--banana),
    0 0 26px rgba(255, 206, 116, 0.8);
}

.gate {
  position: absolute;
  left: 0;
  top: 0;
  bottom: 0;
  width: calc(var(--lane-h) * 0.68 + 28px);
  display: flex;
  flex-direction: column;
  pointer-events: none;
  z-index: 3;
}

.gate__bar {
  flex: 1;
  margin: 3px 0;
  border-right: 6px solid #e9efe9;
  background: linear-gradient(90deg, transparent 60%, rgba(233, 239, 233, 0.18));
}

.lights {
  position: absolute;
  right: 60px;
  top: 50%;
  translate: 0 -50%;
  display: flex;
  gap: 10px;
  padding: 10px 12px;
  border-radius: 999px;
  background: rgba(8, 12, 10, 0.85);
  box-shadow: 0 10px 30px rgba(0, 0, 0, 0.5);
  z-index: 4;
  transition:
    opacity 0.5s ease 0.8s,
    visibility 0.5s ease 0.8s;
}

.lights--go {
  opacity: 0;
  visibility: hidden;
}

.light {
  width: 26px;
  height: 26px;
  border-radius: 50%;
  background: #2b2f2d;
  box-shadow: inset 0 2px 4px rgba(0, 0, 0, 0.7);
}

.light--on {
  background: radial-gradient(circle at 35% 30%, #ffb3b3, #ff2b2b 65%);
  box-shadow: 0 0 16px #ff2b2b;
}

.lights--go .light {
  background: radial-gradient(circle at 35% 30%, #c8ffd9, #19d36b 65%);
  box-shadow: 0 0 18px #19d36b;
}

/* Slow-motion look while a photo finish is decided */
.derby--photo .track {
  filter: saturate(0.6) contrast(1.1);
  transition: filter 0.4s ease;
}

.derby--photo .track::after {
  content: '';
  position: absolute;
  inset: 0;
  box-shadow: inset 0 0 0 6px rgba(255, 255, 255, 0.7);
  pointer-events: none;
  z-index: 5;
  animation: shutter 0.5s ease-in-out infinite alternate;
}

.flash {
  position: absolute;
  inset: 0;
  background: #fff;
  pointer-events: none;
  visibility: hidden;
  z-index: 6;
}

.photo {
  position: absolute;
  left: 50%;
  top: 50%;
  translate: -50% -50%;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  padding: 1rem 2rem 1.2rem;
  border-radius: 6px;
  color: #111;
  background: #f6f2e8;
  box-shadow:
    0 0 0 8px #f6f2e8,
    0 0 0 9px rgba(0, 0, 0, 0.15),
    0 30px 60px rgba(0, 0, 0, 0.6);
  visibility: hidden;
  z-index: 7;
}

.photo__kicker {
  font-size: 0.72rem;
  font-weight: 800;
  letter-spacing: 0.2em;
  text-transform: uppercase;
  color: #a0302f;
}

.photo__name {
  font-size: 2.6rem;
  line-height: 1.1;
}

.photo__margin {
  font-size: 0.9rem;
  font-weight: 700;
  color: #555;
}

@keyframes live {
  50% {
    opacity: 0.55;
  }
}

@keyframes shutter {
  to {
    box-shadow: inset 0 0 0 2px rgba(255, 255, 255, 0.3);
  }
}

@media (max-width: 640px) {
  .labels {
    width: 44px;
  }

  .label__name,
  .label__place {
    display: none;
  }

  .broadcast__line {
    font-size: 0.85rem;
    white-space: normal;
  }
}
</style>
