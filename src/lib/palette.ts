import { teams } from './roster'

export const palette = [
  '#3D8BFF', '#D10FE5', '#00B584', '#FFCE74',
  '#FF6363', '#FF8A3D', '#22C3E6', '#9B6BFF',
  '#FF5FA2', '#7ED957', '#4FD1C5', '#F2A93B',
] as const

export const colorAt = (index: number) => palette[index % palette.length]!

// One colour per person for the whole app, so someone keeps their colour from picker to game.
const everyone = [...new Set(Object.values(teams).flatMap((team) => team.participants))]

export const personColor = (name: string) => {
  const index = everyone.indexOf(name)
  return colorAt(index === -1 ? everyone.length : index)
}

/** Dark or light text, whichever reads better on `hex`. */
export const inkOn = (hex: string) => {
  const n = parseInt(hex.slice(1), 16)
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255]
  return 0.299 * r + 0.587 * g + 0.114 * b > 165 ? '#13202d' : '#ffffff'
}

export const initials = (name: string) =>
  name.length <= 2 ? name.toUpperCase() : name.slice(0, 1).toUpperCase()

/** Lighten (amount > 0) or darken (amount < 0) a hex colour, -1…1. */
export const shade = (hex: string, amount: number) => {
  const n = parseInt(hex.slice(1), 16)
  const channel = (shift: number) => {
    const c = (n >> shift) & 255
    const target = amount > 0 ? 255 : 0
    return Math.round(c + (target - c) * Math.abs(amount))
  }
  return `#${[16, 8, 0].map((s) => channel(s).toString(16).padStart(2, '0')).join('')}`
}
