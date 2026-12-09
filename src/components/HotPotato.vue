<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import AppButton from './ui/AppButton.vue'
import Avatar from './ui/Avatar.vue'
import GameFrame from './ui/GameFrame.vue'
import { gsap } from '@/lib/motion'
import { randomInt } from '@/lib/random'
import { useTimeouts } from '@/lib/useTimeouts'

const props = defineProps<{
  participants: string[]
}>()

const emit = defineEmits<{
  'winner-selected': [winner: string]
}>()

const DURATION_MS = 15_000
const RING_RADIUS = 54
const RING_LENGTH = 2 * Math.PI * RING_RADIUS

const later = useTimeouts()
const names = props.participants

const arena = ref<HTMLElement | null>(null)
const potato = ref<HTMLElement | null>(null)
const seats = ref<HTMLElement[]>([])
const phase = ref<'ready' | 'passing' | 'stopped'>('ready')
const holder = ref(randomInt(names.length))
const remainingMs = ref(DURATION_MS)
const heat = computed(() => 1 - remainingMs.value / DURATION_MS)

let deadline = 0
let passTimer: number | undefined
let flight: gsap.core.Tween | null = null

const seatAngle = (index: number) => (index / names.length) * Math.PI * 2 - Math.PI / 2

const seatStyle = (index: number) => ({
  left: `${50 + 40 * Math.cos(seatAngle(index))}%`,
  top: `${50 + 40 * Math.sin(seatAngle(index))}%`,
})

/** Where the potato sits for a holder: just inside their seat, towards the middle. */
const potatoSpot = (index: number) => {
  const size = arena.value?.clientWidth ?? 0
  const r = size * 0.4 - 62
  return { x: size / 2 + r * Math.cos(seatAngle(index)), y: size / 2 + r * Math.sin(seatAngle(index)) }
}

const placePotato = () => gsap.set(potato.value, potatoSpot(holder.value))

// Passes get quicker as the clock runs down: 420 ms at the start, ~110 ms at the end.
const passInterval = () => 420 - 310 * Math.pow(heat.value, 0.8)

const throwTo = (target: number, duration: number) => {
  const from = potatoSpot(holder.value)
  const to = potatoSpot(target)
  const lift = Math.min(160, Math.hypot(to.x - from.x, to.y - from.y) * 0.45)
  const control = { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 - lift }
  const t = { p: 0 }

  flight?.kill()
  flight = gsap.to(t, {
    p: 1,
    duration: duration / 1000,
    ease: 'power1.inOut',
    onUpdate: () => {
      const u = 1 - t.p
      gsap.set(potato.value, {
        x: u * u * from.x + 2 * u * t.p * control.x + t.p * t.p * to.x,
        y: u * u * from.y + 2 * u * t.p * control.y + t.p * t.p * to.y,
      })
    },
    onComplete: () => catchBy(target),
  })
  holder.value = target
}

const catchBy = (index: number) => {
  const seat = seats.value[index]
  if (!seat) return
  gsap.fromTo(seat, { scale: 0.86 }, { scale: 1, duration: 0.4, ease: 'elastic.out(1.2, 0.4)', overwrite: 'auto' })
}

const pass = () => {
  if (phase.value !== 'passing') return
  const interval = passInterval()
  if (names.length > 1) throwTo((holder.value + 1 + randomInt(names.length - 1)) % names.length, interval * 0.92)

  if (heat.value > 0.75 && arena.value) {
    const shake = (heat.value - 0.75) * 24
    gsap.fromTo(arena.value, { x: gsap.utils.random(-shake, shake), y: gsap.utils.random(-shake, shake) }, { x: 0, y: 0, duration: 0.18, ease: 'power2.out' })
  }
  passTimer = window.setTimeout(pass, interval)
}

const tick = () => {
  if (phase.value !== 'passing') return
  remainingMs.value = Math.max(0, deadline - performance.now())
  if (remainingMs.value === 0) stop()
}

const start = () => {
  if (phase.value !== 'ready') return
  phase.value = 'passing'
  deadline = performance.now() + DURATION_MS
  gsap.ticker.add(tick)
  gsap.fromTo(potato.value, { scale: 0.4 }, { scale: 1, duration: 0.5, ease: 'back.out(3)' })
  pass()
}

const stop = () => {
  if (phase.value !== 'passing') return
  phase.value = 'stopped'
  clearTimeout(passTimer)
  gsap.ticker.remove(tick)

  flight?.progress(1)
  const winner = names[holder.value] ?? ''
  const seat = seats.value[holder.value]
  gsap.fromTo(potato.value, { scale: 1.7 }, { scale: 1.15, duration: 0.6, ease: 'elastic.out(1, 0.35)' })
  if (seat) {
    gsap.fromTo(seat.querySelector('.seat__burst'), { scale: 0.5, autoAlpha: 1 }, { scale: 2.6, autoAlpha: 0, duration: 0.9, ease: 'expo.out' })
    gsap.fromTo(seat, { scale: 1.25 }, { scale: 1.12, duration: 0.7, ease: 'elastic.out(1, 0.4)' })
  }
  later(() => emit('winner-selected', winner), 2300)
}

const onKeydown = (event: KeyboardEvent) => {
  if (event.key !== ' ' || event.target instanceof HTMLButtonElement) return
  event.preventDefault()
  if (phase.value === 'ready') start()
  else stop()
}

onMounted(() => {
  placePotato()
  window.addEventListener('keydown', onKeydown)
  window.addEventListener('resize', placePotato)
})

onUnmounted(() => {
  clearTimeout(passTimer)
  gsap.ticker.remove(tick)
  flight?.kill()
  window.removeEventListener('keydown', onKeydown)
  window.removeEventListener('resize', placePotato)
})
</script>

<template>
  <GameFrame emoji="🥔" title="Hot Potato" subtitle="It speeds up as the clock runs down. Stop it whenever you like, or let the timer decide.">
    <div
      ref="arena"
      class="arena"
      :class="`arena--${phase}`"
      :style="{ '--heat': heat }"
    >
      <div class="clock">
        <svg viewBox="0 0 120 120" class="clock__ring" aria-hidden="true">
          <circle cx="60" cy="60" :r="RING_RADIUS" class="clock__track" />
          <circle
            cx="60"
            cy="60"
            :r="RING_RADIUS"
            class="clock__progress"
            :stroke-dasharray="RING_LENGTH"
            :stroke-dashoffset="RING_LENGTH * heat"
          />
        </svg>
        <span class="clock__time">{{ (remainingMs / 1000).toFixed(1) }}</span>
        <span class="clock__unit">seconds</span>
      </div>

      <div
        v-for="(name, index) in names"
        :key="name"
        ref="seats"
        class="seat"
        :class="{
          'seat--holding': holder === index && phase !== 'ready',
          'seat--loser': phase === 'stopped' && holder !== index,
          'seat--caught': phase === 'stopped' && holder === index,
        }"
        :style="seatStyle(index)"
      >
        <span class="seat__burst"></span>
        <Avatar :name="name" :size="72" />
        <span class="seat__name">{{ name }}</span>
      </div>

      <div ref="potato" class="potato">
        <span class="potato__glow"></span>
        <span class="potato__body">🥔</span>
      </div>
    </div>

    <template #actions>
      <AppButton v-if="phase === 'ready'" size="lg" icon="launch" @click="start">Start passing</AppButton>
      <AppButton v-else variant="gold" size="lg" icon="close" class="stop" :disabled="phase === 'stopped'" @click="stop">
        Stop!
      </AppButton>
    </template>
  </GameFrame>
</template>

<style scoped>
.arena {
  --heat: 0;
  position: relative;
  width: min(560px, 56vh, 90vw);
  aspect-ratio: 1;
  border-radius: 50%;
  background:
    radial-gradient(circle, rgba(255, 94, 62, calc(0.04 + var(--heat) * 0.2)) 0%, transparent 62%),
    radial-gradient(circle, transparent 55%, rgba(255, 255, 255, 0.04) 56%, transparent 70%);
  will-change: transform;
}

.clock {
  position: absolute;
  inset: 31%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
}

.clock__ring {
  position: absolute;
  inset: 0;
  transform: rotate(-90deg);
}

.clock__track {
  fill: rgba(0, 0, 0, 0.25);
  stroke: rgba(255, 255, 255, 0.08);
  stroke-width: 6;
}

.clock__progress {
  fill: none;
  stroke: color-mix(in srgb, var(--banana), var(--orange-soda) calc(var(--heat) * 100%));
  stroke-width: 6;
  stroke-linecap: round;
  filter: drop-shadow(0 0 calc(4px + var(--heat) * 10px) rgba(255, 94, 62, 0.8));
}

.clock__time {
  position: relative;
  font-size: clamp(1.8rem, 5vh, 2.6rem);
  font-weight: 800;
  letter-spacing: -0.03em;
  font-variant-numeric: tabular-nums;
}

.clock__unit {
  position: relative;
  font-size: 0.75rem;
  font-weight: 700;
  letter-spacing: 0.16em;
  text-transform: uppercase;
  color: var(--text-dim);
}

.seat {
  position: absolute;
  translate: -50% -50%;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.4rem;
  transition:
    opacity 0.5s var(--ease-out),
    filter 0.5s var(--ease-out);
}

.seat__name {
  font-weight: 700;
  font-size: 0.95rem;
  padding: 2px 10px;
  border-radius: 999px;
  transition: background 0.2s ease, color 0.2s ease;
}

.seat--holding .seat__name {
  background: rgba(255, 94, 62, 0.25);
  color: #ffd2c4;
}

.seat--loser {
  opacity: 0.35;
  filter: grayscale(0.7);
}

.seat--caught .seat__name {
  background: var(--banana);
  color: #2a1c00;
}

.seat__burst {
  position: absolute;
  top: 0;
  width: 72px;
  height: 72px;
  border-radius: 50%;
  border: 3px solid var(--orange-soda);
  box-shadow: 0 0 24px var(--orange-soda);
  visibility: hidden;
}

.potato {
  position: absolute;
  left: 0;
  top: 0;
  width: 0;
  height: 0;
  z-index: 2;
  pointer-events: none;
  will-change: transform;
}

.potato__body {
  position: absolute;
  left: -24px;
  top: -24px;
  font-size: 44px;
  line-height: 48px;
  width: 48px;
  text-align: center;
  filter: drop-shadow(0 8px 10px rgba(0, 0, 0, 0.5)) saturate(calc(1 + var(--heat)));
  animation: tumble 0.6s linear infinite;
  animation-play-state: paused;
}

.arena--passing .potato__body {
  animation-play-state: running;
  animation-duration: calc(0.7s - var(--heat) * 0.45s);
}

.potato__glow {
  position: absolute;
  left: -40px;
  top: -40px;
  width: 80px;
  height: 80px;
  border-radius: 50%;
  background: radial-gradient(circle, rgba(255, 94, 62, 0.9), transparent 65%);
  opacity: calc(0.15 + var(--heat) * 0.85);
  filter: blur(4px);
}

.arena--stopped .potato__glow {
  background: radial-gradient(circle, rgba(255, 206, 116, 0.95), transparent 65%);
  opacity: 1;
}

@keyframes tumble {
  to { transform: rotate(360deg); }
}
</style>
