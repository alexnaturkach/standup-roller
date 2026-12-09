<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref } from 'vue'
import Avatar from './ui/Avatar.vue'
import GameFrame from './ui/GameFrame.vue'
import { Flip, gsap } from '@/lib/motion'
import { colorAt, shade } from '@/lib/palette'
import { shuffle } from '@/lib/random'
import { useTimeouts } from '@/lib/useTimeouts'

const props = defineProps<{
  participants: string[]
}>()

const emit = defineEmits<{
  'winner-selected': [winner: string]
}>()

const SHARDS = 12
const later = useTimeouts()

// Colours come from the palette by balloon position, not from the person: a person's colour would give them away.
const balloons = ref(
  shuffle(props.participants).map((name, index) => ({
    id: index,
    name,
    color: colorAt(index),
    popped: false,
    lift: Math.round(Math.random() * 40),
  })),
)
const safe = ref<string[]>([])
const winner = ref('')
const wrappers = ref<HTMLElement[]>([])
const remainingCount = computed(() => balloons.value.filter((b) => !b.popped).length)

const finishIfOneLeft = async () => {
  if (winner.value || remainingCount.value > 1) return
  const index = balloons.value.findIndex((b) => !b.popped)
  const last = balloons.value[index]
  if (!last) return
  winner.value = last.name
  await nextTick()

  const el = wrappers.value[index]
  if (el) {
    const q = gsap.utils.selector(el)
    gsap.killTweensOf(el)
    gsap
      .timeline()
      .to(el, { y: -30, scale: 1.18, rotation: 0, duration: 0.9, ease: 'back.out(1.6)' })
      .fromTo(q('.balloon__reveal'), { scale: 0, autoAlpha: 0 }, { scale: 1, autoAlpha: 1, duration: 0.6, ease: 'back.out(3)' }, 0.25)
      .to(el, { y: -42, duration: 1.4, ease: 'sine.inOut', yoyo: true, repeat: -1 })
  }
  later(() => emit('winner-selected', last.name), 2300)
}

const popBalloon = async (index: number) => {
  const balloon = balloons.value[index]
  const el = wrappers.value[index]
  if (!balloon || !el || winner.value || balloon.popped) return

  balloon.popped = true
  await nextTick()

  const q = gsap.utils.selector(el)
  gsap.killTweensOf(el)
  gsap
    .timeline()
    .to(q('.balloon__body'), { scaleX: 1.12, scaleY: 0.9, duration: 0.06, ease: 'power2.out', transformOrigin: '50% 60%' })
    .to(q('.balloon__body'), { scale: 1.5, autoAlpha: 0, duration: 0.1, ease: 'power2.in' })
    .to(q('.balloon__string'), { y: 160, rotation: gsap.utils.random(-40, 40), autoAlpha: 0, duration: 0.8, ease: 'power2.in' }, '<')
    .fromTo(
      q('.pop-word'),
      { scale: 0.2, rotation: gsap.utils.random(-25, 25), autoAlpha: 1 },
      { scale: 1.25, duration: 0.25, ease: 'back.out(4)' },
      '<',
    )
    .to(q('.pop-word'), { autoAlpha: 0, scale: 1.6, duration: 0.3, ease: 'power2.in' }, '>0.1')

  q('.shard').forEach((shard, i) => {
    const angle = (i / SHARDS) * Math.PI * 2 + Math.random() * 0.4
    const distance = gsap.utils.random(70, 150)
    gsap
      .timeline({ delay: 0.06 })
      .fromTo(
        shard,
        { x: 0, y: 0, rotation: 0, scale: 1, autoAlpha: 1 },
        {
          x: Math.cos(angle) * distance,
          y: Math.sin(angle) * distance * 0.7,
          rotation: gsap.utils.random(-300, 300),
          duration: 0.4,
          ease: 'power3.out',
        },
      )
      .to(shard, { y: '+=120', autoAlpha: 0, scale: 0.6, duration: 0.6, ease: 'power2.in' })
  })

  gsap.fromTo(
    q('.balloon__tag'),
    { scale: 0.4, autoAlpha: 0, y: 10 },
    { scale: 1, autoAlpha: 1, y: 0, duration: 0.5, delay: 0.15, ease: 'back.out(2.5)' },
  )

  later(() => moveToSafe(balloon.name), 900)
  finishIfOneLeft()
}

const moveToSafe = async (name: string) => {
  const state = Flip.getState(`[data-flip-id="tag-${name}"]`)
  safe.value.push(name)
  await nextTick()
  Flip.from(state, { duration: 0.75, ease: 'power3.inOut', absolute: true, scale: true })
}

const balloonPath = 'M50 4 C76 4 94 26 94 52 C94 82 70 104 52 108 L48 108 C30 104 6 82 6 52 C6 26 24 4 50 4 Z'

onMounted(() => {
  wrappers.value.forEach((el) => {
    gsap.to(el, {
      y: gsap.utils.random(-16, -8),
      duration: gsap.utils.random(2.1, 3.3),
      ease: 'sine.inOut',
      yoyo: true,
      repeat: -1,
      delay: Math.random(),
    })
    gsap.fromTo(
      el,
      { rotation: gsap.utils.random(-4, -1) },
      { rotation: gsap.utils.random(1, 4), duration: gsap.utils.random(2.6, 3.8), ease: 'sine.inOut', yoyo: true, repeat: -1 },
    )
  })
  finishIfOneLeft()
})

onUnmounted(() => wrappers.value.forEach((el) => gsap.killTweensOf(el)))
</script>

<template>
  <GameFrame emoji="🎈" title="Balloon Pop" subtitle="Pop balloons to make people safe. Whoever's in the last balloon opens standup.">
    <template #status>
      <span class="status">
        <strong>{{ remainingCount }}</strong> balloon{{ remainingCount === 1 ? '' : 's' }} left
      </span>
    </template>

    <div class="sky">
      <div
        v-for="(balloon, index) in balloons"
        :key="balloon.id"
        ref="wrappers"
        class="balloon"
        :class="{ 'balloon--popped': balloon.popped, 'balloon--winner': balloon.name === winner }"
        :style="{ marginTop: `${balloon.lift}px` }"
        @click="popBalloon(index)"
      >
        <svg class="balloon__body" viewBox="0 0 100 120" aria-hidden="true">
          <defs>
            <radialGradient :id="`balloon-${balloon.id}`" cx="38%" cy="30%" r="75%">
              <stop offset="0%" :stop-color="shade(balloon.color, 0.45)" />
              <stop offset="45%" :stop-color="balloon.color" />
              <stop offset="100%" :stop-color="shade(balloon.color, -0.45)" />
            </radialGradient>
          </defs>
          <path :d="balloonPath" :fill="`url(#balloon-${balloon.id})`" />
          <path d="M45 108 L55 108 L52.5 116 L47.5 116 Z" :fill="shade(balloon.color, -0.3)" />
          <ellipse cx="31" cy="30" rx="8" ry="15" fill="white" opacity="0.45" transform="rotate(-22 31 30)" />
          <text x="50" y="58" class="balloon__mark">?</text>
        </svg>
        <svg class="balloon__string" viewBox="0 0 20 110" aria-hidden="true">
          <path d="M10 0 C2 25 18 45 10 65 S4 95 10 110" />
        </svg>

        <span v-for="n in SHARDS" :key="n" class="shard" :style="{ background: balloon.color }"></span>
        <span class="pop-word">POP!</span>

        <span
          v-if="balloon.popped && !safe.includes(balloon.name)"
          class="balloon__tag tag"
          :data-flip-id="`tag-${balloon.name}`"
        >
          <Avatar :name="balloon.name" :size="26" /> {{ balloon.name }}
        </span>

        <span v-if="balloon.name === winner" class="balloon__reveal">{{ balloon.name }}</span>
      </div>
    </div>

    <div class="tray">
      <span class="tray__label eyebrow">Safe</span>
      <span v-if="!safe.length" class="tray__empty">Nobody yet</span>
      <span v-for="name in safe" :key="name" class="tag tag--safe" :data-flip-id="`tag-${name}`">
        <Avatar :name="name" :size="26" /> {{ name }}
      </span>
    </div>
  </GameFrame>
</template>

<style scoped>
.status {
  font-size: 1rem;
  color: var(--text-dim);
}

.status strong {
  color: var(--text);
  font-variant-numeric: tabular-nums;
}

.sky {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  align-items: flex-start;
  gap: 1.5rem 2.2rem;
  min-height: 300px;
  padding: 1rem 0 0;
}

.balloon {
  position: relative;
  width: 116px;
  height: 260px;
  cursor: pointer;
  will-change: transform;
}

.balloon--popped {
  cursor: default;
}

/* GSAP drives the pop; a CSS transition here would smear every frame. */
.balloon--popped .balloon__body {
  transition: none;
}

.balloon__body {
  position: absolute;
  top: 0;
  left: 0;
  width: 116px;
  height: 139px;
  overflow: visible;
  filter: drop-shadow(0 18px 24px rgba(0, 0, 0, 0.35));
  transition: transform 0.35s var(--ease-spring);
}

.balloon:not(.balloon--popped):hover .balloon__body {
  transform: scale(1.06);
}

.balloon__mark {
  font-size: 34px;
  font-weight: 800;
  fill: rgba(255, 255, 255, 0.85);
  text-anchor: middle;
  dominant-baseline: central;
}

.balloon__string {
  position: absolute;
  top: 134px;
  left: 48px;
  width: 20px;
  height: 110px;
  overflow: visible;
}

.balloon__string path {
  fill: none;
  stroke: rgba(255, 255, 255, 0.45);
  stroke-width: 1.4;
}

.shard {
  position: absolute;
  top: 60px;
  left: 52px;
  width: 12px;
  height: 8px;
  border-radius: 2px 6px 2px 6px;
  visibility: hidden;
  pointer-events: none;
}

.pop-word {
  position: absolute;
  top: 38px;
  left: 0;
  right: 0;
  text-align: center;
  font-size: 2rem;
  font-weight: 800;
  letter-spacing: -0.02em;
  color: #fff;
  text-shadow:
    3px 3px 0 var(--orange-soda),
    -1px -1px 0 #13202d;
  visibility: hidden;
  pointer-events: none;
}

.tag {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  padding: 4px 14px 4px 4px;
  border-radius: 999px;
  font-weight: 700;
  font-size: 0.95rem;
  white-space: nowrap;
  background: var(--surface-strong);
  box-shadow: inset 0 0 0 1px var(--stroke-strong), var(--shadow-md);
  backdrop-filter: blur(10px);
}

.balloon__tag {
  position: absolute;
  top: 56px;
  left: 50%;
  translate: -50% 0;
  visibility: hidden;
}

.balloon__reveal {
  position: absolute;
  top: 44px;
  left: 50%;
  translate: -50% 0;
  padding: 6px 14px;
  border-radius: 999px;
  font-weight: 800;
  font-size: 1.1rem;
  color: #2a1c00;
  background: linear-gradient(180deg, #fff1cc, var(--banana));
  box-shadow: 0 10px 30px -6px rgba(255, 206, 116, 0.8);
  white-space: nowrap;
  visibility: hidden;
}

.balloon--winner .balloon__body {
  filter:
    drop-shadow(0 0 22px rgba(255, 206, 116, 0.75))
    drop-shadow(0 18px 24px rgba(0, 0, 0, 0.35));
}

.balloon--winner .balloon__mark {
  display: none;
}

.tray {
  margin-top: 1.5rem;
  min-height: 64px;
  width: min(760px, 100%);
  padding: 12px 16px;
  border-radius: var(--radius-lg);
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.6rem;
  background: rgba(0, 0, 0, 0.18);
  box-shadow: inset 0 0 0 1px var(--stroke);
}

.tray__label {
  margin-right: 0.4rem;
  color: var(--brand-green);
}

.tray__empty {
  color: var(--text-faint);
  font-size: 0.9rem;
}

.tag--safe {
  color: var(--text);
}

@media (max-width: 640px) {
  .sky {
    zoom: 0.68;
    gap: 0.5rem 1.4rem;
  }
}
</style>
