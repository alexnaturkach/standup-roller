import type { Component } from 'vue'
import type { Mood } from '@/components/ui/Stage.vue'
import SpinningWheel from '@/components/SpinningWheel.vue'
import BalloonPop from '@/components/BalloonPop.vue'
import HotPotato from '@/components/HotPotato.vue'
import Magic8Ball from '@/components/Magic8Ball.vue'
import DrawingSticks from '@/components/DrawingSticks.vue'
import PongGame from '@/components/PongGame.vue'
import ScratchCard from '@/components/ScratchCard.vue'
import CutTheWire from '@/components/CutTheWire.vue'
import Derby from '@/components/Derby.vue'
import PegDrop from '@/components/PegDrop.vue'
import LotteryDrum from '@/components/LotteryDrum.vue'

export interface Game {
  id: string
  name: string
  emoji: string
  description: string
  mood: Mood
  /** Receives `participants: string[]` and emits `winner-selected` with one of them. */
  component: Component
}

export const games: Game[] = [
  {
    id: 'wheel',
    mood: 'brand',
    name: 'Spinning Wheel of Fortune',
    emoji: '🎡',
    description: 'Spin the wheel and see who it lands on!',
    component: SpinningWheel,
  },
  {
    id: 'balloons',
    mood: 'sky',
    name: 'Balloon Pop Challenge',
    emoji: '🎈',
    description: 'Pop balloons to reveal names - last one standing wins!',
    component: BalloonPop,
  },
  {
    id: 'hot-potato',
    mood: 'warm',
    name: 'Hot Potato',
    emoji: '🥔',
    description: 'Pass the potato around for 15 seconds or stop it early!',
    component: HotPotato,
  },
  {
    id: 'magic-8-ball',
    mood: 'mystic',
    name: 'Magic 8-Ball Shake',
    emoji: '🔮',
    description: 'Shake the mystical ball for your answer!',
    component: Magic8Ball,
  },
  {
    id: 'sticks',
    mood: 'wood',
    name: 'Drawing Sticks',
    emoji: '🪵',
    description: 'Assign sticks to everyone and reveal who got the short one.',
    component: DrawingSticks,
  },
  {
    id: 'pong',
    mood: 'arcade',
    name: 'Pong',
    emoji: '🏓',
    description: 'Hit the mystery blocks to reveal participants — first to 5 wins!',
    component: PongGame,
  },
  {
    id: 'scratch',
    mood: 'lucky',
    name: 'Scratch Card',
    emoji: '🎟️',
    description: 'Scratch off the foil to reveal who opens standup.',
    component: ScratchCard,
  },
  {
    id: 'wire',
    mood: 'danger',
    name: 'Cut the Wire',
    emoji: '💣',
    description: 'Take turns cutting wires. Whoever cuts the live one opens standup.',
    component: CutTheWire,
  },
  {
    id: 'derby',
    mood: 'turf',
    name: 'Standup Derby',
    emoji: '🏇',
    description: 'One lane each, same odds for all. The winner opens standup.',
    component: Derby,
  },
  {
    id: 'pegs',
    mood: 'candy',
    name: 'Peg Drop',
    emoji: '🪙',
    description: 'Drop a chip through the pegs into shuffled slots. Where it lands opens standup.',
    component: PegDrop,
  },
  {
    id: 'lottery',
    mood: 'carnival',
    name: 'Lottery Drum',
    emoji: '🎰',
    description: 'Spin the drum and draw one ball. Whoever is on it opens standup.',
    component: LotteryDrum,
  },
]
