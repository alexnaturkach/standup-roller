<script setup lang="ts">
import { ref } from 'vue'
import TeamSelector from './components/TeamSelector.vue'
import GameSelector from './components/GameSelector.vue'
import type { Game } from './lib/games'
import { teams, type TeamId } from './lib/roster'

type Phase = 'team-selection' | 'selecting' | 'playing' | 'finished'

const phase = ref<Phase>('team-selection')
const selectedTeam = ref<TeamId | null>(null)
const presentParticipants = ref<string[]>([])
const selectedGame = ref<Game | null>(null)
const finalWinner = ref('')

const handleTeamSelected = (team: TeamId) => {
  selectedTeam.value = team
  presentParticipants.value = [...teams[team].participants]
  phase.value = 'selecting'
}

const handleGameSelected = (game: Game) => {
  selectedGame.value = game
  phase.value = 'playing'
}

const handleWinnerSelected = (winner: string) => {
  finalWinner.value = winner
  phase.value = 'finished'
}

const goBack = () => {
  phase.value = phase.value === 'playing' ? 'selecting' : 'team-selection'
}

const resetGame = () => {
  phase.value = 'team-selection'
  selectedTeam.value = null
  selectedGame.value = null
  finalWinner.value = ''
}
</script>

<template>
  <div class="app">
    <button
      v-if="phase === 'selecting' || phase === 'playing'"
      class="back-button"
      @click="goBack"
    >
      ← {{ phase === 'playing' ? 'Games' : 'Teams' }}
    </button>

    <TeamSelector v-if="phase === 'team-selection'" @team-selected="handleTeamSelected" />

    <GameSelector
      v-else-if="phase === 'selecting' && selectedTeam"
      v-model:present="presentParticipants"
      :team="selectedTeam"
      @game-selected="handleGameSelected"
    />

    <component
      v-else-if="(phase === 'playing' || phase === 'finished') && selectedGame"
      :is="selectedGame.component"
      :participants="presentParticipants"
      @winner-selected="handleWinnerSelected"
    />

    <div v-if="phase === 'finished'" class="final-result-overlay">
      <div class="final-result-content">
        <h1>Standup Participant Selected</h1>
        <div class="final-winner">{{ finalWinner }}</div>
        <p>will start today's standup</p>
        <button @click="resetGame" class="play-again-button">
          Select Again 🔄
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.app {
  width: 100%;
  min-height: 100dvh;
}

.back-button {
  position: absolute;
  top: 1rem;
  left: 1rem;
  z-index: 1000;
  background: rgba(255, 255, 255, 0.18);
  color: white;
  border: 1px solid rgba(255, 255, 255, 0.35);
  padding: 0.5rem 1rem;
  font-size: 1rem;
  font-weight: bold;
  border-radius: 999px;
  cursor: pointer;
  backdrop-filter: blur(8px);
  transition: background 0.2s ease;
}

.back-button:hover {
  background: rgba(255, 255, 255, 0.3);
}

.final-result-overlay {
  position: fixed;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  background: rgba(0, 0, 0, 0.9);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 2000;
  animation: fadeIn 0.5s ease-out;
}

.final-result-content {
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  color: white;
  padding: 4rem;
  border-radius: 30px;
  text-align: center;
  box-shadow: 0 20px 40px rgba(0, 0, 0, 0.3);
  backdrop-filter: blur(10px);
  animation: scaleIn 0.5s ease-out;
  max-width: 500px;
  width: 90%;
}

.final-result-content h1 {
  font-size: 2.5rem;
  margin-bottom: 1.5rem;
  text-shadow: 2px 2px 4px rgba(0, 0, 0, 0.3);
}

.final-winner {
  font-size: 4rem;
  font-weight: bold;
  color: #FFD700;
  text-shadow: 2px 2px 4px rgba(0, 0, 0, 0.3);
  margin-bottom: 1rem;
  animation: glow 2s infinite alternate;
}

.final-result-content p {
  font-size: 1.5rem;
  margin-bottom: 2rem;
  opacity: 0.9;
}

.play-again-button {
  background: linear-gradient(45deg, #4ecdc4, #44a08d);
  color: white;
  border: none;
  padding: 1.2rem 2.5rem;
  font-size: 1.3rem;
  font-weight: bold;
  border-radius: 50px;
  cursor: pointer;
  transition: all 0.3s ease;
  box-shadow: 0 6px 20px rgba(0, 0, 0, 0.2);
}

.play-again-button:hover {
  transform: translateY(-3px);
  box-shadow: 0 8px 25px rgba(0, 0, 0, 0.3);
}

.play-again-button:active {
  transform: translateY(-1px);
}

@keyframes fadeIn {
  from { opacity: 0; }
  to { opacity: 1; }
}

@keyframes scaleIn {
  from {
    opacity: 0;
    transform: scale(0.8);
  }
  to {
    opacity: 1;
    transform: scale(1);
  }
}

@keyframes glow {
  0% { 
    text-shadow: 2px 2px 4px rgba(0, 0, 0, 0.3);
  }
  100% { 
    text-shadow: 2px 2px 4px rgba(0, 0, 0, 0.3), 0 0 20px rgba(255, 215, 0, 0.5);
  }
}
</style>