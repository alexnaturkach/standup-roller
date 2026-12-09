<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import confetti from 'canvas-confetti'
import AppButton from './ui/AppButton.vue'
import Avatar from './ui/Avatar.vue'
import { gsap } from '@/lib/motion'
import { palette, personColor } from '@/lib/palette'
import { splitChars } from '@/lib/splitText'

const props = defineProps<{
  winner: string
}>()

const emit = defineEmits<{
  'play-another': []
  'change-team': []
}>()

const root = ref<HTMLElement | null>(null)
const confettiCanvas = ref<HTMLCanvasElement | null>(null)
const chars = computed(() => splitChars(props.winner))
const nameSize = computed(() => `clamp(3.5rem, ${Math.min(16, 90 / Math.max(props.winner.length, 4))}vw, 9rem)`)

let timeline: gsap.core.Timeline | null = null
let fire: confetti.CreateTypes | null = null

const burst = () => {
  if (!fire) return
  const colors = [personColor(props.winner), '#ffce74', '#ffffff', ...palette.slice(0, 4)]
  const base = { colors, disableForReducedMotion: true, ticks: 260, gravity: 0.9, scalar: 1.05 }
  fire({ ...base, particleCount: 90, spread: 70, startVelocity: 58, angle: 60, origin: { x: 0, y: 0.95 } })
  fire({ ...base, particleCount: 90, spread: 70, startVelocity: 58, angle: 120, origin: { x: 1, y: 0.95 } })
  fire({ ...base, particleCount: 70, spread: 360, startVelocity: 32, origin: { x: 0.5, y: 0.42 }, shapes: ['star'], scalar: 1.3 })
}

const shower = () =>
  fire?.({
    particleCount: 140,
    spread: 160,
    startVelocity: 24,
    angle: 270,
    origin: { x: 0.5, y: -0.1 },
    gravity: 0.6,
    ticks: 400,
    colors: ['#ffce74', '#ffe2a6', '#f2a93b', '#ffffff'],
    disableForReducedMotion: true,
  })

const onKeydown = (event: KeyboardEvent) => {
  if (event.key === 'Enter') emit('play-another')
  if (event.key === 'Escape') emit('change-team')
}

onMounted(() => {
  window.addEventListener('keydown', onKeydown)
  if (confettiCanvas.value) fire = confetti.create(confettiCanvas.value, { resize: true, useWorker: true })

  const q = gsap.utils.selector(root.value)
  timeline = gsap
    .timeline({ defaults: { ease: 'expo.out' } })
    .fromTo(q('.backdrop'), { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.45, ease: 'power2.out' })
    .fromTo(q('.spotlight'), { scale: 0.2, autoAlpha: 0 }, { scale: 1, autoAlpha: 1, duration: 1.1 }, 0.1)
    .fromTo(
      q('.lead .char'),
      { y: 14, autoAlpha: 0 },
      { y: 0, autoAlpha: 1, duration: 0.5, stagger: 0.018 },
      0.2,
    )
    // Drumroll
    .fromTo(
      q('.drum'),
      { scale: 0.4, autoAlpha: 0 },
      { scale: 1, autoAlpha: 1, duration: 0.25, stagger: 0.12, ease: 'back.out(3)' },
      0.55,
    )
    .to(q('.drum'), { y: -10, duration: 0.14, stagger: { each: 0.07, repeat: 5, yoyo: true }, ease: 'sine.inOut' }, 0.75)
    .to(q('.drums'), { autoAlpha: 0, scale: 0.6, duration: 0.2, ease: 'power2.in' }, 1.75)
    // Impact
    .addLabel('impact', 1.95)
    .fromTo(q('.flash'), { autoAlpha: 0.55 }, { autoAlpha: 0, duration: 0.6, ease: 'power2.out' }, 'impact')
    .fromTo(
      q('.hero-avatar'),
      { scale: 0, rotation: -25, autoAlpha: 0 },
      { scale: 1, rotation: 0, autoAlpha: 1, duration: 0.9, ease: 'elastic.out(1, 0.55)' },
      'impact',
    )
    .fromTo(
      q('.shockwave'),
      { scale: 0.3, autoAlpha: 0.9 },
      { scale: 3.2, autoAlpha: 0, duration: 1.1, stagger: 0.14, ease: 'expo.out' },
      'impact',
    )
    .fromTo(q('.rays'), { autoAlpha: 0, scale: 0.6 }, { autoAlpha: 1, scale: 1, duration: 1.4 }, 'impact')
    .fromTo(q('.card'), { y: 0 }, { y: 6, duration: 0.08, yoyo: true, repeat: 3, ease: 'none' }, 'impact')
    .call(burst, [], 'impact+=0.05')
    .fromTo(
      q('.name .char'),
      { yPercent: 110, rotationX: -95, autoAlpha: 0 },
      { yPercent: 0, rotationX: 0, autoAlpha: 1, duration: 0.9, stagger: 0.045, ease: 'back.out(2.2)' },
      'impact+=0.18',
    )
    .fromTo(q('.tagline'), { y: 16, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.7 }, 'impact+=0.6')
    .fromTo(
      q('.actions > *'),
      { y: 20, autoAlpha: 0 },
      { y: 0, autoAlpha: 1, duration: 0.7, stagger: 0.08 },
      'impact+=0.8',
    )
    .call(shower, [], 'impact+=1.1')
})

onUnmounted(() => {
  window.removeEventListener('keydown', onKeydown)
  timeline?.kill()
  fire?.reset()
})
</script>

<template>
  <div ref="root" class="winner-reveal" role="dialog" aria-modal="true" :aria-label="`${winner} opens standup`">
    <div class="backdrop"></div>
    <div class="spotlight" :style="{ '--hero': personColor(winner) }"></div>
    <div class="flash"></div>

    <div class="card">
      <p class="lead eyebrow">
        <span v-for="(char, i) in splitChars('And opening today’s standup…')" :key="i" class="char">{{ char }}</span>
      </p>

      <div class="hero">
        <div class="drums">
          <span class="drum"></span><span class="drum"></span><span class="drum"></span>
        </div>
        <div class="rays"><div class="rays__spin"></div></div>
        <span class="shockwave" :style="{ '--hero': personColor(winner) }"></span>
        <span class="shockwave" :style="{ '--hero': '#ffce74' }"></span>
        <Avatar :name="winner" :size="132" class="hero-avatar" />
      </div>

      <h1 class="name display" :style="{ fontSize: nameSize }">
        <span v-for="(char, i) in chars" :key="i" class="char">{{ char }}</span>
      </h1>
      <p class="tagline">kicks things off today. Take it away!</p>

      <div class="actions">
        <AppButton variant="gold" size="lg" icon="lightning" @click="emit('play-another')">
          Play another round
        </AppButton>
        <AppButton variant="secondary" size="lg" icon="people" @click="emit('change-team')">
          Change team
        </AppButton>
      </div>
    </div>

    <canvas ref="confettiCanvas" class="confetti"></canvas>
  </div>
</template>

<style scoped>
.winner-reveal {
  position: fixed;
  inset: 0;
  z-index: 100;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 1.5rem;
  overflow: hidden;
}

.backdrop {
  position: absolute;
  inset: 0;
  background: rgba(3, 7, 14, 0.82);
  backdrop-filter: blur(14px) saturate(1.2);
}

.spotlight {
  position: absolute;
  width: 140vmax;
  height: 140vmax;
  left: 50%;
  top: 42%;
  margin: -70vmax 0 0 -70vmax;
  background: radial-gradient(
    circle,
    color-mix(in srgb, var(--hero) 30%, transparent) 0%,
    rgba(255, 206, 116, 0.08) 18%,
    transparent 40%
  );
  pointer-events: none;
}

.flash {
  position: absolute;
  inset: 0;
  background: radial-gradient(circle at 50% 42%, #fff8e6 0%, rgba(255, 206, 116, 0.5) 30%, transparent 65%);
  mix-blend-mode: screen;
  pointer-events: none;
  visibility: hidden;
}

.card {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
}

.lead {
  font-size: 1rem;
  color: var(--banana);
  margin-bottom: 1.6rem;
}

.char {
  display: inline-block;
  will-change: transform;
}

.hero {
  position: relative;
  width: 220px;
  height: 220px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.drums {
  position: absolute;
  display: flex;
  gap: 14px;
}

.drum {
  width: 16px;
  height: 16px;
  border-radius: 50%;
  background: var(--banana);
  box-shadow: 0 0 18px rgba(255, 206, 116, 0.8);
}

.rays {
  position: absolute;
  inset: -110px;
  visibility: hidden;
}

.rays__spin {
  width: 100%;
  height: 100%;
  border-radius: 50%;
  background: repeating-conic-gradient(
    from 0deg,
    rgba(255, 206, 116, 0.16) 0deg 7deg,
    transparent 7deg 22deg
  );
  mask-image: radial-gradient(circle, black 20%, transparent 68%);
  animation: spin 26s linear infinite;
}

.shockwave {
  position: absolute;
  width: 132px;
  height: 132px;
  border-radius: 50%;
  border: 3px solid var(--hero);
  box-shadow: 0 0 30px var(--hero);
  visibility: hidden;
}

.hero-avatar {
  position: relative;
  box-shadow:
    0 0 0 6px rgba(255, 255, 255, 0.95),
    0 0 0 12px rgba(255, 206, 116, 0.5),
    0 30px 60px -10px rgba(0, 0, 0, 0.6);
  visibility: hidden;
}

.name {
  margin-top: 1.6rem;
  perspective: 600px;
  filter: drop-shadow(0 10px 30px rgba(255, 190, 80, 0.35));
  padding: 0 0.1em 0.12em;
}

.name .char {
  background: linear-gradient(180deg, #fff6dd 0%, #ffce74 50%, #f2a93b 100%);
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
  transform-origin: 50% 100%;
  padding-bottom: 0.08em;
}

.tagline {
  margin-top: 0.4rem;
  font-size: 1.25rem;
  color: var(--text-dim);
}

.actions {
  margin-top: 2.4rem;
  display: flex;
  gap: 1rem;
  flex-wrap: wrap;
  justify-content: center;
}

.confetti {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
}

@keyframes spin {
  to { transform: rotate(360deg); }
}
</style>
