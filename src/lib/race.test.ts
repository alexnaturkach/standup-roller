import { describe, expect, it } from 'vitest'
import { createRunners, stepRace } from './race'

// Small seeded generator so the test is repeatable.
const mulberry32 = (seed: number) => () => {
  seed |= 0
  seed = (seed + 0x6d2b79f5) | 0
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

const race = (lanes: number, rand: () => number) => {
  const runners = createRunners(Array.from({ length: lanes }, (_, i) => `r${i}`), rand)
  let elapsed = 0
  for (;;) {
    elapsed += 1 / 60
    const { crossed } = stepRace(runners, elapsed, 1 / 60, rand)
    if (crossed.length) return { winner: crossed[0]!.lane, seconds: elapsed }
  }
}

describe('stepRace', () => {
  it('gives every lane roughly the same chance of winning', () => {
    const rand = mulberry32(42)
    const lanes = 5
    const races = 4000
    const wins = Array<number>(lanes).fill(0)
    for (let i = 0; i < races; i++) wins[race(lanes, rand).winner]!++
    for (const w of wins) expect(w / races).toBeGreaterThan(0.17)
    for (const w of wins) expect(w / races).toBeLessThan(0.23)
  })

  it('finishes a race in about ten seconds', () => {
    const rand = mulberry32(7)
    const times = Array.from({ length: 200 }, () => race(8, rand).seconds)
    const average = times.reduce((a, b) => a + b, 0) / times.length
    expect(average).toBeGreaterThan(7)
    expect(average).toBeLessThan(12)
  })
})
