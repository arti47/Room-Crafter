/* Room Crafter rules checks (npx play-bots rules) — written from the rulebook digest
   (docs/room-crafter-rules.md, via referee.js), never from the app's data files.
   Dice: the app's only die is core.d100 (one crypto byte). index.js's DICE_HOOK serves set faces
   from window.__pbDice; with window.__pbRealDice the app's real crypto die is used (fairness). */
const R = require("./referee");

const BOOK = "Room Crafter (Mythic Magazine Vol. 69)";
const D = (...faces) => faces.map((f) => [100, f]);
// The rulebook names keywords, not rolls: find each word's roll in the book's own table (§3).
const rollOf = (word) => { const e = Object.entries(R.DESCRIPTORS).find(([, w]) => w === word); if (!e) throw new Error("no keyword " + word); return +e[0]; };

// ── Getting to the thing under test, through the screen ──────────────────────
async function newRoom(u, budget = 6) {
  await u.tap("tab", { where: { tab: "play" } });
  await u.tap("new-crawl");
  await u.type("prompt-field", "Rules check");
  await u.tap("prompt-ok");
  await u.wait(150);
  await u.tap("map-next");
  await u.type("room-label", "The test room");
  await u.tap("budget-option", { where: { value: String(budget) } });
  await u.tap("start-walk");
  await u.wait(200);
}
// Roll every keyword and make each its own Area (dice, if given, are the keyword faces).
async function walkAll(u, faces) {
  if (faces) await u.dice(D(...faces));
  for (let i = 0; i < 6; i++) {
    const w = await u.read("walk-state");
    if (!w || w.done === "1") break;
    await u.tap("roll-keyword");
    await u.type("area-name", "Area " + (i + 1));
    await u.tap("make-area");
    await u.wait(80);
  }
}
async function toSearch(u) {
  await u.tap("go-room");
  await u.wait(200);
  await u.tap("stage", { where: { stage: "search" } });
  await u.wait(150);
}
// A three-keyword room, walked and open on Search: three Areas and the General Area.
async function searchable(u) { await walkAll(u, [10, 20, 30]); await toSearch(u); }
// Search the first unsearched Area with these faces; read the result sheet; close it.
// After a roll the app returns to the room's natural stage (an undescribed room: Describe), so
// each search starts by opening the Search stage again.
async function onSearch(u) { if (!(await u.has("stage", { stage: "search", on: "1" }))) { await u.tap("stage", { where: { stage: "search" } }); await u.wait(120); } }
async function searchWith(u, faces, general = false) {
  await onSearch(u);
  await u.dice(D(...faces));
  if (general) await u.tap("plan-general");
  else { const a = (await u.all("area")).find((x) => x.searched === "0"); await u.tap("plan-area", { where: { area: a.area } }); }
  await u.waitFor("find", { working: "1" }, 2000);
  const f = await u.read("find", { working: "1" });
  await u.closeDialogs();
  return f;
}
async function askGM(u, faces) {
  if (faces) await u.dice(D(...faces));
  if (!(await u.has("question-field"))) { await u.tap("plus"); await u.tap("plus-row", { where: { label: "Ask the GM" } }); await u.wait(120); }
  await u.type("question-field", "Is the strongbox trapped?");
  await u.tap("ask-go");
  await u.waitFor("answer", { working: "1" }, 2000);
  const a = await u.read("answer", { working: "1" });
  await u.tap("result-ok");
  await u.wait(60);
  return a;
}
const msg = (list) => list.map((f) => f.message);
const is = (got, want, what) => (got === want ? [] : [`${what}: the app says ${got}, the rules say ${want}`]);

// ── The block ────────────────────────────────────────────────────────────────
const ELEMENT_EDGES = [1, 40, 41, 50, 51, 65, 66, 70, 71, 80, 81, 95];

module.exports = {
  mode: "solo",
  setDice: "(list) => { window.__pbRealDice = false; window.__pbDice = (window.__pbDice || []).concat(list.map(([sides, v]) => v)); }",
  async setup(u) { await newRoom(u, 3); },

  dice: [
    // Every d100 face equally likely, through the real die (no set faces): detail rolls give two
    // faces a tap (Sock Drawer pairs, §9 / ruling A10).
    { id: "d100-faces", rule: "meaning-pair", rolls: 600,
      async prepare(u) { await searchable(u); await searchWith(u, [10]); await u.eval(() => { window.__pbRealDice = true; }); await onSearch(u); await u.tap("detail-open"); },
      async roll(u) { await u.tap("detail-roll", { where: { table: "sock" } }); const all = await u.all("detail"); return all[all.length - 1]; },
      value: (r) => R.list(r.rolls).map(Number), expect: { faces: 100 } },
    // A Random Event on a double: 9 of the 100 faces (11, 22 … 99), One-Page Mythic.
    { id: "event-odds", rule: "mythic-event", rolls: 300,
      async prepare(u) { await searchable(u); await u.eval(() => { window.__pbRealDice = true; }); await u.tap("plus"); await u.tap("plus-row", { where: { label: "Ask the GM" } }); },
      roll: (u) => askGM(u), expect: { p: () => 0.09, hit: (a) => !!a.eventRolls } },
    { id: "ask-faces", rule: "mythic-event", from: "event-odds", value: (a) => Number(a.roll), expect: { faces: 100 } },
  ],

  cases: [
    // §4 Room Elements, both edges of every band.
    ...ELEMENT_EDGES.map((roll) => ({
      id: "element-" + roll, kind: "edge", rule: "element-table", cite: BOOK + " — §4 Room Elements (d100)",
      async run(u) { await searchable(u); return searchWith(u, [roll]); },
      expect: (f) => [...is(f.element, R.elementFor(roll).id, "Room Elements roll " + roll), ...msg(R.find(f))],
    })),
    // §4 Multi-Element: exactly two; a repeat or another Multi-Element is Expected (rulings A3, A4).
    { id: "multi-96-two", kind: "edge", rule: "multi-element", cite: BOOK + " — §4; ruling A3",
      async run(u) { await searchable(u); return searchWith(u, [96, 45, 85]); },
      expect: (f) => [...is(f.sub, "45:enhanced,85:random", "Multi-Element 96 then 45, 85"), ...msg(R.find(f))] },
    { id: "multi-100-nested", kind: "edge", rule: "multi-substitute", cite: BOOK + " — §4; ruling A4",
      async run(u) { await searchable(u); return searchWith(u, [100, 97, 20]); },
      expect: (f) => [...is(f.sub.split(",").map((s) => s.split(":").slice(0, 2).join(":")).join(","), "97:expected,20:expected", "Multi-Element, a nested Multi then Expected"), ...msg(R.find(f))] },
    { id: "multi-repeat", kind: "edge", rule: "multi-substitute", cite: BOOK + " — §4; ruling A4",
      async run(u) { await searchable(u); return searchWith(u, [98, 68, 70]); },
      expect: (f) => [...is(f.sub.split(",").map((s) => s.split(":").slice(0, 2).join(":")).join(","), "68:fortunate,70:expected", "Multi-Element, Fortunate repeated"), ...msg(R.find(f))] },
    // §5: the General Area takes one roll, at any budget (rulings A1, A12) — even before any Area.
    { id: "general-first", kind: "edge", rule: "general-once", cite: BOOK + " — §5; rulings A1, A12",
      async run(u) { await searchable(u); const f = await searchWith(u, [33], true); return { f, state: await u.read("room-state") }; },
      expect: ({ f, state }) => [...is(f.element, "expected", "General Area roll 33"), ...is(state.general, "1", "General Area searched")] },
    // §4/§5: complete flips on the last roll, not before (ruling A14).
    { id: "complete-last", kind: "edge", rule: "room-complete", cite: BOOK + " — §4, §5; ruling A14",
      async run(u) { await searchable(u); const seen = [];
        for (const r of [5, 15, 25]) { await searchWith(u, [r]); seen.push((await u.read("room-state")).complete); }
        await searchWith(u, [35], true); seen.push((await u.read("room-state")).complete); return seen.join(""); },
      expect: (s) => is(s, "0001", "complete after each of 4 searches") },
    // §3 / §9: both ends of each Meaning table, and a double kept (ruling A10).
    { id: "descriptors-ends", kind: "edge", rule: "descriptor-table", cite: BOOK + " — §3",
      async run(u) { await walkAll(u, [1, 100, 63]); return u.all("keyword-step"); },
      expect: (steps) => steps.flatMap((s) => msg(R.keyword(s.roll, s.word))) },
    { id: "sock-ends-double", kind: "edge", rule: "meaning-pair", cite: BOOK + " — §9; ruling A10",
      async run(u) { await searchable(u); await searchWith(u, [10]); await onSearch(u); await u.tap("detail-open");
        await u.dice(D(1, 100)); await u.tap("detail-roll", { where: { table: "sock" } });
        await u.dice(D(57, 57)); await u.tap("detail-roll", { where: { table: "sock" } }); return u.all("detail"); },
      expect: (ds) => [...ds.flatMap((d) => msg(R.meaningPair(d))), ...is(ds[ds.length - 1].doubled, "1", "Sock Drawer 57, 57 kept as a double")] },
    // One-Page Mythic: the double digit fires a Random Event; 10 and 100 are not doubles.
    ...[[11, true], [99, true], [10, false], [100, false]].map(([roll, ev]) => ({
      id: "event-" + roll, kind: "edge", rule: "mythic-event", cite: "One-Page Mythic — Random Events",
      async run(u) { await searchable(u); return askGM(u, ev ? [roll, 30, 40] : [roll]); },
      expect: (a) => is(!!a.eventRolls, ev, "a Random Event on " + roll) })),
    // Ruling A17 (§2: drop only the last keyword; 3–6 Areas, 2–3 at three).
    { id: "drop-keeps-carried", kind: "edge", rule: "drop-last", cite: BOOK + " — §2 step 4; ruling A17",
      async setup(u) { await u.tap("tab", { where: { tab: "play" } }); },
      async run(u) {
        await newRoom(u, 6); await u.dice(D(1, 2, 3, 4, 5, 6));
        for (const step of ["carry", "area", "carry", "area", "carry"]) {
          if (step === "carry") { if (!(await u.has("walk-state", { pending: "1" }))) await u.tap("roll-keyword"); await u.tap("carry-keyword"); }
          else { await u.type("area-name", "A"); await u.tap("make-area"); }
          await u.wait(60);
        }
        await u.tap("drop-keyword"); await u.wait(80);
        return { card: await u.read("keyword"), w: await u.read("walk-state") };
      },
      expect: ({ card, w }) => [...is(card && card.n, "5", "after dropping keyword 6 of a carried 5+6, the card shows"), ...is(w.done, "0", "the walk is finished")] },
    { id: "three-no-drop-below", kind: "edge", rule: "area-range", cite: BOOK + " — §2 Variant; ruling A17",
      async run(u) {
        await u.dice(D(7, 8, 9));
        await u.tap("roll-keyword"); await u.tap("carry-keyword"); await u.type("area-name", "A"); await u.tap("make-area"); await u.wait(60);
        await u.tap("roll-keyword"); await u.wait(60);
        return u.read("keyword");
      },
      expect: (k) => is(k.canDrop, "0", "three keywords, 1+2 combined, dropping 3 (would leave 1 Area) is offered") },
    { id: "three-drop-allowed", kind: "edge", rule: "area-range", cite: BOOK + " — §2 Variant; ruling A17",
      async run(u) {
        await u.dice(D(7, 8, 9));
        for (let i = 0; i < 2; i++) { await u.tap("roll-keyword"); await u.type("area-name", "A" + i); await u.tap("make-area"); await u.wait(60); }
        await u.tap("roll-keyword"); await u.wait(60);
        return u.read("keyword");
      },
      expect: (k) => is(k.canDrop, "1", "three keywords, two Areas made, dropping the last (leaves 2, the §2 minimum) is offered") },
    // §11: the article's two worked examples, keyword by keyword.
    ...[["helen", ["Symbol", "Sparse", "Crammed", "Pristine", "Medicine", "Busy"]],
        ["bunker-23", ["Device", "Information", "Storage", "Wall", "Symbol", "Furniture"]]].map(([id, words]) => ({
      id: "example-" + id, kind: "example", rule: "descriptor-table", cite: BOOK + " — §11 Worked examples",
      async setup(u) { await u.tap("tab", { where: { tab: "play" } }); },
      async run(u) { await newRoom(u, 6); await walkAll(u, words.map(rollOf)); return u.all("keyword-step"); },
      expect: (steps) => steps.map((s, i) => s.word === words[i] ? null : `keyword ${i + 1}: the app says ${s.word}, the example says ${words[i]}`).filter(Boolean) })),
    // §11 Helen's searches: bed Minimized, shelf Multi-Element (Random + Expected), crates Expected,
    // and the General Area Fortunate — with rolls inside each named band.
    { id: "example-helen-searches", kind: "example", rule: "element-table", cite: BOOK + " — §11 Worked examples (Helen)",
      async run(u) { await searchable(u);
        return [await searchWith(u, [58]), await searchWith(u, [97, 88, 12]), await searchWith(u, [20]), await searchWith(u, [68], true)]; },
      expect: (fs) => [...is(fs.map((f) => f.element).join(","), "minimized,multi,expected,fortunate", "Helen's searches"),
        ...is(fs[1].sub.split(",").map((s) => s.split(":")[1]).join("+"), "random+expected", "the shelf's Multi-Element"), ...fs.flatMap((f) => msg(R.find(f)))] },
  ],

  random: [
    // Random walks through the screen with real dice and random choices: every room ends inside
    // the book's range, only the final keyword is ever dropped, every word is its table's.
    { id: "random-walks", rule: "area-range", rules: ["one-at-a-time", "descriptor-table", "drop-last", "combine-cap"], count: 30,
      async make(u) {
        await u.eval(() => { window.__pbRealDice = true; });
        const budget = Math.random() < 0.5 ? 6 : 3;
        await newRoom(u, budget);
        for (let g = 0; g < 20; g++) {
          const w = await u.read("walk-state");
          if (w.done === "1") break;
          if (w.pending === "0") { await u.tap("roll-keyword"); await u.wait(40); continue; }
          const k = await u.read("keyword");
          const r = Math.random();
          if (k.canDrop === "1" && r < 0.4) await u.tap("drop-keyword");
          else if (k.canCarry === "1" && r < 0.6) await u.tap("carry-keyword");
          else { await u.type("area-name", "A"); await u.tap("make-area"); }
          await u.wait(40);
        }
        return { w: await u.read("walk-state"), steps: await u.all("keyword-step") };
      },
      check: ({ w, steps }) => [...msg(R.walkDone(w)), ...steps.filter((s) => s.roll).flatMap((s) => msg(R.keyword(s.roll, s.word))),
        ...steps.filter((s) => s.use === "dropped" && s.n !== w.budget).map((s) => `keyword ${s.n} of ${w.budget} was dropped; only the last may be (ruling A8, A17)`)] },
  ],

  // Planted changes to the numbers the book defines: each must be caught by a case above.
  data: [
    { file: "data.js", pattern: 'id: "expected", min: \\d+, max: (\\d+)' },
    { file: "data.js", pattern: 'id: "enhanced", min: (\\d+)' },
    { file: "data.js", pattern: 'id: "enhanced", min: \\d+, max: (\\d+)' },
    { file: "data.js", pattern: 'id: "minimized", min: (\\d+)' },
    { file: "data.js", pattern: 'id: "minimized", min: \\d+, max: (\\d+)' },
    { file: "data.js", pattern: 'id: "fortunate", min: (\\d+)' },
    { file: "data.js", pattern: 'id: "fortunate", min: \\d+, max: (\\d+)' },
    { file: "data.js", pattern: 'id: "unfortunate", min: (\\d+)' },
    { file: "data.js", pattern: 'id: "unfortunate", min: \\d+, max: (\\d+)' },
    { file: "data.js", pattern: 'id: "random", min: (\\d+)' },
    { file: "data.js", pattern: 'id: "random", min: \\d+, max: (\\d+)' },
    { file: "data.js", pattern: 'id: "multi", min: (\\d+)' },
    { file: "data.js", pattern: "export const MAX_COMBINE = (\\d+);" },
    { file: "data.js", pattern: 'keywords: 6, label: "Six keywords", areas: \\[(\\d+)' },
    { file: "data.js", pattern: 'keywords: 3, label: "Three keywords", areas: \\[(\\d+)' },
  ],
};

// Shared with ui.js: the same ways of getting somewhere through the screen.
module.exports.helpers = { D, newRoom, walkAll, toSearch, onSearch, searchWith, askGM };
