export const randomInt = (maxExclusive: number) => Math.floor(Math.random() * maxExclusive)

export const pickRandom = <T>(items: readonly T[]): T | undefined => items[randomInt(items.length)]

// Fisher–Yates; `sort(() => Math.random() - 0.5)` is not uniform.
export const shuffle = <T>(items: readonly T[]): T[] => {
  const result = [...items]
  for (let i = result.length - 1; i > 0; i--) {
    const j = randomInt(i + 1)
    ;[result[i], result[j]] = [result[j]!, result[i]!]
  }
  return result
}
