<script setup lang="ts">
import Icon, { type IconType } from './Icon.vue'

const {
  variant = 'primary',
  size = 'md',
  icon,
  iconRight,
  disabled = false,
} = defineProps<{
  variant?: 'primary' | 'secondary' | 'ghost' | 'gold'
  size?: 'md' | 'lg'
  icon?: IconType
  iconRight?: IconType
  disabled?: boolean
}>()
</script>

<template>
  <button class="btn" :class="[`btn--${variant}`, `btn--${size}`]" :disabled="disabled" type="button">
    <Icon v-if="icon" :type="icon" class="btn__icon" />
    <span class="btn__label"><slot /></span>
    <Icon v-if="iconRight" :type="iconRight" class="btn__icon" />
  </button>
</template>

<style scoped>
.btn {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.6em;
  border: none;
  border-radius: 999px;
  font-weight: 700;
  letter-spacing: 0.01em;
  cursor: pointer;
  overflow: hidden;
  isolation: isolate;
  white-space: nowrap;
  transition:
    transform 0.45s var(--ease-spring),
    box-shadow 0.3s var(--ease-out),
    background-color 0.2s ease,
    opacity 0.2s ease;
  -webkit-tap-highlight-color: transparent;
}

.btn--md {
  height: 48px;
  padding: 0 1.4rem;
  font-size: 1rem;
}

.btn--lg {
  height: 60px;
  padding: 0 2rem;
  font-size: 1.15rem;
}

.btn__icon {
  font-size: 0.95em;
}

/* Light sweep on hover */
.btn::after {
  content: '';
  position: absolute;
  inset: 0;
  z-index: -1;
  background: linear-gradient(105deg, transparent 30%, rgba(255, 255, 255, 0.35) 50%, transparent 70%);
  transform: translateX(-120%);
  transition: transform 0.75s var(--ease-out);
  pointer-events: none;
}

.btn:hover:not(:disabled) {
  transform: translateY(-2px);
}

.btn:hover:not(:disabled)::after {
  transform: translateX(120%);
}

.btn:active:not(:disabled) {
  transform: translateY(1px) scale(0.96);
  transition-duration: 0.08s;
}

.btn:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

.btn--primary {
  color: white;
  background: linear-gradient(180deg, #3d8bff 0%, var(--brand-blue) 100%);
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.35),
    0 12px 30px -10px rgba(0, 100, 255, 0.8);
}

.btn--primary:hover:not(:disabled) {
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.35),
    0 18px 40px -10px rgba(0, 100, 255, 0.95);
}

.btn--gold {
  color: #2a1c00;
  background: linear-gradient(180deg, #ffe2a6 0%, var(--banana) 55%, #f2a93b 100%);
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.6),
    0 12px 34px -10px rgba(255, 190, 80, 0.8);
}

.btn--secondary {
  color: var(--text);
  background: var(--surface-strong);
  box-shadow:
    inset 0 0 0 1px var(--stroke-strong),
    inset 0 1px 0 rgba(255, 255, 255, 0.12);
  backdrop-filter: blur(12px);
}

.btn--secondary:hover:not(:disabled) {
  background: rgba(255, 255, 255, 0.14);
}

.btn--ghost {
  color: var(--text-dim);
  background: transparent;
}

.btn--ghost:hover:not(:disabled) {
  color: var(--text);
  background: var(--surface);
}

.btn--ghost::after {
  display: none;
}
</style>
