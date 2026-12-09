// Positions are counted in half-columns: with `slots` slots, h runs 1…2·slots-1 and
// slot i sits under h = 2i + 1. Each peg row knocks the chip one half-column left or right.

/** Smallest row count that lets a chip dropped in the middle reach every slot. */
export const rowsFor = (slots: number) => {
  let rows = Math.max(slots + 1, 7)
  if ((slots + rows) % 2 === 0) rows++
  return rows
}

/**
 * A random-looking bounce path from `start` that ends over `target` slot after `rows` pegs.
 * Each bounce is a coin flip unless only one side can still reach the target.
 */
export const pegPath = (slots: number, rows: number, target: number, start = slots, rand = Math.random) => {
  const end = 2 * target + 1
  const path = [start]
  let h = start
  for (let row = 0; row < rows; row++) {
    const left = rows - row - 1
    const options = [h - 1, h + 1].filter((x) => x >= 1 && x <= 2 * slots - 1 && Math.abs(end - x) <= left)
    h = options.length > 1 && rand() < 0.5 ? options[1]! : options[0]!
    path.push(h)
  }
  return path
}
