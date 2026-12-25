# Room Crafter — Project Spec (canonical)

Instantiated from `docs/BUILD-TEMPLATE-v3.md` (RPG Player-Character App —
Autonomous Build Instructions v3) per its §9. **This file is canonical. Every
code change updates it in the same change** (template §10.1) — features, data
model, file tables, roadmap checkboxes, ledger ticks, changelog.

Companion documents:
- `docs/room-crafter-rules.md` — the distilled source rules (the audit reads this against the engine, §11.2.2).
- `docs/STAGE-A-CHECKPOINT.md` — Stage A output, signed off. Rulings A1–A15 live there and are binding.
- `docs/BUILD-TEMPLATE-v3.md` — the build template. Everything marked LOCKED there applies here unless this file records an approved deviation.
- `docs/AUDIT.md` — numbered findings, created at Phase 6.
- `docs/PLAYTEST.md` — the full play-through script for the table rehearsal still owed by the Milestone: every control, each step checked against its `Rn`. Update it when a control's label or place changes.

---

## 1. What we are building

| | |
|---|---|
| **Source** | *Mythic Magazine* Vol. 69, "Variations: Single Room Explorations" (The Room Crafter) |
| **Second source** | **One-Page Mythic** (Word Mill Games), behind `Settings.useMythic` — the emulator the article defers its Fate Questions to. Ruling A16: it is *not* GME 2e, and has no Chaos Factor |
| **What it is** | A solo/GM-less room oracle: generate a room from keywords, then resolve what searching it turns up |
| **Audience** | One person at a table, GM-less by construction — there is no second seat (ruling A15) |
| **Platforms** | Phone-first, tablet layout, installable PWA |
| **Core job** | Room **generation wizard** + **room sheet** with per-Area search state + **table roller** + crawl records |
| **Multiplayer** | **None.** Omitted at Stage B — a GM-less room oracle has no party state to sync. JSON and read-aloud export are the hand-off |
| **Backend** | None. `localStorage` only; no Firebase, no keys, no network at runtime |
| **Theme** | Ink on warm paper (light) / lamplit slate (dark), set in Source Serif 4 (bundled, OFL); one accent for keywords, one for danger-side Elements (Unfortunate), one for the fortunate side. Every text pair ≥4.5:1, every control edge ≥3:1. Follows system by default, in-app toggle overrides (browser `theme-color` follows), plus a text-size control |

### 1.0 Approved deviations from template LOCKED scope

The source has no characters, resolution mechanic, combat, damage, inventory,
advancement or bestiary (Stage A §1). Template mandatory scope is re-pointed at
the **Room** as the tracked entity. Signed off at Stage B.

| Template surface | Here |
|---|---|
| Creation wizard | Room generation wizard (the keyword walk) |
| Character sheet | Room sheet |
| Dice engine | Table roller (d100 over three tables) |
| Persistent resource header | Persistent room bar — back · crawl/room · state · ⋯, with the stage stepper (Search N/M explorable, Keywords N/budget while building). **Deviation (P17):** on room and keyword-walk screens the room bar *replaces* the LOCKED app header (§6.2); theme stays in Settings and the header returns on every other screen |
| Roll log + distribution | Kept, mandatory |
| JSON export/import | Kept, mandatory; plus a **read-aloud export** (§14.1.7 — arguably this app's primary output) and a **print record** of a room or a whole crawl (template §16: printing complaints) |
| Lifecycle engine | Room lifecycle (clears the once-per flags) + crawl boundaries, with summary and one-step undo |
| Rules library · per-screen `explain()` · tutorial | Kept, mandatory |
| Inventory & resources | **Omitted** — the system has none |
| Bestiary / NPC compendium | **Omitted** — explicitly out of scope in the source |
| Combat tracker | **Omitted** — no combat rules exist |
| Firebase multiplayer | **Omitted** — Stage B decision |
| GM screen | **Omitted** — ruling A15 |
| Solo mode (conditional toggle) | **Not a toggle — it is the app** |

### 1.1 Product Decisions (Stage B)

| # | Decision | Answer |
|---|---|---|
| P1 | Source scope | ~~Room Crafter article only~~ — **superseded.** One-Page Mythic was supplied after Stage B and unblocks B1–B3 (ruling A16) |
| P13 | Review round (2026-09-12) | **Play order:** the pinned primary walks the procedure — ask (skippable) → search → General → finish · **Odds picker:** one row Unlikely/50-50/Likely, full chart behind a fold · **Tablet:** two real columns · **Areas:** rename + reorder, finds never editable · **Export:** files + share sheet, clipboard fallback · **Mis-taps:** no protection — the roll is the roll · **Free questions:** an Ask-the-GM fold on the room sheet |
| P14 | Redesign (2026-10-10) | **Owner: "complete everything, follow your recommendation."** The room is played as stages (Keywords → Describe → Encounter → Search → Done, plus Record); the plan is the search surface; 4 tabs (Play · Log · Learn · Settings); ⋯ menu for room actions; + menu for Ask the GM / Hidden things / Notes; guidance as coach marks that fold to ⓘ; home leads with Continue; first-run welcome; tutorial links spotlight their control. The P13 odds picker (three odds + full chart behind a fold) is kept — an earlier owner decision |
| P15 | Redesign, part 2 (2026-10-10) | **Owner chose all three:** the keyword walk as a deck (one card on top, the keywords to come stacked behind, the Area named on the card); **the odds dial** — one slider over all nine rows of the chart, low to high, resting at 50/50 — **supersedes P13's odds picker**; fewer boxes (borders and shadows dropped in favour of space and type) |
| P16 | Game and journal (2026-10-12) | Owner: "doesn't run like a computer game… the game and journalling link is not intuitive." Chose all four: **story journal** — every result asks "What is it?" and keeps the sentence beside the roll; one **journal per crawl** (rooms as chapters, rolls as lines in order); the **crawl is a map** (rooms on a winding path, the open one lit, a tile for the next); **explorer + goal** as a labelled *house rule* (Done asks Closer / No change / Further; no numbers, no roll); **motion + haptics** (page turns, card draw, buzz on rolls and stamps), no sound (P11 stands) |
| P17 | Room bar + quieter frame (2026-11-16) | **Owner approved all recommendations.** One sticky room bar replaces the app header on room/keyword-walk screens (§1.0 deviation); **the pinned primary follows the stage** — the stage's own action plus a quiet next-stage link (supersedes P13's play-order line; the room still *opens* on the procedure's stage, R9; Record keeps the procedure walk); one coach mark at a time; + in the action bar; find card ends on "What is it?"; keyword rolls collapse in the log; Continue as a hero with the plan carried into the room; Settings folds data and erase; tablet stepper as a left rail; full-bleed welcome · **One Ask** (owner, follow-up): on the encounter question the dial sets the odds and the bar's Ask reads them — the dial carries no button of its own there; hidden and free questions keep theirs |
| P18 | The plan is the play surface (2026-11-16) | **Owner: "Plan hero" and "All of it".** On Search the plan is drawn large (`graphics.planHero`): every tile named, a searched tile shows its find, the General Area along the bottom wall; unsearched Areas under it are rows. Room type in the room bar's kicker; the ⓘ at the screen foot. Find sheet: one "What is it?" label, taller band strip. Done summary as tiles (the summary's own words, split). Describe as a page with a drop cap. Unwritten lines as a quiet "+ What is it?". Crawl: the map is the index (the list removed, its facts on each tile), Journal and Print as chips beside the name. Learn and Log: heading before the section switch. One coach mark, as a strip under its section's heading. A sheet closes when you leave its screen (not on a stage step in the same room) · **Walk + plan** (follow-up): the keyword walk draws the room as it goes — each Area made is a tile on `planHero` (static, captioned with its keywords), the keyword on the table a dashed ghost tile; the ⓘ at the foot · **Round G** (owner: "Compact walk", "All of it"): the walk's card holds word + die on one line and the field, one pinned action ("Make this an Area"), carry/drop on the card; walk facts as chips; Done draws the named plan; Log filter fades at its edge; home rows show the latest room that has a plan; Settings sticky jump row (folded panels open on arrival); Distribution chart and face grid side by side on a tablet |
| P19 | Playtest mode (2026-11-17) | **Owner: "Taps + passcode", "Both" screenshots, all four data kinds, "One .zip".** A hidden dev aid, not a rules surface: seven taps on the version line in Settings → About open a passcode prompt (set on first use, salted SHA-256, never the code itself; asked once per browser session). `#/playtest` is the consent screen (five switches, all on, each removable) and the session. While a session is on, a floating panel walks `docs/PLAYTEST.md` (Pass / Issue / Skip, note, 📷 in-app capture, 📎 attach). The report is one .zip — `report.md`, `data.json`, `screenshots/` — shared or downloaded; nothing leaves the device otherwise. Off, it installs no listeners and draws nothing |
| P20 | Play bots (2026-12-15) | **Owner: install arti47/play-bots and port it; "data-bot tags".** play-bots 1.7.0 as a dev dependency, adapter in `bots/adapters/room-crafter/`; the app carries `data-bot` attributes (no visible or behaviour change). Owner rulings from the bot findings: **A17** drop only the last keyword, and only if the Areas left meet the budget's minimum; undo capped by size (A-97); drawn plans as pictures (A-98); chips wrap and stage labels 11px; sheet clears a plain toast (A-99); room bar landmark (A-100); toasts let taps through (A-101); a sheet ignores the second tap of a double tap (A-102). A double tap on the bar's primary still rolls (P13 stands) |
| P21 | Beginner test (2026-12-25) | **Owner: "Fix all".** play-bots 1.8.0's understanding bots (four first-time players, `bots/adapters/room-crafter/understand.js`: 38 screens with what is true on each) found A-103…A-113. Owner approved every fix, wording included: result sheets save with **Save**; answers ask "What does it mean?"; the badge for an unsearched room reads "Not searched yet" (A14 unchanged); one explorable count everywhere (R6); short explanations of crawl, Area, GM. No rule, ruling or table changed |
| P12 | Mythic scope | **All of it, behind a toggle** (`Settings.useMythic`, default on): Ask The GM, Discover Meaning, and Random Events. Off, the three surfaces revert to prompt-and-record and Mythic's rules leave the library |
| P2 | Scope re-point + rulings | **Approved as written** — §1.0 above, rulings A1–A15 binding (A16, A17 added later) |
| P3 | Repository | **Private** (owner to set). Verbatim tables stay committed; README carries the personal-use licensing note |
| P4 | Usage mode | Single-device, local-only. No sync phase |
| P5 | User's seat | N/A — GM-less tool, no role split |
| P6 | Dice input | **Digital only.** The app is the dice; no manual-entry field anywhere |
| P7 | Expansion commitment | None supplied |
| P8 | Table device | **Phone + tablet.** Phone is the baseline and the tested floor (320/360/390px); the tablet layout must *add* density (two columns, keyword walk beside the room sheet), never stretch |
| P9 | Crawl scope | **Many crawls.** `crawls/{id}/rooms/{id}`; a finished crawl stays as a browsable record |
| P10 | Theme default | Follow system |
| P11 | Backlog (§14) taken | Campaign list (as P9) · general undo · human-readable export · repeat-roll · roll distribution · text-size control. Not taken: character switcher, named combatants, wake lock, hand-off privacy, portraits, sound |

---

## 2. System Profile (completed)

Full slot-by-slot profile: `docs/STAGE-A-CHECKPOINT.md` §1. Summary of what
exists:

- **Resolution:** d100 table lookup only. No success criteria, modifiers, crits or push economy.
- **Entity:** the Room. Its fields are author Context (label, room type, genre note), not rules-defined stats.
- **Derived:** Area count (3–6 at six keywords, 2–3 at three) · total explorable Areas = Areas + 1 General Area · the room-complete predicate.
- **Lifecycle:** enter → generate Areas → describe → encounter check → search Areas (one roll each) → General Area (one roll) → complete. The clearer for both once-per flags is **new room**.
- **Absent:** attributes, skills, conditions, health, rest, advancement, inventory, combat, powers, bestiary, meta-currencies, safety tools.

### 2.1 Rule-shape census (§3.0)

Permission **11** · Lookup 4 · Compulsion 3 · Threshold 3 · Substitution 3 ·
Cascade 2 · Once-per-X 2 · Gate 1 · Exception 1.
Modifier · Cost · Future cost · Escalation · Conversion · Blocker · Opposed: **0**.

**What this means for the build.** A Permission-and-Lookup system with zero
arithmetic. Per template §15, this is the family where the app risks being a
notepad — the quality bar is **prompting and record-keeping**, not maths. Every
one of the eleven Permissions needs its own control (D-22); that is the build.
All §0 exposure sits on the two Cascades and two Once-per-X flags, so **D-16
(cascade shipped as a single shot)** and **D-17 (flag never cleared)** are the
two defects most likely to ship here. Watch them by name.

### 2.2 Blocked data

| # | Was missing | Blocked | Status |
|---|---|---|---|
| B1 | A Fate Question resolver | "Is there an encounter?", "Is something hidden found?" | **Unblocked** by One-Page Mythic's Ask The Game Master chart (T11) |
| B2 | A Meaning table | The **Random** element (81–95) and every Discover Meaning path | **Unblocked** by One-Page Mythic's Discover Meaning (T12) |
| B3 | Random Events | Solo pacing | **Unblocked** — the one-pager's double-digit trigger (T13) |
| B4 | Location Crafter Area Elements, Progress Points | Region-scale interop | Still absent; not needed |

**Still absent, deliberately:** GME 2e's larger Actions/Descriptions tables and
its themed Elements tables (this build has 50 Actions + 50 Descriptions), and
the **Chaos Factor** — the one-pager does not have one, and ruling A16 accepts
that rather than importing it from another edition.

**With `useMythic` off**, B1–B3 revert to prompt-and-record surfaces marked
`guidance only`. Both states are built, and the smoke harness asserts neither
claims the other's copy.

---

## 3. File structure

| File | Purpose | Status |
|---|---|---|
| `index.html` | Shell: header, persistent room header, bottom nav, screen mount, module entry, the inline SVG icon sprite (tabs, headings, Element glyphs, brand mark, fleuron) | ☑ |
| `styles.css` | Theme (light + dark) + component styles + tablet layout | ☑ |
| `data.js` | Room Descriptors · Sock Drawer · Room Elements · encounter bands · budgets · rules-library entries | ☑ |
| `data-house-roomtypes.js` | Room-type starter list, `HOUSE_AID = true`; `GOAL_PROGRESS` (house rule, P16) | ☑ |
| `data-mythic.js` | One-Page Mythic: Ask The GM chart, Discover Meaning, Random Event triggers, its own rules-library entries | ☑ |
| `data-playtest.js` | The play-through steps, **generated** from `docs/PLAYTEST.md` by `tools/gen-playtest.mjs` (`npm test` fails if they drift). Dev aid, not rules content | ☑ |
| `tools/gen-playtest.mjs` | Regenerates `data-playtest.js`; `--check` verifies sync | ☑ |
| `tools/gen-icons.mjs` | Rasterises `icon.svg` into `icons/*.png` with the installed Chromium; rerun after any change to the mark | ☑ |
| `fonts/source-serif-4.woff2`, `fonts/OFL.txt` | The one typeface, bundled so it works offline; in the SW app shell | ☑ |
| `manifest.json`, `service-worker.js`, `icon.svg` (doorway mark, matches the header), `icons/` (PNG home-screen icons — 192, 512, maskable 512, 180 apple-touch — generated from `icon.svg` by `tools/gen-icons.mjs`, A-96) | PWA. The worker is **network-first for everything**, cache as the offline fallback (A-32); `CACHE_VERSION` bumped on any shipped-file change raises the update toast | ☑ |
| `tests/` + `package.json` | Harnesses A–D, fixtures, probes; dev-only, gitignored `node_modules`, not in the SW app shell | ☑ |
| `bots/` | play-bots 1.8.0 (P20, P21): `adapters/room-crafter/` (`index.js` modes/play/invariants/mutants, `referee.js` rules read from `docs/room-crafter-rules.md`, `flows.js` the moves, `rulebook.js` set-dice cases, `ui.js` screens, `ux.js` tasks/terms/accept, `understand.js` 38 screens with their truths for the beginner readers and players), `package.json` (CommonJS), `saves/`, `history/`, `approved/ui/` committed; `reports/` ignored. Dev-only, not in the SW shell. The app's `data-bot` attributes are what the bots read — renaming one breaks the bots, not the app | ☑ |
| `README.md` | Setup + personal-use licensing note | ☑ |
| `docs/rules/` | Per-subsystem distilled reference the audit reads against the engine | ☑ |
| `docs/AUDIT.md` | Numbered findings + verified-clean list | ☑ |

**Deliberately absent, with reasons** (so a later pass does not rediscover the
non-decision): `data-monsters.js` / `data-npcs.js` — the source explicitly
excludes encounters and NPCs; `data-pregens.js` — none published, and the
article's worked examples are narrative fiction (ruling A13); `data-solo.js` —
solo is the whole app, not a module; `firebase-config.js` /
`database.rules.json` / `sync.js` — no backend (P4); `combat.js` — no combat
rules; `gm.js` — no second seat (A15); `power-automation.js` — no powers.

### 3.1 `src/` module map

| Module | Responsibility |
|---|---|
| `core.js` | Constants, DOM/util helpers (incl. the null-safe `add`), **crypto d100**, `buzz()` haptics. No imports |
| `ui.js` | `hint()` — coach marks that fold to ⓘ once dismissed; themed modal (bottom sheet, ✕, drag-to-dismiss, `result` variant)/toast/confirm/prompt, collapsible `explain()`, pinned `actionBar()` (returns bar + spacer together), `icon()`, `crumb()` (every way-back link), `copyText()` (every Copy button) |
| `graphics.js` | Drawn elements, all derived from a record or a data table: the room plan, `planHero` (the plan as the Search surface, HTML tiles named with their finds; without `onPick` a static drawing with `sub` captions and a `ghost` tile, for the keyword walk, P18), d100 band strips (the working on result dialogs and the odds gauge), Element glyphs, crawl strip, 10×10 face grid, empty-state drawings, fleuron, `crawlMap` (the crawl as a winding path of room tiles), and `findTone` (the one place a find's colour is decided). No rules |
| `rules.js` | Pure lookups over the data files: keyword by roll, Element band by roll, encounter band |
| `derived.js` | Area count, total explorable Areas, room-complete predicate, search progress, normalization/migration; `isWalkDone` / `roomHref` / `areaWords` — the one definition of each, read by every screen |
| `settings.js` | Theme, text size, house-aid visibility, advanced toggles |
| `store.js` | Crawl + room persistence, roll log (attributed at write time), JSON export/import, read-aloud export, undo stack |
| `wizard.js` | Room generation — the sequential keyword walk with interpret / combine / drop; `areaList` draws the Areas so far as a static plan with a ghost tile for the keyword on the table (P18); `openNewRoom` — the one new/next-room dialog |
| `roller.js` | The d100 engine: keyword rolls, Element resolution, Multi-Element cascade, Sock Drawer pairs, roll-log writes |
| `mythic.js` | The One-Page Mythic engine, behind its toggle: Ask The GM, the Random Event trigger, Discover Meaning and "another word" |
| `sheet.js` | The room bar (`header`: back · title · state · ⋯ over the `stepper`); `stagePrimary` / `askPrimary` — the bar's primary per stage; `summaryTile` (Done's summary lines as tiles). The room as stages (`STAGES`, `naturalStage`, `stepper`): every block rendered on every stage and hidden off its own, so the record is one; persistent room header; Area cards; tap-to-search plan; General Area; ⋯ menu; + menu with the three fold bodies in sheets; Done stage |
| `lifecycle.js` | Room boundaries (the once-per flag clearer), crawl boundaries, encounter check, confirmation summaries + undo |
| `screens.js` | Home (Continue hero)/crawl list, rules library, settings (data and erase folded), roll log (keyword walks collapsed to one row) + distribution view |
| `journal.js` | The crawl journal (`#/journal/:crawlId`, `#/journal` contextual): rooms as chapters, every roll a line in the order made with its die, result and your sentence; tap a line to write it. Nothing here rolls or edits a roll |
| `playtest.js` | Hidden playtest mode (P19): `armVersionTaps` / `openLock` (passcode), consent, the session (step results, tap trail, errors), the floating panel, `captureScreen` (the live DOM as an SVG foreignObject → PNG, the SVG kept where a canvas may not read it; no library, no network), screenshots in IndexedDB, `zip` (store-only, `crc32`), `reportMarkdown` / `buildReport`, share or download. `start()` listens and draws only while a session is on |
| `print.js` | Print records: one room (`#/print/room/:id`) or a whole crawl (`#/print/crawl/:id`, one room per page) — the read-aloud export's facts and wording, laid out for paper with the plan, and an appendix of the room's rolls from the log in the order they were made; no frame, no controls on paper |
| `tutorial.js` | First-session walkthrough (each step links to where it is done) + neutral demo rooms |
| `router.js` | Four tabs; `body.in-room` swaps the app header for the room bar on room/wizard screens; `oneCoach` (one coach mark open per screen, moved under its section's heading as a strip); `placeOf` — a sheet closes on leaving its screen; `#/playtest` (hidden, redirects to Settings while locked); view transition into a room from the crawl screens; `#/room/:id/:stage` and `#/record`; heading + ⓘ title rows; tutorial spotlight; bottom-nav routing + section nav + live-state badges; measures the frame into `--head-h` / `--bar-live`; keeps page and column scroll on refresh |
| `main.js` | Entry point / boot; opens every fold for printing and closes them after |

Adding or moving a `src/` file updates this table **and** the service-worker app
shell, and bumps `CACHE_VERSION`, in the same change.

---

## 4. Data Extraction Ledger

**How to continue (for any AI resuming this project):** work top to bottom
within the current phase. Read the value from `docs/room-crafter-rules.md`,
which is the distilled source of record; where it and the pasted source
disagree, the source wins and the distilled file is corrected. Write the table
into its data file (paraphrased where it is prose, cited by section), **tick the
box in the same change**, and append a changelog row. Estimated counts yield to
real counts — record them. **An unticked box means the data is not extracted;
never build UI against an unticked table.**

`Verified` = confirmed against the source. `Written` = present in the data file.
T1–T10 come from the Room Crafter article; T11–T14 from One-Page Mythic.

| T | Table | Rows | Target file | Consuming module | Verified | Written |
|---|---|---|---|---|---|---|
| T1 | Room Descriptors Meaning | 100 | `data.js` | `roller.rollKeyword` · `wizard.js` | ☑ | ☑ |
| T2 | Sock Drawer Meaning | 100 | `data.js` | `roller.rollMeaningPair` · `roller.rollDetail` | ☑ | ☑ |
| T3 | Room Elements bands | 7 bands / d100 | `data.js` | `roller.rollElement` · `roller.resolveSubBand` | ☑ | ☑ |
| T4 | "Is there an encounter?" answer bands | 4 (real count: the article lists Exceptional Yes, Yes, No, Exceptional No) | `data.js` | `lifecycle.recordEncounter` | ☑ | ☑ |
| T5 | Keyword budgets + derived Area ranges | 2 | `data.js` | `wizard.js` · `derived.areaCount` | ☑ | ☑ |
| T6 | Rules-library entries (paraphrased, cited) | 14 (real count) | `data.js` | `screens.rules` | ☑ | ☑ |
| T7 | `explain()` copy, one per screen | 10 (journal added, P16) | `data.js` | every screen module | ☑ | ☑ |
| T8 | Tutorial steps (each with `go`: where the step is done — a screen, the open crawl/room, or `rule:<id>`) | 10 | `data.js` | `tutorial.js` | ☑ | ☑ |
| T9 | Room-type starter list (**house aid**) | 38 (real count) | `data-house-roomtypes.js` | `wizard.newRoomForm` · `roller.rollRoomType` | n/a | ☑ |
| T10 | Neutral demo rooms (**house content**, A13) | 2 | `data-house-roomtypes.js` | `tutorial.loadDemos` | n/a | ☑ |
| T11 | Ask The Game Master chart | 9 odds × 4 answers | `data-mythic.js` | `mythic.answerFor` · `sheet.oddsAsker` | ☑ | ☑ |
| T12 | Discover Meaning (Action + Description) | 50 bands / d100, 100 words | `data-mythic.js` | `mythic.discoverMeaning` · `mythic.anotherWord` | ☑ | ☑ |
| T13 | Random Event triggers | 9 doubles | `data-mythic.js` | `mythic.isRandomEvent` | ☑ | ☑ |
| T14 | Mythic rules-library entries | 4 | `data-mythic.js` | `screens.rules` (merged while the toggle is on) | ☑ | ☑ |

---

## 5. Rules Traceability Ledger

One row per rule. **Fill the row when you build the rule, not at audit time.**
A row with a gap is the §0 defect visible before it ships: data with no engine is
a number nobody reads; engine with no surface is a function nobody can reach;
surface with no test is a rule that will regress silently. Rules deliberately
not automated carry `guidance only` in the Engine column — that is the explicit
marking template §10.13 requires. At the end of every phase the dead-data scan
must agree with this ledger.

Targets below are **planned**; tick them off as they become real.

| # | Rule | Shape | Data | Engine | Surface | Test |
|---|---|---|---|---|---|---|
| R1 | Roll the keywords one at a time, in order | Compulsion | `ROOM_DESCRIPTORS`, `BUDGETS` | `wizard.rollNext` → `roller.rollKeyword` | Wizard, one keyword per step; the room drawn as the walk goes (P18) | `walk plan: the keyword on the table waits as a tile on the plan` · `R1 keywords arrive one at a time, numbered in order` · `R1 rolling past the budget is refused` |
| R2 | A keyword that inspires becomes an Area alone | Permission | — | `wizard.makeArea` | Name typed on the keyword card, then "Make this an Area" — the one pinned action (P15, P18) | `R2 one keyword can become an Area on its own` · `R2 an Area with no name is refused` |
| R3 | One that does not combines with the next | Permission + Cascade | — | `wizard.carryForward` | "Nothing yet — carry it forward", on the card under the field (P18) | `R3 a carried pair makes one Area and consumes both keywords` |
| R4 | Combinations cap at two (A7) | Threshold | `MAX_COMBINE` | `wizard.canCarry` | Control replaced by a cited note at two | `R4 combining stops at two` · `R4 six keywords never yield fewer than three Areas` |
| R5 | Only the final keyword may be dropped (A8), and only if the Areas left still meet the budget's minimum (A17) | Exception | `BUDGETS` | `wizard.dropRefusal` → `wizard.canDrop` · `wizard.dropLast` | "Drop it and finish", last step only, on the card (P18); refused with the count it would leave | `R5 dropping is refused until the final keyword` · `A17 every carry/make/drop path ends in the book's Area range…` · bots rules cases `drop-keeps-carried`, `three-no-drop-below`, `three-drop-allowed` |
| R6 | The budget caps the Area count | Threshold | `BUDGETS` | `derived.areaCount` · `derived.totalExplorable` | Wizard meta line · persistent room header · Areas heading and Play tab, the same explorable count (A-105) | `R6/R7` · `R6 derived Area counts match the record` · `beginner: the Areas heading counts what the stepper counts` |
| R7 | Three-keyword variant for crawls | Substitution | `BUDGETS` | `wizard.newRoomForm` budget picker | Budget picker, inherited by the next room | `R6/R7 a three-keyword room walks three steps` |
| R8 | Embellishments are not Areas | Permission | — | `sheet.descriptionBlock` | Free-text description, separate from Area cards | structural: no Area record is created from it |
| R9 | The encounter check comes after describing, before searching (A9) | Lookup + Gate | `ENCOUNTER_ANSWERS` | `derived.nextStep` → `sheet.primaryAction` (Record) · `sheet.stagePrimary` / `sheet.askPrimary` (play stages) · `sheet.naturalStage`; `lifecycle.recordEncounter` · `lifecycle.skipEncounter` | Its own Encounter stage, opened by default until asked or skipped; on that stage the pinned primary asks it, with a skip link (P17: the primary follows the stage) | `the primary action walks the article's order` · `stage primary: Encounter asks` · `stage primary: Record still walks the procedure` · `skipping the encounter is a permission` · `R9/R10` |
| R10 | Resolving it needs the Fate Chart | Lookup | — | `guidance only` (B1) | Prompt-and-record, `not automated` badge | same |
| R11 | One Room Elements roll per Area (A2) | Once-per-X | `ROOM_ELEMENTS` | `derived.canSearchArea` → `roller.searchArea` | Tap an unsearched tile on the plan hero (P18), or its row; a searched tile opens its card and never rolls; refusal cites `search` | `R11 an Area takes exactly one roll, and the second is refused` · `plan: tapping a searched Area never rolls again (R11)` · `plan: tapping an unsearched Area searches it` |
| R12 | The flag is cleared only by a new room | Once-per-X | — | `lifecycle.newRoom` (throws if a new room carries spent flags) | — | `R12 a new room clears the search flags — and nothing else does` |
| R13 | Multi-Element expands to exactly two (A3) | Cascade | `ROOM_ELEMENTS` | `roller.expandMultiElement` | Result card shows both | `R13 Multi-Element always expands to exactly two sub-Elements` |
| R14 | A repeat or nested Multi-Element becomes Expected (A4) | Exception | — | `roller.resolveSubBand` | Result card names the substitution | `R14 a repeat or a nested Multi-Element becomes Expected` |
| R15 | Expectations follow face value, not the wish | Compulsion | — | `guidance only` | Note + rules link on every Expected/Enhanced/Minimized result | copy asserted present by the smoke walk |
| R16 | Fortunate/Unfortunate: obvious idea, else Discover Meaning | Permission | — | `guidance only` (B1) | Prompt on the result card | copy asserted present |
| R17 | Random rolls a pair on a chosen Meaning table (A11) | Lookup + Permission | `ROOM_DESCRIPTORS`, `SOCK_DRAWER` | `roller.needsMeaning` → `roller.attachMeaning` | Table picker naming B2's absent tables, under "Roll two words first"; Save stays quiet until the pair is rolled (A-104) | `R17 Random asks for a Meaning pair, and only then stops asking` · `beginner: on Random, Save is quiet until the words are rolled` |
| R18 | Sock Drawer is a meaning table, rolled in pairs (A10) | Lookup | `SOCK_DRAWER` | `roller.rollMeaningPair` · `roller.rollDetail` | Detail roll on every Area and the General Area | `R18 a Meaning pair is two words… doubles kept` · `R18 a detail roll lands on the room, tagged with its Area` |
| R19 | One General Area roll per room (A1, A12) | Once-per-X | `ROOM_ELEMENTS` | `derived.canSearchGeneral` → `roller.searchGeneralArea` | Its own card below the Areas, on phone and tablet (A-34) | `R19 the General Area needs no prerequisite` · `R19/A12` · `phone: encounter, then Areas, then the General Area, then the folds` |
| R20 | Complete = every Area + the General Area | Threshold | — | `derived.isComplete` | Persistent room header | `R20 complete flips on the last roll, not before` |
| R21 | Unsearched Areas leave it described, not searched (A14) | Threshold | — | `derived.searchState` | Header state chip · crawl list | `R21 a skipped Area leaves the room described or part searched` |
| R22 | No Conclusion Element | Gate | — | `lifecycle.roomSummary` · `sheet.doneBlock` | The Done stage: summary, stamp, onward routes, no further roll | `R22/R23` · smoke asserts the summary never says "conclusion" |
| R23 | Search all, some or none | Permission | — | `sheet.finishRoom` → Done stage | Done is a stage you can open at any time from the stepper; the primary offers it once everything is searched | `R22/R23 a room with nothing searched is a legitimate resting state` |
| R24 | Hidden things: your task mechanic, then a Fate Question | Substitution | — | `guidance only` (B1) → `lifecycle.recordHidden` | Prompt-and-record fold, `not automated` badge | `R24 hidden searches are recorded, not automated` |
| R25 | Connected simple rooms may be one room | Permission | `context.multiRoomNote` | `wizard.newRoomForm` | "Does this room cover several spaces?" as a switch, off by default; on reveals the note field (A-51) · shown on the sheet and the print record | `R25 the multi-room note persists on the record` · `R25: the several-spaces field is hidden until the switch is on` · `R25: the note is kept on the record` |
| R26 | Place Areas where they seem fitting, and name them better later | Permission | `area.order`, `area.name` | `lifecycle.moveArea` · `lifecycle.renameArea` | ✎ ▲ ▼ on every Area card behind one "Edit" toggle in the Areas heading (two taps); the find is never editable | `R26 an Area can be renamed` · `R26 Areas can be reordered` · `e2e: Area tools are hidden until Edit is pressed` |
| R27 | A room may be any close space | Permission | `ROOM_TYPES` (house aid) | `wizard.newRoomForm` | Free-text room type; the list only suggests | `R27 a room type the house-aid list has never heard of is accepted` |
| R28 | Chain rooms into a crawl | Permission | — | `lifecycle.nextRoom` | "Next room in this crawl", budget inherited; the crawl is a map of rooms along a path, with a tile for the next (P16), each tile carrying the room's type, Areas searched and state (the map is the index, P18); Earlier/Later room pager; the journal's chapters | `R28 the next room joins the same crawl and inherits the budget` |
| R29 | Cryptographic dice, shown, logged once, never silently re-rolled | — | — | `core.d100` · `store.logRoll` | Every result card (with its band strip: the table, the roll marked, the band named) · roll log · distribution + 10×10 face grid · roll appendix on the print record | `R29 d100 stays in range and reaches both ends` · `R29 one search writes exactly one Element roll` · `print: the appendix lists every logged roll for the room` |
| R30 | House aids identify themselves wherever rolled | — | `HOUSE_AID`, `ROOM_TYPES` | `roller.rollRoomType` · `ui.houseAidBadge` | Badge on the rolled room type, in the log, in Settings and the tutorial | `R30 a house-aid roll is logged as a house aid` |

### One-Page Mythic (R31–R36) — live only while `Settings.useMythic` is on

| # | Rule | Shape | Data | Engine | Surface | Test |
|---|---|---|---|---|---|---|
| R31 | Assign odds, roll d100, read the chart | Lookup | `ODDS`, `DEFAULT_ODDS` | `mythic.answerFor` | `sheet.oddsAsker` — the odds dial (all nine rows, resting at `DEFAULT_ODDS`) with the chosen row drawn under it, and Ask; shared by every question (P15). On the encounter question the pinned bar's Ask reads the dial (`askPrimary`, P17) | `T11 every Odds row covers 1–100 exactly once` · `R31 the chart resolves at every band boundary` · `R31 better odds never make a Yes less likely` · `mythic on: the dial covers all nine odds` (watched go red with a row cut) · `mythic on: the dial rests at 50/50` · `one Ask: the bar's Ask reads the dial` (watched go red with the dial unwired) |
| R32 | A double digit also fires a Random Event | Cascade | `RANDOM_EVENT_ROLLS` | `mythic.isRandomEvent` inside `mythic.ask` | Event printed on the answer card, with its rule linked | `R32 a double fires a Random Event, and nothing else does` · smoke samples 400 asks |
| R33 | Discover Meaning: Action and Description columns | Lookup | `DISCOVER_MEANING`, `MEANING_COLUMNS` | `mythic.discoverMeaning` | Random element picker · Fortunate/Unfortunate card | `T12 Discover Meaning covers 1–100 in fifty bands of two` · `R33` |
| R34 | Keep rolling words until it comes clear | Permission | `MEANING_COLUMNS` | `mythic.anotherWord` | "+ Action" / "+ Description" on any Mythic meaning | `R34 another word appends rather than replacing` |
| R35 | One question is one roll, read once for the answer and once for the event | Compulsion | — | `mythic.ask` | Answer card shows the single die | `R35 Ask The GM records the odds, the roll and the answer` · `R35 asking writes one roll, plus two only when an event fires` |
| R36 | The answer belongs to the room, not the moment | — | — | `lifecycle.recordEncounter` · `lifecycle.recordHidden` · `lifecycle.setLine` | Room sheet · journal (with the sentence you wrote for it) · read-aloud export | `R36 a Mythic answer reaches the encounter record and the read-aloud text` · `R36 a hidden search keeps its Mythic answer through normalization` |
| R38 | Any yes/no question about the room may be asked | Permission | — | `mythic.ask` → `lifecycle.recordQuestion` | + menu → Ask the GM, on every play stage; the fold on Record; kept with the room and in the read-aloud text | `R38 a free question is kept on the room` |
| R39 | The fairness record is never capped | — (template §5.1) | — | `store.logRoll` face counter · `store.distribution` | Distribution view | `the face counts are never capped` · `face counts survive export, import and undo` |
| R37 | The toggle gates every Mythic surface, and its rules with it | Gate | — | `Settings.useMythic` | Settings row; five call sites in `sheet.js`, one in `screens.js` | smoke asserts both states and that neither claims the other's copy |

**Rows with a `guidance only` engine** (R10, R15, R24 — and R16 only while the
Mythic toggle is off) are the blocked
surfaces of §2.2 and the one interpretation rule the app deliberately does not
automate. Each carries a `not automated` badge where it appears. That marking is
the explicit non-decision template §10.13 requires; it is not a gap.

## 6. Data model (`localStorage`)

```
crawls/{crawlId}
  meta:   { name, createdAt, lastOpenedAt,      // note removed (A-18)
            explorer: "", goal: "" }          // house rule (P16); back-filled ""
  rooms:  [roomId, ...]                       // explicit order — the crawl sequence

rooms/{roomId}
  crawlId, createdAt
  context:   { label, roomType, houseAidType: bool, multiRoomNote }   // genreNote removed (A-18)
  budget:    6 | 3
  keywords:  [ { n: 1..6, roll, word, use: "area" | "combined" | "dropped" } ]
  areas:     [ { id, name, fromKeywords: [n], order,
                 search: null | { roll, elementId, elementName,
                                  sub: [ {roll, elementId, elementName, substituted} ],
                                  meaning: null | { tableId, tableName, rolls, words, doubled },
                                  note, ts }, note } ]
  generalArea: null | { roll, elementId, elementName, sub: [...], meaning|null, note, ts }
  details:     [ { areaId|null, <meaning>, ts } ]  // Sock Drawer / detail rolls, one list

  <meaning> = { tableId, tableName, rolls: [...], words: [...],
                columns: [...] | null,        // Mythic only: which column each word came from
                doubled }                     // words grow: "another word" appends
  encounter:   null | { asked: true, answer: "exYes"|"yes"|"no"|"exNo", answerName,
                        answerBlurb, note, ts,
                        odds, oddsName, roll,        // null unless Mythic answered it
                        event: null | <meaning> }    // a double fired a Random Event
  encounterSkipped: bool                        // the question passed over (a permission)
  hidden:      [ { question, answer, answerName, answerBlurb, note, ts,
                   odds, oddsName, roll, event } ]
  questions:   [ same shape as hidden ]          // free Ask-the-GM questions about the room (R38)
  description: ""            // free text; embellishments, not Areas
  notes:       ""
  state:       { complete: bool }               // derived.isComplete, stored for list rendering
  progress:    null | "closer" | "same" | "further"   // house rule (P16): did this room bring the explorer closer? setter/reader/clearer: lifecycle.setProgress (same answer again clears)
  // journal lines live on the records they describe: search.note, generalArea.note, encounter.note, hidden[].note, questions[].note

rollLog/{id}: { table, roll, result, crawlId, roomId, roomName, areaId|null,
                context, houseAid?, mythic?, ts }           // capped at 200, paged 25 at a time
                                                            // provenance flags badge the row
faceCounts:   { counts[101], total }           // never capped: the fairness record (A-19)
undo:         [ { label, snapshot, ts } ]                                  // one stack, any mutating action pushes;
                                                                           // ≤ UNDO_CAP entries and ≤ UNDO_BYTES (1 MB) of JSON, newest kept;
                                                                           // a quota error trims undo, never data (A-97)
rc.playtest:  { salt, hash,                    // P19: the passcode as salted SHA-256, never the code
                consent: { steps, trail, errors, snapshot, shots },   // missing = on
                session: null | { active, id, startedAt, step, stepSince,
                  results: { n: { status: pass|issue|skip|null, note, ms, at } },
                  trail: [ { t, route, kind: tap|dead-tap|screen|step, label?, tag?, cls?, x?, y? } ],  // ≤3000, never typed text
                  errors: [ { t, route, kind, message } ], shots: [ { name, step, kind, t, route, bytes } ] } }
                // setter: the panel and #/playtest · reader: buildReport · clearer: End session (and Forget the passcode)
                // sessionStorage rc.pt.unlocked: unlocked for this browser session · IndexedDB rc-playtest/files: the screenshots
settings:     { theme, textScale, showHouseAids, useMythic,
                welcomed: bool, hintsSeen: [key] }    // first-run state (P14); defaults false / [] back-fill old records
```

Rules: every rules number the schema references lives in the data files; every
schema addition ships a normalization path that back-fills defaults on old
records and **resets spent once-per-X flags in the same pass**; every field
addition is documented here in the same change; any shape change ships a
migration **and** a fixture test that loads a hand-written old-shape record.

---

## 7. Build roadmap

Build strictly in order. A phase is done when its features each satisfy §8.

**Phase 0 — Foundations** ☑
- ☑ Scaffold every file in §3; `node --check` parse gate wired first and run on every source file
- ☑ `data.js` complete and verified: T1 · T2 · T3 · T4 · T5 — *data before features*
- ☑ Theme (both palettes, system default, in-app toggle, text-size control)
- ☑ PWA shell: manifest, icon, service worker (app shell cached + versioned, navigation network-first), update toast
- ☑ App shell: router, the template §6.2 frame, two-level nav, `localStorage`
- ☑ Crawl list + room list (P9)

**Phase 1 — Room Generation Wizard** ☑ — R1–R8, R25–R27
- ☑ Sequential keyword walk with interpret / combine / drop
- ☑ Budget picker (6 / 3), Area cap enforced, combination capped at two (A7)
- ☑ Room creation: label, room type (house-aid list, free text, and a roll), multi-room note
- ☑ Legality at every step; refusals cite the rule

**Phase 2 — Room Sheet** ☑ — R8, R20, R21, R26
- ☑ Description field, Area cards, ordering, notes, jump row
- ☑ Persistent room header: name · Areas N/M · General Area · explorable N/M · state
- ☑ JSON export/import in Settings; read-aloud export
- ☑ Persistence + normalization/migration + old-shape fixture test

**Phase 3 — Table Roller** ☑ — R9–R19, R29, R30
- ☑ `core.d100` on `crypto.getRandomValues`; faces shown; one action = one logged roll
- ☑ Element resolution with the Multi-Element cascade (A3/A4) and its termination
- ☑ Once-per-Area gate (A2) and General Area (A1/A12), both with cited refusals
- ☑ Sock Drawer pairs and detail rolls (A10); Random with table picker (A11) naming B2
- ☑ Encounter check (R9) and hidden-search (R24) prompt-and-record stubs, badged
- ☑ Roll log: attributed, filterable, capped, paged, `aria-live` + distribution view
- ☑ Every automated surface links to its rules-library entry

**🏁 Milestone — First Room Playable** ☑
Create a crawl → generate a room → describe it → encounter check → search every
Area → General Area → complete → export, end to end, zero console errors.
Driven by the smoke harness as a scripted session; **not yet rehearsed at a real
table** — that is the one part of this milestone still owed.

**Phase 4 — In-Play Systems** ☑ — R11–R12, R20–R23, R28
- ☑ Room lifecycle: completion summary, and the boundary that clears the once-per flags (R12; the UI now goes through it — audit A-1)
- ☑ Crawl boundaries: next room with the budget inherited, summaries, one-step undo
- ☑ General undo stack across every mutating action
- ☑ Repeat-roll affordance on Random results
- ☑ Data-integrity action in Settings

**Phase 5 — Teaching + tablet** ☑
- ☑ Rules library: accordion, session order, search auto-opens matches (T6, 14 entries)
- ☑ `explain()` on every screen, collapsed by default (T7)
- ☑ Tutorial as its own route + neutral demo rooms (T8, T10)
- ☑ Tablet layout at ≥760px: **two real columns** on the room sheet and the wizard (A-22 — the first version was the phone layout, wider)

**Phase 6 — One-Page Mythic** ☑ — R31–R37, T11–T14
- ☑ `data-mythic.js`: the Ask The GM chart, Discover Meaning, Random Event triggers, its own rules entries
- ☑ `src/mythic.js`: the engine, with the answer resolver and the event trigger as pure functions
- ☑ Encounter check and hidden searches asked on the chart, with one shared odds picker
- ☑ Random Events fired from the same roll, never a second question
- ☑ Discover Meaning wired into the Random element and into Fortunate/Unfortunate, with "another word"
- ☑ `Settings.useMythic` gating every surface and the rules-library entries, both states asserted
- ☑ Provenance badge on Mythic rolls in the log — two sources now share one log

**Phase 7 — Review round** ☑ — P13, A-17…A-29
- ☑ Primary walks the procedure; the encounter question is skippable and recorded
- ☑ Compact odds picker; radiogroups with keyboard behaviour via one `radioGroup` helper
- ☑ Areas rename and reorder; detail/note folds only after a search
- ☑ Free Ask-the-GM questions on the room sheet
- ☑ Uncapped face counter behind the distribution view
- ☑ File export/import; share sheet for read-aloud text
- ☑ Dead fields removed; wizard trail and header humanised; one label for finishing a room

**Phase 8 — Hardening** ◐
- ☑ Harness A (`npm test`, 103 checks), B (`npm run smoke`, 462), C (`npm run interact`, 321), D (fixtures fresh/mid-crawl/stress + both probes)
- ☑ Dead-data scan (`npm run scan`), clean
- ☑ Accessibility: focus trap, `aria-live`, `aria-current`, labelled controls, 16px inputs, 40px+ targets, reduced motion, skip link
- ☑ The §6.7 measurement contract, asserted on every route at every seed
- ☑ Six guards proven to bite against reintroduced defects
- ☑ Audit cycles 1–3 (twelve, four, thirteen findings) — `docs/AUDIT.md`
- ◐ **Cycle 4.** First reports from play fixed (A-30…A-33). Harness gaps they exposed: mid-page actions, in-modal actions. The method that found it — using the app from the middle of a page, not the top — is one the harnesses lack; a mid-page variant of the interaction audit is owed.
- ☑ **Cycle 5 — UX/visual pass** (A-34…A-43): article order on the phone sheet, compact room header with a segmented meter, tab icons, bottom-sheet results with a large die, Edit mode for Areas, 2×2 room lifecycle grid, wizard step strip and timeline trail, grouped roll log, expected line on the distribution, inset Settings panels, AA contrast tokens, bundled serif
- ☑ **Cycle 6 — drawn elements + linkage** (A-44…A-50): room plan, band-strip working on every result dialog and the odds picker, Element glyphs, section icons, Area medallions, crawl strip and chain, face grid, empty-state drawings, paper grain / lamplight, stamp, tutorial stations, theme swatches; breadcrumbs, room pager, log→room, rules Back, Settings→Tutorial/Rules
- ☑ **Print records** — a room or a whole crawl, from the sheet ("Print this room") and the crawl ("Print the crawl"); `@media print` strips the frame and controls on every screen and prints folds open
- ☑ **Cycle 7 — the room as stages** (P14, A-57…A-60): stepper, Encounter/Search/Done stages, Record view, tap-to-search plan, ⋯ and + menus, coach marks, Continue home, welcome, spotlight, crawl frieze, four tabs, roll tumble and answer seals
- ☑ **Cycle 7b** (P15): keyword deck with the Area named on the card; odds dial; fewer boxes
- ☑ **Cycle 8 — game and journal** (P16, A-61…A-63): a line after every roll, the crawl journal, the crawl as a map, explorer + goal (house rule), page turns, card draw, haptics
- ☑ **Cycle 9 — the room bar** (P17, A-64…A-73): one sticky room bar (first play content 331→205px at 390×780), primary follows the stage, one coach mark at a time, + in the bar, log keyword runs, Continue hero + view transition, Settings folds, tablet rail, full-bleed welcome
- ☑ **Cycle 10 — the plan is the play surface** (P18, A-75…A-85): plan hero on Search, room type in the bar, Done tiles, Describe page, quiet unwritten lines, crawl map as index with chips, heading-first Learn/Log, coach strip, sheets close on leaving
- ☑ **Playtest mode** (P19, A-94): hidden behind taps + passcode; consent; floating step panel; in-app capture + attach; one .zip report
- ☑ **Play bots** (P20, A17, A-97…A-102): play-bots 1.7.0 ported; quick, explore, health, rules, ui (72 pictures approved after looking) and ux (all 23 personas) clean of failures
- ☑ PWA update-path test — `npm run pwa`: network-first serves the new code on one reload, the toast appears, accepting leaves only the new cache, the app boots offline on the new code (A-32)

## 8. Definition of done — per feature

- [ ] **Rule** cited to `docs/room-crafter-rules.md`, with edge cases
- [ ] **Data** in a `data*.js` file, never inline in a module
- [ ] **Engine** — a named function that applies it, including any repetition
- [ ] **Surface** — reachable in two taps, primary action above the fold
- [ ] **Flags** — every state field has a setter, a reader and a **clearer**
- [ ] **Defaults** match what the fiction does when nobody touches the control
- [ ] **Onward route** on every terminal outcome
- [ ] **Copy** either enforced or marked guidance-only
- [ ] **Test** — a unit invariant, plus a browser check if it has a surface, and you have **watched it fail** against the unfixed code
- [ ] **Traceability row** filled, all six columns (§5)
- [ ] **This file** updated in the same change; `CACHE_VERSION` bumped

---

## 9. Process rules

Template §10 applies in full. The ones this project will actually be tested by:

1. **Living spec.** A code change with a stale `CLAUDE.md` is incomplete.
2. **Single source of truth.** No rules value hardcoded in a `src/` module.
3. **Changelog row per change:** what, why, root cause for fixes, verification, cache version.
4. **Verify in a real browser**, headless, zero console errors. "Syntax is valid" is not verification.
5. **Prove the guard bites** — reintroduce the defect, watch the check go red, restore the fix (D-14).
6. **Explain and enforce in the same change** — UI copy stating a mechanic owes either an enforcer or an explicit guidance-only mark.
7. **Every flag has a setter, a reader and a clearer.** Name all three in the same change. This project has exactly two once-per flags and one clearer; if that clearer is not `lifecycle.newRoom`, it does not exist.
8. **Defaults follow the fiction.** A rule that applies unless prevented ships defaulting to on.
9. **Two sources, one app.** Room Crafter content and One-Page Mythic content live in separate data files, and every Mythic surface — including its rules-library entries — is gated by `Settings.useMythic`. Describing a rule the app is not applying is the same defect as applying one it does not describe. Rolls from each source are badged in the log.
10. **Scope guard.** Supplied content only. Nothing invented is presented as official; the room-type list is a labelled house aid, and the demo rooms are labelled house content.
11. **Reversibility is inventoried.** Every destructive action either undoes or confirms while naming the loss.
12. **Owner's standing instructions (2026-10-10) — apply to every session on this project:**
    - **Faithful to the rules, always.** No change may alter a rule, ruling (A1–A16) or table; check every change against §5 before it ships.
    - **Linkage, always.** Every change re-checks that the tabs and parts that belong together are linked both ways (the map in `docs/AUDIT.md`, "Redundancy and linkage check") and adds a guard for any new link.
    - **Content unchanged** unless the owner asks: layout, styling and controls may change; rules text, tables and copy may not.
    - **Progress reporting:** report only as 5%, 10% … 100% while working, then a short technical summary. Questions one at a time, technical, terse.
    - **Merge finished work to `main`** (fast-forward) after the harnesses pass.

---

## 10. Changelog

| Date | Change | Why | Verification | Cache |
|---|---|---|---|---|
| 2026-09-11 | Distilled the source to `docs/room-crafter-rules.md` | Stage A ingestion | Both d100 tables verified by alphabetical monotonicity, 200/200 slots, no duplicates | — |
| 2026-09-11 | Stage A checkpoint written and signed off (`docs/STAGE-A-CHECKPOINT.md`) | Template §4.1 | Rulings A1–A15 approved as written | — |
| 2026-09-11 | Instantiated this spec: product decisions P1–P11, file tables, extraction ledger T1–T13, traceability ledger R1–R30, roadmap | Template §9 | Awaiting Stage C go-ahead | — |
| 2026-09-11 | Stage C: built Phases 0–5 — data library, shell, wizard, sheet, roller, lifecycle, teaching layers, tablet layout | Stage B sign-off | `npm test` 63 · `smoke` 245 · `interact` 243 · `scan` clean; zero console errors on every route | `rc-v1` |
| 2026-09-11 | Audit cycle 1: twelve findings fixed (A-1…A-12) plus seven harness faults (H-1…H-7) | Template §11 | Each fix re-verified; three guards watched go red against reintroduced defects | `rc-v1` |
| 2026-09-11 | A-1: routed room creation through `lifecycle.newRoom` | The named clearer for the once-per-X flags was not on any code path — the guarantee was a coincidence | `R12` covers it; `newRoom` throws if a new room carries spent flags | `rc-v1` |
| 2026-09-11 | A-2: added the detail-roll control | The Sock Drawer table was extracted, tested and unreachable — §0 exactly | `R18 a detail roll lands on the room` | `rc-v1` |
| 2026-09-11 | Phase 6: integrated One-Page Mythic behind `Settings.useMythic` — Ask The GM, Discover Meaning, Random Events; B1–B3 unblocked | The owner supplied the source; ruling A16 records it as the engine, Chaos Factor and all | Chart verified: nine rows each covering 1–100 exactly once, Yes-or-better strictly monotonic; Discover Meaning 50 bands, both columns alphabetical; 400 sampled asks with zero event mismatches | `rc-v2` |
| 2026-09-11 | Audit cycle 2: A-13…A-16 and three harness faults | Template §11 | Three more guards watched go red | `rc-v2` |
| 2026-09-11 | A-13: moved the default odds into the data layer | `"fifty"` was hardcoded in two `src/` modules (§10.2) | `R31` covers the row; `DEFAULT_ODDS` is the only source | `rc-v2` |
| 2026-09-11 | H-10: the interaction audit now compares markup, not its length | A radiogroup changing selection is a net-zero length change, so nine live controls read as dead — and the same fault would hide any swap-shaped change | 294 controls, 0 findings | — |
| 2026-12-25 | Beginner retry, round 2 (A-114…A-118): after a search the room stays on Search (`sheet.afterSearch`); a finished room offers "See the summary"; "Clear the answer"; captions under the band strip and the odds bar; journal eyebrow + lede; Play tab count labelled; the backdrop ignores taps while a sheet slides in | Owner: "Fix all" (the retry's open items). No rule, ruling or table changed | `npm test` 104 · `smoke` 474 (five new, each watched go red) · `interact` 321 · `pwa` 13 · `scan` clean · bots ux/ui/understand; two fresh beginners retried the changed screens | `rc-v30` |
| 2026-12-25 | Beginner test (P21, A-103…A-113): play-bots 1.8.0 + `understand` block; four first-time players. Fixes: Ask filled / Done quiet (`modal` actions take `quiet`); Random find — "Roll two words first", Save quiet until rolled, tables stacked; one explorable count (heading, tab, walk, Done); badge "Not searched yet"; encounter line; Discover Meaning on a No (kept as a room detail); keyword placeholder "e.g.", last-keyword prompt; Done "You can stop here", goal question; Good→Save, "What does it mean?" on answers, Random Event guidance; "Continue" on the home card and the crawl while a room is unfinished; crawl/Area/GM/house-aid explained, "Tuesday" replaced | Owner: "Fix all". Two readers stuck (Done for Ask, Good before a Random roll), counts and badge contradicted each other. No rule, ruling or table changed | `npm test` 104 (B-4 watched go red) · `smoke` 469 (five new, four watched go red) · `interact` 321 · `pwa` 13 · `scan` clean · bots quick/rules/ux/ui/understand; two fresh beginners retried every changed screen | `rc-v29` |
| 2026-12-16 | Play bots, stage 4 (UX): A-99 opening a sheet clears a plain toast; A-100 room bar `role="region"`; A-101 toasts let taps through (only Undo takes them); A-102 a tap within 350 ms of opening a sheet, at the opening tap's spot, with nothing typed, is ignored; `ux.accept` with reasons for the lists and menus that are deliberate | Found by the UX bots (small phone, impatient tapper, axe); each fix approved by the owner. No rule, table or copy changed | `smoke` 462 (four new, each watched go red); `interact` 321; `bots:ux:all` 23 personas | `rc-v28` |
| 2026-12-15 | Play bots (P20), stages 0–3: play-bots 1.7.0 installed and ported (`bots/`); `data-bot` attributes across the app; **ruling A17** (`wizard.dropRefusal`); A-97 undo capped by size (`UNDO_BYTES`); A-98 drawn plans are pictures; stage labels 11px, chips wrap; first health save `vrc-v25`; 72 UI pictures approved after looking | Owner asked to install and port the play bots. A17: the bots found 6 keywords → 2 Areas and 3 → 1, below the article's ranges (§5); the owner chose "drop only the last". A-97: ~144 KB a session of undo snapshots | `npm test` 103 (A17 exhaustive path test, two A-97 tests) · `smoke` 458 · `bots:quick` clean · `bots:rules` 0 fail/0 warn with all planted changes caught · `bots:explore`/`health` 0 fail · `bots:ui` 0 layout problems | `rc-v25`–`rc-v26` |
| 2026-11-17 | A-96: home-screen icon. The manifest and `apple-touch-icon` offered only `icon.svg`; iOS ignores SVG touch icons and Android installs want PNG. Added `icons/` (192, 512, maskable 512 inside the safe zone, 180 apple-touch, full-bleed) from `tools/gen-icons.mjs`; manifest, `<head>` and the SW shell list them | Owner: "why the room creator icon gone" | `npm test` 100 (two icon checks, watched go red on the old manifest and head) · all harnesses green. Re-add the app to the home screen to pick it up | `rc-v24` |
| 2026-11-17 | A-95: the bar's encounter Ask label split into three flex items ("(", the odds, ")") and wrapped apart; now one inline run. Playtest panel's step text given room (min 72px) | Found in the playtest panel screenshot. Root cause: A-74 put a text–span–text sequence straight into a `.btn`, which lays children out as flex items | `smoke` 457 ("the label reads as one line of text" watched go red on the old markup, after a first version of the check that counted elements and missed it) · all harnesses green | `rc-v23` |
| 2026-11-17 | Playtest mode (P19, A-94): `src/playtest.js`, `data-playtest.js` (generated from `docs/PLAYTEST.md` by `tools/gen-playtest.mjs`), `#/playtest`, version line in About (seven taps), passcode lock, consent switches, floating step panel, in-app capture (DOM → SVG foreignObject → PNG; checked against a real screenshot in both themes), attach, IndexedDB screenshots, store-only zip report (`report.md`, `data.json`, `screenshots/`); both new files in the SW shell | Owner asked for a hidden mode that gathers playtest data and screenshots, with permission, into one file to upload for analysis. No rule, table, roll or copy changed; off, nothing listens or draws | `npm test` 98 (sync, crc32, zip round-trip through `unzip`, consent left-out — watched go red with the trail always written) · `scan` clean · `smoke` 456 (twenty-one P19 checks: lock, refusal, no plaintext code, consent, panel, capture PNG, attach, a valid zip with marks/note/trail/snapshot, switched-off left out, end deletes, relock) | `rc-v22` |
| 2026-11-16 | `docs/PLAYTEST.md`: a 51-step play-through script (first run, a three-room crawl through every walk permission, stage, Element and menu, Mythic off, log, settings and safety, tablet/offline), each step with its check and rule | Owner asked for a walkthrough for a thorough play-through; the Milestone's table rehearsal is still owed | Labels checked against the source | — |
| 2026-11-16 | Round G (P18, A-87…A-93): compact walk — word + die on one line, carry/drop on the card, one pinned action; walk facts as chips; Done draws `planHero`; Log filter edge fade; home row thumbnail from the latest room with a plan; Settings sticky jump row; Distribution side by side ≥760px | Owner chose "Compact walk" and "All of it". R2–R5 unchanged: every control kept, same labels, same refusals | `smoke` 435 (five new; "carrying or dropping is on the card" watched go red with the card controls removed) · `interact` 321 · all harnesses green | `rc-v21` |
| 2026-11-16 | Walk + plan (P18 follow-up, A-86): the keyword walk's "Areas so far" list becomes a static `planHero` drawing — named tiles captioned with their keywords, the keyword on the table as a dashed ghost tile; the wizard's ⓘ moves to the foot | Owner chose the recommendation. R1–R5 unchanged: same walk, carry cap and drop-last untouched; the drawing has no controls | `smoke` 430 (four new; the ghost-tile check watched go red with the ghost removed) · `interact` 309 · all harnesses green | `rc-v20` |
| 2026-11-16 | Cycle 10 (P18, A-75…A-85): `graphics.planHero` on Search; room type in the bar kicker, meta row removed (R25 note keeps its line), ⓘ at the foot; find sheet one label, band strip 30px with 10px numbers; Done summary as tiles (`summaryTile`, words unchanged); Describe as a page; unwritten lines as a quiet "+"; crawl list removed (its facts on the map tiles), Journal/Print chips; heading before section switch on Log, Distribution, Rules, Tutorial; `oneCoach` strip; sheets close on leaving their screen (`placeOf`). H-18: a smoke check read #sec-done before the view-transition render landed | Owner audit; chose "Plan hero" and "All of it". No rule, table, roll, flag or copy changed: R11/R19 kept (a searched tile never rolls) | `npm test` 91 · `scan` clean · `smoke` 426 (eleven new P18 checks; "sheet: leaving the screen closes it" watched go red with the close removed) · `interact` 309 · `pwa` 13; screenshots 390/390-dark/900 | `rc-v19` |
| 2026-11-16 | One Ask (P17 follow-up, A-74): the encounter dial loses its own Ask; the bar's Ask reads the dial's odds and names them live (`Ask: is there an encounter? (Likely)`) | Two Ask buttons on one stage, one ignoring the dial (always 50/50). Owner chose the recommendation. R31/R35 unchanged: one question, one roll, any of nine rows | `smoke` 415 (two new; watched go red with the dial unwired) · `interact` 297 (the removed dial buttons) · all harnesses green | `rc-v18` |
| 2026-11-16 | Cycle 9 (P17, A-64…A-73): room bar replaces the app header on room/keyword-walk screens (§1.0 deviation); `sheet.stagePrimary` — the bar's primary is the stage's action + a next-stage link, Record keeps `primaryAction`; `router.oneCoach`; + in the bar; find card ends on the line; keyword rolls collapse in the log; Continue hero + view transition; Settings data/erase folds, About foot; tablet stepper rail and one 680px stage column; full-bleed welcome. H-17: harnesses find the installed Chromium | Owner audit request; chose all recommendations. No rule, table, roll, flag or copy changed; room still opens on the procedure's stage (R9) | `npm test` 91 · `scan` clean · `smoke` 413 (nine new: room bar, stage primary ×4, one coach; stage primary watched go red with the bar wired back to `primaryAction`) · `interact` 303 · `pwa` 13; screenshots 320/390/390-dark/900 | `rc-v17` |
| 2026-10-12 | Cycle 8 (P16): every find and answer dialog asks "What is it?" (not focused on open; Enter or Good keeps it) and the sentence is stored beside the roll and shown as a tap-to-write line on the sheet; new `src/journal.js` — the crawl journal, rooms as chapters, rolls as lines in the order made; the crawl screen is a map (`graphics.crawlMap`) with the explorer/goal banner, Journal and Print, and the chain as its index; explorer + goal + per-room progress as a badged house rule (`GOAL_PROGRESS`; crawl `explorer`/`goal`, room `progress`, all back-filled); journal links from the crawl, the room menu and Done; page-turn and card-draw motion, `buzz()` on rolls and progress; read-aloud and print carry the lines, the goal and the progress | Owner: "doesn't run like a computer game… the game and journalling link is not intuitive and strong enough." No rule, table or roll changed: lines sit beside rolls, the goal is a house rule that rolls nothing | `npm test` 91 (progress setter/reader/clearer, line beside the roll, back-fills) · `scan` clean · `smoke` 404 (seventeen new journal/map/quest checks; the line pair watched go red with saving removed) · `interact` 303 · `pwa` 13 | `rc-v16` |
| 2026-10-10 | Cycle 7b (P15): keyword walk as a deck — the card on top, up to three cards stacked behind for the keywords still to come, the Area named in a field on the card (Enter or "Make this an Area"), the keyword strip moved under the card; the odds dial replaces the chips and the fold (all nine rows, low to high, 50/50 at rest, the row drawn beneath); borders and shadows dropped from done Area cards, list cards, panels and charts | Owner chose all three remaining items. R1–R5 unchanged (the deck is the same walk; carry cap and drop-last untouched); R31 unchanged (every row one drag away) | `npm test` 87 · `scan` clean · `smoke` 357 (dial checks watched go red with a row cut) · `interact` 270 · `pwa` 13; the name field sits above the pinned bar at 390×780 | `rc-v15` |
| 2026-10-10 | Cycle 7 redesign (P14): the room as stages with a stepper; Record view holds the whole sheet; the plan searches (R11/R19 kept: a searched block never rolls); ⋯ menu (read-aloud, print, next room, crawl, delete); + menu (Ask the GM, Hidden things, Notes) in sheets; Done stage replaces the finish dialog; four tabs; guidance as coach marks folding to ⓘ (`welcomed`, `hintsSeen` settings); home Continue card and shelf thumbnails; first-run welcome built from tutorial steps; tutorial spotlight; examples reset instead of stacking (A-59); crawl frieze; roll tumble, element emblem, answer seal; `#/record` added to the measured routes | Owner: interface cluttered, wordy and intimidating — "complete everything, follow your recommendation". No rule, table or copy changed; copy moved behind disclosure, never deleted; R10/R15/R24 guidance stays always visible | `npm test` 87 · `scan` clean · `smoke` 357 (sixteen new stage/plan/menu/coach/welcome checks; tap-to-search watched go red) · `interact` 402 · `pwa` 13 | `rc-v14` |
| 2026-10-10 | Linkage (A-55, A-56): every tutorial step links to where it is done — the open crawl or room when there is one, Crawls otherwise, the Multi-Element rule, Settings (new `go` field on T8; step text unchanged). Settings gains "Read-aloud text" for the open room: tutorial step 10 and `EXPLAIN.settings` both said it was there, and it was not | Owner approved the recommendation. A-56 is copy describing a control that did not exist (process rule 9); fixed by adding the control, not by changing the copy | `smoke` 307 (four new link checks; the tutorial pair watched go red with the links removed) · `interact` 327 · all harnesses green | `rc-v13` |
| 2026-10-10 | Recorded the owner's standing instructions as process rule 12 (rules faithfulness, linkage check, content unchanged, progress format, merge to `main`) | Owner asked for them to be remembered for this project | Docs only | — |
| 2026-10-03 | Redundancy pass (A-53): one definition each for the walk-done predicate (was five), the room link (four), an Area's keyword words (four), a find's tone (two), the breadcrumb (four), the Copy action (two) and the new/next-room dialog (two); five internal-only functions un-exported; the no-room screen uses the shared empty state. Linkage (A-54): the finish summary offers "Print this room". H-15: the Sock Drawer doubles check sampled 400 pairs, a 1.8% false-failure rate; now 2,000 | Owner asked for a redundancy and linkage check | `npm test` 87 · `scan` clean · `smoke` 303 · `interact` 324 · `pwa` 13 | `rc-v12` |
| 2026-10-03 | Print appendix: each room's print record ends with its rolls from the log, oldest first, with provenance badges and the log-cap note | Owner asked for it (Q3). The log is the fairness record; the page now carries its own evidence | `smoke` 302 (appendix check watched go red with the filter broken) · all harnesses green · A4 PDF read | `rc-v11` |
| 2026-10-03 | A-51: the several-spaces question (R25) is a switch, off by default, revealing its field; switched off, no note is saved. A-52: a sheet's title, handle and ✕ stay pinned while its body scrolls | Owner report (screenshot): an always-open text box read as a required answer for a permission most rooms never use; the same screenshot showed the sheet's title scrolled off | `smoke` 301 (four R25 checks) · all harnesses green · screenshots 390×560 dark, scrolled | `rc-v10` |
| 2026-10-03 | Print records: `src/print.js`, routes `#/print/room/:id` and `#/print/crawl/:id`, entry points on the room sheet and the crawl; `@media print` for every screen (light palette, no chrome, no controls, folds opened by `beforeprint`, one room per page in a crawl) | Owner asked for a one-page record of a finished room or crawl. Wording is the read-aloud export's, so nothing new is said | `npm test` 87 · `scan` clean · `smoke` 297 (six print checks) · `interact` 324 · `pwa` 13; A4 PDF of the stress crawl rendered and read | `rc-v9` |
| 2026-10-03 | Cycle 6 — drawn elements and linkage (A-44…A-50). New `src/graphics.js`. Room plan on the sheet (General Area as the outline, one numbered block per Area, tap to jump); band strip on every find and answer dialog and under the odds picker; Element glyphs; section icons; Area medallions; crawl strip on the crawl list and the crawl as a numbered chain; 10×10 face grid on the distribution; drawn empty states; paper grain / lamplight; "Fully explored" stamp; tutorial as numbered stations; theme swatches and type samples; new doorway mark. Linkage: breadcrumbs on crawl, wizard and room; Earlier/Later room pager; log room headings link to the room; Back on a rule opened from a link; Settings links to the tutorial and rules; `EXPLAIN.wizard` made the single source of the wizard note (screen text unchanged) | Owner asked for graphics and a linkage audit, content unchanged. Root causes: §6.6.3 (tutorial from Settings) and §6.3.9 (the way back) never asserted; the wizard note duplicated in a module | `npm test` 86 · `scan` clean · `smoke` 290 (eleven new link/working/plan checks; the Settings→Tutorial check watched go red) · `interact` 324 · `pwa` 13; screenshots 390/390-dark/900 | `rc-v8` |
| 2026-10-03 | Cycle 5 UX/visual pass (A-34…A-43): R19 phone order restored; jump targets clear the sticky headers; AA text and 3:1 control-edge tokens; danger/good tone on Unfortunate/Fortunate finds; toast clears the pinned bar; top safe-area; build-time tab badge; tab icons + SVG theme toggle; `theme-color` follows the override; compact room header with segmented meter; result dialogs as bottom sheets with a large die and ✕; Area tools behind an Edit toggle; room lifecycle as a 2×2 grid with delete apart; wizard step strip + open timeline on tablet; roll log grouped by room; expected line on the distribution; rules groups as small-caps heads; Settings in inset panels with switches; Source Serif 4 bundled; tablet Areas column scrolls on its own and keeps its place | Owner asked for a UX/UI/aesthetic overhaul with content unchanged. Root causes: the two-column DOM stacked the wrong way on a phone; no frame measurements for sticky offsets; palette tokens never contrast-checked | `npm test` 85 · `scan` clean · `smoke` 279 · `interact` 324 · `pwa` 13; new R19 order guard watched go red against the old order; contrast computed per token pair; screenshots 320/390/390-dark/900. Zoom lock, app header and tab bar kept (§6.2 LOCKED) | `rc-v7` |
| 2026-09-12 | A-32: service worker network-first for every request; the update path is now tested (`npm run pwa`, in `npm run all`) | The owner was shown a pre-fix build after the fix shipped: cache-first modules served stale code for one reload. The template's named failure, untested until now | Thirteen checks; watched go red (three named failures) against the cache-first worker. H-13/H-14: a page's own reload under an activating worker cannot be followed by this harness — the accept step is driven from a fresh page instead (`docs/AUDIT.md`) | `rc-v6` |
| 2026-09-12 | A-33: the find modal's secondary action is full-width like its primary | Formatting report | screenshot at 390px dark | `rc-v6` |
| 2026-09-12 | A-31: the find modal redraws itself after an action inside it; duplicate "obvious idea" line removed | Owner report: "No idea — Discover Meaning" looked dead. The modal body was static; its actions redrew only the sheet behind | `modal:` smoke checks, watched go red against the old path | `rc-v5` |
| 2026-09-12 | A-30: in-place refreshes keep scroll position and open folds; only navigation starts at the top | Owner report from play: rolling a detail jumped to the top. One render path served navigation and refresh alike | `scroll:` smoke checks, watched go red (before 745 → after 0) against the old path | `rc-v4` |
| 2026-09-12 | Review round (P13): primary walks the procedure with a skippable encounter question; compact odds picker; two-column tablet layout; Area rename/reorder; free Ask-the-GM questions; uncapped face counter; file export/import + share sheet; radiogroup keyboard behaviour; dead fields removed; wizard trail and header humanised | Flow walk with screenshots at 390/dark/900 found thirteen things (A-17…A-29) | `npm test` 85 · `smoke` 268 · `interact` 342 · `scan` clean; room sheet 3.7→3.3 viewports at mid-crawl | `rc-v3` |
| 2026-09-12 | A-22: the tablet layout was a stretched phone layout | `.two-col` was dead CSS; Phase 5's tablet line had been ticked on a wider frame alone | smoke asserts columns side by side at 900px and stacked at 390px | `rc-v3` |
| 2026-09-12 | A-19: distribution now reads an uncapped per-face counter | The log cap was silently truncating the fairness record at ~13 rooms | `the face counts are never capped` at 2× the cap; survive export/import/undo | `rc-v3` |
| 2026-09-12 | H-11: quick-odds row built in stated order, not chart order | Filtering the chart put Unlikely third; the smoke walk caught "Yes at Unlikely" where Likely was asked | assertion retained | — |
| 2026-09-11 | A-7: added the multi-room field | A permission the article grants had a schema field and no control (D-22) | `R25 the multi-room note persists` | `rc-v1` |
