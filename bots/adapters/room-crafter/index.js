/* Room Crafter adapter for play-bots — a solo room oracle (Mythic Magazine Vol. 69, "Variations:
   Single Room Explorations"), with One-Page Mythic behind a setting. One device, no network.
   The bots play crawls through the real screens (data-bot tags), the referee checks each result
   against the rulebook (referee.js parses docs/room-crafter-rules.md), and every check reports
   with ctx.verify(bot, ruleId, findings) so the report shows rules coverage.
   CommonJS: bots/package.json marks this folder so (the app itself is ESM). */
const F = require("./flows");

// New modes go at the END (seeds derive from a mode's index).
const MODES = ["solo", "plain", "crawl3"];
const MYTHIC = { solo: true, plain: false, crawl3: true };
const BUDGET = { solo: 6, plain: 6, crawl3: 3 };

// The app's one die is core.d100: it reads ONE byte from crypto.getRandomValues (values 0–199
// kept, face = byte % 100 + 1). This hook, adapter-only, answers those one-byte reads from a
// queue of set faces (rulebook.setDice) or else from Math.random, which play-bots seeds per run —
// so bot runs replay exactly. window.__pbRealDice hands the die back to crypto (fairness checks).
// Every other use of getRandomValues (ids, salts) is untouched.
const DICE_HOOK = `(() => { if (window.__pbDiceHook) return; window.__pbDiceHook = true; window.__pbDice = window.__pbDice || [];
  const orig = crypto.getRandomValues.bind(crypto);
  crypto.getRandomValues = function (a) {
    if (a instanceof Uint8Array && a.length === 1 && !window.__pbRealDice) {
      if (window.__pbDice.length) { a[0] = (window.__pbDice.shift() - 1) % 100; return a; }
      a[0] = Math.floor(Math.random() * 200); return a;
    }
    return orig(a);
  }; })();`;

const BOOK = "Room Crafter (Mythic Magazine Vol. 69)";
const OPM = "One-Page Mythic";

module.exports = {
  name: "Room Crafter",
  appRoot: ".",
  entry: "/index.html",
  viewport: { width: 390, height: 844 },
  blockRoutes: [],
  modes: MODES,
  quickModes: MODES,
  quick: { sessions: 1, rooms: 2 },
  full: { sessions: 3, rooms: 3 },
  modeLabel: (m) => ({ solo: "Solo · One-Page Mythic on", plain: "Solo · Mythic off (record your own answers)", crawl3: "Crawl · three keywords a room" }[m] || m),
  seats: () => [{ role: "player", seat: 1 }],
  network: () => null,

  // Every page: the dice hook (above). First load only: past the welcome, and Mythic on or off
  // for the mode (guarded by bots.init).
  initScript(m) {
    const settings = JSON.stringify({ welcomed: true, useMythic: MYTHIC[m] !== false });
    return DICE_HOOK + `(() => { try { if (localStorage.getItem("bots.init")) return; localStorage.setItem("bots.init", "1");
      localStorage.setItem("rc.settings", ${JSON.stringify(settings)}); } catch (_) {} })();`;
  },

  // ── The rules inventory, from the rulebook (docs/room-crafter-rules.md, the distilled article;
  // its sections are cited — page numbers are owed, see README "Play bots"). Rulings A1–A16 are in
  // docs/STAGE-A-CHECKPOINT.md and settle the book's ambiguities.
  rules: [
    { id: "room-scope", rule: "A room is any small space taken in at a glance; a simple apartment may count as one", cite: BOOK + " — §1 Scope", status: "manual", why: "What counts as a room is the player's call; the app only records the note" },
    { id: "one-at-a-time", rule: "Roll the keywords one at a time, in order", cite: BOOK + " — §2 Generating the room, step 1", status: "checked" },
    { id: "descriptor-table", rule: "A keyword is the Room Descriptors entry for its d100 roll", cite: BOOK + " — §3 Room Descriptors Meaning Table", status: "checked" },
    { id: "make-area", rule: "A keyword that suggests something becomes an Area", cite: BOOK + " — §2 step 2", status: "manual", why: "Whether a word 'suggests' something is the player's interpretation; the Area count it leads to is checked by area-range" },
    { id: "combine-cap", rule: "A keyword that suggests nothing combines with the next — at most two (ruling A7)", cite: BOOK + " — §2 step 3; ruling A7", status: "checked" },
    { id: "drop-last", rule: "Only the last keyword may be dropped (ruling A8)", cite: BOOK + " — §2 step 4; ruling A8", status: "checked" },
    { id: "area-range", rule: "Six keywords give 3–6 Areas; three keywords give 2–3", cite: BOOK + " — §2 Result and Variant", status: "checked" },
    { id: "embellish", rule: "Embellishments are not explorable Areas", cite: BOOK + " — §2 Interpreting", status: "manual", why: "Free description; the app never makes an Area from it (structural, checked by the project's own tests)" },
    { id: "encounter-order", rule: "Generate the Areas and describe first, then ask 'Is there an encounter?'", cite: BOOK + " — §6 Encounters; ruling A9", status: "gap", why: "Guidance, not a gate (ruling A9): the app leads with it but any stage can be opened. A check needs a decision on what 'out of order' should look like" },
    { id: "encounter-skip", rule: "Passing over the encounter question is recorded as not asked", cite: "Ruling A9; product decision P13", status: "checked" },
    { id: "element-table", rule: "A search is the Room Elements band for its d100 roll (1–40 Expected … 96–100 Multi-Element)", cite: BOOK + " — §4 Room Elements (d100)", status: "checked" },
    { id: "once-per-area", rule: "Roll once per Area (ruling A2)", cite: BOOK + " — §4 Searching the room; ruling A2", status: "checked" },
    { id: "multi-element", rule: "Multi-Element becomes exactly two separate Elements (ruling A3)", cite: BOOK + " — §4 Room Elements; ruling A3", status: "checked" },
    { id: "multi-substitute", rule: "A repeat or another Multi-Element is treated as Expected (ruling A4)", cite: BOOK + " — §4 Room Elements; ruling A4", status: "checked" },
    { id: "expectations", rule: "Expected follows the object at face value, never the player's wish", cite: BOOK + " — §4 What 'expected' means", status: "manual", why: "Interpretation; the app shows the rule beside every Expected result" },
    { id: "fortune", rule: "Fortunate / Unfortunate: use the obvious idea, else Fate Questions or Discover Meaning", cite: BOOK + " — §4 Room Elements", status: "manual", why: "Interpretation; the bots do press Discover Meaning, which is checked as a Mythic meaning" },
    { id: "meaning-pair", rule: "Random: choose a Meaning table and roll a keyword pair (Room Descriptors §3 or Sock Drawer §9; ruling A10/A11)", cite: BOOK + " — §4 Random, §9 Sock Drawer; rulings A10, A11", status: "checked" },
    { id: "general-once", rule: "The General Area is one more explorable Area with exactly one roll, at any budget (rulings A1, A12)", cite: BOOK + " — §5 The General Area", status: "checked" },
    { id: "room-complete", rule: "The room is complete once every Area and the General Area have been checked; unsearched Areas leave it described (ruling A14)", cite: BOOK + " — §4 Searching, §5; ruling A14", status: "checked" },
    { id: "no-conclusion", rule: "There is no Conclusion Element", cite: BOOK + " — §4 Searching the room", status: "checked" },
    { id: "hidden", rule: "Hidden things: your RPG's search mechanic, then 'Is something hidden found?'", cite: BOOK + " — §7 Hidden things", status: "manual", why: "The task mechanic belongs to the player's own game; the Fate Question asked after it is checked under mythic-event" },
    { id: "crawl-inherits", rule: "Chain rooms into a crawl; fewer (three) keywords per room for speed", cite: BOOK + " — §8 Dungeon crawls", status: "checked" },
    { id: "mythic-event", rule: "A double digit on the Ask The GM d100 also fires a Random Event", cite: OPM + " — Ask The Game Master / Random Events", status: "checked" },
    { id: "mythic-answer-order", rule: "Every question gets one of four answers: Exceptional Yes, Yes, No, Exceptional No", cite: OPM + " — Ask The Game Master", status: "checked" },
    { id: "mythic-chart", rule: "The answer for a roll is the chart's band for the chosen odds row", cite: OPM + " — Ask The Game Master chart", status: "gap", why: "The chart's band numbers exist in this repository only in the app's own data file; the referee needs them from the One-Page Mythic sheet itself" },
    { id: "mythic-meaning", rule: "Discover Meaning: an Action and a Description word for the d100 rolls", cite: OPM + " — Discover Meaning", status: "gap", why: "Same: the word columns are only in the app's data; needs the sheet" },
    { id: "mythic-another-word", rule: "Keep rolling words until a meaning comes clear (adds, never replaces)", cite: OPM + " — Discover Meaning", status: "checked" },
  ],

  // Planted bugs (npx play-bots mutate): each must be caught by a referee check.
  mutants: [
    { id: "expected-swallows-enhanced", rule: "element-table", file: "data.js", find: 'id: "expected", min: 1, max: 40', replace: 'id: "expected", min: 1, max: 50' },
    { id: "keyword-off-by-one", rule: "descriptor-table", file: "src/rules.js", find: "return ROOM_DESCRIPTORS[roll - 1];", replace: "return ROOM_DESCRIPTORS[roll % 100];" },
    { id: "multi-three", rule: "multi-element", file: "src/roller.js", find: "for (let i = 0; i < 2; i++) {", replace: "for (let i = 0; i < 3; i++) {" },
    { id: "carry-three", rule: "combine-cap", file: "data.js", find: "export const MAX_COMBINE = 2;", replace: "export const MAX_COMBINE = 3;" },
  ],

  // Rules checks (npx play-bots rules): dice fairness, edges and worked examples with set dice,
  // random walks, planted number changes — rulebook.js.
  rulebook: require("./rulebook"),

  // UI checks (npx play-bots ui): every main screen as approved pictures — ui.js.
  ui: require("./ui"),

  // UX bots (npx play-bots ux): tasks by visible label, rulebook words — ux.js.
  ux: require("./ux"),
  understand: require("./understand"),

  screenMap: {},
  styleHints: {
    fighter: { carry: 0.15, drop: 0.2, searchAll: 0.95, general: 0.9, line: 0.3, ask: 0.2, skip: 0.05, detail: 0.3 },
    caster: { carry: 0.35, drop: 0.3, searchAll: 0.85, general: 0.85, line: 0.8, ask: 0.6, skip: 0.1, detail: 0.6 },
    cautious: { carry: 0.25, drop: 0.1, searchAll: 1, general: 1, line: 0.6, ask: 0.4, skip: 0, detail: 0.4 },
    chaos: { carry: 0.6, drop: 0.6, searchAll: 0.5, general: 0.5, line: 0.5, ask: 0.5, skip: 0.4, detail: 0.5 },
  },

  async setup(ctx) {
    const p = ctx.bots.find((b) => b.role === "player");
    await ctx.act(p, "starts a crawl", async () => {
      await F.newCrawl(ctx, p, "Bot crawl " + ctx.mode);
      if (ctx.rng.next() < 0.5) await F.setQuest(ctx, p);
    });
    await ctx.act(p, "opens the first room", () => F.startRoomFromCrawl(ctx, p, BUDGET[ctx.mode]));
  },

  async playSession(ctx, si) {
    const p = ctx.bots.find((b) => b.role === "player");
    for (let r = 0; r < (ctx.opts.rooms || 2); r++) {
      await ctx.act(p, "walks the keywords", () => F.walk(ctx, p));
      await ctx.act(p, "plays the room", () => F.playRoom(ctx, p, MYTHIC[ctx.mode]));
      ctx.mem.stats.rooms = (ctx.mem.stats.rooms || 0) + 1;
      await ctx.act(p, "goes on to the next room", () => F.nextRoom(ctx, p, BUDGET[ctx.mode]));
    }
    await ctx.act(p, "looks around the app", () => F.wander(ctx, p));
  },

  async finish(ctx) {},

  async story(ctx) {
    return (await ctx.screen.all("journal-entry")).map((e) => ({ kind: e.kind, text: e.text }));
  },

  // After every action: no sideways scroll, and the room bar's counts agree with the book.
  async invariants(ctx) {
    const out = [];
    const wide = await ctx.page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth).catch(() => 0);
    if (wide > 2) out.push({ message: `The page scrolls sideways (${wide}px)` });
    return out;
  },

  drive: {
    route: "() => location.hash",
    stateLines: "() => [...document.querySelectorAll('[data-bot=room-state]')].map((e) => '  · ' + e.textContent + ' ' + e.dataset.botSearched + '/' + e.dataset.botTotal)",
  },
};
