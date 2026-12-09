<script setup lang="ts">
import { computed, ref } from 'vue'
import { colorAt } from '@/lib/palette'
import { randomInt } from '@/lib/random'
import { rotationToLandOn, sliceIndexAtPointer } from '@/lib/wheel'
import { useTimeouts } from '@/lib/useTimeouts'

const props = defineProps<{
  participants: string[]
}>()

const emit = defineEmits<{
  'winner-selected': [winner: string]
}>()

const later = useTimeouts()

const isSpinning = ref(false)
const rotation = ref(0)
const winnerIndex = ref<number | null>(null)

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
    const largeArc = sliceAngle.value > 180 ? 1 : 0
    return {
      name,
      color: colorAt(index),
      path: `M0 0 L${pointAt(start)} A100 100 0 ${largeArc} 1 ${pointAt(end)} Z`,
      labelRotation: start + sliceAngle.value / 2 - 90,
    }
  }),
)

const labelSize = computed(() => (count.value > 8 ? 10 : 13))

const spin = () => {
  if (isSpinning.value || winnerIndex.value !== null || count.value === 0) return
  isSpinning.value = true
  rotation.value = rotationToLandOn(
    randomInt(count.value),
    count.value,
    rotation.value,
    5 + randomInt(4),
    Math.random(),
  )
}

const onSpinEnd = (event: TransitionEvent) => {
  if (event.target !== event.currentTarget || event.propertyName !== 'transform') return
  if (!isSpinning.value) return

  isSpinning.value = false
  const index = sliceIndexAtPointer(rotation.value, count.value)
  winnerIndex.value = index
  later(() => emit('winner-selected', props.participants[index] ?? ''), 1800)
}
</script>

<template>
  <div class="spinning-wheel-game">
    <div class="game-header">
      <h2>🎡 Spinning Wheel of Fortune</h2>
      <p>Click the wheel to spin and see who goes first!</p>
    </div>

    <div class="wheel-container">
      <div class="wheel-pointer"></div>
      <div
        class="wheel"
        :class="{ spinning: isSpinning, done: winnerIndex !== null }"
        :style="{ transform: `rotate(${rotation}deg)` }"
        @click="spin"
        @transitionend="onSpinEnd"
      >
        <svg viewBox="-100 -100 200 200" role="img" aria-label="Wheel of participants">
          <circle v-if="count === 1" r="100" :fill="slices[0]?.color" />
          <template v-else>
            <path
              v-for="(slice, index) in slices"
              :key="slice.name"
              :d="slice.path"
              :fill="slice.color"
              class="slice"
              :class="{ dimmed: winnerIndex !== null && winnerIndex !== index }"
            />
          </template>
          <text
            v-for="(slice, index) in slices"
            :key="`label-${slice.name}`"
            :transform="`rotate(${slice.labelRotation}) translate(58 0)`"
            :font-size="labelSize"
            class="slice-label"
            :class="{ dimmed: winnerIndex !== null && winnerIndex !== index }"
          >
            {{ slice.name }}
          </text>
        </svg>
        <div class="wheel-center"></div>
      </div>
    </div>

    <button class="spin-button" :disabled="isSpinning || winnerIndex !== null" @click="spin">
      {{ isSpinning ? 'Spinning…' : 'Spin! 🎡' }}
    </button>
  </div>
</template>

<style scoped>
.spinning-wheel-game {
  width: 100%;
  min-height: 100dvh;
  padding: 4.5rem 1rem 2rem;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  color: white;
}

.game-header {
  text-align: center;
  margin-bottom: 1.5rem;
}

.game-header h2 {
  font-size: 2.5rem;
  margin-bottom: 1rem;
  text-shadow: 2px 2px 4px rgba(0, 0, 0, 0.3);
}

.game-header p {
  font-size: 1.2rem;
  opacity: 0.9;
}

.wheel-container {
  position: relative;
  margin: 1rem 0 2rem;
}

.wheel {
  width: min(380px, 80vw);
  aspect-ratio: 1;
  border-radius: 50%;
  position: relative;
  cursor: pointer;
  transition: transform 4.5s cubic-bezier(0.17, 0.67, 0.12, 0.99);
  box-shadow: 0 10px 30px rgba(0, 0, 0, 0.3);
  border: 8px solid white;
  overflow: hidden;
  background: white;
}

.wheel svg {
  display: block;
  width: 100%;
  height: 100%;
}

.wheel.spinning,
.wheel.done {
  cursor: default;
}

.slice {
  stroke: white;
  stroke-width: 1;
  transition: opacity 0.4s ease;
}

.slice-label {
  fill: white;
  font-weight: bold;
  text-anchor: middle;
  dominant-baseline: central;
  paint-order: stroke;
  stroke: rgba(0, 0, 0, 0.25);
  stroke-width: 2px;
  transition: opacity 0.4s ease;
}

.dimmed {
  opacity: 0.25;
}

.wheel-center {
  position: absolute;
  top: 50%;
  left: 50%;
  width: 40px;
  height: 40px;
  background: white;
  border-radius: 50%;
  transform: translate(-50%, -50%);
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.3);
  border: 2px solid #333;
}

.wheel-pointer {
  position: absolute;
  top: -14px;
  left: 50%;
  width: 0;
  height: 0;
  border-left: 16px solid transparent;
  border-right: 16px solid transparent;
  border-top: 34px solid #ffd700;
  transform: translateX(-50%);
  z-index: 1;
  filter: drop-shadow(0 2px 4px rgba(0, 0, 0, 0.3));
}

.spin-button {
  background: linear-gradient(45deg, #4ecdc4, #44a08d);
  color: white;
  border: none;
  padding: 1rem 2.5rem;
  font-size: 1.2rem;
  font-weight: bold;
  border-radius: 50px;
  cursor: pointer;
  box-shadow: 0 4px 15px rgba(0, 0, 0, 0.2);
  transition: transform 0.2s ease, opacity 0.2s ease;
}

.spin-button:hover:not(:disabled) {
  transform: translateY(-2px);
}

.spin-button:disabled {
  opacity: 0.6;
  cursor: default;
}
</style>
