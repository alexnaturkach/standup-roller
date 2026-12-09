// A 2D tumbling drum: balls under gravity inside a spinning circle with paddles.
// Coordinates are relative to the drum centre, y pointing down; omega > 0 turns clockwise on screen.

export interface Ball {
  x: number
  y: number
  vx: number
  vy: number
  /** Rolling angle in radians, for drawing. */
  spin: number
  /** A fixed ball still blocks others but no longer moves. */
  fixed: boolean
  /** Out of the drum altogether. */
  gone: boolean
}

export interface Drum {
  radius: number
  ballRadius: number
  angle: number
  omega: number
  balls: Ball[]
}

export interface Steer {
  index: number
  /** 0…1 */
  strength: number
}

export const VANES = 3
export const VANE_LENGTH = 0.36
const GRAVITY = 2200
// Just under the speed where balls would ride the wall (ω²R > g) instead of tumbling.
export const SPIN_SPEED = 3.4
const WALL_BOUNCE = 0.35
const BALL_BOUNCE = 0.55
const VANE_HALF_WIDTH = 5
const SUBSTEP = 1 / 240

export const vaneAngles = (drum: Drum) => Array.from({ length: VANES }, (_, k) => drum.angle + (k * 2 * Math.PI) / VANES)

/** Where the chosen ball waits before the gate opens: resting at the very bottom. */
export const exitPoint = (drum: Drum) => ({ x: 0, y: drum.radius - drum.ballRadius })

/** The first angle at least `minTurn` ahead where no paddle covers the gate at the bottom. */
export const stopAngle = (drum: Drum, minTurn: number) => {
  const step = (2 * Math.PI) / VANES
  // Paddles sit at angle + k·step; the gate is at π/2. Halfway between two paddles is safest.
  const safe = Math.PI / 2 + step / 2
  const from = drum.angle + minTurn
  return safe + Math.ceil((from - safe) / step) * step
}

export const createDrum = (count: number, radius: number, ballRadius: number, rand = Math.random): Drum => {
  const drum: Drum = { radius, ballRadius, angle: 0, omega: 0, balls: [] }
  for (let i = 0; i < count; i++) {
    const a = rand() * Math.PI * 2
    const d = rand() * (radius - ballRadius * 2)
    drum.balls.push({ x: Math.cos(a) * d, y: Math.sin(a) * d - radius * 0.3, vx: 0, vy: 0, spin: rand() * Math.PI * 2, fixed: false, gone: false })
  }
  for (let i = 0; i < 400; i++) substep(drum, SUBSTEP)
  return drum
}

const collideWall = (drum: Drum, b: Ball) => {
  const limit = drum.radius - drum.ballRadius
  const d = Math.hypot(b.x, b.y)
  if (d <= limit || d === 0) return
  const nx = b.x / d
  const ny = b.y / d
  b.x = nx * limit
  b.y = ny * limit
  const vn = b.vx * nx + b.vy * ny
  if (vn > 0) {
    b.vx -= (1 + WALL_BOUNCE) * vn * nx
    b.vy -= (1 + WALL_BOUNCE) * vn * ny
  }
  // The wall drags the ball along with it.
  const tx = -ny
  const ty = nx
  const wallSpeed = drum.omega * drum.radius
  const vt = b.vx * tx + b.vy * ty
  const pull = (wallSpeed - vt) * 0.06
  b.vx += pull * tx
  b.vy += pull * ty
}

const collideVanes = (drum: Drum, b: Ball) => {
  const inner = drum.radius * (1 - VANE_LENGTH)
  for (const a of vaneAngles(drum)) {
    const cx = Math.cos(a)
    const cy = Math.sin(a)
    const along = Math.min(Math.max(b.x * cx + b.y * cy, inner), drum.radius)
    const qx = cx * along
    const qy = cy * along
    const dx = b.x - qx
    const dy = b.y - qy
    const d = Math.hypot(dx, dy)
    const min = drum.ballRadius + VANE_HALF_WIDTH
    if (d >= min || d === 0) continue
    const nx = dx / d
    const ny = dy / d
    b.x = qx + nx * min
    b.y = qy + ny * min
    const rodVx = -drum.omega * qy
    const rodVy = drum.omega * qx
    const vn = (b.vx - rodVx) * nx + (b.vy - rodVy) * ny
    if (vn < 0) {
      b.vx -= (1 + WALL_BOUNCE) * vn * nx
      b.vy -= (1 + WALL_BOUNCE) * vn * ny
    }
  }
}

const collideBalls = (drum: Drum, heavy: number) => {
  const { balls, ballRadius } = drum
  const min = ballRadius * 2
  for (let i = 0; i < balls.length; i++) {
    const a = balls[i]!
    if (a.gone) continue
    for (let j = i + 1; j < balls.length; j++) {
      const b = balls[j]!
      if (b.gone || (a.fixed && b.fixed)) continue
      const dx = b.x - a.x
      const dy = b.y - a.y
      const d = Math.hypot(dx, dy)
      if (d >= min || d === 0) continue
      const nx = dx / d
      const ny = dy / d
      const overlap = min - d
      const [wa, wb] = a.fixed || i === heavy ? [0, 1] : b.fixed || j === heavy ? [1, 0] : [0.5, 0.5]
      a.x -= nx * overlap * wa
      a.y -= ny * overlap * wa
      b.x += nx * overlap * wb
      b.y += ny * overlap * wb
      const vn = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny
      if (vn >= 0) continue
      const impulse = -(1 + BALL_BOUNCE) * vn
      a.vx -= impulse * nx * wa
      a.vy -= impulse * ny * wa
      b.vx += impulse * nx * wb
      b.vy += impulse * ny * wb
    }
  }
}

const substep = (drum: Drum, dt: number, steer?: Steer) => {
  drum.angle += drum.omega * dt
  const exit = exitPoint(drum)
  drum.balls.forEach((b, i) => {
    if (b.fixed || b.gone) return
    b.vy += GRAVITY * dt
    if (steer && steer.strength > 0) {
      const s = steer.strength
      if (i === steer.index) {
        // Spring towards the exit, damped so it settles instead of orbiting.
        b.vx += ((exit.x - b.x) * 60 - b.vx * 8) * s * dt
        b.vy += ((exit.y - b.y) * 60 - b.vy * 8 - GRAVITY) * s * dt
      } else {
        // Everyone else is shooed sideways, out of the way of the gate.
        const dx = b.x - exit.x
        const d = Math.hypot(dx, b.y - exit.y)
        const reach = drum.ballRadius * 3.2
        if (d < reach) b.vx += (dx > 0 || (dx === 0 && i % 2) ? 1 : -1) * (reach - d) * 140 * s * dt
      }
    }
    b.x += b.vx * dt
    b.y += b.vy * dt
    b.vx *= 0.9995
    b.vy *= 0.9995
  })
  // While it's being steered, the chosen ball shoves the others instead of being stopped by them.
  collideBalls(drum, steer && steer.strength > 0.2 ? steer.index : -1)
  for (const b of drum.balls) {
    if (b.fixed || b.gone) continue
    collideVanes(drum, b)
    collideWall(drum, b)
    b.spin += (b.vx / drum.ballRadius) * dt
  }
}

/** Advances the drum by `dt` seconds in small fixed steps. */
export const stepDrum = (drum: Drum, dt: number, steer?: Steer) => {
  const steps = Math.ceil(Math.min(dt, 0.25) / SUBSTEP)
  for (let i = 0; i < steps; i++) substep(drum, Math.min(dt, 0.25) / steps, steer)
}
