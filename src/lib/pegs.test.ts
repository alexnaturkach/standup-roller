import { describe, expect, it } from 'vitest'
import { pegPath, rowsFor } from './pegs'

describe('pegPath', () => {
  it('reaches every slot from the middle, one half-column per peg, inside the walls', () => {
    for (let slots = 2; slots <= 14; slots++) {
      const rows = rowsFor(slots)
      for (let target = 0; target < slots; target++) {
        for (let run = 0; run < 50; run++) {
          const path = pegPath(slots, rows, target)
          expect(path).toHaveLength(rows + 1)
          expect(path.at(-1)).toBe(2 * target + 1)
          path.slice(1).forEach((h, i) => {
            expect(Math.abs(h - path[i]!)).toBe(1)
            expect(h).toBeGreaterThanOrEqual(1)
            expect(h).toBeLessThanOrEqual(2 * slots - 1)
          })
        }
      }
    }
  })

  it('still bounces both ways on the way to an edge slot', () => {
    const turns = new Set(Array.from({ length: 200 }, () => pegPath(5, rowsFor(5), 0).slice(0, 4).join()))
    expect(turns.size).toBeGreaterThan(3)
  })
})
