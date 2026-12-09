<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue'
import AppButton from './ui/AppButton.vue'
import GameFrame from './ui/GameFrame.vue'
import { gsap } from '@/lib/motion'
import { pickRandom } from '@/lib/random'
import { useTimeouts } from '@/lib/useTimeouts'

const props = defineProps<{
  participants: string[]
}>()

const emit = defineEmits<{
  'winner-selected': [winner: string]
}>()

const later = useTimeouts()

const root = ref<HTMLElement | null>(null)
const phase = ref<'idle' | 'shaking' | 'revealed'>('idle')
const winner = ref('')
let idle: gsap.core.Timeline | null = null
let shake: gsap.core.Timeline | null = null

const answerSize = (name: string) => (name.length > 7 ? 15 : name.length > 5 ? 18 : 22)

const shakeBall = () => {
  if (phase.value !== 'idle' || !root.value) return
  phase.value = 'shaking'
  winner.value = pickRandom(props.participants) ?? ''

  const q = gsap.utils.selector(root.value)
  idle?.pause()

  shake = gsap.timeline({ onComplete: () => later(() => emit('winner-selected', winner.value), 2300) })

  // Violent shake that decays
  const steps = 18
  for (let i = 0; i < steps; i++) {
    const strength = 1 - i / steps
    shake.to(q('.ball'), {
      x: gsap.utils.random(-34, 34) * strength,
      y: gsap.utils.random(-22, 22) * strength,
      rotation: gsap.utils.random(-24, 24) * strength,
      duration: 0.07 + i * 0.004,
      ease: 'sine.inOut',
    })
  }
  shake
    .to(q('.ball'), { x: 0, y: 0, rotation: 0, duration: 0.5, ease: 'elastic.out(1, 0.4)' })
    .to(q('.ball-shadow'), { scaleX: 1, autoAlpha: 0.6, duration: 0.3 }, '<')
    // Turn the ball: the 8 rolls up and away, the window rolls in from below
    .addLabel('turn', '-=0.2')
    .to(q('.face-eight'), { yPercent: -150, scale: 0.55, autoAlpha: 0, duration: 0.65, ease: 'power3.in' }, 'turn')
    .fromTo(
      q('.face-window'),
      { yPercent: 150, scale: 0.55, autoAlpha: 0 },
      { yPercent: 0, scale: 1, autoAlpha: 1, duration: 0.75, ease: 'power3.out' },
      'turn+=0.35',
    )
    .fromTo(q('.gloss'), { yPercent: 0 }, { yPercent: -18, duration: 0.6, yoyo: true, repeat: 1, ease: 'sine.inOut' }, 'turn')
    // The answer drifts up out of the murk
    .call(() => {
      phase.value = 'revealed'
    }, [], 'turn+=0.9')
    .fromTo(
      q('.die'),
      { scale: 0.25, rotation: -50, autoAlpha: 0, filter: 'blur(10px)' },
      { scale: 1, rotation: 0, autoAlpha: 1, filter: 'blur(0px)', duration: 1.8, ease: 'expo.out' },
      'turn+=0.9',
    )
    .fromTo(q('.bubble'), { y: 30, autoAlpha: 0 }, { y: -60, autoAlpha: 0.7, duration: 1.4, stagger: 0.1, ease: 'power1.out' }, 'turn+=0.9')
    .to(q('.bubble'), { autoAlpha: 0, duration: 0.4 }, '>-0.3')
}

const onKeydown = (event: KeyboardEvent) => {
  if (event.key === ' ' && !(event.target instanceof HTMLButtonElement)) {
    event.preventDefault()
    shakeBall()
  }
}

onMounted(() => {
  window.addEventListener('keydown', onKeydown)
  if (!root.value) return
  const q = gsap.utils.selector(root.value)
  idle = gsap
    .timeline({ repeat: -1, yoyo: true, defaults: { duration: 2.2, ease: 'sine.inOut' } })
    .to(q('.ball'), { y: -14 })
    .to(q('.ball-shadow'), { scaleX: 0.82, autoAlpha: 0.4 }, 0)
})

onUnmounted(() => {
  window.removeEventListener('keydown', onKeydown)
  idle?.kill()
  shake?.kill()
})
</script>

<template>
  <GameFrame emoji="🔮" title="Magic 8-Ball" subtitle="Ask the ball who should open standup. It is never wrong.">
    <div ref="root" class="scene" :class="`scene--${phase}`" @click="shakeBall">
      <div class="ball">
        <div class="face-eight"><span>8</span></div>
        <div class="face-window">
          <div class="liquid"></div>
          <span v-for="n in 6" :key="n" class="bubble" :style="{ left: `${18 + n * 10}%` }"></span>
          <svg class="die" viewBox="0 0 120 108" aria-hidden="true">
            <defs>
              <linearGradient id="die-fill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stop-color="#3d6bff" />
                <stop offset="100%" stop-color="#1531a8" />
              </linearGradient>
            </defs>
            <polygon points="60,104 4,8 116,8" fill="url(#die-fill)" stroke="#6f93ff" stroke-width="2" />
            <text x="60" y="38" class="die__text" :font-size="answerSize(winner)">{{ winner }}</text>
          </svg>
        </div>
        <div class="gloss"></div>
      </div>
      <div class="ball-shadow"></div>
    </div>

    <template #actions>
      <AppButton size="lg" icon="lightning" :disabled="phase !== 'idle'" @click="shakeBall">
        {{ phase === 'idle' ? 'Shake the ball' : phase === 'shaking' ? 'Shaking…' : 'The ball has spoken' }}
      </AppButton>
    </template>
  </GameFrame>
</template>

<style scoped>
.scene {
  --size: min(360px, 44vh, 78vw);
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  cursor: pointer;
  padding-top: 20px;
}

.scene--shaking,
.scene--revealed {
  cursor: default;
}

.ball {
  position: relative;
  width: var(--size);
  height: var(--size);
  border-radius: 50%;
  overflow: hidden;
  background:
    radial-gradient(circle at 50% 120%, rgba(120, 90, 255, 0.35), transparent 50%),
    radial-gradient(circle at 35% 30%, #3a3f52 0%, #14161f 38%, #050608 75%);
  box-shadow:
    inset -18px -24px 50px rgba(0, 0, 0, 0.8),
    inset 10px 10px 30px rgba(255, 255, 255, 0.06),
    0 0 80px -10px rgba(140, 90, 255, 0.35);
  will-change: transform;
}

.face-eight,
.face-window {
  position: absolute;
  inset: 26%;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
}

.face-eight {
  background: radial-gradient(circle at 40% 35%, #ffffff, #dfe3ea 70%, #b9c0cc);
  box-shadow: inset -4px -6px 12px rgba(0, 0, 0, 0.25);
}

.face-eight span {
  font-size: calc(var(--size) * 0.3);
  font-weight: 800;
  color: #0b0d12;
  line-height: 1;
}

.face-window {
  inset: 22%;
  overflow: hidden;
  background: radial-gradient(circle at 50% 45%, #0e1a4a 0%, #050a1e 70%);
  box-shadow:
    inset 0 0 0 6px #0a0b10,
    inset 0 0 30px 8px rgba(0, 0, 0, 0.9);
  visibility: hidden;
}

.liquid {
  position: absolute;
  inset: -30%;
  background: conic-gradient(from 0deg, rgba(61, 107, 255, 0.25), transparent 30%, rgba(155, 107, 255, 0.25) 55%, transparent 80%);
  filter: blur(14px);
  animation: swirl 7s linear infinite;
}

.bubble {
  position: absolute;
  bottom: 12%;
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: rgba(160, 190, 255, 0.7);
  visibility: hidden;
}

.die {
  position: relative;
  width: 84%;
  overflow: visible;
  visibility: hidden;
  filter: drop-shadow(0 0 12px rgba(61, 107, 255, 0.7));
}

.die__text {
  fill: #ffffff;
  font-weight: 800;
  text-anchor: middle;
  dominant-baseline: central;
  letter-spacing: 0.06em;
  text-transform: uppercase;
}

.gloss {
  position: absolute;
  top: 5%;
  left: 18%;
  width: 46%;
  height: 28%;
  border-radius: 50%;
  background: linear-gradient(180deg, rgba(255, 255, 255, 0.32), rgba(255, 255, 255, 0));
  transform: rotate(-18deg);
  pointer-events: none;
}

.ball-shadow {
  width: calc(var(--size) * 0.7);
  height: 26px;
  margin-top: 18px;
  border-radius: 50%;
  background: radial-gradient(ellipse, rgba(0, 0, 0, 0.7), transparent 70%);
  opacity: 0.6;
}

@keyframes swirl {
  to { transform: rotate(360deg); }
}
</style>
