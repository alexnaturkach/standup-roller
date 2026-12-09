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
   `winner-selected` with one of them. The app shows the winner reveal, so don't add one in the game.
2. Wrap it in `GameFrame` (title, subtitle, `#status` and `#actions` slots) so it gets the shared layout
   and entrance animation. Elements marked `data-reveal` stagger in when the screen enters.
3. Register it in [`src/lib/games.ts`](src/lib/games.ts) with a `mood`, which tints the animated background.
4. Use `useTimeouts()` from `src/lib/useTimeouts.ts` for delays, so leaving the game mid-reveal doesn't fire stale callbacks.

## Look and motion

- Animations use [GSAP](https://gsap.com) (`src/lib/motion.ts` registers Flip and the custom `land` / `spinDown` eases).
  Don't put a CSS `transition` on a property GSAP animates on the same element; it smears every frame.
- Colours and fonts follow Pocket Prep's ui-kit. Icons are ui-kit's, through `src/components/ui/Icon.vue`
  (`<Icon type="arrow" />`); add a type there when you need a new one.
- Everyone has one colour across the app (`personColor` in `src/lib/palette.ts`). Don't use it where colour would
  give away a hidden person (balloons use `colorAt` by position instead).
- `prefers-reduced-motion` speeds up GSAP and turns off CSS animations.

Shared helpers: `shuffle` / `pickRandom` / `randomInt` in `src/lib/random.ts`, colours in `src/lib/palette.ts`.

## Development

```sh
npm install
npm run dev          # http://localhost:5173/standup-roller/
npm test             # Vitest
npm run lint:check   # ESLint without fixing (CI runs this)
npm run build        # type-check + production build
```
