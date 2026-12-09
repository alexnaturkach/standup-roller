<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { games, type Game } from '@/lib/games'
import { pickRandom } from '@/lib/random'
import { teams, type TeamId } from '@/lib/roster'
import { useTimeouts } from '@/lib/useTimeouts'

const props = defineProps<{
  team: TeamId
}>()

const emit = defineEmits<{
  'game-selected': [game: Game]
}>()

const presentParticipants = defineModel<string[]>('present', { required: true })

const later = useTimeouts()
const isRolling = ref(false)
const selectedGame = ref<Game | null>(null)

const toggleParticipant = (participant: string) => {
  presentParticipants.value = presentParticipants.value.includes(participant)
    ? presentParticipants.value.filter((p) => p !== participant)
    : teams[props.team].participants.filter(
        (p) => p === participant || presentParticipants.value.includes(p),
      )
}

const rollForGame = () => {
  isRolling.value = true
  later(() => {
    selectedGame.value = pickRandom(games) ?? null
    isRolling.value = false
  }, 2000)
}

const proceedToGame = () => {
  if (!selectedGame.value || presentParticipants.value.length === 0) return
  emit('game-selected', selectedGame.value)
}

onMounted(() => later(rollForGame, 500))
</script>

<template>
  <div class="game-selector">
    <div class="selector-content">
      <h2>🎲 Let's Pick Your Game!</h2>
      <p>The dice will choose which exciting game we'll play today...</p>
      
      <!-- Team Display -->
      <div class="team-display">
        <h3>{{ teams[team].emoji }} {{ teams[team].name }}</h3>
      </div>
      
      <!-- Participant Management -->
      <div class="participant-section">
        <h3>👥 Who's present today?</h3>
        <div class="checkbox-list">
          <label 
            v-for="participant in teams[team].participants"
            :key="participant"
            class="checkbox-item"
          >
            <input 
              type="checkbox" 
              :checked="presentParticipants.includes(participant)"
              @change="toggleParticipant(participant)"
            />
            <span class="participant-name">{{ participant }}</span>
          </label>
        </div>
        <div class="participant-count">
          {{ presentParticipants.length }} participant{{ presentParticipants.length !== 1 ? 's' : '' }} present
        </div>
      </div>
      
      <div class="rolling-area">
        <div v-if="isRolling" class="rolling-dice">
          <div class="dice dice-1">🎲</div>
          <div class="dice dice-2">🎲</div>
          <div class="dice dice-3">🎲</div>
        </div>
        
        <div v-else-if="selectedGame" class="game-result">
          <div class="selected-game">
            <h3>{{ selectedGame.emoji }} {{ selectedGame.name }}</h3>
            <p>{{ selectedGame.description }}</p>
          </div>

          <div class="button-group">
            <button 
              @click="rollForGame"
              class="reroll-button"
            >
              Re-roll! 🎲
            </button>
            <button 
              @click="proceedToGame"
              class="proceed-button"
              :disabled="presentParticipants.length === 0"
            >
              Let's Play! 🚀
            </button>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.game-selector {
  width: 100%;
  min-height: 100dvh;
  padding: 4.5rem 1rem 2rem;
  display: flex;
  align-items: center;
  justify-content: center;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  color: white;
}

.selector-content {
  text-align: center;
  max-width: 600px;
  padding: 2rem;
}

h2 {
  font-size: 2.5rem;
  margin-bottom: 1rem;
  text-shadow: 2px 2px 4px rgba(0, 0, 0, 0.3);
}

p {
  font-size: 1.2rem;
  margin-bottom: 2rem;
  opacity: 0.9;
}

.participant-section {
  margin-bottom: 2rem;
  background: rgba(255, 255, 255, 0.1);
  padding: 1.5rem;
  border-radius: 15px;
  backdrop-filter: blur(10px);
  border: 1px solid rgba(255, 255, 255, 0.2);
}

.participant-section h3 {
  font-size: 1.5rem;
  margin: 0 0 1rem 0;
  color: #4ecdc4;
  text-align: center;
}

.team-display {
  margin-bottom: 1.5rem;
  background: rgba(78, 205, 196, 0.2);
  padding: 1rem;
  border-radius: 15px;
  backdrop-filter: blur(10px);
  border: 1px solid rgba(78, 205, 196, 0.3);
}

.team-display h3 {
  font-size: 1.5rem;
  margin: 0;
  color: #4ecdc4;
  text-align: center;
  text-shadow: 1px 1px 2px rgba(0, 0, 0, 0.3);
}

.checkbox-list {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(120px, 1fr));
  gap: 0.75rem;
  margin-bottom: 1rem;
}

.checkbox-item {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  cursor: pointer;
  padding: 0.5rem;
  border-radius: 8px;
  transition: background-color 0.3s ease;
}

.checkbox-item:hover {
  background: rgba(255, 255, 255, 0.1);
}

.checkbox-item input[type="checkbox"] {
  width: 18px;
  height: 18px;
  accent-color: #4ecdc4;
  cursor: pointer;
}

.participant-name {
  font-weight: bold;
  color: white;
  font-size: 1rem;
}

.participant-count {
  text-align: center;
  font-size: 1rem;
  color: #4ecdc4;
  font-weight: bold;
}

.rolling-area {
  min-height: 200px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.rolling-dice {
  display: flex;
  gap: 1rem;
  animation: bounce 0.6s infinite alternate;
}

.dice {
  font-size: 3rem;
  animation: spin 0.5s linear infinite;
}

.dice-1 {
  animation-delay: 0s;
}

.dice-2 {
  animation-delay: 0.2s;
}

.dice-3 {
  animation-delay: 0.4s;
}

.game-result {
  animation: slideIn 0.5s ease-out;
}

.selected-game {
  background: rgba(255, 255, 255, 0.1);
  padding: 2rem;
  border-radius: 20px;
  margin-bottom: 2rem;
  backdrop-filter: blur(10px);
  border: 1px solid rgba(255, 255, 255, 0.2);
}

.selected-game h3 {
  font-size: 2rem;
  margin-bottom: 1rem;
  color: #4ecdc4;
}

.selected-game p {
  font-size: 1.1rem;
  opacity: 0.9;
  margin: 0;
}

.button-group {
  display: flex;
  gap: 1rem;
  justify-content: center;
  flex-wrap: wrap;
}

.reroll-button {
  background: linear-gradient(45deg, #95a5a6, #7f8c8d);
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

.reroll-button:hover {
  transform: translateY(-2px);
  box-shadow: 0 6px 20px rgba(0, 0, 0, 0.3);
}

.proceed-button {
  background: linear-gradient(45deg, #4ecdc4, #44a08d);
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

.proceed-button:hover {
  transform: translateY(-2px);
  box-shadow: 0 6px 20px rgba(0, 0, 0, 0.3);
}

.proceed-button:active {
  transform: translateY(0);
}

.proceed-button:disabled {
  opacity: 0.5;
  cursor: not-allowed;
  transform: none;
}

@keyframes bounce {
  0% { transform: translateY(0); }
  100% { transform: translateY(-20px); }
}

@keyframes spin {
  0% { transform: rotate(0deg); }
  100% { transform: rotate(360deg); }
}

@keyframes slideIn {
  from {
    opacity: 0;
    transform: translateY(30px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

/* Responsive design */
@media (max-width: 768px) {
  .button-group {
    flex-direction: column;
    align-items: center;
  }
  
  .reroll-button, .proceed-button {
    width: 100%;
    max-width: 250px;
  }
}
</style>
