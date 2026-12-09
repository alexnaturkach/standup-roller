<script setup lang="ts">
import { computed, ref } from 'vue'
import TeamSelector from './components/TeamSelector.vue'
import GameSelector from './components/GameSelector.vue'
import WinnerReveal from './components/WinnerReveal.vue'
import Stage, { type Mood } from './components/ui/Stage.vue'
import AppButton from './components/ui/AppButton.vue'
import Avatar from './components/ui/Avatar.vue'
import logoUrl from './assets/pocket-prep-logo.svg'
import type { Game } from './lib/games'
import { gsap } from './lib/motion'
import { teams, type TeamId } from './lib/roster'

type Phase = 'team-selection' | 'selecting' | 'playing' | 'finished'

const phase = ref<Phase>('team-selection')
const selectedTeam = ref<TeamId | null>(null)
const presentParticipants = ref<string[]>([])
const selectedGame = ref<Game | null>(null)
const finalWinner = ref('')
// Bumped for each new round so the same game remounts fresh.
const round = ref(0)

const handleTeamSelected = (team: TeamId) => {
  selectedTeam.value = team
  presentParticipants.value = [...teams[team].participants]
  phase.value = 'selecting'
}

const handleGameSelected = (game: Game) => {
  selectedGame.value = game
  round.value++
  phase.value = 'playing'
}

const handleWinnerSelected = (winner: string) => {
  finalWinner.value = winner
  phase.value = 'finished'
}

const goBack = () => {
  phase.value = phase.value === 'playing' ? 'selecting' : 'team-selection'
}

const playAnother = () => {
  finalWinner.value = ''
  phase.value = 'selecting'
}

const changeTeam = () => {
  finalWinner.value = ''
  selectedGame.value = null
  selectedTeam.value = null
  phase.value = 'team-selection'
}

const screenKey = computed(() => {
  if (phase.value === 'team-selection') return 'teams'
  if (phase.value === 'selecting') return 'select'
  return `game-${selectedGame.value?.id}-${round.value}`
})

const mood = computed<Mood>(() => {
  if (phase.value === 'finished') return 'gold'
  if (phase.value === 'playing') return selectedGame.value?.mood ?? 'brand'
  return 'brand'
})

const canGoBack = computed(() => phase.value === 'selecting' || phase.value === 'playing')

const onScreenEnter = (el: Element, done: () => void) => {
  const reveal = el.querySelectorAll('[data-reveal]')
  gsap
    .timeline({ onComplete: done })
    .fromTo(el, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.25, ease: 'power1.out' })
    .fromTo(
      reveal,
      { y: 28, autoAlpha: 0, filter: 'blur(8px)' },
      {
        y: 0,
        autoAlpha: 1,
        filter: 'blur(0px)',
        duration: 0.7,
        ease: 'expo.out',
        stagger: 0.06,
        clearProps: 'filter,transform',
      },
      0,
    )
}

const onScreenLeave = (el: Element, done: () => void) => {
  gsap.to(el, {
    autoAlpha: 0,
    y: -16,
    scale: 0.985,
    filter: 'blur(6px)',
    duration: 0.28,
    ease: 'power2.in',
    onComplete: done,
  })
}
</script>

<template>
  <Stage :mood="mood" />

  <header class="topbar">
    <div class="topbar__brand">
      <img :src="logoUrl" alt="" class="topbar__logo" />
      <span class="topbar__name">Standup Roller</span>
    </div>

    <Transition name="pop">
      <AppButton
        v-if="canGoBack"
        variant="secondary"
        icon="arrow"
        class="topbar__back"
        @click="goBack"
      >
        {{ phase === 'playing' ? 'Games' : 'Teams' }}
      </AppButton>
    </Transition>

    <div class="topbar__spacer"></div>

    <Transition name="pop">
      <div v-if="selectedTeam && phase !== 'team-selection'" class="topbar__team">
        <span class="topbar__team-name">{{ teams[selectedTeam].emoji }} {{ teams[selectedTeam].name }}</span>
        <TransitionGroup name="stack" tag="span" class="topbar__avatars">
          <Avatar v-for="name in presentParticipants" :key="name" :name="name" :size="30" />
        </TransitionGroup>
      </div>
    </Transition>
  </header>

  <main class="screens">
    <Transition mode="out-in" :css="false" @enter="onScreenEnter" @leave="onScreenLeave">
      <TeamSelector
        v-if="phase === 'team-selection'"
        :key="screenKey"
        @team-selected="handleTeamSelected"
      />

      <GameSelector
        v-else-if="phase === 'selecting' && selectedTeam"
        :key="screenKey"
        v-model:present="presentParticipants"
        :team="selectedTeam"
        @game-selected="handleGameSelected"
      />

      <component
        v-else-if="selectedGame"
        :key="screenKey"
        :is="selectedGame.component"
        :participants="presentParticipants"
        @winner-selected="handleWinnerSelected"
      />
    </Transition>
  </main>

  <WinnerReveal
    v-if="phase === 'finished'"
    :winner="finalWinner"
    @play-another="playAnother"
    @change-team="changeTeam"
  />
</template>

<style scoped>
.topbar {
  position: absolute;
  inset: 0 0 auto;
  z-index: 50;
  height: 76px;
  padding: 0 1.5rem;
  display: flex;
  align-items: center;
  gap: 1rem;
}

.topbar__brand {
  display: flex;
  align-items: center;
  gap: 0.6rem;
}

.topbar__logo {
  width: 30px;
  height: 30px;
}

.topbar__name {
  font-weight: 700;
  font-size: 1.05rem;
  letter-spacing: -0.01em;
}

.topbar__back {
  margin-left: 0.5rem;
}

.topbar__back :deep(.btn__icon) {
  transform: rotate(180deg);
}

.topbar__spacer {
  flex: 1;
}

.topbar__team {
  display: flex;
  align-items: center;
  gap: 0.8rem;
  padding: 6px 8px 6px 16px;
  border-radius: 999px;
  background: var(--surface);
  box-shadow: inset 0 0 0 1px var(--stroke);
  backdrop-filter: blur(12px);
}

.topbar__team-name {
  font-weight: 600;
  font-size: 0.95rem;
  color: var(--text-dim);
}

.topbar__avatars {
  display: flex;
}

.topbar__avatars > * {
  margin-left: -8px;
  box-shadow: 0 0 0 2px var(--bg-0);
}

.stack-enter-active,
.stack-leave-active {
  transition:
    transform 0.4s var(--ease-spring),
    opacity 0.3s ease;
}

.stack-enter-from,
.stack-leave-to {
  opacity: 0;
  transform: scale(0.3);
}

.stack-leave-active {
  position: absolute;
}

.stack-move {
  transition: transform 0.4s var(--ease-out);
}

.pop-enter-active {
  transition:
    transform 0.5s var(--ease-spring),
    opacity 0.3s ease;
}

.pop-leave-active {
  transition:
    transform 0.2s ease-in,
    opacity 0.2s ease-in;
}

.pop-enter-from,
.pop-leave-to {
  opacity: 0;
  transform: scale(0.85) translateY(-6px);
}

@media (max-width: 640px) {
  .topbar__name,
  .topbar__team-name {
    display: none;
  }
}
</style>
