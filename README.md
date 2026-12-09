# Standup Roller

Picks who starts standup with a random mini-game. Deployed to GitHub Pages under `/standup-roller/` on every push to `master`.

## Flow

1. Pick a team, untick anyone who's out.
2. The dice roll a game (re-roll if you like).
3. Play it; the winner opens standup.

## Changing people or teams

Edit [`src/lib/roster.ts`](src/lib/roster.ts). It's the only place the team lists live.

## Adding a game

1. Create a component in `src/components/` that takes `participants: string[]` and emits
   `winner-selected` with one of them. The app shows the final result screen, so don't add one in the game.
2. Register it in [`src/lib/games.ts`](src/lib/games.ts).
3. Use `useTimeouts()` from `src/lib/useTimeouts.ts` for delays, so leaving the game mid-reveal doesn't fire stale callbacks.

Shared helpers: `shuffle` / `pickRandom` / `randomInt` in `src/lib/random.ts`, colours in `src/lib/palette.ts`.

## Development

```sh
npm install
npm run dev          # http://localhost:5173/standup-roller/
npm test             # Vitest
npm run lint:check   # ESLint without fixing (CI runs this)
npm run build        # type-check + production build
```
