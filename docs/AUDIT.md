# Audit log

Numbered findings, pass by pass. Format: **Rule / Target / Fix / Why it
mattered**. The verified-clean list at the end exists so later passes do not
re-litigate settled ground.

---

## Cycle 1

### Pass 1 — Dead-data scan (mechanical)

**A-1 · The clearer for the once-per-X flags was not on the path.**
*Rule:* one roll per Area, cleared only by a new room (R11/R12, ruling A2).
*Target:* `src/wizard.js` → `newRoomForm.create`.
*Fix:* room creation now goes through `lifecycle.newRoom`, which throws if a new
room ever arrives carrying spent search flags. The UI had been calling
`store.createRoom` directly.
*Why it mattered:* the spec names `lifecycle.newRoom` as the one clearer in the
system. Nothing called it. The behaviour happened to be right because a fresh
record has no flags — so the guarantee was a coincidence, and the first
refactor that changed room creation would have quietly ended it. This is D-17
caught before it could happen.

**A-2 · A whole extracted table had no control.**
*Rule:* the Sock Drawer meaning table, rolled in pairs for one thing inside
something you have found (R18, ruling A10).
*Target:* `src/roller.js` → `rollDetail`; `src/sheet.js` → `detailBlock`.
*Fix:* a detail-roll control on every Area card and on the General Area, with
one `room.details` record shape and one renderer for both, carried into the
read-aloud export.
*Why it mattered:* 100 rows extracted, unit-tested and unreachable — §0 exactly.

**A-3 · The house-aid roll had no control, so the house-aid badge had no
surface.**
*Rule:* house aids identify themselves wherever they are rolled (R30).
*Target:* `src/wizard.js` → `newRoomForm`.
*Fix:* "Roll a room type" next to the field, with the badge on the result.
*Why it mattered:* the labelling rule is the whole basis on which invented
content is allowed in the app at all. It was enforced nowhere because nothing
rolled.

**A-4 · Two counters for one procedure.**
*Rule:* keywords remaining in the walk.
*Target:* `src/derived.js` → `keywordsRemaining` (deleted); `wizard.stepsLeft`
is now the only one.
*Fix:* deleted the duplicate and left a comment saying why the count lives in
the wizard.
*Why it mattered:* D-5. Two paths deriving one count disagree eventually, and
this one drove which control the wizard offered.

**A-5 · Derived values computed and never surfaced.**
*Rule:* total explorable = Areas + the General Area (R6).
*Target:* `src/derived.js` → `totalExplorable`, `searchedTotal`;
`src/sheet.js` → header and General Area block.
*Fix:* both now appear in the persistent header and in the sentence that
explains what the General Area adds.
*Why it mattered:* D-24 — a number that defines the shape of a room, computed
and shown to nobody.

**A-6 · Dead helpers.** `core.$$`, `rules.ruleEntry`, `wizard.isLastKeyword`,
and four unused named imports, all deleted. `lifecycle.nextRoom` was wired into
the "next room" flow rather than deleted, and now carries the previous room's
keyword budget forward.

### Pass 2 — Rules read-through (`docs/rules/*.md` against the engine)

**A-7 · A permission the book grants had no control.**
*Rule:* a simple multi-room space may be treated as one room
(`docs/room-crafter-rules.md` §1, R25).
*Target:* `src/wizard.js` → `newRoomForm`; `src/sheet.js` → room heading.
*Fix:* a "does this room cover several spaces?" field, collected at creation and
shown on the sheet.
*Why it mattered:* D-22. The schema had carried `multiRoomNote` since the spec
was written and nothing ever wrote to it — a permission silently removed from
the game.

**A-8 · The one rule players get wrong was not linked where it applies.**
*Rule:* expectations follow face value, not what the character wants (R15).
*Target:* `src/sheet.js` → `findBlock`.
*Fix:* every Expected / Enhanced / Minimized result now carries the note and a
link into the rules-library entry.
*Why it mattered:* §6.6 layer 2 — every automated surface links to its entry —
and this is the rule the article spends a whole box explaining.

**A-9 · "Searching is optional" had no control.**
*Rule:* no obligation to search all, or any, of a room (R23).
*Target:* `src/sheet.js` → `roomActionsBlock`.
*Fix:* "Done with this room" is always available, not only once everything has
been rolled.
*Why it mattered:* the only way out of an unsearched room was the back link,
which reads as abandoning it rather than finishing it.

**A-10 · Imperative copy with no enforcer.**
*Rule:* ask the encounter question after describing the room (R9, ruling A9).
*Target:* `src/sheet.js` → `encounterBlock`.
*Fix:* a nudge appears while the room has no description, and the block keeps
its `not automated` badge.
*Why it mattered:* §10.13 — copy that states a mechanic owes either an enforcer
or an explicit guidance mark. This is deliberately guidance: locking a player
out of a question they forgot to ask in order is worse than the disorder.

### Pass 4 — Interaction audit

**A-11 · The log's filter chips were plain buttons, not a radiogroup.**
*Target:* `src/screens.js` → `log`.
*Fix:* `role="radiogroup"` / `aria-checked`, matching every other choice row in
the app.
*Why it mattered:* clicking the chip that is already on is correctly a no-op;
the markup was what made that indistinguishable from a dead control.

### Pass 5 — Measured layout

**A-12 · The room sheet runs to ~5 viewports under load.**
*Target:* `src/sheet.js` → `jumpRow`.
*Fix:* an in-page jump row (buttons, not anchors — the app routes on the hash).
*Why it mattered:* §6.5. At session-three density the General Area sits four
screens below the Areas.

### Harness faults found and fixed (a harness that lies is worse than no harness)

- **H-1** The under-tab-bar check measured at the current scroll position, so
  content passing under a *fixed* bar mid-scroll read as buried. It now measures
  at maximum scroll.
- **H-2** The tap-target floor was applied to inline links inside sentences,
  which WCAG 2.2 SC 2.5.8 explicitly exempts, and to the visually-hidden search
  label. Both are now excluded, and inline prose links are *reported* by the
  probe so the exemption stays visible.
- **H-3** The 16px input floor was applied to checkboxes, which do not trigger
  zoom-on-focus and are measured by their wrapping label instead.
- **H-4** The dead-data scan used `\b` word boundaries, which do not bound `$`,
  and treated an export used inside its own module as unreachable. It now
  classifies findings into *reachable from nothing* (the real finding),
  *internal only*, and *reached only by a harness*.
- **H-5** The interaction audit did not count scrolling as a change, so the new
  jump row read as five dead buttons.
- **H-6** The seed fixtures pointed the app's current-room at the last room in
  the file, which is mid-wizard — so every pass on `#/room` had been measuring
  the "still being made" empty state instead of the sheet.
- **H-7** The live-badge assertion expected no badge with a room in context. The
  app was right and the test was wrong: live state is supposed to travel (§6.3.8).

### Guards proven to bite (§10.6)

Each was reintroduced as a defect and watched go red before the fix was restored:

| Guard | Break | Result |
|---|---|---|
| `R11 an Area takes exactly one roll` | `derived.canSearchArea` always true | red |
| `R13` / `R14` Multi-Element substitution | `resolveSubBand` substitution disabled | red, both checks |
| `nothing sits under the tab bar` | body bottom padding removed | red on three seeds |

---

## Verified clean

- **Data values.** Both d100 tables: 100 rows, no duplicates, alphabetical
  continuity across each column half, correct at both ends of the index. Room
  Elements: every value 1–100 resolves to exactly one band, and the band widths
  match the published table (40/10/15/5/10/15/5).
- **No stray `null` / `undefined` / `NaN` / `[object Object]`** text on any route,
  at any seed, at any width.
- **Zero console errors** on every route at every seed, and across the whole
  end-to-end walk.
- **No horizontal overflow** at 320 / 360 / 390px on every route, including the
  stress seed.
- **Every screen's primary action is above the fold**, where it has one.
- **Every screen carries an `explain()` note**, collapsed by default.
- **Every visible control does something**, errors nothing, and is clickable
  (240 controls, clicked in isolation with storage reset between each).
- **Every logged roll** carries its table, roll, result and timestamp; the log is
  capped; one action produces exactly one entry.
- **Export round-trips through import**, including finds; a foreign file is
  refused.
- **Old-shape records** normalize without crashing.

---

## Cycle 2 — the One-Page Mythic source

Run while integrating the second supplied source, so this cycle covers new
ground rather than re-reading the old.

### Pass 1 — Dead-data scan

**A-13 · A rules value hardcoded in a `src/` module.**
*Rule:* 50/50 is the default odds (One-Page Mythic).
*Target:* `src/mythic.js` → `oddsById`; `src/sheet.js` → `oddsAsker`.
*Fix:* both now read `DEFAULT_ODDS` from `data-mythic.js`.
*Why it mattered:* §10.2 — the data layer is the only part a human can proofread
against the page. Two modules had the string `"fifty"` baked in.

**A-14 · Extracted copy and a provenance flag with no reader.**
*Target:* `MYTHIC_EXPLAIN` and `MYTHIC` in `data-mythic.js`.
*Fix:* the explain line now appears under the odds picker; the `MYTHIC` flag
drives a provenance badge on every Mythic row in the roll log, matching the
house-aid badge.
*Why it mattered:* two sources are mixed in one log now. Without the badge a
player cannot tell which book a roll came from — and the badge existed as a
concept with nothing rendering it.

### Pass 2 — Rules read-through (`docs/rules/mythic.md` against the engine)

**A-15 · Fortunate/Unfortunate still said "on your own tables" with Mythic on.**
*Rule:* use the obvious idea, else Discover Meaning (R16).
*Target:* `src/sheet.js` → `findBlock`.
*Fix:* with the toggle on, the card offers "No idea — Discover Meaning" and
rolls it. With the toggle off, the original guidance line returns.
*Why it mattered:* the copy would have been actively wrong — telling you to go
elsewhere for something the app had just gained the ability to do.

**A-16 · Mythic's rules stayed in the library with the toggle off.**
*Target:* `src/screens.js` → `rules`.
*Fix:* the library merges `MYTHIC_RULES` only while the toggle is on.
*Why it mattered:* §10.13 in its mirror image — describing a rule the app is not
applying is the same defect as applying one it does not describe.

### Passes 4–5 — Interaction audit and measured layout

No app findings. The room sheet grows to ~5.7 viewports at stress with the odds
picker present; the jump row added in cycle 1 (A-12) covers it.

### Harness faults

- **H-8** The smoke assertion for the recorded encounter used `\bYes\b`, but the
  die renders flush against the answer ("38Yes"), so the word boundary never
  matched. It now asserts the recorded state itself.
- **H-9** `page.goto` to the same URL and hash did not reliably reload, so the
  toggle-off tests were measuring the toggle-on app. They reload explicitly.
- **H-10** The interaction audit compared `innerHTML.length`. A radiogroup moving
  its selection from one chip to another is a **net-zero length change**, so nine
  live odds controls read as dead. It compares the markup itself now — which is
  the stronger check it should always have been, and the same fault would have
  hidden any swap-shaped change anywhere in the app.

### Guards proven to bite

| Guard | Break | Result |
|---|---|---|
| `T11` / `R31` / `R35` chart coverage | one band narrowed by a single number (`yes: [11,50]` → `[11,49]`) | red, three checks, naming roll 50 |
| `R32` Random Event trigger | `isRandomEvent` narrowed to `roll === 11` | red, naming roll 22 |
| `mythic off` smoke checks | the toggle condition forced true | red, three checks |

### Verified clean in this cycle

- **Every Odds row** covers 1–100 exactly once, starts at 1 and ends at 100.
- **Monotonicity:** Yes-or-better shrinks strictly from Certain to Impossible —
  the cheapest check that the nine rows were not transposed in transcription.
- **Discover Meaning:** 50 bands of two covering 1–100, 50 unique Actions and 50
  unique Descriptions, both columns alphabetical (case-insensitively — `NPC`
  sorts by letter, not by ASCII).
- **Random Events:** 400 sampled asks in the browser, zero mismatches between a
  double and an event; the event never costs a second question.
- **Both toggle states** render, neither claims the other's copy, and the rules
  library follows the toggle.

---

## Cycle 3 — the review walk

Run as a flow walk with screenshots at 390px, dark, and 900px, then a code
re-read — a different method from cycles 1 and 2, as the template says to do
when a pass runs dry. It found more than either.

### Pass 7 — Flow walk (run first this time)

**A-17 · The primary action skipped the article's order.**
*Rule:* describe → ask → search (ruling A9, R9).
*Target:* `src/sheet.js` → `primaryAction`; `src/derived.js` → `nextStep`.
*Fix:* the pinned primary now walks the procedure — "Ask: is there an
encounter?" until answered or skipped, then each Area, then the General Area,
then finish. Skipping is a link under the primary and is recorded on the room,
so the export can say "not asked" rather than nothing.
*Why it mattered:* §6.3.3 — the app should read like the game's own sequence of
play, and it opened on step three.

**A-18 · Two more schema fields with no control.**
*Target:* `context.genreNote`, `crawl.note`.
*Fix:* removed, with a migration that drops `genreNote` from old records.
*Why it mattered:* same class as A-7. Written empty, read by nothing.

**A-19 · The fairness record was amputated by the log cap.**
*Rule:* a distribution view across the campaign (template §5.1, §14.1.10).
*Target:* `src/store.js` → `logRoll`, `distribution`.
*Fix:* an uncapped per-face counter, written at the same moment as the log
entry, exported, imported, undone and cleared with it. The log still pages and
forgets; the counts do not.
*Why it mattered:* 200 rolls is thirteen rooms with Mythic on. The view that
exists to settle an argument about the dice was quietly forgetting the evidence.

**A-20 · Areas could not be renamed or reordered.**
*Rule:* place Areas where they seem most fitting (R26) — a permission I had
rationalised in the ledger as "order preserved".
*Target:* `src/lifecycle.js` → `renameArea`, `moveArea`; `src/sheet.js` → `areaCard`.
*Fix:* rename and up/down controls on every card. What searching found is never
editable.
*Why it mattered:* D-22, in my own ledger, dressed up as a structural note.

**A-21 · No general Ask The GM.**
*Target:* `src/sheet.js` → `askBlock`; `src/lifecycle.js` → `recordQuestion`.
*Fix:* a fold on the sheet for any yes/no question about the room, answered on
the chart, kept with the room, Random Events included, in the read-aloud text.
*Why it mattered:* the article names two questions; play asks twenty. Mythic is
a general oracle and the app was using it as two buttons.

### Pass 5 — Measured layout

**A-22 · The tablet layout was the phone layout, wider.**
*Rule:* P8 — a tablet layout must add density, never stretch (template §16).
*Target:* `styles.css`; `src/sheet.js` → `render`; `src/wizard.js`.
*Fix:* two real columns at ≥760px — the room's own matter left, the Areas
right; the keyword card left, Areas-so-far right. `.two-col` had been dead CSS
nothing used. The smoke harness now asserts the columns sit side by side at
900px and stack at 390px.
*Why it mattered:* I had ticked Phase 5's tablet line on the strength of a
wider frame and a bigger keyword card. That was not the promise.

**A-23 · The once-per-room odds picker outweighed the Areas.**
*Rule:* frequency decides height (§6.3.4).
*Target:* `src/sheet.js` → `oddsAsker`.
*Fix:* one row — Unlikely / 50-50 / Likely — with the full nine behind a fold.
The room sheet dropped from 3.7 to 3.3 viewports at mid-crawl even after the
review's other controls were added.

**A-24 · Area cards carried detail and note folds before the Area was searched.**
*Fix:* both now appear only on a searched Area — they are things you do to
something you have found.

### Pass 4 — Interaction audit

**A-25 · Radiogroups had the role without the keyboard behaviour.**
*Fix:* one `radioGroup` helper in `ui.js` with arrow, Home and End handling,
replacing five hand-rolled copies (budget, theme, text size, log filter, odds).

### Read-through, small

- **A-26** "Done with this room" and "Finish this room" were one action with two
  names. Unified.
- **A-27** The wizard's keyword trail showed the internal enum (`pending`,
  `combined`). Now "on the table", "carried into the next", "became an Area:
  …", "dropped".
- **A-28** The room header during the wizard read "open GENERAL · 0/1
  EXPLORABLE". It now shows keyword progress, which is the number that matters
  while a room is being made.
- **A-29** Export was clipboard-only. Now a file download with the textarea as
  fallback; import opens a file picker; read-aloud text uses the share sheet
  where the browser has one.

### Harness faults

- **H-11** The quick-odds row was built by filtering the chart in chart order,
  so its third chip was *Unlikely*. The smoke walk caught it on the first run
  ("Yes at Unlikely" where Likely was asked). Fixed to build the row in the
  stated order; the assertion that caught it stays.
- **H-12** The new "Skip the question" link was 32px tall. The tap-target check
  caught it; it is 44px.

### Verified clean in this cycle

- Both column layouts: side by side at 900px, stacked at 390px, no overflow.
- Every new control clickable, doing something, erroring nothing (342 controls).
- The primary follows the procedure through all four steps, and follows a
  reorder.
- Face counts equal total rolls at 2× the log cap; survive export, import and
  undo; reset with the log.
- Rename leaves the find untouched; move refuses at both edges; the read-aloud
  text follows the new order.

---

## Cycle 4 — first report from play

**A-30 · Every in-place action scrolled to the top.**
*Reported by the owner:* "When I roll sock drawer or detail, it jumps back to
the top."
*Target:* `src/router.js` → `render`.
*Root cause:* one render path served both navigation and refresh, and ended
with an unconditional scroll to top. Every screen's `rerender` — detail rolls,
notes, renames, reorders, another-word, the odds picker — went through it.
*Fix:* `refresh()` redraws with `keepPlace`: scroll position is restored and
open `<details>` folds are re-opened (keyed by summary text plus occurrence,
which is stable across a redraw of the same screen). Navigation still starts
at the top.
*Why it mattered:* the harnesses never saw it because none of them scrolled
before acting — every check clicked from the top of a freshly loaded page. The
first person to use the app on a phone found it in minutes. The regression
check now scrolls to a fold before rolling, and was watched go red (before 745,
after 0) against the old path.
*Lesson for the harness:* the interaction audit resets state between clicks,
which is right for isolation and blind to exactly this class — anything that
depends on where you were. A "from the middle of the page" variant is owed.

**A-31 · Actions inside the find modal did nothing visible.**
*Reported by the owner:* "Button doesn't work" — "No idea — Discover Meaning" on
a Fortunate result.
*Target:* `src/sheet.js` → `showFind`, `findBlock`, `meaningBlock`.
*Root cause:* the modal's body was built once. Its buttons mutated the find,
saved the room and called `rerender()` — which redrew the sheet *behind* the
modal and left the modal as it was. The data was written; the surface lied.
The Random table picker and "+ Action / + Description" had the same fault.
*Fix:* `findBlock` takes a `redraw`; the sheet passes its own rerender, the
modal passes one that rebuilds the modal body and then the sheet.
*Also:* the Fortunate/Unfortunate card printed "Use the obvious idea if you
have one" twice — once in the blurb, once as a hint. The hint is gone.
*Why the harness missed it:* the interaction audit clicks controls on the
*screen*, never inside a modal it has opened. Two of its three change signals
(screen markup, storage) fired anyway — storage changed, so the click "did
something" — which is exactly the no-op shape the audit exists to catch, one
layer down. The regression check now searches fresh rooms until a result with
an action comes up, uses it, and asserts the modal's own text changed; watched
go red against the old path.
*Lesson for the harness:* the interaction audit needs to descend into any modal
it opens and click there too, comparing the modal's markup.

**A-32 · A reload could serve last deploy's modules.**
*Reported by the owner, indirectly:* a screenshot of the pre-fix build after
the fix had shipped.
*Target:* `service-worker.js`.
*Root cause:* the worker served everything but navigations cache-first with a
background revalidate. So a reload got a fresh `index.html` and *stale*
modules — the fix landed on the reload after that. The template names this
failure outright ("a museum of last month's rules") and says the update path
cannot be verified by looking at the running app. It had not been tested.
*Fix:* network-first for every same-origin request, cache as the offline
fallback. With a connection, one reload is the current code; without one, the
cached shell boots.
*Verification:* `tests/update-path.mjs` (`npm run pwa`) — load, deploy a change,
reload: the new code is served on that reload; the update toast appears;
accepting it leaves only the new cache; the app then boots offline running the
new code. Ten checks. Watched go red against the cache-first worker: three
named failures — the new code not served on reload, not running after
accepting, and the offline boot running the old code.
*Harness faults found writing it:*
- **H-13** `page.waitForFunction` binds to the document it starts in; a page
  that reloads *itself* leaves it waiting on a context that no longer exists,
  reported as a timeout. Replaced with a poll that evaluates afresh each time.
- **H-14** Following the toast's own `location.reload()` under an activating
  worker is not something this Playwright/Chromium pairing does reliably: the
  page's CDP target detaches on the first call that reaches it, reported as
  "Target page, context or browser has been closed". Bisected across seven
  variants in isolated copies — a CDP click versus an in-page click, a Cache
  handle held open in the page versus not, a settle pause versus none — and no
  combination was stable. The app is fine: debug runs render the new code
  0.3s after that click every time. So the step is driven the way a user's
  *next load* actually happens: skip-waiting is sent from the harness, the old
  page is closed, and a fresh page asserts the same three guarantees (only the
  new cache remains, the new code runs, it boots offline). The toast's Reload
  button is asserted present, labelled and enabled; its two-line handler is the
  one thing here that a harness does not click.

**A-33 · The find modal's secondary action did not match its primary.**
*Fix:* "No idea — Discover Meaning" is full-width like "Good" beneath it. With
A-31's duplicate line removed, the card reads: die, Element, one blurb, the way
out, done.

## Cycle 4 — still owed

Three cycles: twelve, four, thirteen — and four more from the first hours of
real use (A-30…A-33). Each of the four was in a place the harnesses did not
look: mid-page, inside a modal, across a deploy. Harness work owed, in the
order the findings arrived:

1. A mid-page variant of the interaction audit (A-30).
2. Descend into any modal the audit opens and click there, comparing the
   modal's own markup (A-31).
3. `npm run pwa` is in `npm run all` now (A-32) — keep it there.

## Cycle 5 — UX and visual pass (2026-10-03)

Six rounds over every route at 320/390/390-dark/900, against the §6.2–§6.7
contract and the traceability ledger. Content untouched; every change is layout,
styling or a reachability fix.

**A-34 · On a phone the General Area sat above the Areas.** Ledger R19 says
"its own card below the Areas"; the two-column DOM stacked the whole left
column (General, Ask, Hidden, Notes, lifecycle) before the Areas. *Fix:* three
columns in article order (room+encounter · Areas+General · folds+lifecycle),
laid out as two on a tablet by grid areas. *Guard:* `phone: encounter, then
Areas, then the General Area, then the folds` — watched go red against the old
order (general 848 < areas 1073).

**A-35 · In-page jumps landed under the sticky headers.** `#sec-areas` scrolled
to y=0 beneath 122px of header. *Fix:* the router measures the frame into
`--head-h`; blocks carry `scroll-margin-top`. Now 126 vs header bottom 114.

**A-36 · Hint/meta text failed AA contrast** (`--ink-3` 3.0–3.8:1) **and control
edges failed 3:1** (`--rule` 1.3–1.5:1). *Fix:* `--ink-3` ≥5.0:1 on every
surface in both themes; new `--line-strong` (≥3.2:1) for control edges, `--line`
kept for decoration.

**A-37 · The spec's danger accent for loss-side Elements was never applied.**
*Fix:* Unfortunate finds draw the die, name and card rule in `--danger`,
Fortunate in `--good`; text still names the Element, so colour is never the only
channel. Mythic answers are deliberately not toned — whether a Yes is good news
depends on the question.

**A-38 · The toast covered the pinned primary.** *Fix:* the router publishes the
action bar's real height as `--bar-live`; the toast sits above it.

**A-39 · No top safe-area inset under `viewport-fit=cover`.** *Fix:* the app
header pads by `env(safe-area-inset-top)`.

**A-40 · The Room tab badge read "0/0" during the keyword walk.** *Fix:* it shows
keywords rolled / budget until the walk is done, matching the room header.

**A-41 · Jump pills rendered in the UA's sans on grey** (no `font: inherit`), and
the ◐ theme glyph fell back to a half-glyph. *Fix:* inherited font; SVG icon.

**A-42 · `theme-color` ignored the in-app theme override.** *Fix:* `applyTheme`
rewrites both meta tags.

**A-43 · The tablet wizard's right column was an empty collapsed fold.** *Fix:*
the keyword trail is an open timeline from 760px up.

**Considered and not done, because §6.2 is LOCKED:** lifting the zoom lock (the
template trades it for the text-size control, which exists); dropping the app
header or its theme toggle; replacing the tab bar with a side rail on tablet.
The room header was compacted instead (two lines with a segmented meter), and
the frame at 320px went from 288px to 270px with the skip link showing, ~235px
without.

## Cycle 6 — drawn elements and linkage (2026-10-03)

Six rounds: a route-by-route link map (every tab, section nav, crumb, rule
link, onward and back route), then the visual pass at 390/390-dark/900.

**A-44 · Settings did not link to the tutorial.** Template §6.6.3: "linked from
the home screen while no character exists and permanently from Settings."
*Fix:* Tutorial and Rules links in the About panel. *Guard:* `link: Settings
links to the tutorial` — watched go red with the link broken.

**A-45 · Screens you go into had no way back up but the tab bar** (§6.3.9).
The wizard had no route to its crawl at all; the room sheet's was at the foot.
*Fix:* breadcrumbs on the crawl (→ Crawls), the wizard and the room (→ crawl).

**A-46 · A rule opened from a surface could not return to it.** *Fix:* a Back
crumb on the rules screen whenever it was reached through a rule link.

**A-47 · The roll log named rooms it could not open.** *Fix:* each room heading
links to that room (sheet or wizard), while the room exists.

**A-48 · A crawl's rooms could only be walked through the crawl list.** *Fix:*
Earlier/Later room pager on the sheet, in crawl order (R28).

**A-49 · The wizard's explain note lived in `wizard.js`, not `EXPLAIN`** (§10.2,
single source). `EXPLAIN.wizard` was dead copy with different wording. *Fix:*
the data entry now carries the on-screen wording and the wizard reads it; the
screen text is unchanged.

**A-50 · Result dialogs showed the die and the result, not where it fell.**
§6.4 asks for the working. *Fix:* the table as a strip with the roll marked and
the band named in text (Room Elements for finds; the asked odds row for
answers). The same strip under the odds picker shows the row before you ask.

**Not toned, deliberately:** answer bands are shades of ink, never good/bad
colours — whether a Yes is good news depends on the question.

**A-51 · The several-spaces field read as required** (owner report). R25 is a
permission most rooms never use, but an always-open text box under a question
looks like something to answer. *Fix:* a switch with the same question and
hint, off by default; on reveals the field; off saves no note. Same rule, same
record. *Guard:* `R25:` smoke checks.

**A-52 · A tall sheet scrolled its own title and ✕ away** (same screenshot).
*Fix:* handle, title and ✕ sit in a sticky top band inside the sheet.

## Redundancy and linkage check (2026-10-03)

**A-53 · Duplicated logic.** One rule, several copies — the shape that drifts:
| What | Copies | Now |
|---|---|---|
| Walk finished (all keywords rolled, none pending) | 5 (sheet, wizard, screens ×2, print, router inline) | `derived.isWalkDone` |
| Room link (sheet if walked, else wizard) | 4 | `derived.roomHref` |
| An Area's keyword words | 4 (sheet, wizard, store, print) | `derived.areaWords` |
| A find's tone | 2 (sheet, print) | `graphics.findTone` |
| Breadcrumb | 4 | `ui.crumb` |
| Copy-to-clipboard | 2 | `ui.copyText` |
| New / next room dialog | 2 (screens, sheet) | `wizard.openNewRoom` |
Five functions used only inside their own module were un-exported; the
no-room screen now uses the shared empty state.

**A-54 · The finish summary did not offer the print record**, though finishing
is when a record is wanted. *Fix:* "Print this room" among its onward routes.
*Guard:* `link: the finish summary offers the print record`.

**H-15 · A statistical check that failed 1.8% of the time.** "R18 … doubles
kept" asserted at least one double in 400 Sock Drawer pairs; at 1 in 100 that
misses with probability 0.99⁴⁰⁰ ≈ 1.8%. It failed once during this pass with
`roller.js` unchanged. Now 2,000 pairs (≈2·10⁻⁹). The other sampled checks
were re-read: each asserts an invariant on every sample, or samples enough
that a miss is below 10⁻⁹.

**Linkage map, verified:** Crawls ⇄ crawl ⇄ room/wizard (crumbs both ways,
rows and Back), room ⇄ neighbours (pager), room → print → room, crawl → print
→ crawl, finish → next room / read-aloud / print / crawl, log ⇄ distribution
(section nav), log → room, rules ⇄ tutorial (section nav), surface → rule →
Back, refusal toast → rule, Settings → tutorial / rules, tutorial → crawls /
examples crawl, no-room → crawl. No dead ends found.

**A-55 · Tutorial steps described screens without linking to them.** *Fix:* a
`go` field on each T8 step; the step links to your open crawl or room (Crawls
when none), the Multi-Element rule, or Settings. Step text unchanged. *Guard:*
`link: every tutorial step links to where it is done` — watched go red.

**A-56 · Copy promised a control that did not exist.** Tutorial step 10 and the
Settings explain note both put the read-aloud export in Settings; it lived only
on the room sheet. *Fix:* "Read-aloud text" in Settings → Your data, for the
open room (disabled when none). The copy is unchanged; the app now matches it.

## Cycle 7 — the room as stages (2026-10-10, P14)

Owner report: cluttered, wordy, intimidating for a first-time user. Measured
before: the room sheet showed ~14 blocks, ~40 controls and 9 guidance
paragraphs at once.

**A-57 · One screen did two jobs.** Play and record shared a single long sheet.
*Fix:* stages (Keywords → Describe → Encounter → Search → Done) with Record as
the whole sheet. Every block is still rendered on every stage and hidden off
its own, so there is one record and every id, fold and link survives.

**A-58 · The plan was decoration.** *Fix:* it is the search surface. Guard pair:
tapping an unsearched block rolls once (watched go red with the call removed);
tapping a searched block never rolls (R11, backed by the engine's own refusal).

**A-59 · Loading the examples twice stacked a second copy.** *Fix:* it resets
the Examples crawl; one undo step restores the old one.

**A-60 · Guidance never went away.** *Fix:* how-to text is a coach mark the first
time and an ⓘ after "Got it"; Settings → "Show hints again". Rules the app
cannot enforce (R10, R15, R24) and the guidance-only badges stay visible.

**H-16 · The modal redraw check read only the first 240 characters**, so a
Multi-Element find with two blurbs pushed the Meaning words out of the window.
Now 900.

**Kept, deliberately:** the P13 odds picker (an earlier owner decision); the
§6.2 frame (app header with theme, room header, action bar, tab bar — four tabs
is inside §6.3.1's 4–6); `explain()` on every screen, now an ⓘ in the title row,
still collapsed.

**Cycle 7b (P15).** Keyword deck (the Area named on the card; the strip moves
under the card so the field clears the pinned bar at 390×780 — measured 525 vs
611); the odds dial over all nine rows, superseding P13's three chips and fold
at the owner's choice; fewer boxes. The interaction audit fell from 402 to 270
controls: the nine-plus-three odds chips on every picker are gone, which is the
point.

## Cycle 8 — game and journal (2026-10-12, P16)

Owner report: the app does not feel like a game, and play and journaling are
weakly linked. Diagnosis: the source is an oracle with a journaling procedure —
no character, goal or consequence (Stage A §1) — and the app recorded dice
without ever asking for the story; the only place the story assembled was the
read-aloud export at the end.

**A-61 · Rolls never asked what they meant.** *Fix:* every find and answer
dialog ends with "What is it?"; the sentence is stored on the record beside the
roll (`note`), shown on the sheet as a tap-to-write line, and carried into the
journal, read-aloud and print. The field never takes focus on open, so the
result is what you see first. *Guard:* the line pair — watched go red with the
save removed.

**A-62 · No single story of a crawl.** *Fix:* `#/journal/:crawlId` — rooms as
chapters, every roll a line in the order made; linked from the crawl, the room
menu and Done, and back to the crawl and to each room.

**A-63 · Chapter-plan links under 40px.** Caught by the contract on the new
`#/journal` route; the plan is now decoration and the chapter title is the link.

**House rule, labelled:** explorer, goal and per-room progress. They roll
nothing and gate nothing; every surface that shows them carries the "house
rule" badge (process rule 10).

**H-17 · The harnesses hard-coded a Chromium build path** (`chromium-1194`); the
container moved to `chromium-1243` and every browser harness failed to launch.
*Fix:* `harness-lib.findChromium()` — `PW_CHROMIUM`, else the stable alias,
else the newest installed `chromium-*` build.

## Cycle 9 — the room bar and a quieter frame (2026-11-16, P17)

Measured walk at 390×780 and 900×1100, mid-crawl seed. Rules untouched: no
table, roll, once-per flag or gate changed; the room still opens on the
procedure's stage (R9).

**A-64 · Four stacked bars before the room.** App header, breadcrumb, room
header and stepper put the first play content at y=331 of 780. *Fix:* one
sticky room bar (back · crawl/room · state · ⋯, the stepper under it) replaces
the app header on room and keyword-walk screens. Now y=205. *Guard:* "room
bar: the play area starts above 220px (was 331)" and "the app header is back
off the room".

**A-65 · The pinned primary ignored the stage you were on.** On Search it said
"Ask: is there an encounter?". *Fix:* `sheet.stagePrimary` — the stage's own
action plus a quiet next-stage link; Record keeps the procedure walk
(`primaryAction`). *Guard:* four "stage primary" checks — watched go red (two)
with the bar wired back to `primaryAction`.

**A-66 · Several coach marks open at once.** *Fix:* `router.oneCoach` — the
first visible stays, the rest wait as ⓘ. *Guard:* "coach: never more than one
in full on a screen".

**A-67 · The + menu floated apart from the bar.** Now the bar's first button.

**A-68 · Find card ended on its notes.** The "What is it?" line now closes the
card, after the working.

**A-69 · Roll log repeated a keyword walk as up to six rows.** Consecutive
keyword rolls collapse into one row of dice; the date moves to the room head.

**A-70 · Continue was a list row.** Now a hero card with the room plan, and
the plan carries into the room (view transition, reduced motion respected).

**A-71 · Settings opened on everything.** Your data and Undo/erase fold;
About moves to a foot.

**A-72 · Tablet stepper spent a row.** At ≥760px it is a rail on the left; a
single stage reads in one 680px column, not half of two.

**A-73 · Welcome sat in a card.** Full-bleed.

**Deviation recorded:** the template's LOCKED app header (§6.2) is hidden on
room and keyword-walk screens; theme stays in Settings and on every other
screen. CLAUDE.md §1.0.

**A-74 · Two Asks on the Encounter stage; the bar's ignored the dial.** The
pinned "Ask … (50/50)" always asked at 50/50 whatever the dial said. *Fix:* the
dial carries no button there; the bar's Ask reads the dial and names the odds
live. *Guard:* "one Ask: the bar's Ask reads the dial" — watched go red with
the dial unwired.

## Cycle 10 — the plan is the play surface (2026-11-16, P18)

Walk at 390/390-dark/900, mid-crawl and stress seeds. Rules untouched.

- **A-75** Plan was a small dashed box of numbered blocks, repeated by the cards. *Fix:* `graphics.planHero` on Search — named tiles, the find on each searched tile, the General Area along the bottom wall; unsearched Areas below are rows. *Guards:* "plan hero: every tile is named…", "…a searched tile shows its find", "…the General Area is on the plan".
- **A-76** Find sheet said "What is it?" twice; band numbers ~8px. One label; strip 30px, numbers 10px.
- **A-77** Done summary was a bullet list. Tiles, the summary's own words split at the count or the colon. *Guard:* "done: the summary reads as tiles".
- **A-78** A room-type row with an ⓘ took a row on every stage. Type in the bar's kicker, ⓘ at the foot. *Guards:* "room bar: carries the room type", "room: the ⓘ is still on the screen".
- **A-79** Describe stage was mostly empty. The description as a page with a drop cap; the quill edits.
- **A-80** Empty dashed "What is it?" boxes filled the journal and the sheet. A quiet "+ What is it?".
- **A-81** The crawl showed its rooms twice. The map is the index (type, Areas searched and state on each tile); Journal and Print as chips beside the name. *Guards:* "crawl: Journal and Print sit beside the name", "crawl: the map carries each room's state".
- **A-82** Room-bar kicker was ~9px small caps. 0.8em plain.
- **A-83** Log, Distribution, Rules and Tutorial put their section switch above the heading. Heading first. *Guard:* "log: the heading comes before…".
- **A-84** A coach mark sat between the controls it explains. The one left on a screen moves under its section's heading as a slim strip.
- **A-85** A sheet stayed on screen after navigating away. Closes on leaving its screen; a stage step inside the same room is not leaving (a roll's result sheet survives the stage move that follows it). *Guard:* "sheet: leaving the screen closes it" — watched go red with the close removed.

**H-18** "link: Done leads to the journal" read `#sec-done` straight after a hash change from the crawl, where the room renders inside a view transition (asynchronously). It now polls (D-15).

**A-86 · The keyword walk listed its Areas as text; the room only took shape after the walk.** *Fix:* "Areas so far" is the plan, drawn static (`planHero` without `onPick`): named tiles captioned with their keywords, the keyword on the table as a dashed ghost tile. No controls in the drawing. *Guards:* "walk plan: …" ×4 — the ghost check watched go red with the ghost removed.

**Round G (2026-11-16).** A-87 the walk's plan sat under the fold behind two pinned buttons — compact card, one pinned action, carry/drop on the card (*guards:* "compact walk: …" ×3, the card check watched go red). A-88 walk facts as one long sentence — chips. A-89 Done drew the small unnamed plan — `planHero`. A-90 Log filter overflowed without a cue — edge fade. A-91 home rows lost their thumbnail when the newest room was still being made — latest room with a plan. A-92 Settings one long scroll — sticky jump row, folded panels open on arrival (*guard:* "settings: the jump row opens a folded panel"). A-93 Distribution stacked on a tablet — side by side.

## Playtest mode (2026-11-17, P19)

**A-94 · Reports from play arrived as memory, not data.** The table rehearsal owed since the Milestone had no instrument. *Fix:* a hidden playtest mode (seven taps on About's version line, passcode) that walks `docs/PLAYTEST.md`, records only what its consent switches allow, captures the app's screen in-app or takes attached phone screenshots, and builds one .zip. *Guards:* twenty-one smoke checks (lock, consent, capture, attach, report contents, left-out when switched off, end deletes) and five unit checks (script sync, crc32, zip round-trip, consent). Found while building it: the open panel covered the page, so it is capped at 42% of the screen height and folds to a pill.

**Verified clean:** off, the mode adds no listeners and no DOM (`playtest: off, nothing listens and nothing is drawn`); the passcode is never stored (`playtest: the passcode itself is never stored`); typed text never enters the trail.

**A-95 · The bar's encounter Ask split apart.** "Ask: is there an encounter? (", the odds, ")" were three flex items inside `.btn` and wrapped as separate pieces. Introduced by A-74; seen in the playtest panel screenshot. *Fix:* one inline span. *Guard:* "one Ask: the label reads as one line of text" — its first version counted elements, passed on the broken markup, and was corrected to count nodes; now watched go red.

**A-96 · No icon on the home screen.** The manifest and the touch icon pointed only at `icon.svg`; iOS never uses an SVG touch icon and Android's installer wants 192/512 PNGs, so the installed app could show a blank or a letter. *Fix:* `icons/` generated from the same mark (`tools/gen-icons.mjs`), listed in the manifest (any + maskable), the `<head>` and the worker's shell. *Guards:* two unit checks, watched go red on the old files.

## Play bots (2026-12-15, P20)

play-bots 1.7.0 ported to this app (`bots/adapters/room-crafter/`). The app carries `data-bot` attributes for the bots to read; they change nothing visible. Every finding below came from a bot run and was fixed with the owner's approval. No table changed, and no rule changed except A17, which is a ruling.

- **A17 · Dropping the last keyword could leave too few Areas.** The bots found 6 keywords → 2 Areas and 3 → 1. The article's ranges are 3–6 and 2–3. *Ruling A17 (owner: "Drop only the last"):* the final keyword may be dropped only if the Areas left still meet the budget's minimum. The refusal says how many Areas would be left. *Guards:* unit "A17 every carry/make/drop path ends in the book's Area range…" (budgets 6 and 3, exhaustive); rules cases `drop-keeps-carried`, `three-no-drop-below`, `three-drop-allowed`.
- **A-97 · Storage grew ~144 KB a session.** The undo stack held 20 full snapshots. *Fix:* the stack is also capped by size (`UNDO_BYTES`, 1 MB, newest kept). A quota error trims undo, never data. *Guards:* unit "A-97 undo copies stay under the byte cap…" and "A-97 a save at the storage limit drops old undo steps and still saves the data".
- **A-98 · Plans drawn for show were focusable buttons that did nothing.** `roomPlan` without `onPick` is now `role="img"` with no tab stops. *Guard:* smoke "plans drawn for show are pictures, not dead buttons (A-98)".
- **UI pokes.** Stage labels were 9px; now 11px. Long words overflowed the progress, detail and find chips; they now wrap.
- **A-99 · A toast sat over a sheet's rows.** "Example rooms loaded…" covered "Ask the GM" in the + menu. *Fix:* opening a sheet clears a toast that has no button; an Undo toast keeps its time. *Guard:* smoke "a sheet clears a plain toast and keeps an Undo toast (A-99)".
- **A-100 · The room bar sat outside every landmark** (axe `region`). `#room-header-host` is now `role="region" aria-label="Room"`. *Guard:* smoke "the room bar is a named landmark (A-100)".
- **A-101 · On a 320px phone a toast covered the crawl map's tiles**, so a tap on a room did nothing. *Fix:* toasts let taps through; only their Undo button takes them. *Guard:* smoke "a toast lets taps through… (A-101)".
- **A-102 · A double tap closed the sheet it had just opened.** *Fix:* a tap within 350 ms of opening, at the same spot as the opening tap, with nothing typed since, is ignored. Keyboard input is never ignored. *Guard:* smoke "a double tap does not close the sheet it opened (A-102)", watched go red.

**Left as decided, not fixed:** a double tap on "Make this an Area" also rolls the next keyword, because the pinned primary becomes Roll (P13: the roll is the roll). Zoom is locked (axe `meta-viewport`, §6.2 LOCKED); the text-size control is the remedy. Accepted in `ux.accept`, each with its reason: the rules library and tutorial are lists; the ⋯ and + menus and the journal have peer rows; the Mythic name in the rules library is the source's own; the skip link moves focus only.

**Owed:** page numbers for the 20 rules that cite only article sections. The One-Page Mythic sheet is needed to close the two rule gaps, `mythic-chart` and `mythic-meaning`.

## Beginner test (2026-12-25, play-bots 1.8.0 understanding, P21)

Four first-time players (two readers of all 38 screens, two who played a whole game across a "next day"), marked by `understand mark` and the comprehension-marker agent: 2 stuck, 17 guessed, 17 rough, 2 clear. Owner: "Fix all". No rule, ruling or table changed; the wording changes below were approved by the owner.

- **A-103 · Ask the GM: Done was the filled button, Ask the pale one** — a reader pressed Done and never asked. *Fix:* modal actions take `quiet`; fold sheets' Done is quiet, the asker's Ask is `btn-primary`; one line spells out GM. *Guard:* smoke "Ask the GM — Ask is filled, Done is not", watched go red.
- **A-104 · Random find: Good was ready before any words were rolled; "Descriptor s" broke** — R17's pair could be skipped by accident. *Fix:* "Roll two words first. Any table will do"; Save stays quiet until `find.meaning` exists; the tables stack one per line, names never broken. *Guards:* smoke "on Random, Save is quiet…", "the Meaning table names are never cut", watched go red.
- **A-105 · Area counts disagreed** (heading 0/3, stepper 0/4, tab 0/3; Done "2 of 2 searched" beside "Areas are still unsearched"). *Fix:* heading and tab show `searchedTotal/totalExplorable` (R6) with "(N Areas + the General Area)"; the walk's done card and Done name the General Area. *Guard:* smoke "the Areas heading counts what the stepper counts", watched go red.
- **A-106 · "Described, not searched" before anything was described.** *Fix:* `STATE_LABEL.described` reads "Not searched yet" (A14's state, worded for a beginner); the crawl summary says "not yet fully searched". *Guard:* unit "B-4 …", watched go red.
- **A-107 · An encounter Yes didn't say what to do.** *Fix:* a line under the question: the dice say yes or no; you decide who or what.
- **A-108 · "Discover Meaning" named on a No with no button; "double-digit" misread.** *Fix:* "No idea — Discover Meaning" on a No answer (two Discover Meaning rolls, kept as a room detail); the Ask hint says "a double (11, 22, 33 … 99)".
- **A-109 · The keyword box looked filled in; the last keyword still said "carry it forward".** *Fix:* placeholder "e.g. …"; the prompt offers carry, drop or neither as the walk allows; the empty-name refusal says the grey words are an example.
- **A-110 · No sense of an ending.** *Fix:* Done says "You can stop here — the room is saved"; the goal buttons ask "Did this room bring … closer to the goal?".
- **A-111 · "Good" read as a judgement; "What is it?" after a yes/no.** *Fix:* result sheets save with **Save**; answers ask "What does it mean?"; a Random Event says to decide what its words mean here.
- **A-112 · No "Continue" on the home card; the map pushed Next room while a room was unfinished.** *Fix:* eyebrow "Continue · crawl"; the crawl's pinned button is "Continue: room" while its last room's walk is unfinished.
- **A-113 · Unexplained words.** *Fix:* one line each for crawl (tutorial step 1), keywords and Areas (new-room form), GM (Ask sheet), the house-aid list and "the article"; "Tuesday" replaced by a place.

Harness: smoke's "press the dialog's primary" became "press its first action" (a quiet first action is now legal).

### Beginner retry, round 2 (2026-12-25, owner: "Fix all")

The retry readers (0 stuck) and the UX bots found these; all fixed, no rule changed.

- **A-114 · Behind a find sheet the room jumped to Describe.** Searching before the encounter is asked is a permission (R23), but `toNatural` sent the room to the procedure's stage. *Fix:* `afterSearch` stays on Search unless the room is complete. *Guard:* smoke "after a search the room stays on Search", watched go red.
- **A-115 · A finished room offered "Finish this room" (Record, Search) and "Next: Encounter"/"Next: Search".** *Fix:* on a complete room (R20) the primary is "See the summary" (to Done). *Guard:* smoke "a finished room's Record offers its summary", watched go red.
- **A-116 · "Clear" read as erasing everything.** *Fix:* "Clear the answer" (it already confirmed, naming the loss).
- **A-117 · The band strip and the odds bar's numbers were never explained; the journal never said "Journal"; the Play tab's count had no name.** *Fix:* one caption under each strip and under the odds bar; the journal's eyebrow "Journal" and a one-line lede; the tab count carries a label ("N places searched" / "N keywords rolled"). *Guard:* smoke "the journal page says Journal", watched go red.
- **A-118 · The impatient tapper's journal task failed inside the full UX run.** Root cause: a tap aimed at a menu row while the sheet was still sliding up landed on the backdrop and closed it. *Fix:* the backdrop ignores taps for the sheet's first 350 ms (`SHEET_SETTLE_MS`, as A-102). *Guard:* smoke "a tap on the backdrop as the sheet opens leaves it open", watched go red; a later tap still closes it.
