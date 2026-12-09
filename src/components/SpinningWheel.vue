<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import AppButton from './ui/AppButton.vue'
import GameFrame from './ui/GameFrame.vue'
import logoUrl from '@/assets/pocket-prep-logo.svg'
import { gsap } from '@/lib/motion'
import { inkOn, personColor } from '@/lib/palette'
import { randomInt } from '@/lib/random'
import { rotationToLandOn, sliceIndexAtPointer } from '@/lib/wheel'
import { useTimeouts } from '@/lib/useTimeouts'

const props = defineProps<{
  participants: string[]
}>()

const emit = defineEmits<{
  'winner-selected': [winner: string]
}>()

const BULBS = 28
const later = useTimeouts()

const wheel = ref<HTMLElement | null>(null)
const pointer = ref<HTMLElement | null>(null)
const isSpinning = ref(false)
const winnerIndex = ref<number | null>(null)
let rotation = 0
let spin: gsap.core.Tween | null = null

const count = computed(() => props.participants.length)
const sliceAngle = computed(() => 360 / count.value)

const pointAt = (deg: number, radius = 100) => {
  const rad = (deg * Math.PI) / 180
  return `${(radius * Math.sin(rad)).toFixed(3)} ${(-radius * Math.cos(rad)).toFixed(3)}`
}

const slices = computed(() =>
  props.participants.map((name, index) => {
    const start = index * sliceAngle.value
    const end = start + sliceAngle.value
    const mid = start + sliceAngle.value / 2
    const color = personColor(name)
    return {
      name,
      color,
      ink: inkOn(color),
      mid,
      path:
        count.value === 1
          ? 'M0 -100 A100 100 0 1 1 -0.01 -100 Z'
          : `M0 0 L${pointAt(start)} A100 100 0 ${sliceAngle.value > 180 ? 1 : 0} 1 ${pointAt(end)} Z`,
      labelRotation: mid - 90,
    }
  }),
)

const labelSize = computed(() => (count.value > 8 ? 9 : count.value > 5 ? 11 : 12.5))

const flickPointer = (strength: number) => {
  gsap.fromTo(
    pointer.value,
    { rotation: -14 - 18 * strength },
    { rotation: 0, duration: 0.45, ease: 'elastic.out(1.1, 0.35)', overwrite: true },
  )
}

const spinWheel = () => {
  if (isSpinning.value || winnerIndex.value !== null || count.value === 0) return
  isSpinning.value = true

  const target = rotationToLandOn(randomInt(count.value), count.value, rotation, 6 + randomInt(3), Math.random())
  const state = { rotation, slice: sliceIndexAtPointer(rotation, count.value), last: rotation }
  const distance = target - rotation

  gsap.fromTo(wheel.value, { scale: 1 }, { scale: 0.97, duration: 0.12, yoyo: true, repeat: 1, ease: 'power2.out' })
  spin = gsap.to(state, {
    rotation: target,
    duration: 6.2,
    ease: 'spinDown',
    onUpdate: () => {
      rotation = state.rotation
      gsap.set(wheel.value, { rotation })
      const slice = sliceIndexAtPointer(rotation, count.value)
      if (slice !== state.slice) {
        state.slice = slice
        const speed = Math.min((rotation - state.last) / 12, 1)
        flickPointer(speed)
      }
      state.last = rotation
    },
    onComplete: () => land(sliceIndexAtPointer(target, count.value)),
  })

  if (distance <= 0) land(sliceIndexAtPointer(rotation, count.value))
}

const land = (index: number) => {
  isSpinning.value = false
  winnerIndex.value = index

  const slice = slices.value[index]!
  const rad = (slice.mid * Math.PI) / 180
  const group = wheel.value?.querySelector(`[data-index="${index}"]`)
  if (group) gsap.to(group, { x: Math.sin(rad) * 9, y: -Math.cos(rad) * 9, scale: 1.06, svgOrigin: '0 0', duration: 0.7, ease: 'back.out(2.5)' })
  gsap.fromTo(pointer.value, { scale: 1.35 }, { scale: 1, duration: 0.8, ease: 'elastic.out(1, 0.4)' })
  later(() => emit('winner-selected', slice.name), 1900)
}

const onKeydown = (event: KeyboardEvent) => {
  if (event.key === ' ' && !(event.target instanceof HTMLButtonElement)) {
    event.preventDefault()
    spinWheel()
  }
}

onMounted(() => window.addEventListener('keydown', onKeydown))
onUnmounted(() => {
  window.removeEventListener('keydown', onKeydown)
  spin?.kill()
})
</script>

<template>
  <GameFrame
    emoji="🎡"
    title="Spinning Wheel of Fortune"
    subtitle="Give it a spin. Wherever the pointer stops opens standup."
  >
    <div class="wheel-stage" :class="{ 'is-spinning': isSpinning, 'is-done': winnerIndex !== null }">
      <div class="rim">
        <span
          v-for="i in BULBS"
          :key="i"
          class="bulb"
          :style="{ '--angle': `${(i * 360) / BULBS}deg`, '--i': i }"
        ></span>
      </div>

      <div ref="pointer" class="pointer"><span class="pointer__shape"></span></div>

      <div ref="wheel" class="wheel" @click="spinWheel">
        <svg viewBox="-108 -108 216 216" role="img" aria-label="Wheel of participants">
          <defs>
            <radialGradient id="wheel-shade">
              <stop offset="55%" stop-color="#000" stop-opacity="0" />
              <stop offset="100%" stop-color="#000" stop-opacity="0.28" />
            </radialGradient>
          </defs>
          <g
            v-for="(slice, index) in slices"
            :key="slice.name"
            :data-index="index"
            class="slice"
            :class="{ 'slice--dim': winnerIndex !== null && winnerIndex !== index }"
          >
            <path :d="slice.path" :fill="slice.color" class="slice__fill" />
            <text
              :transform="`rotate(${slice.labelRotation}) translate(60 0)`"
              :font-size="labelSize"
              :fill="slice.ink"
              class="slice__label"
            >
              {{ slice.name }}
            </text>
          </g>
          <circle r="100" fill="url(#wheel-shade)" pointer-events="none" />
        </svg>
        <div class="gloss"></div>
      </div>

      <button class="hub" aria-label="Spin" @click="spinWheel">
        <img :src="logoUrl" alt="" />
      </button>
    </div>

    <template #actions>
      <AppButton size="lg" icon="lightning" :disabled="isSpinning || winnerIndex !== null" @click="spinWheel">
        {{ isSpinning ? 'Spinning…' : winnerIndex !== null ? 'Landed!' : 'Spin the wheel' }}
      </AppButton>
    </template>
  </GameFrame>
</template>

<style scoped>
.wheel-stage {
  --size: min(460px, 58vh, 84vw);
  position: relative;
  width: calc(var(--size) + 56px);
  height: calc(var(--size) + 56px);
  display: flex;
  align-items: center;
  justify-content: center;
}

.rim {
  position: absolute;
  inset: 0;
  border-radius: 50%;
  background:
    radial-gradient(circle, transparent 60%, rgba(255, 255, 255, 0.06) 61%, transparent 75%),
    linear-gradient(160deg, #22344d, #0b1524 60%, #1a2a40);
  box-shadow:
    inset 0 2px 0 rgba(255, 255, 255, 0.12),
    inset 0 -6px 18px rgba(0, 0, 0, 0.6),
    0 40px 90px -30px rgba(0, 0, 0, 0.9),
    0 0 0 1px rgba(255, 255, 255, 0.06);
}

.bulb {
  position: absolute;
  left: 50%;
  top: 50%;
  width: 9px;
  height: 9px;
  margin: -4.5px;
  border-radius: 50%;
  background: #ffe9bf;
  box-shadow: 0 0 6px 1px rgba(255, 206, 116, 0.65);
  transform: rotate(var(--angle)) translateY(calc(var(--size) / -2 - 15px));
  opacity: 0.55;
  transition: opacity 0.3s ease;
}

.is-spinning .bulb {
  animation: chase 0.5s steps(1) infinite;
  animation-delay: calc(var(--i) * -0.125s);
}

.is-done .bulb {
  animation: flash 0.28s steps(1) 6;
  opacity: 1;
}

.wheel {
  position: relative;
  width: var(--size);
  height: var(--size);
  border-radius: 50%;
  cursor: pointer;
  will-change: transform;
}

.is-spinning .wheel,
.is-done .wheel {
  cursor: default;
}

.wheel svg {
  display: block;
  width: 100%;
  height: 100%;
  overflow: visible;
}

.slice__fill {
  stroke: rgba(255, 255, 255, 0.85);
  stroke-width: 1.2;
}

.slice {
  transition: opacity 0.45s var(--ease-out), filter 0.45s var(--ease-out);
}

.slice--dim {
  opacity: 0.28;
  filter: saturate(0.4);
}

.slice__label {
  font-weight: 800;
  text-anchor: middle;
  dominant-baseline: central;
  letter-spacing: -0.01em;
}

.gloss {
  position: absolute;
  inset: 0;
  border-radius: 50%;
  background:
    radial-gradient(120% 70% at 50% -10%, rgba(255, 255, 255, 0.28), transparent 45%);
  pointer-events: none;
}

.hub {
  position: absolute;
  width: 74px;
  height: 74px;
  border: none;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  background: radial-gradient(circle at 35% 30%, #5fa0ff, var(--brand-blue) 55%, #003a99);
  box-shadow:
    0 0 0 5px #f4f7fb,
    0 0 0 8px rgba(0, 0, 0, 0.25),
    0 10px 24px rgba(0, 0, 0, 0.5);
  cursor: pointer;
  transition: transform 0.4s var(--ease-spring);
}

.hub:hover {
  transform: scale(1.06);
}

.hub:active {
  transform: scale(0.94);
  transition-duration: 0.08s;
}

.hub img {
  width: 34px;
  height: 34px;
}

.pointer {
  position: absolute;
  top: 4px;
  left: 50%;
  z-index: 2;
  width: 38px;
  height: 50px;
  margin-left: -19px;
  transform-origin: 50% 14px;
  filter: drop-shadow(0 6px 8px rgba(0, 0, 0, 0.5));
}

.pointer__shape {
  display: block;
  width: 100%;
  height: 100%;
  background: linear-gradient(180deg, #fff1cc, var(--banana) 45%, #e09a2a);
  clip-path: polygon(0 0, 100% 0, 100% 38%, 50% 100%, 0 38%);
}

@keyframes chase {
  0% { opacity: 1; }
  50% { opacity: 0.25; }
}

@keyframes flash {
  0% { opacity: 1; background: #fff; }
  50% { opacity: 0.3; }
}
</style>
