export const palette = [
  '#FF6B6B', '#4ECDC4', '#45B7D1', '#96CEB4',
  '#F7DC6F', '#BB8FCE', '#F0A500', '#58D68D',
  '#EC407A', '#26C6DA', '#FFA726', '#AB47BC',
] as const

export const colorAt = (index: number) => palette[index % palette.length]!
