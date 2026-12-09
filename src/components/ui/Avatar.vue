<script setup lang="ts">
import { computed } from 'vue'
import { initials, inkOn, personColor } from '@/lib/palette'

const { name, size = 48, dim = false } = defineProps<{
  name: string
  size?: number
  dim?: boolean
}>()

const color = computed(() => personColor(name))
</script>

<template>
  <span
    class="avatar"
    :class="{ 'avatar--dim': dim }"
    :style="{
      '--avatar-color': color,
      '--avatar-ink': inkOn(color),
      width: `${size}px`,
      height: `${size}px`,
      fontSize: `${size * 0.42}px`,
    }"
    :title="name"
  >
    {{ initials(name) }}
  </span>
</template>

<style scoped>
.avatar {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  border-radius: 50%;
  font-weight: 800;
  color: var(--avatar-ink);
  background:
    radial-gradient(circle at 30% 25%, rgba(255, 255, 255, 0.45), transparent 55%),
    var(--avatar-color);
  box-shadow:
    inset 0 -3px 6px rgba(0, 0, 0, 0.18),
    0 6px 16px -6px var(--avatar-color);
  transition:
    filter 0.35s var(--ease-out),
    opacity 0.35s var(--ease-out),
    transform 0.45s var(--ease-spring);
  user-select: none;
}

.avatar--dim {
  filter: grayscale(1) brightness(0.55);
  opacity: 0.6;
  transform: scale(0.88);
}
</style>
