import { describe, expect, it } from 'vitest'
import { rotationToLandOn, sliceIndexAtPointer } from './wheel'

describe('sliceIndexAtPointer', () => {
  it('reads slice 0 at rest, and the last slice just after rotating past it', () => {
    expect(sliceIndexAtPointer(0, 5)).toBe(0)
    expect(sliceIndexAtPointer(1, 5)).toBe(4)
    expect(sliceIndexAtPointer(-1, 5)).toBe(0)
  })

  it('walks backwards through the slices as the wheel turns clockwise', () => {
    // 5 slices of 72°: rotating 72°+ε clockwise brings slice 3 under the pointer
    expect(sliceIndexAtPointer(73, 5)).toBe(3)
    expect(sliceIndexAtPointer(360 * 7 + 73, 5)).toBe(3)
  })
})

describe('rotationToLandOn', () => {
  it.each([1, 2, 3, 4, 5, 7, 12])('lands on the target slice for %i participants', (count) => {
    let rotation = 0
    for (let target = 0; target < count; target++) {
      for (const offset of [0, 0.5, 1]) {
        const next = rotationToLandOn(target, count, rotation, 5, offset)
        expect(next).toBeGreaterThan(rotation + 360 * 5)
        expect(sliceIndexAtPointer(next, count)).toBe(target)
        rotation = next
      }
    }
  })
})
