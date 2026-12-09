export interface Runner {
  name: string
  lane: number
  pos: number
  speed: number
  target: number
  nextChange: number
  surge: number
  stride: number
  finished: boolean
}

export const BASE_SPEED = 1 / 9.5

export const createRunners = (names: string[], rand = Math.random): Runner[] =>
  names.map((name, lane) => ({
    name,
    lane,
    pos: 0,
    speed: 0,
    target: BASE_SPEED,
    nextChange: 0,
    surge: 0,
    stride: rand() * Math.PI * 2,
    finished: false,
  }))

export interface StepResult {
  surgeStarted: Runner[]
  surgeEnded: Runner[]
  crossed: Runner[]
}

/**
 * Advances the race by `dt` seconds. Every runner gets the same random process, and the pull
 * towards the pack applies to everyone the same way, so each lane has equal odds of winning.
 */
export const stepRace = (runners: Runner[], elapsed: number, dt: number, rand = Math.random): StepResult => {
  const result: StepResult = { surgeStarted: [], surgeEnded: [], crossed: [] }
  const mean = runners.reduce((sum, r) => sum + r.pos, 0) / runners.length

  for (const r of runners) {
    if (r.finished) {
      r.speed *= Math.pow(0.2, dt)
      r.pos += r.speed * dt
      continue
    }

    if (elapsed >= r.nextChange) {
      r.target = BASE_SPEED * (0.78 + rand() * 0.44)
      r.nextChange = elapsed + 0.5 + rand() * 0.8
    }
    if (r.surge <= 0 && rand() < dt * 0.22) {
      r.surge = 0.9 + rand() * 0.6
      result.surgeStarted.push(r)
    }
    if (r.surge > 0) {
      r.surge -= dt
      if (r.surge <= 0) result.surgeEnded.push(r)
    }

    const pull = Math.max(-0.25, Math.min(0.25, (mean - r.pos) * 1.6))
    const want = r.target * (1 + pull) * (r.surge > 0 ? 1.55 : 1)
    r.speed += (want - r.speed) * Math.min(1, dt * 3)
    r.pos += r.speed * dt
    r.stride += r.speed * dt * 70

    if (r.pos >= 1) {
      r.finished = true
      result.crossed.push(r)
    }
  }

  return result
}
