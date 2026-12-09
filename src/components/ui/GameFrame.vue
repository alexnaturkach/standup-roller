<script setup lang="ts">
const { title, subtitle, emoji } = defineProps<{
  title: string
  subtitle?: string
  emoji?: string
}>()
</script>

<template>
  <section class="game-frame">
    <header class="game-frame__header">
      <div v-if="emoji" class="game-frame__emoji" data-reveal>{{ emoji }}</div>
      <h1 class="display game-frame__title" data-reveal>{{ title }}</h1>
      <p v-if="subtitle" class="game-frame__subtitle" data-reveal>{{ subtitle }}</p>
      <div class="game-frame__status" data-reveal><slot name="status" /></div>
    </header>

    <div class="game-frame__body" data-reveal>
      <slot />
    </div>

    <footer v-if="$slots.actions" class="game-frame__actions" data-reveal>
      <slot name="actions" />
    </footer>
  </section>
</template>

<style scoped>
.game-frame {
  width: 100%;
  min-height: 100dvh;
  padding: 96px 1.5rem 2.5rem;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 1.75rem;
}

.game-frame__header {
  text-align: center;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.6rem;
}

.game-frame__emoji {
  font-size: 2.6rem;
  line-height: 1;
  filter: drop-shadow(0 8px 18px rgba(0, 0, 0, 0.45));
}

.game-frame__title {
  font-size: clamp(2rem, 4.5vw, 3.4rem);
}

.game-frame__subtitle {
  font-size: 1.1rem;
  color: var(--text-dim);
  max-width: 560px;
}

.game-frame__status:empty {
  display: none;
}

.game-frame__body {
  display: flex;
  flex-direction: column;
  align-items: center;
  width: 100%;
}

.game-frame__actions {
  display: flex;
  gap: 1rem;
  flex-wrap: wrap;
  justify-content: center;
  min-height: 60px;
}
</style>
