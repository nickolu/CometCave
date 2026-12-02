# CometCave — Agent Instructions

CometCave is a portfolio of interactive browser games. The brand identity is *Meow Wolf in cosmic miniature*: hand-crafted, surreal, intelligent, playful. Each game is its own world; the cave is the connective tissue.

This file captures the durable UX principles that govern the whole app. They apply unless a game makes a deliberate, documented exception. Quote them by title in PR reviews.

---

## UX Principles

### 1. Anonymous-first, sign-up as reward
Every game must be fully playable without an account. Sign-up is sold on **depth** — stats, leaderboards, streaks, persistent identity — never gated as access. Share links must drop visitors directly into play.
- **Do** surface sign-up at moments of earned value: after a win, when a streak forms, when stats become interesting.
- **Don't** prompt for sign-up before the first interaction.
- **Exception — generated content.** Anything that calls a model on the server (a dungeon master's turn, a summoned creature, a judged free-text answer, an image) costs money per use, so it requires a signed-in account and draws from a daily allowance. Games that are entirely generated (Trivia, Dicebound, Secret Word, Tap Tap Adventure, the tool-style games) sit behind `<AiGate>` in place; games with one generated feature (Micro Land's summon) gate just that feature and stay playable without an account. The server side is `requireAiAccess` in `src/lib/api/ai-gate.ts`; the allowance table is `src/lib/ai/limits.ts`. Every new model-calling route must go through it.

### 2. The cave is light, the worlds are loud
The shell — home, navigation, profile, transitions — stays minimal: low motion, no ambient sound, restrained color, fast to re-enter. Each game is free to be its own visual dimension. Juice and ceremony live **inside** games.
- **Do** keep the shell quiet so daily ritual feels frictionless.
- **Don't** bring game-level juice (bouncy hovers, sound on click, heavy transitions) into the chrome.

### 3. Design for the regular
The primary user is a returning daily visitor, not a first-time browser. Optimize for fast re-entry, "today's beat," and known-state recall.
- **Do** make today's game findable in one tap from the home.
- **Don't** re-onboard returning users or repeat first-visit framing.

### 4. Plain language in the chrome, game voice inside
Copy in headers, empty states, errors, tooltips, and notifications uses **plain, direct language** — say what is actually happening. Inside a game, voice is the game's own. Do not let mystical/atmospheric phrasing bleed into chrome copy (no "the cave is sleeping…", no "the stars haven't aligned yet").
- **Do** write clearly: "Something went wrong. Try again." not "the cave is sleeping…"; "Page not found" not "The cave has no memory of this path".
- **Don't** rely on audio for character — voice never depends on sound.

### 5. AI is invisible
Players experience uncannily fresh content; they should not see "powered by AI" framing as the hook. The magic *is* the effect, not the mechanism.
- **Do** let AI's output feel like authored content.
- **Don't** lead with AI as a feature in player-facing UI or marketing surfaces.

### 6. The shared pact
Every game must honor a fixed contract with the cave:
- Persistent exit back to the cave
- Pause/mute control in a consistent location
- Share button on every game
- Sign-up CTA at a consistent trigger (e.g., end of session)
- Streak/score display in a consistent location
- Same body font across all games
- Same primary-action color across all games

Interaction models for these shared verbs are defined in [`interaction-models.md`](./interaction-models.md). **Borrow the shared components; do not reinvent the shell inside a game.**

### 7. Hand-crafted, not templated
Reference DNA is Meow Wolf, Balatro, Stardew Valley, Kurzgesagt: surfaces feel **made**, not generated. Even small surfaces — loaders, empty states, 404s, "you already played today" — deserve personality.
- **Do** bring intention to the boring screens.
- **Don't** ship default Material/Tailwind starter aesthetics into player-facing surfaces.

### 8. Accessible on every device
All-ages, kid-safe, normal a11y commitments: contrast, focus states, keyboard navigation, `prefers-reduced-motion`, screen-reader-friendly labels. Mobile and desktop carry **equal weight** — neither is canonical, both must feel native.
- **Do** assume reduced-motion and silent device as the baseline experience; convey state through more than color or sound alone.
- **Don't** ship desktop-only or mobile-only screens for shared flows.

### 9. The litmus test: return, session, share
Any UX proposal should plausibly move at least one of:
- **Daily return rate**
- **Average session length**
- **Share rate**

If it doesn't, cut it. When proposing a UX change, name the metric you expect it to move.

---

## Architecture notes

- **Portal model.** Each game is its own world with its own visual language; the cave is the bridge between them.
- **Home page (current era):** grid/library of games. **Home page (future era):** daily activity feed centered on the user — flips when the user page earns enough value to be home. Principles hold across both eras.
- **Identity is light:** nickname + streak. No avatars, customization, or narrative progression yet.
- **Cave↔game transitions** are deliberately under-designed today; this is a known opportunity, not a current investment.
- **Games own the whole window (decided 11 Nov 2026).** Inside a game route the cave's chrome (top nav, side nav, footer, ambient orbs) is not shown; each game is its own identity edge to edge, and carries its own "Return to the cave" affordance top-left (interaction model 2). Routes opt in through `IMMERSIVE_ROUTES` in `src/components/layout-shell.tsx`. Tap Tap Adventure is the first game rebuilt this way; the rest follow as they are revisited.
- **Ring Toss was removed (Nov 2026)** after a long sunset — do not resurrect it or mirror its patterns.
- **Daily Trivia was retired (29 Nov 2026).** Trivia is the run-based game only: `/trivia` is the threshold, `/trivia/infinite` is play. The daily routes, calendar, weekly winners and the question JSONs are gone. Per-user daily collections (`triviaProfile`, `triviaGames`, `triviaDaily`, `triviaWeekly`) and `dailyQuestions` / `weeklyCrowns` still exist in Firestore but nothing reads them — do not build on them.
- **AI access.** Every route that calls a model goes through `requireAiAccess(request, feature)` (or `requireSignedIn` + `spendForClaims` when the model is reached only on some branches). Feature weights and the daily budget live in `src/lib/ai/limits.ts`; usage is metered per player per Pacific day in `users/{uid}/aiUsage/{day}`. The owner is never metered. Clients call gated routes through `aiFetch` (`src/lib/api/ai-fetch.ts`), which attaches the token and turns refusals into an `AiAccessError` whose message is fit to show. Gate a surface with `<AiGate>` / `<SignInToPlay>` from `src/components/ai-gate.tsx`.

## Audience

Audience is undefined and all-ages by default; per-game audiences will emerge. UX must remain **adaptive** rather than prescriptive. Kid-safety is a baseline constraint everywhere.
