<script setup lang="ts">
import { computed, nextTick, ref } from 'vue'
import Avatar from './ui/Avatar.vue'
import GameFrame from './ui/GameFrame.vue'
import Icon from './ui/Icon.vue'
import { Flip, gsap } from '@/lib/motion'
import { randomInt } from '@/lib/random'
import { useTimeouts } from '@/lib/useTimeouts'

const props = defineProps<{
  participants: string[]
}>()

const emit = defineEmits<{
  'winner-selected': [winner: string]
}>()

type Stick = {
  id: string
  short: boolean
  assignedTo: string | null
}

const later = useTimeouts()
const shortStickIndex = randomInt(props.participants.length)

const sticks = ref<Stick[]>(
  props.participants.map((_, index) => ({
    id: `stick-${index}`,
    short: index === shortStickIndex,
    assignedTo: null,
  })),
)

// Set by dragging or by tapping a stick; touch screens don't support HTML5 drag-and-drop.
const heldStickId = ref<string | null>(null)
const phase = ref<'drawing' | 'revealing' | 'done'>('drawing')
const revealed = ref<string[]>([])
const winner = ref('')
const root = ref<HTMLElement | null>(null)

const assignedCount = computed(() => sticks.value.filter((stick) => stick.assignedTo !== null).length)
const pool = computed(() => sticks.value.filter((stick) => stick.assignedTo === null))
const stickFor = (participant: string) => sticks.value.find((stick) => stick.assignedTo === participant) ?? null

const animateLayout = async (change: () => void) => {
  const state = Flip.getState('.stick')
  change()
  await nextTick()
  Flip.from(state, {
    duration: 0.55,
    ease: 'power3.inOut',
    absolute: true,
    zIndex: 10,
    // Reset GSAP's transform cache too, or later tweens on these sticks re-apply Flip's offsets.
    onComplete: () => gsap.set('.stick', { clearProps: 'transform' }),
  })
}

const hold = (stickId: string | null) => {
  if (phase.value !== 'drawing') return
  heldStickId.value = heldStickId.value === stickId ? null : stickId
}

const assign = (participant: string) => {
  if (phase.value !== 'drawing' || !heldStickId.value) return
  const incoming = sticks.value.find((stick) => stick.id === heldStickId.value)
  if (!incoming) return

  animateLayout(() => {
    const current = stickFor(participant)
    if (current && current !== incoming) current.assignedTo = null
    incoming.assignedTo = participant
    heldStickId.value = null
  }).then(maybeReveal)
}

const onParticipantTap = (participant: string) => {
  const assigned = stickFor(participant)
  if (!heldStickId.value && assigned) return hold(assigned.id)
  if (assigned && assigned.id === heldStickId.value) return hold(null)
  assign(participant)
}

const maybeReveal = () => {
  if (phase.value !== 'drawing' || sticks.value.some((stick) => stick.assignedTo === null)) return
  const short = sticks.value.find((stick) => stick.short)
  if (!short?.assignedTo || !root.value) return
  phase.value = 'revealing'
  winner.value = short.assignedTo

  // Long sticks first, the short straw last.
  const order = [...props.participants].sort((a, b) => Number(a === winner.value) - Number(b === winner.value))
  const q = gsap.utils.selector(root.value)
  const tl = gsap.timeline({
    delay: 0.4,
    onComplete: () => {
      phase.value = 'done'
      later(() => emit('winner-selected', winner.value), 2000)
    },
  })

  order.forEach((name, i) => {
    const isLast = i === order.length - 1
    const card = q(`[data-person="${name}"]`)[0]
    if (!card) return
    const sleeve = card.querySelector('.stick__sleeve')
    const stick = card.querySelector('.stick__wood')
    const at = isLast ? '+=0.6' : i === 0 ? 0 : '+=0.15'

    if (isLast) {
      tl.to(stick, { x: 3, duration: 0.05, repeat: 9, yoyo: true, ease: 'none' }, at)
    }
    tl.to(sleeve, { y: 120, autoAlpha: 0, duration: isLast ? 0.6 : 0.4, ease: 'power3.in' }, isLast ? '>' : at)
      .fromTo(stick, { y: 0 }, { y: -14, duration: 0.25, ease: 'power2.out', yoyo: true, repeat: 1 }, '>-0.12')
      .call(() => {
        revealed.value.push(name)
      }, [], '<')
  })
}

const onDragStart = (stickId: string) => {
  if (phase.value === 'drawing') heldStickId.value = stickId
}
</script>

<template>
  <GameFrame emoji="🪵" title="Drawing Sticks" subtitle="Hand everyone a stick (drag, or tap a stick then a person). Whoever ends up with the short straw opens standup.">
    <template #status>
      <span class="status">
        <strong>{{ assignedCount }}</strong> / {{ participants.length }} handed out
      </span>
    </template>

    <div ref="root" class="table">
      <div class="people">
        <div
          v-for="participant in participants"
          :key="participant"
          class="person"
          :class="{
            'person--target': heldStickId && phase === 'drawing',
            'person--safe': revealed.includes(participant) && participant !== winner,
            'person--winner': revealed.includes(participant) && participant === winner,
          }"
          :data-person="participant"
          @dragover.prevent
          @drop.prevent="assign(participant)"
          @click="onParticipantTap(participant)"
        >
          <Avatar :name="participant" :size="52" />
          <span class="person__name">{{ participant }}</span>

          <div class="person__slot">
            <div
              v-if="stickFor(participant)"
              class="stick"
              :class="{
                'stick--short': stickFor(participant)?.short,
                'stick--held': heldStickId === stickFor(participant)?.id,
              }"
              :data-flip-id="stickFor(participant)?.id"
              :draggable="phase === 'drawing'"
              @dragstart="onDragStart(stickFor(participant)!.id)"
              @dragend="heldStickId = null"
            >
              <span class="stick__inner">
                <span class="stick__wood"></span>
                <span class="stick__sleeve">?</span>
              </span>
            </div>
            <span v-else class="person__empty">Drop a stick</span>
          </div>

          <span class="person__result">
            <template v-if="revealed.includes(participant)">
              <template v-if="participant === winner">Short straw!</template>
              <template v-else><Icon type="check" /> Safe</template>
            </template>
          </span>
        </div>
      </div>

      <div class="bundle">
        <span class="eyebrow">The bundle</span>
        <div class="bundle__sticks">
          <div
            v-for="stick in pool"
            :key="stick.id"
            class="stick"
            :class="{ 'stick--short': stick.short, 'stick--held': heldStickId === stick.id }"
            :data-flip-id="stick.id"
            draggable="true"
            @dragstart="onDragStart(stick.id)"
            @dragend="heldStickId = null"
            @click="hold(stick.id)"
          >
            <span class="stick__inner">
              <span class="stick__wood"></span>
              <span class="stick__sleeve">?</span>
            </span>
          </div>
          <span v-if="!pool.length" class="bundle__empty">All handed out</span>
        </div>
      </div>
    </div>
  </GameFrame>
</template>

<style scoped>
.status {
  color: var(--text-dim);
}

.status strong {
  color: var(--text);
  font-variant-numeric: tabular-nums;
}

.table {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 1.5rem;
  width: 100%;
  user-select: none;
}

.people {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 1rem;
}

.person {
  width: 132px;
  padding: 1rem 0.5rem 0.8rem;
  border-radius: var(--radius-lg);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.4rem;
  background: linear-gradient(180deg, rgba(255, 255, 255, 0.07), rgba(255, 255, 255, 0.02));
  box-shadow: inset 0 0 0 1px var(--stroke), var(--shadow-md);
  transition:
    box-shadow 0.3s ease,
    transform 0.4s var(--ease-spring),
    opacity 0.4s ease;
}

.person--target {
  cursor: pointer;
  box-shadow: inset 0 0 0 2px rgba(255, 206, 116, 0.6), var(--shadow-md);
}

.person--target:hover {
  transform: translateY(-4px);
}

.person--safe {
  opacity: 0.55;
}

.person--winner {
  transform: translateY(-6px) scale(1.05);
  box-shadow:
    inset 0 0 0 2px var(--banana),
    0 0 50px -8px rgba(255, 206, 116, 0.7);
}

.person__name {
  font-weight: 700;
}

.person__slot {
  height: 150px;
  display: flex;
  align-items: flex-start;
  justify-content: center;
  padding-top: 6px;
}

.person__empty {
  margin-top: 40px;
  font-size: 0.8rem;
  color: var(--text-faint);
  padding: 6px 10px;
  border: 1px dashed var(--stroke-strong);
  border-radius: var(--radius-sm);
}

.person__result {
  height: 1.4em;
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  font-size: 0.85rem;
  font-weight: 700;
  color: var(--brand-green);
}

.person--winner .person__result {
  color: var(--banana);
}

.bundle {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.8rem;
  padding: 1rem 1.5rem 1.2rem;
  min-width: min(560px, 100%);
  border-radius: var(--radius-xl);
  background: rgba(0, 0, 0, 0.2);
  box-shadow: inset 0 0 0 1px var(--stroke);
}

.bundle__sticks {
  display: flex;
  gap: 1.4rem;
  min-height: 146px;
  align-items: flex-start;
}

.bundle__empty {
  align-self: center;
  color: var(--text-faint);
}

/* Every stick shows the same 44px above its sleeve, so the short one can't be spotted. */
.stick {
  position: relative;
  width: 46px;
  height: 140px;
  cursor: grab;
}

.stick:active {
  cursor: grabbing;
}

/* Lift lives on an inner element: the outer one is moved by Flip and GSAP. */
.stick__inner {
  position: absolute;
  inset: 0;
  transition:
    transform 0.35s var(--ease-spring),
    filter 0.3s ease;
}

.stick--held .stick__inner {
  transform: translateY(-12px) rotate(-4deg);
  filter: drop-shadow(0 0 14px rgba(255, 206, 116, 0.8));
}

.stick__wood {
  position: absolute;
  left: 14px;
  top: 0;
  width: 18px;
  height: 140px;
  border-radius: 9px 9px 4px 4px;
  background:
    repeating-linear-gradient(180deg, transparent 0 9px, rgba(120, 70, 20, 0.18) 9px 10px),
    linear-gradient(90deg, #a8692e, #e8b97f 45%, #c58546);
  box-shadow: inset 0 2px 0 rgba(255, 255, 255, 0.35);
}

.stick--short .stick__wood {
  height: 96px;
}

.stick__sleeve {
  position: absolute;
  left: 0;
  bottom: 0;
  width: 46px;
  height: 96px;
  border-radius: 14px 14px 10px 10px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-weight: 800;
  font-size: 1.2rem;
  color: rgba(255, 255, 255, 0.55);
  background:
    linear-gradient(90deg, rgba(255, 255, 255, 0.12), transparent 40%, rgba(0, 0, 0, 0.25)),
    linear-gradient(180deg, #2b4a80, #132544);
  box-shadow:
    inset 0 0 0 1px rgba(255, 255, 255, 0.15),
    0 10px 20px -8px rgba(0, 0, 0, 0.6);
}

@media (max-width: 640px) {
  .table {
    zoom: 0.72;
  }
}
</style>
