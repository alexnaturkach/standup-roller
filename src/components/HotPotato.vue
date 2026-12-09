<script setup lang="ts">
import { ref, onUnmounted } from 'vue'
import { colorAt } from '@/lib/palette'
import { randomInt } from '@/lib/random'
import { useTimeouts } from '@/lib/useTimeouts'

const props = defineProps<{
  participants: string[]
}>()

const emit = defineEmits<{
  'winner-selected': [winner: string]
}>()

const DURATION_MS = 15_000
const PASS_MS = 100

const later = useTimeouts()
const names = props.participants

const gameStarted = ref(false)
const isPassing = ref(false)
const winner = ref('')
const currentHolder = ref(randomInt(names.length))
const remainingMs = ref(DURATION_MS)

let passTimer: number | undefined
let countdownTimer: number | undefined

// Throw to a random other player rather than the next one in order: with in-order passing
// the holder after the full 15s depends only on timer drift, not on chance.
const passPotato = () => {
  if (names.length < 2) return
  const offset = 1 + randomInt(names.length - 1)
  currentHolder.value = (currentHolder.value + offset) % names.length
}

const clearTimers = () => {
  clearInterval(passTimer)
  clearInterval(countdownTimer)
}

const startGame = () => {
  gameStarted.value = true
  isPassing.value = true
  const deadline = performance.now() + DURATION_MS

  passTimer = window.setInterval(passPotato, PASS_MS)
  countdownTimer = window.setInterval(() => {
    remainingMs.value = Math.max(0, deadline - performance.now())
    if (remainingMs.value === 0) stopGame()
  }, 50)
}

const stopGame = () => {
  if (!isPassing.value) return
  isPassing.value = false
  clearTimers()

  winner.value = names[currentHolder.value] ?? ''
  later(() => emit('winner-selected', winner.value), 2200)
}

onUnmounted(clearTimers)
</script>

<template>
  <div class="hot-potato-game">
    <div class="game-header">
      <h2>🥔 Hot Potato</h2>
      <p>The potato is being passed around! Click "Stop!" when you want to freeze it, or wait 15 seconds!</p>
      <div v-if="!gameStarted" class="game-info">
        <p class="instruction">Click "Start Passing!" to begin the hot potato game</p>
        <button @click="startGame" class="start-button">Start Passing! 🥔</button>
      </div>
      <div v-else-if="isPassing" class="game-status">
        <div class="countdown">
          <div class="countdown-bar" :style="{ width: `${(remainingMs / DURATION_MS) * 100}%` }"></div>
          <p class="countdown-text">{{ (remainingMs / 1000).toFixed(2) }}s</p>
        </div>
        <button @click="stopGame" class="stop-button">Stop! 🛑</button>
      </div>
    </div>

    <div class="players-container">
      <div
        v-for="(name, index) in names"
        :key="name"
        class="player"
        :class="{
          'has-potato': currentHolder === index,
          passing: isPassing && currentHolder === index,
        }"
        :style="{ backgroundColor: colorAt(index) }"
      >
        <div class="player-avatar">
          <span class="player-emoji">👤</span>
        </div>
        <div class="player-name">{{ name }}</div>
        <div v-if="currentHolder === index" class="potato">🥔</div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.hot-potato-game {
  width: 100%;
  min-height: 100dvh;
  padding: 4.5rem 1rem 2rem;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  background: linear-gradient(135deg, #FF6B6B 0%, #4ECDC4 100%);
  color: white;
  position: relative;
}

.game-header {
  text-align: center;
  margin-bottom: 2rem;
  z-index: 10;
}

.game-header h2 {
  font-size: 2.5rem;
  margin-bottom: 1rem;
  text-shadow: 2px 2px 4px rgba(0, 0, 0, 0.3);
}

.game-header p {
  font-size: 1.2rem;
  opacity: 0.9;
  margin-bottom: 1rem;
}

.game-info, .game-status {
  background: rgba(255, 255, 255, 0.1);
  padding: 1.5rem;
  border-radius: 15px;
  box-shadow: 0 4px 15px rgba(0, 0, 0, 0.1);
  backdrop-filter: blur(10px);
}

.instruction {
  font-size: 1.1rem;
  margin-bottom: 1rem;
  color: white;
}

.start-button, .stop-button {
  background: linear-gradient(45deg, #e74c3c, #c0392b);
  color: white;
  border: none;
  padding: 1rem 2rem;
  font-size: 1.2rem;
  font-weight: bold;
  border-radius: 50px;
  cursor: pointer;
  transition: all 0.3s ease;
  box-shadow: 0 4px 15px rgba(0, 0, 0, 0.2);
}

.stop-button {
  background: linear-gradient(45deg, #f39c12, #e67e22);
  animation: pulse 1s infinite alternate;
}

.start-button:hover, .stop-button:hover {
  transform: translateY(-2px);
  box-shadow: 0 6px 20px rgba(0, 0, 0, 0.3);
}

.countdown {
  position: relative;
  width: 200px;
  height: 20px;
  background: rgba(255, 255, 255, 0.2);
  border-radius: 10px;
  margin: 1rem auto;
  overflow: hidden;
}

.countdown-bar {
  height: 100%;
  background: linear-gradient(90deg, #f39c12, #e74c3c);
  border-radius: 10px;
  transition: width 0.1s linear;
}

.countdown-text {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  font-weight: bold;
  font-size: 0.9rem;
  color: white;
  text-shadow: 1px 1px 2px rgba(0, 0, 0, 0.5);
}

.players-container {
  display: flex;
  gap: 2rem;
  flex-wrap: wrap;
  justify-content: center;
  align-items: center;
  min-height: 200px;
}

.player {
  position: relative;
  width: 120px;
  height: 150px;
  border-radius: 25px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  transition: all 0.3s ease;
  box-shadow: 
    0 8px 25px rgba(0, 0, 0, 0.15),
    inset 0 1px 0 rgba(255, 255, 255, 0.2);
  border: 3px solid transparent;
  backdrop-filter: blur(10px);
}

.player.has-potato {
  border-color: #f39c12;
  box-shadow: 0 0 20px rgba(243, 156, 18, 0.5);
  transform: scale(1.1);
}

.player.passing {
  animation: bounce 0.8s ease-in-out infinite;
}

.player-avatar {
  width: 60px;
  height: 60px;
  background: rgba(255, 255, 255, 0.3);
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 0.5rem;
  border: 3px solid rgba(255, 255, 255, 0.5);
  box-shadow: inset 0 2px 4px rgba(0, 0, 0, 0.1);
}

.player-emoji {
  font-size: 1.8rem;
  filter: drop-shadow(0 1px 2px rgba(0, 0, 0, 0.2));
}

.player-name {
  font-weight: bold;
  font-size: 1.1rem;
  color: white;
  text-shadow: 1px 1px 2px rgba(0, 0, 0, 0.5);
}

.potato {
  position: absolute;
  top: -20px;
  font-size: 2rem;
  animation: potatoBounce 0.8s ease-in-out infinite;
}

@keyframes bounce {
  0%, 100% { transform: scale(1.1) translateY(0); }
  50% { transform: scale(1.1) translateY(-10px); }
}

@keyframes potatoBounce {
  0%, 100% { transform: translateY(0) rotate(0deg); }
  50% { transform: translateY(-10px) rotate(10deg); }
}

@keyframes pulse {
  0% { transform: scale(1); }
  100% { transform: scale(1.05); }
}

@media (max-width: 768px) {
  .players-container {
    gap: 1rem;
  }
  
  .player {
    width: 100px;
    height: 130px;
  }
  
  .player-avatar {
    width: 50px;
    height: 50px;
  }
  
  .player-emoji {
    font-size: 1.5rem;
  }
  
  .player-name {
    font-size: 1rem;
  }
}
</style>
