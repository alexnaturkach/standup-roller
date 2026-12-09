import { describe, expect, it } from 'vitest'
import { shuffle } from './random'

describe('shuffle', () => {
  it('keeps every item and does not mutate the input', () => {
    const input = ['a', 'b', 'c', 'd', 'e']
    const result = shuffle(input)
    expect(result).toHaveLength(5)
    expect([...result].sort()).toEqual(input)
    expect(input).toEqual(['a', 'b', 'c', 'd', 'e'])
  })

  it('puts each item first roughly equally often', () => {
    const runs = 50_000
    const firsts: Record<string, number> = {}
    for (let i = 0; i < runs; i++) {
      const first = shuffle(['a', 'b', 'c', 'd', 'e'])[0]!
      firsts[first] = (firsts[first] ?? 0) + 1
    }
    for (const count of Object.values(firsts)) {
      expect(count / runs).toBeGreaterThan(0.18)
      expect(count / runs).toBeLessThan(0.22)
    }
  })
})
