<script setup lang="ts">
import { computed, ref } from 'vue'
import { colorAt } from '@/lib/palette'
import { shuffle } from '@/lib/random'
import { useTimeouts } from '@/lib/useTimeouts'

const props = defineProps<{
  participants: string[]
}>()

const emit = defineEmits<{
  'winner-selected': [winner: string]
}>()

const later = useTimeouts()

const balloons = ref(
  shuffle(props.participants).map((name, index) => ({
    id: index,
    name,
    color: colorAt(index),
    popped: false,
    revealed: false,
  })),
)

const winner = ref('')
const remainingCount = computed(() => balloons.value.filter((b) => !b.popped).length)

const finishIfOneLeft = () => {
  if (winner.value || remainingCount.value > 1) return
  const last = balloons.value.find((b) => !b.popped)
  if (!last) return
  last.revealed = true
  winner.value = last.name
  later(() => emit('winner-selected', last.name), 2200)
}

const popBalloon = (balloonId: number) => {
  if (winner.value) return
  const balloon = balloons.value.find((b) => b.id === balloonId)
  if (!balloon || balloon.popped) return

  balloon.popped = true
  balloon.revealed = true
  finishIfOneLeft()
}

finishIfOneLeft()
</script>

<template>
  <div class="balloon-game">
    <div class="game-header">
      <h2>🎈 Balloon Pop Challenge</h2>
      <p>Click the balloons to pop them and reveal the names! The last balloon standing wins!</p>
      <div v-if="!winner" class="game-status">
        <p class="remaining-count">
          {{ remainingCount }} balloon{{ remainingCount !== 1 ? 's' : '' }} remaining
        </p>
        <p class="instruction">Click a balloon to pop it!</p>
      </div>
    </div>

    <div class="balloons-container">
      <div
        v-for="balloon in balloons"
        :key="balloon.id"
        class="balloon-wrapper"
        :class="{ clickable: !balloon.popped && !winner }"
        @click="popBalloon(balloon.id)"
      >
        <div class="balloon-string" :class="{ hidden: balloon.popped }"></div>
        <div class="balloon" :class="{ popped: balloon.popped, winner: balloon.name === winner }">
          <div class="balloon-body" :style="{ backgroundColor: balloon.color }">
            <span class="balloon-name">{{ balloon.revealed ? balloon.name : '?' }}</span>
          </div>
          <div v-if="balloon.popped" class="pop-effect">
            <div class="confetti-piece" v-for="n in 8" :key="n"></div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.balloon-game {
  width: 100%;
  min-height: 100dvh;
  padding: 4.5rem 1rem 2rem;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  background: linear-gradient(135deg, #87ceeb 0%, #98fb98 100%);
  color: #333;
  position: relative;
  overflow: hidden;
}

.game-header {
  text-align: center;
  margin-bottom: 2rem;
  z-index: 10;
}

.game-header h2 {
  font-size: 2.5rem;
  margin-bottom: 1rem;
  text-shadow: 2px 2px 4px rgba(0, 0, 0, 0.1);
  color: #2c3e50;
}

.game-header p {
  font-size: 1.2rem;
  margin-bottom: 1rem;
  color: #34495e;
}

.game-info,
.game-status {
  background: rgba(255, 255, 255, 0.9);
  padding: 1.5rem;
  border-radius: 15px;
  box-shadow: 0 4px 15px rgba(0, 0, 0, 0.1);
}

.instruction {
  font-size: 1.1rem;
  margin-bottom: 1rem;
  color: #2c3e50;
}

.remaining-count {
  font-size: 1.3rem;
  font-weight: bold;
  color: #e74c3c;
  margin-bottom: 0.5rem;
}

.balloons-container {
  display: flex;
  gap: 2rem;
  flex-wrap: wrap;
  justify-content: center;
  align-items: center;
  min-height: 300px;
}

.balloon-wrapper {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
}

.balloon {
  position: relative;
  cursor: pointer;
  transition: all 0.3s ease;
  animation: float 3s ease-in-out infinite;
  width: 80px;
  height: 100px;
  background: transparent;
  border: none;
  outline: none;
}

.balloon-wrapper.clickable:hover .balloon {
  transform: scale(1.1);
}

.balloon.winner .balloon-body {
  box-shadow: 0 0 0 4px #ffd700, 0 0 30px rgba(255, 215, 0, 0.8);
}

.balloon.popped {
  animation: pop 0.5s ease-out forwards;
  cursor: default;
}

.balloon-string {
  width: 1px;
  height: 100px;
  background-color: black;
  margin: 0 auto;
  position: relative;
  z-index: 1;
  border: none;
  outline: none;
  box-shadow: none;
  background-image: none;
  background-clip: content-box;
  animation: float 3s ease-in-out infinite;
}

.balloon-string.hidden {
  opacity: 0;
  visibility: hidden;
  transition:
    opacity 0.3s ease,
    visibility 0.3s ease;
}

.balloon-body {
  width: 100%;
  height: 100%;
  border-radius: 50% 50% 50% 50% / 60% 60% 40% 40%;
  display: flex;
  align-items: center;
  justify-content: center;
  position: relative;
  z-index: 2;
  border: 2px solid rgba(255, 255, 255, 0.3);
  box-shadow:
    inset -10px -10px 20px rgba(0, 0, 0, 0.1),
    0 4px 15px rgba(0, 0, 0, 0.2);
  background-clip: padding-box;
}

.balloon-name {
  font-weight: bold;
  font-size: 1rem;
  color: white;
  text-shadow: 1px 1px 2px rgba(0, 0, 0, 0.3);
}

.pop-effect {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  pointer-events: none;
}

.confetti-piece {
  position: absolute;
  width: 6px;
  height: 6px;
  background: #ffd700;
  animation: confettiFall 1s ease-out forwards;
}

.confetti-piece:nth-child(1) {
  animation-delay: 0s;
  transform: rotate(0deg);
}
.confetti-piece:nth-child(2) {
  animation-delay: 0.1s;
  transform: rotate(45deg);
}
.confetti-piece:nth-child(3) {
  animation-delay: 0.2s;
  transform: rotate(90deg);
}
.confetti-piece:nth-child(4) {
  animation-delay: 0.3s;
  transform: rotate(135deg);
}
.confetti-piece:nth-child(5) {
  animation-delay: 0.4s;
  transform: rotate(180deg);
}
.confetti-piece:nth-child(6) {
  animation-delay: 0.5s;
  transform: rotate(225deg);
}
.confetti-piece:nth-child(7) {
  animation-delay: 0.6s;
  transform: rotate(270deg);
}
.confetti-piece:nth-child(8) {
  animation-delay: 0.7s;
  transform: rotate(315deg);
}

@keyframes float {
  0%,
  100% {
    transform: translateY(0px);
  }
  50% {
    transform: translateY(-20px);
  }
}

@keyframes pop {
  0% {
    transform: scale(1);
    opacity: 1;
  }
  50% {
    transform: scale(1.3);
    opacity: 0.8;
  }
  100% {
    transform: scale(0);
    opacity: 0;
  }
}

@keyframes confettiFall {
  0% {
    transform: translate(0, 0) rotate(0deg);
    opacity: 1;
  }
  100% {
    transform: translate(var(--random-x, 50px), var(--random-y, 100px)) rotate(360deg);
    opacity: 0;
  }
}

@media (max-width: 768px) {
  .balloons-container {
    gap: 1rem;
  }

  .balloon-body {
    width: 60px;
    height: 80px;
  }

  .balloon-string {
    height: 80px;
  }

  .balloon-name {
    font-size: 0.9rem;
  }
}
</style>
