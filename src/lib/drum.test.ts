import { describe, expect, it } from 'vitest'
import { createDrum, exitPoint, SPIN_SPEED, stepDrum, stopAngle } from './drum'

const mulberry32 = (seed: number) => () => {
  seed |= 0
  seed = (seed + 0x6d2b79f5) | 0
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

const R = 175

// Same schedule as the game: spin up, spin, then slow down while steering the chosen ball out.
const draw = (count: number, chosen: number, seed: number) => {
  const r = count <= 6 ? 30 : count <= 9 ? 26 : 22
  const drum = createDrum(count, R, r, mulberry32(seed))
  const frame = 1 / 60
  for (let t = 0; t < 3.2; t += frame) {
    drum.omega = Math.min(t / 0.9, 1) * SPIN_SPEED
    stepDrum(drum, frame)
  }
  // Ease out to a stop with the gate clear, as the game does with a GSAP tween.
  const from = drum.angle
  const to = stopAngle(drum, 2)
  for (let t = frame; t < 1.95; t += frame) {
    const p = Math.min(t / 1.7, 1)
    drum.omega = (from + (to - from) * (1 - (1 - p) ** 2) - drum.angle) / frame
    stepDrum(drum, frame, { index: chosen, strength: p * p })
  }
  return drum
}

describe('drum', () => {
  it('keeps every ball inside the drum and the numbers finite', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const drum = draw(8, seed % 8, seed)
      for (const b of drum.balls) {
        expect(Number.isFinite(b.x) && Number.isFinite(b.y)).toBe(true)
        expect(Math.hypot(b.x, b.y)).toBeLessThanOrEqual(R - drum.ballRadius + 0.5)
      }
    }
  })

  it('brings the chosen ball to the gate, whichever it is', () => {
    for (const count of [2, 5, 8, 12]) {
      for (let seed = 1; seed <= 15; seed++) {
        const chosen = seed % count
        const drum = draw(count, chosen, seed * 31 + count)
        const ball = drum.balls[chosen]!
        const exit = exitPoint(drum)
        expect(Math.hypot(ball.x - exit.x, ball.y - exit.y)).toBeLessThan(drum.ballRadius * 0.6)
      }
    }
  })
})
