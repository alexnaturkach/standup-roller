<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import AppButton from './ui/AppButton.vue'
import Avatar from './ui/Avatar.vue'
import Icon from './ui/Icon.vue'
import { games, type Game } from '@/lib/games'
import { gsap } from '@/lib/motion'
import { randomInt } from '@/lib/random'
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

const ITEM_HEIGHT = 112
const CYCLES = 9
const reelItems = Array.from({ length: games.length * CYCLES }, (_, i) => games[i % games.length]!)

const strip = ref<HTMLElement | null>(null)
const reelWindow = ref<HTMLElement | null>(null)
const isRolling = ref(false)
const selectedGame = ref<Game | null>(null)
let position = 0 // index of the reel item under the window
// `?game=<id>` makes the first roll land on that game: handy for trying a specific one.
let requestedGame = games.findIndex((g) => g.id === new URLSearchParams(location.search).get('game'))
let spin: gsap.core.Tween | null = null

const roster = computed(() => teams[props.team].participants)
const canPlay = computed(() => !isRolling.value && !!selectedGame.value && presentParticipants.value.length > 0)

const toggleParticipant = (participant: string) => {
  presentParticipants.value = presentParticipants.value.includes(participant)
    ? presentParticipants.value.filter((p) => p !== participant)
    : roster.value.filter((p) => p === participant || presentParticipants.value.includes(p))
}

const yFor = (index: number) => -index * ITEM_HEIGHT

const rollForGame = () => {
  if (isRolling.value || !strip.value) return
  isRolling.value = true
  selectedGame.value = null

  // Jump back to the same game in the first cycle so every roll has room to spin forward.
  position %= games.length
  gsap.set(strip.value, { y: yFor(position) })

  const target = games.length * (CYCLES - 2) + (requestedGame >= 0 ? requestedGame : randomInt(games.length))
  requestedGame = -1
  const proxy = { y: yFor(position), last: position }
  let lastY = proxy.y
  spin = gsap.to(proxy, {
    y: yFor(target),
    duration: 2.6,
    ease: 'spinDown',
    onUpdate: () => {
      const velocity = Math.abs(proxy.y - lastY)
      lastY = proxy.y
      gsap.set(strip.value, { y: proxy.y, filter: `blur(${Math.min(velocity / 9, 6).toFixed(2)}px)` })

      const centered = Math.round(-proxy.y / ITEM_HEIGHT)
      if (centered !== proxy.last) {
        proxy.last = centered
        gsap.fromTo(
          reelWindow.value,
          { '--tick': 1 },
          { '--tick': 0, duration: 0.18, ease: 'power2.out', overwrite: true },
        )
      }
    },
    onComplete: () => {
      position = target
      gsap.set(strip.value, { filter: 'blur(0px)' })
      selectedGame.value = games[target % games.length]!
      isRolling.value = false
      gsap.fromTo(
        reelWindow.value,
        { scale: 1.06, '--flash': 1 },
        { scale: 1, '--flash': 0, duration: 0.7, ease: 'elastic.out(1, 0.45)' },
      )
    },
  })
}

const proceedToGame = () => {
  if (canPlay.value && selectedGame.value) emit('game-selected', selectedGame.value)
}

const onKeydown = (event: KeyboardEvent) => {
  if (event.target instanceof HTMLButtonElement) return
  if (event.key === 'Enter') proceedToGame()
  if (event.key === ' ') {
    event.preventDefault()
    rollForGame()
  }
}

onMounted(() => {
  window.addEventListener('keydown', onKeydown)
  later(rollForGame, 650)
})

onUnmounted(() => {
  window.removeEventListener('keydown', onKeydown)
  spin?.kill()
})
</script>

<template>
  <section class="game-selector">
    <p class="eyebrow" data-reveal>Step 2</p>
    <h1 class="display title" data-reveal>Spin up a game</h1>

    <div class="panels">
      <div class="panel" data-reveal>
        <div class="panel__head">
          <h2>Who's here?</h2>
          <span class="panel__meta">{{ presentParticipants.length }} of {{ roster.length }}</span>
        </div>
        <div class="people">
          <button
            v-for="person in roster"
            :key="person"
            class="person"
            :class="{ 'person--absent': !presentParticipants.includes(person) }"
            :aria-pressed="presentParticipants.includes(person)"
            @click="toggleParticipant(person)"
          >
            <span class="person__avatar">
              <Avatar :name="person" :size="54" :dim="!presentParticipants.includes(person)" />
              <span class="person__badge"><Icon type="check" /></span>
            </span>
            <span class="person__name">{{ person }}</span>
          </button>
        </div>
        <p class="panel__hint">Tap someone who's out today.</p>
      </div>

      <div class="panel panel--reel" data-reveal>
        <div class="panel__head">
          <h2>Today's game</h2>
          <span class="panel__meta">{{ games.length }} in the machine</span>
        </div>

        <div ref="reelWindow" class="reel" :class="{ 'reel--landed': !!selectedGame }">
          <span class="reel__marker reel__marker--left"></span>
          <span class="reel__marker reel__marker--right"></span>
          <div class="reel__viewport">
            <div ref="strip" class="reel__strip">
              <div v-for="(game, index) in reelItems" :key="index" class="reel__item">
                <span class="reel__emoji">{{ game.emoji }}</span>
                <span class="reel__name">{{ game.name }}</span>
              </div>
            </div>
          </div>
        </div>

        <Transition name="swap" mode="out-in">
          <p :key="selectedGame?.id ?? 'rolling'" class="reel__description">
            {{ selectedGame ? selectedGame.description : 'Rolling…' }}
          </p>
        </Transition>
      </div>
    </div>

    <div class="actions" data-reveal>
      <AppButton variant="secondary" size="lg" icon="lightning" :disabled="isRolling" @click="rollForGame">
        Re-roll
      </AppButton>
      <AppButton size="lg" icon-right="launch" :disabled="!canPlay" @click="proceedToGame">
        Let's play
      </AppButton>
    </div>
    <p class="keys" data-reveal><kbd>Space</kbd> re-roll · <kbd>Enter</kbd> play</p>
  </section>
</template>

<style scoped>
.game-selector {
  min-height: 100dvh;
  padding: 100px 1.5rem 2.5rem;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
}

.title {
  font-size: clamp(2.2rem, 5vw, 3.8rem);
  margin: 0.6rem 0 2.2rem;
}

.panels {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(320px, 440px));
  gap: 1.5rem;
  justify-content: center;
  width: 100%;
  margin-bottom: 2rem;
}

.panel {
  padding: 1.5rem;
  border-radius: var(--radius-xl);
  background: linear-gradient(180deg, rgba(255, 255, 255, 0.075), rgba(255, 255, 255, 0.02));
  box-shadow:
    inset 0 0 0 1px var(--stroke),
    inset 0 1px 0 rgba(255, 255, 255, 0.1),
    var(--shadow-lg);
  backdrop-filter: blur(16px);
  display: flex;
  flex-direction: column;
}

.panel__head {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  margin-bottom: 1.25rem;
}

.panel__head h2 {
  font-size: 1.15rem;
  font-weight: 700;
}

.panel__meta {
  font-size: 0.85rem;
  color: var(--text-dim);
  font-variant-numeric: tabular-nums;
}

.panel__hint {
  margin-top: auto;
  padding-top: 1rem;
  font-size: 0.85rem;
  color: var(--text-faint);
}

.people {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(66px, 1fr));
  gap: 0.75rem;
}

.person {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.45rem;
  padding: 0.75rem 0.25rem;
  border: none;
  border-radius: var(--radius-md);
  background: transparent;
  cursor: pointer;
  transition: background 0.2s ease, transform 0.4s var(--ease-spring);
}

.person:hover {
  background: var(--surface);
}

.person:active {
  transform: scale(0.94);
  transition-duration: 0.08s;
}

.person__avatar {
  position: relative;
}

.person__badge {
  position: absolute;
  right: -3px;
  bottom: -3px;
  width: 22px;
  height: 22px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 11px;
  color: white;
  background: var(--brand-green);
  box-shadow: 0 0 0 3px #0f1d30;
  transition:
    transform 0.45s var(--ease-spring),
    opacity 0.2s ease;
}

.person--absent .person__badge {
  transform: scale(0) rotate(-90deg);
  opacity: 0;
}

.person__name {
  font-weight: 600;
  font-size: 0.95rem;
  position: relative;
  transition: color 0.3s ease;
}

.person__name::after {
  content: '';
  position: absolute;
  left: -2px;
  right: -2px;
  top: 52%;
  height: 2px;
  border-radius: 2px;
  background: var(--text-dim);
  transform: scaleX(0);
  transform-origin: left;
  transition: transform 0.35s var(--ease-out);
}

.person--absent .person__name {
  color: var(--text-faint);
}

.person--absent .person__name::after {
  transform: scaleX(1);
}

.reel {
  --tick: 0;
  --flash: 0;
  position: relative;
  height: 112px;
  border-radius: var(--radius-lg);
  background:
    linear-gradient(180deg, rgba(0, 0, 0, 0.55), rgba(0, 0, 0, 0) 30%, rgba(0, 0, 0, 0) 70%, rgba(0, 0, 0, 0.55)),
    #08111d;
  box-shadow:
    inset 0 0 0 1px var(--stroke),
    inset 0 0 0 calc(var(--flash) * 3px) var(--banana),
    0 0 calc(var(--flash) * 50px) calc(var(--flash) * 6px) rgba(255, 206, 116, 0.45);
}

.reel__viewport {
  height: 100%;
  overflow: hidden;
  mask-image: linear-gradient(180deg, transparent, black 24%, black 76%, transparent);
}

.reel__strip {
  will-change: transform, filter;
}

.reel__item {
  height: 112px;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.9rem;
  padding: 0 1rem;
}

.reel__emoji {
  font-size: 2.8rem;
  line-height: 1;
}

.reel__name {
  font-size: 1.45rem;
  font-weight: 800;
  letter-spacing: -0.02em;
  text-align: left;
}

.reel__marker {
  position: absolute;
  top: 50%;
  z-index: 1;
  width: 0;
  height: 0;
  border-top: 9px solid transparent;
  border-bottom: 9px solid transparent;
  transform: translateY(-50%) translateX(calc(var(--dir) * var(--tick) * 5px));
}

.reel__marker--left {
  --dir: 1;
  left: 8px;
  border-left: 12px solid var(--banana);
}

.reel__marker--right {
  --dir: -1;
  right: 8px;
  border-right: 12px solid var(--banana);
}

.reel__description {
  margin-top: 1.1rem;
  min-height: 3em;
  color: var(--text-dim);
}

.swap-enter-active,
.swap-leave-active {
  transition:
    opacity 0.25s ease,
    transform 0.35s var(--ease-out);
}

.swap-enter-from {
  opacity: 0;
  transform: translateY(8px);
}

.swap-leave-to {
  opacity: 0;
  transform: translateY(-8px);
}

.actions {
  display: flex;
  gap: 1rem;
  flex-wrap: wrap;
  justify-content: center;
}

.keys {
  margin-top: 1.1rem;
  font-size: 0.8rem;
  color: var(--text-faint);
}

kbd {
  font-family: inherit;
  font-size: 0.75rem;
  padding: 2px 7px;
  border-radius: 6px;
  background: var(--surface-strong);
  box-shadow: inset 0 -1px 0 rgba(0, 0, 0, 0.4), inset 0 0 0 1px var(--stroke);
  color: var(--text-dim);
}
</style>
