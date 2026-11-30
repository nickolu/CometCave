# Digital Video Store — Design

A first-person video store at `/video-store`. You walk the aisles of a 1990s
rental shop, drawn the way Wolfenstein drew its castles. The boxes on the
shelves are the movies on your streaming services. A clerk works the counter,
comments on what you pick up, chats about movies if you want to, and leaves you
alone if you don't. "Renting" a box sends you to the service that has it.

*Digital Video Store* is a working name.

Status: **design, nothing built.** This document is the spec. Where the build
changes a decision, it is updated here and marked *(build)*.

---

## 1. The four decisions

These were chosen on purpose. Undoing any of them changes what the game is.

1. **It is the Friday-night ritual, not a faster search box.** A store you
   walk through is slower than a Netflix row and always will be. Streaming
   killed browsing; the store brings it back. Nothing in the design tries to
   beat the list on speed. It tries to make the slow part the good part.
2. **Movies only.** TV series multiply the shelves and muddy "pick one thing
   tonight." A TV section is a possible later addition (§11), not part of
   phase 1.
3. **One clerk, fixed.** The same person every visit, with a name, a look and
   opinions. The regular comes back to a familiar face. Rotating clerks would
   trade that for novelty, which the New Arrivals wall already supplies.
4. **1990s, VHS.** Clamshell boxes, carpet, drop ceiling, fluorescent light, a
   CRT on a bracket in the corner, a dot-matrix receipt. The picture is
   rendered at a low internal resolution and scaled up with hard pixels, the
   way the era's PC games looked.

---

## 2. The store

### 2.1 Floor plan

Generated from the catalog each day (§5). Top-down, one character per cell:

```
  ┌────────────────────────────────────────────┐
  │ N N N N N N N N N N N N N N N N  ┌──────┐  │   N = New Arrivals wall
  │                                  │ CRT  │  │       (by the door, the daily beat)
  │   ▌A▐   ▌A▐   ▌A▐   ▌A▐   ▌A▐    └──────┘  │
  │   ▌A▐   ▌A▐   ▌A▐   ▌A▐   ▌A▐              │   A = genre aisles, boxes
  │   ▌A▐   ▌A▐   ▌A▐   ▌A▐   ▌A▐     S S S    │       both sides
  │   ▌A▐   ▌A▐   ▌A▐   ▌A▐   ▌A▐     S S S    │
  │   ▌A▐   ▌A▐   ▌A▐   ▌A▐   ▌A▐              │   S = Staff Picks endcap
  │                                             │
  │  C C C C C C                  ┌─────────┐  │   C = Classics & Cult corner
  │  C C C C C C                  │ COUNTER │ ☺│   ☺ = the clerk
  │  ═══ door ═══                 └─────────┘  │
  └────────────────────────────────────────────┘
```

- You enter by the door, facing the New Arrivals wall. Today's beat is the
  first thing you see (Principle 3).
- Each genre aisle is one genre. Aisles exist only for genres with enough
  titles; a thin genre folds into a neighbor ("Sci-Fi & Fantasy").
- The store holds about 300 boxes. Everything else in the catalog is reachable
  through the directory (§2.5).
- Store dressing is a fixed kit of sprites: cardboard standees, a popcorn
  machine, a "Be Kind, Rewind" sign, a gumball machine by the door. Seasonal
  dressing (a Halloween aisle in October) is a later addition (§11).

### 2.2 Rendering

- A canvas raycaster on a grid map, the Wolfenstein method: textured wall
  columns, billboard sprites for the clerk and dressing, a flat floor and
  ceiling. No WebGL dependency. Internal resolution around 320×200, scaled to
  the viewport with nearest-neighbor.
- **Box art is the wall texture.** Each shelf cell face is one bay showing
  three box fronts at eye height, with a shelf strip above and below. The
  raycaster returns where on the wall each column hit, so picking the box
  under the crosshair is sub-cell arithmetic, not a separate hit test.
- Posters come from TMDB's image CDN at a small size (w185 or w342) and go
  into one texture atlas at load. Three hundred posters at w185 is about 8 MB
  of images; the atlas is built progressively so the store is walkable before
  every poster has arrived (a blank clamshell with a handwritten label stands
  in). *(To verify in build: legibility of three boxes per bay at 320 wide.)*
- Reduced motion: no head bob, no CRT scanline flicker, no fluorescent
  flutter. Walking is still walking; a player who wants none of it uses the
  directory.

### 2.3 Moving and looking

| | Desktop | Mobile |
|---|---|---|
| Move | WASD / arrows | left-thumb joystick |
| Look | mouse (pointer lock, optional) or Q/E to turn | drag on the right half |
| Pick up a box | click, or E on the crosshair | tap the box |
| Directory | M | map button, top-right |
| Pause / mute | Esc | pause button, top-right |

Mobile and desktop carry equal weight. The joystick is the same size as a
thumb, not a mouse target. Landscape and portrait both work; portrait narrows
the field of view rather than letterboxing.

### 2.4 The box

Pick up a box and it fills the screen, front first. Tap or press E again to
flip it.

```
  ┌────────────────────────────────┐
  │ ┌──────────┐  JAWS       1975  │
  │ │          │  PG · 2h 4m        │
  │ │  poster  │  ★ 8.0            │
  │ │          │                    │
  │ │          │  A giant shark     │
  │ └──────────┘  terrorizes a      │
  │   Netflix     beach town ...    │
  │                                 │
  │  Spielberg · Scheider · Shaw    │
  │                                 │
  │  [ Rent ]  [ Hold ]  [ Put back ]│
  └────────────────────────────────┘
```

- The back shows year, rating, runtime, a short synopsis, the director and
  three cast names, and a sticker with the service logo. On a service you
  don't have, the sticker says "Not on your services · on Hulu" in plain words.
- **Rent** opens the service's page for the title in a new tab (§5.3) and
  prints a receipt (§8). The store stays open behind it.
- **Hold** puts the box on your hold shelf, a list reachable from the counter
  and the directory. Stored locally; synced for members (§4.4).
- **Put back** returns it to the shelf. Walking away does the same.
- The clerk reacts to a pickup after a short delay (§3.2).

### 2.5 The directory

A plain list view of the same store: sections, then titles, with the same box
back and the same Rent, Hold and Put back. It opens with M, the map button, or
from the pause card, and it is the whole game for a screen-reader user or a
player who can't use a first-person view.

The directory is a first-class view, not a fallback. It is built first and the
raycaster is a second way of walking the same data. Every title the raycaster
can show, the directory can show, and the reverse.

---

## 3. The clerk

### 3.1 Who they are

One person, with a name and a sprite (name and look: §10). They have seen
everything on the shelves and have opinions, which they offer without being
asked and drop the moment you aren't interested. They never spoil a movie.
They like what they like and will say so, and they are happy to be wrong about
yours. Their lines are short at the shelf and longer at the counter.

The clerk is a character, never a chatbot. No "AI" framing anywhere a player
can see it (Principle 5). The player's experience is a clerk who always has
something to say about the box in their hands.

### 3.2 The attention model

The clerk is a state machine. The model behind the lines (§3.4) only decides
*what* is said, never *whether*.

```
            pickup held 2s,            player replies
            cooldown clear             or walks to counter
  ┌──────┐ ───────────────► ┌─────────┐ ─────────────────► ┌──────┐
  │ IDLE │                  │ COMMENT │                     │ CHAT │
  │      │ ◄─────────────── │         │ ◄─────────────────  │      │
  └──────┘  no reply in 8s  └─────────┘  player walks away  └──────┘
     ▲ │                           │        or says bye
     │ │ ignored twice in a row    │
     │ ▼                           ▼
  ┌────────────┐
  │ BACKED OFF │  5 min. One "holler if you need anything," then silence.
  └────────────┘  Approaching the counter ends it early.
```

- **Idle.** The clerk is at the counter, rewinding tapes, restocking a cart.
  Their sprite has two or three idle loops so the store never looks frozen.
- **Comment.** You've held a box for two seconds and the cooldown (60s since
  the last unprompted comment) is clear. The clerk's sprite walks over on the
  grid and stands beside you, and a speech line appears with two or three
  short reply chips. Putting the box down or walking off is the reply "not
  now." The clerk walks back.
- **Chat.** You replied to a comment, walked up to the counter, or tapped the
  clerk. Free text plus chips. The clerk knows what's on the shelves, what you
  are holding, your hold shelf, and for members your rentals (§4.4). You can
  ask for a recommendation, argue about a movie, or ask what's good tonight.
  A recommendation is a title the clerk fetches and puts in your hands: the
  box view opens with that movie.
- **Backed off.** Two ignored comments in a row and the clerk stops
  volunteering for five minutes. This is the "leaves you alone" rule and it is
  what makes the comments welcome instead of nagging.

### 3.3 Staff Picks

Six titles on the endcap, chosen by the clerk from the current catalog, each
with a handwritten shelf tag in the clerk's voice ("Rented this four times
and I'm not sorry"). Regenerated weekly, and once per member when their taste
card changes enough (§4.4). The tags are the clerk's picks presented as
authored content, which is what they are.

### 3.4 Behind the lines

- Lines come from a model, called through the same Vercel AI SDK route pattern
  the other games use (see `src/app/api/v1/dicebound/suggest`). The system
  prompt carries the clerk's character sheet, the kid-safe rules, the
  no-spoilers rule, and a compact view of the store: section names, the titles
  near the player, the box in hand with its synopsis and cast.
- A comment is one short call. For anonymous players it is cached per title
  for the day, so the hundredth person to pick up *Jaws* costs nothing. Chat
  streams.
- The smallest model that holds the voice. Start with Haiku 5.5 for comments
  and Sonnet 5.5 for chat and settle it with a playtest; a clerk whose jokes
  land is worth a bigger model, a clerk who rambles isn't.
- A session budget (about 40 calls). Past it the clerk is "slammed" and works
  from a library of canned lines: nudges, greetings, the backed-off line, the
  busy line. The library also covers a model outage, so the store is never
  silent and never shows an error where a clerk should be (Principle 4 on the
  error itself: a plain "Something went wrong" only if the whole store fails).
- Kid-safe: the clerk's rules forbid profanity, innuendo and recommending
  across the rating filter (§5.4). The clerk does not discuss anything but
  movies and the store; off-topic asks get a friendly redirect in character.
- The clerk never has an opinion about the player's services. "Not on your
  services" is a sticker, not a lecture.

---

## 4. Identity

### 4.1 Anonymous first

The store is fully playable with no account: walk, browse, rent, hold, chat.
Your services and hold shelf are stored locally. The clerk remembers you for
the session.

### 4.2 The first visit

No setup form. The store opens stocked with the most popular titles across
the major services, each box stickered with its service. Picking your
services is a sign on the door, "What do you have at home?", that you can
answer any time, and the clerk asks once at the counter after your first
rental. Until you answer, boxes show which service has them and Rent sends you
there regardless.

### 4.3 Sign-up as reward

The sign-up moment is the **membership card**, offered by the clerk after your
second rental: "Want a card? I'll remember what you like." That is the depth
sell: the clerk greets you by nickname, remembers what you rented and what you
said about it, and the Staff Picks lean your way. Never gated; the end-of-
session card (§6) carries the same CTA in the shared place.

### 4.4 What a member gets

- Rentals and holds synced across devices.
- A **taste card**: a short structured note the model updates after each
  rental or chat ("likes 70s thrillers, no horror, laughed at the Airplane!
  line"). This is what the clerk reads back to remember you. It is the whole
  memory and it is small on purpose.
- Staff Picks regenerated when the taste card changes.
- The clerk's greeting on entry references the last rental: "How was Jaws?"
  One line, then idle.
- Streak: a loyalty punch card on the membership card, one punch per day you
  rent. Shown in the shared streak location (§6).

---

## 5. Stocking the shelves

### 5.1 Source

TMDB, which carries provider availability sourced from JustWatch:
`/discover/movie` with `with_watch_providers` and `watch_region`, per service,
sorted by popularity, plus `/movie/{id}` for the box back and
`/movie/{id}/watch/providers` to sticker it. Region defaults to US and follows
the browser locale. TMDB's terms require the "This product uses the TMDB API
but is not endorsed or certified by TMDB" line and JustWatch attribution for
provider data; both go on the pause card and the directory footer.

### 5.2 The daily job

A server job runs once a day, pulls the catalog per supported service, stores
it, and builds the day's floor plan: which titles go on the wall, which in
which aisle, what counts as a new arrival (first seen on a service in the last
14 days). Clients fetch one JSON of about 300 titles plus the full directory
index. The store never calls TMDB from the browser.

Supported services at launch: Netflix, Disney+, Max, Hulu, Prime Video,
Paramount+, Peacock, Apple TV+, and the free ones (Tubi, Pluto TV, The Roku
Channel). The free ones mean a player with no subscriptions still has a full
store.

### 5.3 Rent is a handoff

We can't play anything. Rent opens the service's search for the title in a new
tab, which is the most reliable deep link every service offers:

| Service | Handoff |
|---|---|
| Netflix | `netflix.com/search?q=<title>` |
| Disney+ | `disneyplus.com/search?q=<title>` |
| Max | `play.max.com/search?q=<title>` |
| Hulu | `hulu.com/search?q=<title>` |
| Prime Video | `amazon.com/s?k=<title>&i=instant-video` |
| Apple TV+ | `tv.apple.com/search?term=<title>` |
| Tubi | `tubitv.com/search/<title>` |

Direct title links replace these wherever a service exposes one. The handoff is
the counter moment: the receipt prints, the clerk says one line, and the tab
opens. *(To verify in build: each URL on mobile, where the app may or may not
catch it.)*

### 5.4 Rating filter

Catalogs include adult content. The store hides R, NC-17 and unrated titles by
default. A "Show R-rated movies" switch lives in the pause card, remembered
locally, synced for members. The clerk's rules follow the switch: with it off,
they never mention a title it hides. There is no beaded-curtain back room.

---

## 6. The shared pact

| Verb | Where it lives here |
|---|---|
| Enter game | Immediate-play. You are in the doorway, the cave shell visible around the viewport. |
| Exit to cave | The cave shell's own exit. The store also has a door; walking out of it is the same exit. |
| Pause / mute | Esc, or the top-right button. The pause card holds mute, the rating switch, your services, the directory, attribution. |
| Share | On the receipt (§8), and on the pause card. |
| Sign-up CTA | The membership card from the clerk after the second rental (§4.3), and on the end-of-session card. |
| End of session | Walking out the door or renting shows the card: tonight's rental, the punch card, share, sign-up. |
| Streak / score | The punch card in the shared streak location. There is no score. |
| Body font, primary color | The cave's, for every button and card. The pixel look is inside the viewport, not on the chrome. |

Sound is a texture, never the voice: fluorescent hum, footsteps on carpet, the
clunk of a clamshell, the whir of a rewind. Mute lives in the shared place.
Every clerk line is text.

---

## 7. Accessibility

- The directory (§2.5) is the full game without the first-person view, with
  proper headings, lists and a `role="dialog"` box.
- Every box in the raycaster has a text equivalent: the crosshair announces
  "Jaws, 1975, on Netflix" to a live region when it settles on a box.
- The clerk's lines render in a live region. Reply chips are buttons.
- Keyboard covers everything: movement, pick up, flip, rent, directory,
  pause, chat.
- Reduced motion per §2.2. The CRT flicker, head bob and fluorescent flutter
  are also individually switchable regardless of the OS setting.
- Contrast on the box back and the chips is checked against the cave's
  standard, not the era's. The carpet can be ugly; the text can't be.

---

## 8. Share: the receipt

Renting prints a dot-matrix receipt:

```
   DIGITAL VIDEO STORE
   ───────────────────
   FRI NOV 07 1997  9:14 PM
   1 × JAWS (1975)      VHS
   "Still the best shark."
          — the clerk
   DUE BACK: whenever
   ───────────────────
   MEMBER #0042 · ▮▮▮▯▯
```

The clerk's line is the one they said at the counter. The receipt is an image
for sharing and a link that drops the visitor into the store with that box
already in hand (first-time-from-share: straight into play, no landing). The
member line is omitted for anonymous players rather than filled with a fake
number.

---

## 9. The litmus test

| Metric | What moves it |
|---|---|
| Daily return | New Arrivals wall by the door; the clerk's "How was it?" greeting for members; the punch card. |
| Session length | Browsing is the activity. Comments and Staff Picks keep a player in the aisles. |
| Share | The receipt, with the clerk's line on it. |

If a feature proposal for this game doesn't name one of these, cut it.

---

## 10. Open questions

1. **The clerk's name and look.** Fixed forever once chosen (decision 3), so
   worth a sketch session. Gender, age, and whether they are a film-school
   dropout or a lifer at the store all change the voice.
2. **Route name.** `/video-store` is the placeholder.
3. **Region support.** US first. Other regions work from the same data but the
   supported-services list and handoff URLs need per-region entries.
4. **Three boxes per bay vs. one.** One box per cell is more legible and makes
   a bigger store; three is more like a real shelf. Decide with a render test.

---

## 11. Phases

**Phase 1, the store.** Daily catalog job; directory; raycaster with poster
walls, pickup, flip, rent handoff, hold; service picker; rating filter; the
clerk with Idle, Comment, Chat and Backed off, session memory only, canned
library; pause card; attribution.

**Phase 2, the regular.** Receipt share and share-link entry; membership card
sign-up, taste card, synced holds and rentals, greeting by name; Staff Picks;
punch card; end-of-session card.

**Phase 3, dressing.** CRT playing muted trailers (TMDB supplies YouTube keys)
as a sprite; seasonal aisles; a returns bin of what members rented; a TV
section if movies-only turns out to be the thing people ask about most.

---

## 12. Risks

- **Catalog data goes stale or wrong.** Provider data lags by days and some
  titles are mis-stickered. The daily job and the "search on the service"
  handoff absorb most of it; the box back says "last checked today."
- **TMDB terms.** Non-commercial use with attribution is fine today. A paid
  tier or ads on the store would need a review.
- **Mobile performance.** A 320×200 raycaster is cheap; a 300-poster atlas is
  not. Progressive atlas loading and w185 posters are the plan; measure on a
  mid-range phone before adding anything to the walls.
- **Model cost.** The per-title comment cache and the session budget cap it.
  Chat is the only uncapped call and it is player-initiated.
- **The clerk is annoying.** The whole game rides on the backed-off rule and
  the 60-second cooldown. Playtest those two numbers before anything else.
