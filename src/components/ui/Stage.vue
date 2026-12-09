<script setup lang="ts">
export type Mood = 'brand' | 'warm' | 'mystic' | 'sky' | 'wood' | 'arcade' | 'gold' | 'lucky' | 'danger' | 'turf' | 'candy' | 'carnival'

const { mood = 'brand' } = defineProps<{ mood?: Mood }>()

const moods: Record<Mood, [string, string, string]> = {
  brand: ['#0064ff', '#d10fe5', '#00b584'],
  warm: ['#ff5e3e', '#ffce74', '#d10fe5'],
  mystic: ['#6b3dff', '#d10fe5', '#0a3d91'],
  sky: ['#22c3e6', '#3d8bff', '#7ed957'],
  wood: ['#f2a93b', '#ff8a3d', '#0064ff'],
  arcade: ['#00e5ff', '#d10fe5', '#0064ff'],
  gold: ['#ffce74', '#ff8a3d', '#d10fe5'],
  lucky: ['#00b584', '#ffce74', '#3d8bff'],
  danger: ['#ff3b3b', '#ff8a3d', '#3d8bff'],
  turf: ['#00b584', '#7ed957', '#ffce74'],
  candy: ['#9b6bff', '#ff5fa2', '#22c3e6'],
  carnival: ['#ff5e3e', '#3d8bff', '#ffce74'],
}
</script>

<template>
  <div
    class="stage"
    aria-hidden="true"
    :style="{
      '--blob-a': moods[mood][0],
      '--blob-b': moods[mood][1],
      '--blob-c': moods[mood][2],
    }"
  >
    <div class="blob blob--a"></div>
    <div class="blob blob--b"></div>
    <div class="blob blob--c"></div>
    <div class="grid"></div>
    <div class="grain"></div>
    <div class="vignette"></div>
  </div>
</template>

<style scoped>
.stage {
  position: fixed;
  inset: 0;
  z-index: -1;
  overflow: hidden;
  background:
    radial-gradient(120% 80% at 50% 0%, var(--bg-1) 0%, var(--bg-0) 70%);
}

.blob {
  position: absolute;
  width: 62vmax;
  height: 62vmax;
  border-radius: 50%;
  filter: blur(90px);
  opacity: 0.32;
  will-change: transform;
  transition: background-color 1.6s var(--ease-out);
}

.blob--a {
  background-color: var(--blob-a);
  top: -28vmax;
  left: -18vmax;
  animation: drift-a 38s ease-in-out infinite alternate;
}

.blob--b {
  background-color: var(--blob-b);
  bottom: -34vmax;
  right: -20vmax;
  opacity: 0.24;
  animation: drift-b 46s ease-in-out infinite alternate;
}

.blob--c {
  background-color: var(--blob-c);
  top: 30%;
  left: 40%;
  width: 40vmax;
  height: 40vmax;
  opacity: 0.16;
  animation: drift-c 52s ease-in-out infinite alternate;
}

.grid {
  position: absolute;
  inset: 0;
  background-image: radial-gradient(rgba(255, 255, 255, 0.09) 1px, transparent 1.4px);
  background-size: 28px 28px;
  mask-image: radial-gradient(70% 60% at 50% 45%, black 0%, transparent 100%);
}

.grain {
  position: absolute;
  inset: -50%;
  opacity: 0.07;
  mix-blend-mode: overlay;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E");
}

.vignette {
  position: absolute;
  inset: 0;
  background: radial-gradient(120% 90% at 50% 40%, transparent 55%, rgba(0, 0, 0, 0.55) 100%);
}

@keyframes drift-a {
  to { transform: translate(14vmax, 10vmax) scale(1.15); }
}

@keyframes drift-b {
  to { transform: translate(-16vmax, -8vmax) scale(0.9); }
}

@keyframes drift-c {
  to { transform: translate(-22vmax, 12vmax) scale(1.25); }
}
</style>
