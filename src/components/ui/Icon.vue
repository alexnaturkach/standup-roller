<script setup lang="ts">
import type { Component } from 'vue'
import IconArrow from '@uikit-icons/IconArrow.vue'
import IconCheck from '@uikit-icons/IconCheck.vue'
import IconClose from '@uikit-icons/IconClose.vue'
import IconLaunch from '@uikit-icons/IconLaunch.vue'
import IconLightning from '@uikit-icons/IconLightning.vue'
import IconPeople from '@uikit-icons/IconPeople.vue'
import IconStar from '@uikit-icons/IconStar.vue'
import IconTimer from '@uikit-icons/IconTimer.vue'

// Same API as ui-kit's <Icon>, limited to the icons this app uses (see the alias in vite.config.ts).
const icons = {
  arrow: IconArrow,
  check: IconCheck,
  close: IconClose,
  launch: IconLaunch,
  lightning: IconLightning,
  people: IconPeople,
  star: IconStar,
  timer: IconTimer,
} satisfies Record<string, Component>

export type IconType = keyof typeof icons

const { type, title = '' } = defineProps<{
  type: IconType
  title?: string
}>()
</script>

<template>
  <span class="icon" :class="`icon--${type}`" :aria-hidden="title ? undefined : 'true'">
    <component :is="icons[type]" :title="title" />
  </span>
</template>

<style scoped>
.icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  line-height: 0;
}

.icon :deep(svg) {
  width: 1em;
  height: 1em;
}
</style>
