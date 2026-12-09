import type { Component } from 'vue'
import SpinningWheel from '@/components/SpinningWheel.vue'
import BalloonPop from '@/components/BalloonPop.vue'
import HotPotato from '@/components/HotPotato.vue'
import Magic8Ball from '@/components/Magic8Ball.vue'
import DrawingSticks from '@/components/DrawingSticks.vue'
import PongGame from '@/components/PongGame.vue'

export interface Game {
  id: string
  name: string
  emoji: string
  description: string
  /** Receives `participants: string[]` and emits `winner-selected` with one of them. */
  component: Component
}

export const games: Game[] = [
  {
    id: 'wheel',
    name: 'Spinning Wheel of Fortune',
    emoji: '🎡',
    description: 'Spin the wheel and see who it lands on!',
    component: SpinningWheel,
  },
  {
    id: 'balloons',
    name: 'Balloon Pop Challenge',
    emoji: '🎈',
    description: 'Pop balloons to reveal names - last one standing wins!',
    component: BalloonPop,
  },
  {
    id: 'hot-potato',
    name: 'Hot Potato',
    emoji: '🥔',
    description: 'Pass the potato around for 15 seconds or stop it early!',
    component: HotPotato,
  },
  {
    id: 'magic-8-ball',
    name: 'Magic 8-Ball Shake',
    emoji: '🔮',
    description: 'Shake the mystical ball for your answer!',
    component: Magic8Ball,
  },
  {
    id: 'sticks',
    name: 'Drawing Sticks',
    emoji: '🪵',
    description: 'Assign sticks to everyone and reveal who got the short one.',
    component: DrawingSticks,
  },
  {
    id: 'pong',
    name: 'Pong',
    emoji: '🏓',
    description: 'Hit the mystery blocks to reveal participants — first to 5 wins!',
    component: PongGame,
  },
]
