// Slice i covers [i * sliceAngle, (i + 1) * sliceAngle) degrees, clockwise from 12 o'clock,
// in the wheel's own frame. The pointer is fixed at 12 o'clock and the wheel rotates clockwise.

const mod360 = (deg: number) => ((deg % 360) + 360) % 360

export const sliceIndexAtPointer = (rotation: number, count: number) => {
  const sliceAngle = 360 / count
  const angleUnderPointer = mod360(360 - mod360(rotation))
  return Math.floor(angleUnderPointer / sliceAngle) % count
}

/**
 * Rotation that lands the pointer inside `targetIndex`, at `offset` (0–1) across the slice,
 * after `spins` full turns forward from `currentRotation`.
 */
export const rotationToLandOn = (
  targetIndex: number,
  count: number,
  currentRotation: number,
  spins: number,
  offset: number,
) => {
  const sliceAngle = 360 / count
  const margin = 0.1
  const angleInWheel = (targetIndex + margin + offset * (1 - 2 * margin)) * sliceAngle
  const targetMod = mod360(360 - angleInWheel)
  let delta = targetMod - mod360(currentRotation)
  if (delta <= 0) delta += 360
  return currentRotation + 360 * spins + delta
}
