<script setup lang="ts">
import Avatar from './ui/Avatar.vue'
import { gsap } from '@/lib/motion'
import { teams, type TeamId } from '@/lib/roster'

const emit = defineEmits<{
  'team-selected': [team: TeamId]
}>()

const today = new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })
const teamIds = Object.keys(teams) as TeamId[]

const MAX_TILT = 9

const onPointerMove = (event: PointerEvent) => {
  const card = event.currentTarget as HTMLElement
  const rect = card.getBoundingClientRect()
  const x = (event.clientX - rect.left) / rect.width
  const y = (event.clientY - rect.top) / rect.height
  card.style.setProperty('--mx', `${x * 100}%`)
  card.style.setProperty('--my', `${y * 100}%`)
  gsap.to(card, {
    rotationY: (x - 0.5) * MAX_TILT * 2,
    rotationX: (0.5 - y) * MAX_TILT * 2,
    duration: 0.5,
    ease: 'power3.out',
    overwrite: 'auto',
  })
}

const onPointerLeave = (event: PointerEvent) => {
  gsap.to(event.currentTarget, { rotationX: 0, rotationY: 0, duration: 0.9, ease: 'elastic.out(1, 0.5)' })
}

const choose = (team: TeamId, event: MouseEvent) => {
  const card = event.currentTarget as HTMLElement
  gsap
    .timeline({ onComplete: () => emit('team-selected', team) })
    .to(card, { scale: 0.96, duration: 0.09, ease: 'power2.out' })
    .to(card, { scale: 1.04, duration: 0.22, ease: 'back.out(3)' })
}
</script>

<template>
  <section class="team-selector">
    <p class="eyebrow" data-reveal>{{ today }}</p>
    <h1 class="display title" data-reveal>Who's standing up?</h1>
    <p class="subtitle" data-reveal>Pick a team and we'll find out who opens today's standup.</p>

    <div class="teams">
      <button
        v-for="id in teamIds"
        :key="id"
        class="team-card"
        data-reveal
        @pointermove="onPointerMove"
        @pointerleave="onPointerLeave"
        @click="choose(id, $event)"
      >
        <span class="team-card__glare"></span>
        <span class="team-card__emoji">{{ teams[id].emoji }}</span>
        <span class="team-card__name">{{ teams[id].name }}</span>
        <span class="team-card__count">{{ teams[id].participants.length }} people</span>
        <span class="team-card__avatars">
          <Avatar
            v-for="(name, index) in teams[id].participants"
            :key="name"
            :name="name"
            :size="46"
            class="team-card__avatar"
            :style="{ '--i': index }"
          />
        </span>
        <span class="team-card__names">{{ teams[id].participants.join(' · ') }}</span>
      </button>
    </div>
  </section>
</template>

<style scoped>
.team-selector {
  min-height: 100dvh;
  padding: 110px 1.5rem 3rem;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
}

.title {
  font-size: clamp(2.6rem, 6.5vw, 5rem);
  margin: 0.7rem 0 1rem;
  background: linear-gradient(180deg, #ffffff 30%, #a9c4ff 100%);
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
  padding-bottom: 0.08em;
}

.subtitle {
  font-size: 1.15rem;
  color: var(--text-dim);
  margin-bottom: 3rem;
}

.teams {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(300px, 380px));
  gap: 1.75rem;
  justify-content: center;
  width: 100%;
  perspective: 1100px;
}

.team-card {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.35rem;
  padding: 2.4rem 1.5rem 2rem;
  border: none;
  border-radius: var(--radius-xl);
  background:
    linear-gradient(180deg, rgba(255, 255, 255, 0.09), rgba(255, 255, 255, 0.025));
  box-shadow:
    inset 0 0 0 1px var(--stroke),
    inset 0 1px 0 rgba(255, 255, 255, 0.12),
    var(--shadow-lg);
  backdrop-filter: blur(16px);
  cursor: pointer;
  overflow: hidden;
  transform-style: preserve-3d;
  will-change: transform;
  transition: box-shadow 0.4s var(--ease-out);
}

.team-card:hover {
  box-shadow:
    inset 0 0 0 1px rgba(61, 139, 255, 0.55),
    inset 0 1px 0 rgba(255, 255, 255, 0.18),
    0 40px 90px -30px rgba(0, 100, 255, 0.55);
}

.team-card__glare {
  position: absolute;
  inset: 0;
  background: radial-gradient(
    420px circle at var(--mx, 50%) var(--my, 0%),
    rgba(255, 255, 255, 0.14),
    transparent 45%
  );
  opacity: 0;
  transition: opacity 0.4s ease;
  pointer-events: none;
}

.team-card:hover .team-card__glare {
  opacity: 1;
}

.team-card__emoji {
  font-size: 3.2rem;
  line-height: 1;
  margin-bottom: 0.6rem;
  transform: translateZ(40px);
  transition: transform 0.5s var(--ease-spring);
}

.team-card:hover .team-card__emoji {
  transform: translateZ(60px) scale(1.12) rotate(-6deg);
}

.team-card__name {
  font-size: 1.7rem;
  font-weight: 800;
  letter-spacing: -0.02em;
  transform: translateZ(30px);
}

.team-card__count {
  font-size: 0.9rem;
  color: var(--text-dim);
  margin-bottom: 1.3rem;
}

.team-card__avatars {
  display: flex;
  justify-content: center;
  transform: translateZ(50px);
}

.team-card__avatar {
  margin: 0 -7px;
  box-shadow: 0 0 0 3px #10213a;
  transition:
    margin 0.5s var(--ease-spring),
    transform 0.5s var(--ease-spring);
  transition-delay: calc(var(--i) * 30ms);
}

.team-card:hover .team-card__avatar {
  margin: 0 4px;
  transform: translateY(-4px);
}

.team-card__names {
  margin-top: 1.1rem;
  font-size: 0.85rem;
  color: var(--text-faint);
  transition: color 0.3s ease;
}

.team-card:hover .team-card__names {
  color: var(--text-dim);
}
</style>
