export type TeamId = 'web' | 'mobile'

export interface Team {
  name: string
  emoji: string
  participants: string[]
}

export const teams: Record<TeamId, Team> = {
  web: {
    name: 'Web Team',
    emoji: '🌐',
    participants: ['Alex', 'Casey', 'Robby', 'Sheila', 'JT'],
  },
  mobile: {
    name: 'Mobile Team',
    emoji: '📱',
    participants: ['Ted', 'Maria', 'Sheila', 'Garrison', 'Ryan'],
  },
}
