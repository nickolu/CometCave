# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

**Primary (today):** Nick's household and close circle — his kids and friends — returning daily on phones and desktops in equal measure. They are regulars, not first-time browsers: they want fast re-entry, "today's beat", and recall of where they left off. Kids are real players, so kid-safety is a hard constraint everywhere. Micro Land's direction is owned by Nick's daughter.

**Secondary (later, not now):** a public audience that arrives on its own, usually through a share link that drops straight into play. Decisions should survive that arrival, but acquisition is not the goal this year.

**Success over the next year:** the household keeps coming back every day. Daily return rate, average session length, and share rate are the three metrics any UX proposal must name (CLAUDE.md principle 9).

## Product Purpose

CometCave is a portfolio of small, hand-crafted browser games. Each game is its own world; a light shell ("the cave": home, navigation, profile, transitions) is the connective tissue. It exists to be a place a family returns to every day for a short beat — today's trivia, today's cluster puzzle, today's cards — with deeper worlds (Micro Land, Dicebound, Speck Wars, Meteor Coins) for longer sessions.

## Positioning

**Hand-made worlds under one roof.** Each game is built by hand with its own point of view and its own visual dimension; the cave is the bridge between them. Reference DNA: Meow Wolf, Balatro, Stardew Valley, Kurzgesagt — "Meow Wolf in cosmic miniature." A portal of templated games cannot truthfully claim this, and a single-game daily has no roof.

Generated freshness exists (Dicebound's dungeon master, Micro Land's summon, Trivia's free-text judge) but it is an effect inside the worlds, never the pitch. Players should experience uncannily fresh content, not "powered by AI".

## Operating Context

- **The daily ritual.** Return, find today's game in one tap from home, play, leave. Returning users are never re-onboarded.
- **Share links drop into play.** A share-link arrival suppresses the game's threshold screen.
- **Anonymous-first.** Every game is fully playable without an account. Sign-up (nickname + streak) is sold on depth — stats, leaderboards, streaks — at moments of earned value, never before the first interaction.
- **Generated content is metered.** Anything that calls a model on the server requires a signed-in account and draws from a daily allowance (`src/lib/ai/limits.ts`, metered per Pacific day; the owner is never metered). Fully generated games sit behind `<AiGate>`; games with one generated feature gate just that feature.
- **Devices.** Mobile and desktop carry equal weight. Silent device and reduced motion are the baseline experience.
- **Stack (existing).** Next.js 15 App Router with Turbopack, React 19, TypeScript, Tailwind plus CSS custom properties in `src/app/globals.css`, Firebase Auth and Firestore, Vercel AI SDK (Anthropic and OpenAI providers), PixiJS, Rapier 3D (Meteor Coins). Dev server: `yarn dev`. Headless sims and evals exist for Trivia, Micro Land, Comet Cards and Dicebound (see `package.json` scripts); they are the real tests for those games.

## Capabilities and Constraints

**Listed roster** (home grid and navigation): Daily Trivia (the HOT tile and the daily anchor), Clusters, Comet Cards (two dailies: Long Fall and Last Ante), Meteor Coins (12-stage campaign with per-stage boards), Hum, Starmatch, Micro Land, Dicebound, Speck Wars, Tap Tap Adventure, Secret Word.

**Unlisted** (decided 5 Nov 2026): Whowouldwininator, Avatar Maker, Voters, Chat Room of Infinity, I-Ching Oracle and Disneyland Hunt stay reachable by URL but leave the home grid and both navs, and receive no further investment. This is the same treatment Voice Journey already has. Their model-calling routes stay behind the AI gate.

**Removed — do not resurrect or mirror:** Ring Toss, Storybook Factory, Badge Run, fantasy-tycoon.

**The shared pact.** Every game honors: a persistent exit back to the cave, pause/mute in a consistent location, a share button, a sign-up CTA at a consistent trigger, streak/score display in a consistent location, the same body font, and the same primary-action color. Behaviors are specified in `interaction-models.md` (verbs 1–5 drafted, 6–13 pending). Games borrow the shared components; they do not reinvent the shell.

**Identity is light:** nickname + streak. No avatars, customization, or narrative progression.

**Home page eras.** Current: a grid/library of games. Future: a daily activity feed centered on the user, once the user page earns enough value to be home. Principles hold across both.

**Terminology.** "The cave" = the shell. "World" = a game. "Today's beat" = the daily anchor. "Threshold" vs "immediate-play" = the two entry shapes (ritual games take a threshold; tool and sandbox games open straight into play).

**Explicitly undecided:**
- Secret Word has no daily beat, share, or streak; the audit recommends a daily word.
- Tap Tap Adventure is kept while its share of `aiUsage` is watched; revisit around December 2026.
- Cave↔game transitions are under-designed by choice; a known opportunity, not a current investment.
- Home grid order should follow the daily beat once the unlisting lands; both navs should derive from one game list.
- Per-game audiences will emerge; the product does not yet prescribe them.

## Brand Commitments

- **Name:** CometCave.
- **Voice:** plain, direct language in the chrome — headers, empty states, errors, tooltips, notifications say what is actually happening. Inside a game, the game's own voice. Mystical or atmospheric phrasing never bleeds into chrome copy. Voice never depends on sound.
- **AI is invisible.** No "powered by AI" framing in player-facing UI or marketing surfaces.
- **Hand-crafted, not templated.** Even loaders, empty states, 404s and "already played today" screens carry intention. No default Material or Tailwind starter aesthetics on player-facing surfaces.
- **The cave is light, the worlds are loud.** Shell: low motion, no ambient sound, restrained, fast to re-enter. Game-level juice stays inside games.

## Evidence on Hand

- `CLAUDE.md` — the nine UX principles and architecture notes; the governing document.
- `interaction-models.md` — shared verbs with triggers, placement, voice, motion budgets and a11y obligations.
- `docs/design-system.md` and `src/app/globals.css` — the incumbent token system. Visual authority lives in code and CSS; this file does not document it.
- `docs/feature-audit-2026-11.md` — the roster decisions above and their reasoning.
- Per-game design docs in `docs/` (Dicebound, Hum, Clusters, Comet Cards, Micro Land stability, Digital Video Store concept).
- `redesign/` and `design_handoff_cometcave_cards/` — earlier HTML mocks and a cards handoff; evidence of past visual exploration, not product truth.
- **Absences future work must not fabricate:** there is no public traffic, analytics, testimonial, press, or player-count data. Real players are the household. `public/` holds only framework placeholders; there is no finished logo mark — a real mark is an open asset gap.

## Product Principles

1. **Anonymous-first, sign-up as reward.** Access is never gated; depth is. Generated content is the one exception, metered behind sign-in.
2. **The cave is light, the worlds are loud.** Ceremony lives inside games; the shell stays quiet so the daily ritual is frictionless.
3. **Design for the regular.** Optimize for the returning daily visitor's re-entry, not the first-time browser's orientation.
4. **AI is invisible.** The magic is the effect, never the mechanism.
5. **Return, session, share — or cut it.** Every proposal names the metric it moves.

## Accessibility & Inclusion

All-ages and kid-safe as a baseline everywhere. Contrast, visible focus states, full keyboard navigation, `prefers-reduced-motion` honored, screen-reader-friendly labels. Reduced motion and a silent device are the baseline experience; state is conveyed through more than color or sound alone. Mobile and desktop are equal; no desktop-only or mobile-only screens for shared flows. English only (`lang="en"`); no localization commitment.
