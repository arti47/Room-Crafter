// Harness A — parse gate, rules invariants, table completeness.
// Every row of CLAUDE.md §5's Test column has a check here.
import "./env.mjs";
import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import { resetStorage } from "./env.mjs";

let pass = 0, fail = 0;
const failures = [];
function check(name, fn) {
  try { fn(); pass++; }
  catch (e) { fail++; failures.push(name + " — " + e.message); }
}
function eq(a, b, msg) {
  const A = JSON.stringify(a), B = JSON.stringify(b);
  if (A !== B) throw new Error((msg || "") + " expected " + B + ", got " + A);
}
function ok(v, msg) { if (!v) throw new Error(msg || "expected truthy"); }

// ── Parse gate: a missing paren in a screen module is a screen that never
// renders and a test run that hangs. One second, every time, by filename.
const sources = [
  ...readdirSync("src").filter(f => f.endsWith(".js")).map(f => "src/" + f),
  "data.js", "data-house-roomtypes.js", "data-mythic.js", "data-playtest.js", "service-worker.js"
];
for (const f of sources) {
  check("parses: " + f, () => { execFileSync("node", ["--check", f], { stdio: "pipe" }); });
}

const data = await import("../data.js");
const rules = await import("../src/rules.js");
const derived = await import("../src/derived.js");
const store = await import("../src/store.js");
const roller = await import("../src/roller.js");
const wizard = await import("../src/wizard.js");
const lifecycle = await import("../src/lifecycle.js");
const house = await import("../data-house-roomtypes.js");
const mythic = await import("../src/mythic.js");
const mdata = await import("../data-mythic.js");

// ── Tables (T1–T5) ───────────────────────────────────────────────────────────
check("B-4 an unsearched room's badge never claims it was described", () => {
  const room = { areas: [{ id: "a", name: "x" }], keywords: [], budget: 6 };
  const label = derived.STATE_LABEL[derived.searchState(room)];
  if (/describ/i.test(label)) throw new Error(label);
});
check("T1 Room Descriptors has 100 unique rows", () => {
  eq(data.ROOM_DESCRIPTORS.length, 100);
  eq(new Set(data.ROOM_DESCRIPTORS).size, 100);
});
check("T2 Sock Drawer has 100 unique rows", () => {
  eq(data.SOCK_DRAWER.length, 100);
  eq(new Set(data.SOCK_DRAWER).size, 100);
});
check("tables are alphabetical within each column half (recovery check)", () => {
  for (const t of [data.ROOM_DESCRIPTORS, data.SOCK_DRAWER]) {
    const a = t.slice(0, 50), b = t.slice(50);
    eq(a, [...a].sort());
    eq(b, [...b].sort());
  }
});
check("T3 every d100 value resolves to exactly one Element band", () => {
  for (let i = 1; i <= 100; i++) {
    const hits = data.ROOM_ELEMENTS.filter(b => i >= b.min && i <= b.max);
    eq(hits.length, 1, "roll " + i + ":");
    ok(rules.elementFor(i));
  }
});
check("T3 band widths match the published table", () => {
  const w = {};
  for (const b of data.ROOM_ELEMENTS) w[b.id] = b.max - b.min + 1;
  eq(w, { expected: 40, enhanced: 10, minimized: 15, fortunate: 5, unfortunate: 10, random: 15, multi: 5 });
});
check("T1/T2 keyword lookup is 1-indexed at both ends", () => {
  eq(rules.keywordFor(1), "Active");
  eq(rules.keywordFor(100), "Wrecked");
  eq(rules.meaningWordFor("sock", 1), "Amusing");
  eq(rules.meaningWordFor("sock", 100), "Yellow");
});
check("T5 budgets carry the Area ranges the article states", () => {
  eq(rules.budget(6).areas, [3, 6]);
  eq(rules.budget(3).areas, [2, 3]);
});
check("T6 every rules-library entry has a body and a citation", () => {
  for (const r of data.RULES_LIBRARY) { ok(r.body.length > 40, r.id); ok(r.cite, r.id); }
});

// ── One-Page Mythic (R31–R36) ────────────────────────────────────────────────
check("T11 every Odds row covers 1–100 exactly once", () => {
  eq(mdata.ODDS.length, 9);
  for (const row of mdata.ODDS) {
    const bands = [row.exYes, row.yes, row.no, row.exNo];
    eq(bands[0][0], 1, row.id + " does not start at 1:");
    eq(bands[3][1], 100, row.id + " does not end at 100:");
    for (let i = 1; i <= 100; i++) {
      const hits = bands.filter(b => i >= b[0] && i <= b[1]);
      eq(hits.length, 1, row.id + " at " + i + ":");
    }
  }
});
check("R31 the chart resolves at every band boundary", () => {
  // Spot the edges the transcription is most likely to have got wrong.
  eq(mythic.answerFor("fifty", 10).id, "exYes");
  eq(mythic.answerFor("fifty", 11).id, "yes");
  eq(mythic.answerFor("fifty", 50).id, "yes");
  eq(mythic.answerFor("fifty", 51).id, "no");
  eq(mythic.answerFor("fifty", 90).id, "no");
  eq(mythic.answerFor("fifty", 91).id, "exNo");
  eq(mythic.answerFor("certain", 90).id, "yes");
  eq(mythic.answerFor("certain", 91).id, "no");
  eq(mythic.answerFor("impossible", 2).id, "exYes");
  eq(mythic.answerFor("impossible", 3).id, "yes");
  eq(mythic.answerFor("impossible", 11).id, "no");
  for (const row of mdata.ODDS) for (let i = 1; i <= 100; i++) ok(mythic.answerFor(row.id, i));
});
check("R31 better odds never make a Yes less likely", () => {
  // The chart is ordered Certain → Impossible; Yes-or-better must shrink
  // monotonically down the rows, which is the cheapest check that the nine
  // rows were not transposed during transcription.
  const yesOrBetter = mdata.ODDS.map(r => r.yes[1]);
  for (let i = 1; i < yesOrBetter.length; i++) {
    ok(yesOrBetter[i] < yesOrBetter[i - 1],
      mdata.ODDS[i].name + " is not worse than " + mdata.ODDS[i - 1].name);
  }
});
check("R32 a double fires a Random Event, and nothing else does", () => {
  const doubles = [11, 22, 33, 44, 55, 66, 77, 88, 99];
  for (let i = 1; i <= 100; i++) eq(mythic.isRandomEvent(i), doubles.includes(i), "roll " + i + ":");
  eq(mythic.isRandomEvent(100), false);   // 100 is not a double
});
check("T12 Discover Meaning covers 1–100 in fifty bands of two", () => {
  eq(mdata.DISCOVER_MEANING.length, 50);
  for (let i = 1; i <= 100; i++) {
    const hits = mdata.DISCOVER_MEANING.filter(r => i >= r.min && i <= r.max);
    eq(hits.length, 1, "roll " + i + ":");
    ok(mythic.meaningRowFor(i).action && mythic.meaningRowFor(i).description);
  }
  for (const col of ["action", "description"]) {
    const v = mdata.DISCOVER_MEANING.map(r => r[col]);
    eq(new Set(v).size, 50, col + " has duplicates:");
    const sorted = [...v].sort((a, b) => a.toLowerCase() < b.toLowerCase() ? -1 : a.toLowerCase() > b.toLowerCase() ? 1 : 0);
    eq(v, sorted, col + " is not alphabetical — the recovery check:");
  }
});
check("R33 Discover Meaning returns one word per column asked for", () => {
  const room = walk(freshRoom(3), () => "area");
  const m = mythic.discoverMeaning(room);
  eq(m.words.length, 2);
  eq(m.columns, ["action", "description"]);
  eq(m.tableName, "Discover Meaning");
  ok(mdata.DISCOVER_MEANING.some(r => r.action === m.words[0]));
  ok(mdata.DISCOVER_MEANING.some(r => r.description === m.words[1]));
});
check("R34 another word appends rather than replacing", () => {
  const room = walk(freshRoom(3), () => "area");
  const m = mythic.discoverMeaning(room);
  const first = [...m.words];
  mythic.anotherWord(room, m, "action");
  eq(m.words.length, 3);
  eq(m.words.slice(0, 2), first);
  eq(m.columns.length, 3);
  eq(m.rolls.length, 3);
});
check("R35 Ask The GM records the odds, the roll and the answer", () => {
  const room = walk(freshRoom(3), () => "area");
  for (let i = 0; i < 300; i++) {
    const res = mythic.ask(room, "fifty", "Is there an encounter?");
    ok(res.roll >= 1 && res.roll <= 100);
    eq(res.answer, mythic.answerFor("fifty", res.roll).id, "roll " + res.roll + ":");
    eq(res.oddsName, "50/50 or Unknown");
    // The event is the same roll read twice, never a second question.
    eq(!!res.event, mythic.isRandomEvent(res.roll), "roll " + res.roll + ":");
    if (res.event) eq(res.event.words.length, 2);
  }
});
check("R35 asking writes one Ask The GM roll, plus two only when an event fires", () => {
  const room = walk(freshRoom(3), () => "area");
  for (let i = 0; i < 60; i++) {
    const before = store.rollLog().length;
    const res = mythic.ask(room, "likely", "test");
    eq(store.rollLog().length - before, res.event ? 3 : 1, "roll " + res.roll + ":");
  }
});
check("R36 a Mythic answer reaches the encounter record and the read-aloud text", () => {
  const room = walk(freshRoom(3), () => "area");
  const res = mythic.ask(room, "veryLikely", "Is there an encounter?");
  lifecycle.recordEncounter(room, res.answer, "", res);
  const saved = store.room(room.id);
  eq(saved.encounter.answerName, res.answerName);
  eq(saved.encounter.roll, res.roll);
  eq(saved.encounter.oddsName, "Very Likely");
  const text = store.roomAsText(saved);
  ok(text.includes("Very Likely"), "the odds did not reach the read-aloud text");
  ok(text.includes(String(res.roll)));
});
check("R36 a hidden search keeps its Mythic answer through normalization", () => {
  const room = walk(freshRoom(3), () => "area");
  const res = mythic.ask(room, "unlikely", "Is something hidden found?");
  lifecycle.recordHidden(room, "Is something hidden found?", res.answer, "a loose board", res);
  const saved = store.room(room.id);
  eq(saved.hidden.length, 1);
  eq(saved.hidden[0].oddsName, "Unlikely");
  eq(saved.hidden[0].roll, res.roll);
  eq(saved.hidden[0].note, "a loose board");
});
check("recording an answer without Mythic leaves the roll fields empty", () => {
  const room = walk(freshRoom(3), () => "area");
  lifecycle.recordEncounter(room, "yes", "rolled it myself");
  const e = store.room(room.id).encounter;
  eq(e.roll, null);
  eq(e.oddsName, null);
  eq(e.event, null);
  eq(e.answerName, "Yes");
});

// ── Dice (R29) ───────────────────────────────────────────────────────────────
const core = await import("../src/core.js");
check("R29 d100 stays in range and reaches both ends", () => {
  const seen = new Set();
  for (let i = 0; i < 20000; i++) {
    const v = core.d100();
    ok(v >= 1 && v <= 100 && Number.isInteger(v), "out of range: " + v);
    seen.add(v);
  }
  ok(seen.size === 100, "only reached " + seen.size + " of 100 faces");
});

// ── Helpers ──────────────────────────────────────────────────────────────────
function freshRoom(budget = 6) {
  resetStorage();
  const c = store.createCrawl("Test");
  return store.createRoom(c.id, { label: "Test room", roomType: "Cell" }, budget);
}
function walk(room, strategy) {
  // strategy(pendingWords, index) -> "area" | "carry" | "drop"
  let guard = 0;
  while (!wizard.isWalkDone(room) && guard++ < 40) {
    if (wizard.pending(room).length === 0) { wizard.rollNext(room); continue; }
    const move = strategy(wizard.pending(room), room);
    if (move === "carry" && wizard.canCarry(room)) wizard.carryForward(room);
    else if (move === "drop" && wizard.canDrop(room)) wizard.dropLast(room);
    else wizard.makeArea(room, "Area " + ((room.areas || []).length + 1));
  }
  return room;
}

// ── Wizard (R1–R8) ───────────────────────────────────────────────────────────
check("R1 keywords arrive one at a time, numbered in order", () => {
  const room = freshRoom(6);
  for (let i = 1; i <= 6; i++) {
    if (wizard.pending(room).length) wizard.makeArea(room, "A" + i);
    const before = room.keywords.length;
    const r = wizard.rollNext(room);
    if (!r.ok) break;
    eq(room.keywords.length, before + 1);
    eq(room.keywords[room.keywords.length - 1].n, before + 1);
  }
  eq(room.keywords.map(k => k.n), [1, 2, 3, 4, 5, 6]);
});
check("R1 rolling past the budget is refused", () => {
  const room = walk(freshRoom(6), () => "area");
  const r = wizard.rollNext(room);
  eq(r.ok, false);
});
check("R2 one keyword can become an Area on its own", () => {
  const room = freshRoom(6);
  wizard.rollNext(room);
  wizard.makeArea(room, "A lantern on a hook");
  eq(room.areas.length, 1);
  eq(room.areas[0].fromKeywords.length, 1);
  eq(room.keywords[0].use, "area");
});
check("R2 an Area with no name is refused — the interpretation is the point", () => {
  const room = freshRoom(6);
  wizard.rollNext(room);
  eq(wizard.makeArea(room, "   ").ok, false);
  eq(room.areas.length, 0);
});
check("R3 a carried pair makes one Area and consumes both keywords", () => {
  const room = freshRoom(6);
  wizard.rollNext(room);
  wizard.carryForward(room);
  eq(wizard.pending(room).length, 2);
  wizard.makeArea(room, "Crates jammed by the bed");
  eq(room.areas.length, 1);
  eq(room.areas[0].fromKeywords, [1, 2]);
  eq(room.keywords[0].use, "combined");
  eq(room.keywords[1].use, "area");
});
check("R4 combining stops at two, and the refusal cites the rule", () => {
  const room = freshRoom(6);
  wizard.rollNext(room);
  wizard.carryForward(room);
  const r = wizard.carryForward(room);
  eq(r.ok, false);
  eq(r.ruleId, "combine-cap");
  eq(wizard.canCarry(room), false);
});
check("R4 six keywords never yield fewer than three Areas, however you walk", () => {
  for (let i = 0; i < 200; i++) {
    const room = walk(freshRoom(6), () => (Math.random() < 0.5 ? "carry" : "area"));
    ok(room.areas.length >= 3 && room.areas.length <= 6,
      "got " + room.areas.length + " Areas from six keywords");
  }
});
// Ruling A17 (§2, owner 2026-12-15): every way through the walk — make, carry or
// drop at each step — ends inside the book's range, and Drop only ever removes
// the final keyword. Exhaustive over all choice sequences, both budgets.
check("A17 every carry/make/drop path ends in the book's Area range, and only the final keyword is ever dropped", () => {
  for (const budget of [6, 3]) {
    const [lo, hi] = budget === 6 ? [3, 6] : [2, 3];
    const explore = (choices) => {
      const room = freshRoom(budget);
      let i = 0;
      for (let guard = 0; guard < 30 && !derived.isWalkDone(room); guard++) {
        if (!wizard.pending(room).length) { ok(wizard.rollNext(room).ok); continue; }
        const opts = ["area", ...(wizard.canCarry(room) ? ["carry"] : []), ...(wizard.canDrop(room) ? ["drop"] : [])];
        const c = choices[i++];
        if (c === undefined) return opts;              // branch here
        if (!opts.includes(c)) return null;            // not offered: a dead branch
        if (c === "area") ok(wizard.makeArea(room, "A").ok);
        else if (c === "carry") ok(wizard.carryForward(room).ok);
        else ok(wizard.dropLast(room).ok);
      }
      ok(derived.isWalkDone(room), "walk never ended: " + choices.join(","));
      ok(room.areas.length >= lo && room.areas.length <= hi, budget + " keywords, " + choices.join(",") + " → " + room.areas.length + " Areas");
      room.keywords.filter(k => k.use === "dropped").forEach(k => eq(k.n, budget, "dropped keyword"));
      return true;
    };
    const stack = [[]];
    let paths = 0;
    while (stack.length) {
      const c = stack.pop();
      const r = explore(c);
      if (Array.isArray(r)) for (const o of r) stack.push([...c, o]);
      else if (r === true) paths++;
    }
    ok(paths > 3, "only " + paths + " paths for " + budget);
  }
});
check("R5 dropping is refused until the final keyword", () => {
  const room = freshRoom(6);
  for (let i = 1; i <= 5; i++) {
    wizard.rollNext(room);
    eq(wizard.canDrop(room), false, "step " + i + ":");
    eq(wizard.dropLast(room).ok, false);
    wizard.makeArea(room, "A" + i);
  }
  wizard.rollNext(room);
  eq(wizard.canDrop(room), true);
  eq(wizard.dropLast(room).ok, true);
  eq(room.keywords[5].use, "dropped");
  eq(room.areas.length, 5);
});
check("R6/R7 a three-keyword room walks three steps and yields two or three Areas", () => {
  for (let i = 0; i < 100; i++) {
    const room = walk(freshRoom(3), () => (Math.random() < 0.5 ? "carry" : "area"));
    eq(room.keywords.length, 3);
    ok(room.areas.length >= 2 && room.areas.length <= 3, "got " + room.areas.length);
  }
});
check("R6 derived Area counts match the record", () => {
  const room = walk(freshRoom(6), () => "area");
  eq(derived.areaCount(room), 6);
  eq(derived.totalExplorable(room), 7); // Areas + the General Area
});

// ── Searching (R11–R21) ──────────────────────────────────────────────────────
check("R11 an Area takes exactly one roll, and the second is refused", () => {
  const room = walk(freshRoom(6), () => "area");
  const id = room.areas[0].id;
  const first = roller.searchArea(room, id);
  eq(first.ok, true);
  const second = roller.searchArea(room, id);
  eq(second.ok, false);
  eq(second.ruleId, "search");
  eq(derived.canSearchArea(room, id), false);
});
check("R12 a new room clears the search flags — and nothing else does", () => {
  const room = walk(freshRoom(6), () => "area");
  for (const a of room.areas) roller.searchArea(room, a.id);
  roller.searchGeneralArea(room);
  ok(derived.isComplete(room));
  const next = lifecycle.newRoom(room.crawlId, { label: "Next" }, 6);
  eq(derived.searchedAreas(next), 0);
  eq(derived.generalDone(next), false);
  // the finished room is untouched by the boundary
  const reread = store.room(room.id);
  ok(derived.isComplete(reread));
});
check("R13 Multi-Element always expands to exactly two sub-Elements", () => {
  const room = walk(freshRoom(6), () => "area");
  let multis = 0;
  for (let i = 0; i < 3000; i++) {
    const find = { roll: 100 };
    // drive the real path: search a fresh room's Area repeatedly
    const r2 = walk(freshRoom(3), () => "area");
    const res = roller.searchArea(r2, r2.areas[0].id);
    if (res.find.elementId === "multi") {
      multis++;
      eq(res.find.sub.length, 2, "multi produced the wrong number of sub-elements:");
      for (const s of res.find.sub) ok(s.elementId !== "multi", "a sub-element was Multi-Element");
    } else {
      eq(res.find.sub.length, 0);
    }
    if (multis > 60) break;
  }
  ok(multis > 0, "no Multi-Element came up in the sample");
});
check("R14 a repeat or a nested Multi-Element becomes Expected", () => {
  // Deterministic: the substitution rule without dice.
  const multiRoll = 98, expectedRoll = 10, fortunateRoll = 68;
  eq(roller.resolveSubBand(multiRoll, []).band.id, "expected");
  eq(roller.resolveSubBand(multiRoll, []).substituted, "Multi-Element");
  eq(roller.resolveSubBand(fortunateRoll, ["fortunate"]).band.id, "expected");
  eq(roller.resolveSubBand(fortunateRoll, ["fortunate"]).substituted, "Fortunate");
  eq(roller.resolveSubBand(expectedRoll, []).band.id, "expected");
  eq(roller.resolveSubBand(expectedRoll, []).substituted, null);
  eq(roller.resolveSubBand(fortunateRoll, ["expected"]).band.id, "fortunate");
});
check("R17 Random asks for a Meaning pair, and only then stops asking", () => {
  const room = walk(freshRoom(6), () => "area");
  const find = { elementId: "random", sub: [], meaning: null };
  eq(roller.needsMeaning(find), true);
  find.meaning = roller.rollMeaningPair(room, "sock");
  eq(roller.needsMeaning(find), false);
  const nested = { elementId: "multi", sub: [{ elementId: "random" }, { elementId: "expected" }], meaning: null };
  eq(roller.needsMeaning(nested), true);
});
check("R18 a Meaning pair is two words from the chosen table, doubles kept", () => {
  const room = walk(freshRoom(3), () => "area");
  // A double is 1 in 100, so 400 pairs miss one 1.8% of the time (H-15);
  // 2,000 pairs miss one about twice in a billion.
  let doubles = 0;
  for (let i = 0; i < 2000; i++) {
    const m = roller.rollMeaningPair(room, "sock");
    eq(m.words.length, 2);
    eq(m.tableName, "Sock Drawer");
    for (const w of m.words) ok(data.SOCK_DRAWER.includes(w), "not a Sock Drawer word: " + w);
    if (m.words[0] === m.words[1]) { doubles++; ok(m.doubled === true); }
  }
  ok(doubles > 0, "no doubles in 2000 pairs — they are being re-rolled somewhere");
});
check("R19 the General Area needs no prerequisite and takes one roll", () => {
  const room = walk(freshRoom(6), () => "area");
  eq(derived.canSearchGeneral(room), true);        // nothing searched yet
  eq(roller.searchGeneralArea(room).ok, true);
  const again = roller.searchGeneralArea(room);
  eq(again.ok, false);
  eq(again.ruleId, "general-area");
});
check("R19/A12 a three-keyword room still gets exactly one General Area", () => {
  const room = walk(freshRoom(3), () => "area");
  eq(derived.totalExplorable(room), room.areas.length + 1);
  eq(roller.searchGeneralArea(room).ok, true);
  eq(roller.searchGeneralArea(room).ok, false);
});
check("R20 complete flips on the last roll, not before", () => {
  const room = walk(freshRoom(6), () => "area");
  for (const a of room.areas) {
    roller.searchArea(room, a.id);
    eq(derived.isComplete(room), false, "complete before the General Area:");
  }
  roller.searchGeneralArea(room);
  eq(derived.isComplete(room), true);
});
check("R21 a skipped Area leaves the room described or part searched, never complete", () => {
  const room = walk(freshRoom(6), () => "area");
  eq(derived.searchState(room), "described");
  roller.searchArea(room, room.areas[0].id);
  eq(derived.searchState(room), "searching");
  roller.searchGeneralArea(room);
  eq(derived.isComplete(room), false);
  eq(derived.searchState(room), "searching");
});
check("R22/R23 a room with nothing searched is a legitimate resting state", () => {
  const room = walk(freshRoom(6), () => "area");
  const lines = lifecycle.roomSummary(room);
  ok(lines.some(l => l.includes("0 of")), "summary did not report unsearched Areas");
  eq(derived.searchState(room), "described");
});

check("R18 a detail roll lands on the room, tagged with its Area", () => {
  const room = walk(freshRoom(3), () => "area");
  const id = room.areas[0].id;
  roller.rollDetail(room, "sock", id);
  roller.rollDetail(room, "descriptors", null);
  const saved = store.room(room.id);
  eq(saved.details.length, 2);
  eq(saved.details[0].areaId, id);
  eq(saved.details[1].areaId, null);
  eq(saved.details[0].tableName, "Sock Drawer");
  // and it reaches the read-aloud text, which is the point of keeping it
  ok(store.roomAsText(saved).includes("detail:"));
});
check("R28 the next room joins the same crawl and inherits the budget", () => {
  const room = walk(freshRoom(3), () => "area");
  const next = lifecycle.nextRoom(room, { label: "The next one" });
  eq(next.crawlId, room.crawlId);
  eq(next.budget, 3);
  const order = store.crawl(room.crawlId).rooms;
  eq(order[order.length - 1], next.id);
  eq(store.rooms(room.crawlId).map(r => r.id).indexOf(next.id), order.length - 1);
});
check("R30 a house-aid roll is logged as a house aid", () => {
  const room = walk(freshRoom(3), () => "area");
  const before = store.rollLog().length;
  const types = house.ROOM_TYPES;
  const pick = roller.rollRoomType(room, types);
  ok(types.includes(pick));
  const entry = store.rollLog()[0];
  eq(entry.houseAid, true);
  eq(store.rollLog().length, before + 1);
});

// ── The procedure and the sheet's controls (batch after review) ─────────────
check("the primary action walks the article's order: ask → search → General → finish", () => {
  const room = walk(freshRoom(3), () => "area");
  eq(derived.nextStep(room).step, "ask");
  lifecycle.skipEncounter(room);
  eq(derived.nextStep(room).step, "search");
  eq(derived.nextStep(room).areaId, room.areas[0].id);
  for (const a of room.areas) roller.searchArea(room, a.id);
  eq(derived.nextStep(room).step, "general");
  roller.searchGeneralArea(room);
  eq(derived.nextStep(room).step, "finish");
});
check("skipping the encounter is a permission: it can be un-skipped and asked", () => {
  const room = walk(freshRoom(3), () => "area");
  lifecycle.skipEncounter(room);
  eq(store.room(room.id).encounterSkipped, true);
  lifecycle.clearEncounter(room);
  eq(store.room(room.id).encounterSkipped, false);
  eq(derived.nextStep(room).step, "ask");
  ok(lifecycle.roomSummary({ ...room, encounterSkipped: true }).some(l => /not asked/.test(l)));
});
check("R38 a free question is kept on the room with its odds, roll and any event", () => {
  const room = walk(freshRoom(3), () => "area");
  const res = mythic.ask(room, "unlikely", "Is the strongbox trapped?");
  lifecycle.recordQuestion(room, res, "");
  const q = store.room(room.id).questions[0];
  eq(q.question, "Is the strongbox trapped?");
  eq(q.oddsName, "Unlikely");
  eq(q.roll, res.roll);
  eq(q.answerName, res.answerName);
  ok(store.roomAsText(store.room(room.id)).includes("Is the strongbox trapped?"));
});
check("R26 an Area can be renamed, and what searching found is untouched", () => {
  const room = walk(freshRoom(3), () => "area");
  const id = room.areas[0].id;
  roller.searchArea(room, id);
  const before = JSON.stringify(store.room(room.id).areas[0].search);
  ok(lifecycle.renameArea(room, id, "A better name"));
  eq(store.room(room.id).areas[0].name, "A better name");
  eq(JSON.stringify(store.room(room.id).areas[0].search), before);
  eq(lifecycle.renameArea(room, id, "   "), false);
});
check("R26 Areas can be reordered, the order persists, and the edges refuse", () => {
  const room = walk(freshRoom(6), () => "area");
  const ids = room.areas.map(a => a.id);
  eq(lifecycle.moveArea(room, ids[0], -1), false);
  ok(lifecycle.moveArea(room, ids[0], 1));
  const after = store.room(room.id).areas.map(a => a.id);
  eq(after[0], ids[1]);
  eq(after[1], ids[0]);
  eq(after.slice(2), ids.slice(2));
  eq(lifecycle.moveArea(room, after[after.length - 1], 1), false);
  // the read-aloud text follows the new order
  const text = store.roomAsText(store.room(room.id));
  ok(text.indexOf(room.areas.find(a => a.id === after[0]).name) < text.indexOf(room.areas.find(a => a.id === after[1]).name));
});
check("the face counts are never capped, however much the log forgets", () => {
  const room = walk(freshRoom(3), () => "area");
  resetStorage();
  const c = store.createCrawl("Faces");
  const rm = store.createRoom(c.id, { label: "F" }, 3);
  const n = data.ROLL_LOG_CAP + 150;
  for (let i = 0; i < n; i++) roller.rollMeaningPair(rm, "sock");  // two rolls each
  eq(store.rollLog().length, data.ROLL_LOG_CAP);
  const dist = store.distribution();
  eq(dist.total, n * 2);
  eq(dist.counts.reduce((a, b) => a + b, 0), n * 2);
});
check("face counts survive export, import and undo; clearing the log resets them", () => {
  resetStorage();
  const c = store.createCrawl("Faces");
  const rm = store.createRoom(c.id, { label: "F" }, 3);
  for (let i = 0; i < 30; i++) roller.rollMeaningPair(rm, "sock");
  eq(store.distribution().total, 60);
  const json = store.exportJSON();
  store.wipeAll();
  eq(store.distribution().total, 0);
  store.importJSON(json);
  eq(store.distribution().total, 60);
  store.clearRollLog();
  eq(store.distribution().total, 0);
  store.undo();
  eq(store.distribution().total, 60);
});
check("dead fields are gone: genreNote and crawl.note are not written", () => {
  resetStorage();
  const c = store.createCrawl("X");
  const rm = lifecycle.newRoom(c.id, { label: "Y", genreNote: "should vanish" }, 3);
  eq("genreNote" in store.room(rm.id).context, false);
  eq("note" in store.crawl(c.id), false);
});

// ── Roll log (R29) ───────────────────────────────────────────────────────────
check("R29 one search writes exactly one Element roll to the log", () => {
  const room = walk(freshRoom(3), () => "area");
  const before = store.rollLog().filter(r => r.table === "Room Elements").length;
  const res = roller.searchArea(room, room.areas[0].id);
  const after = store.rollLog().filter(r => r.table === "Room Elements").length;
  eq(after - before, res.find.elementId === "multi" ? 3 : 1);
});
check("R29 every logged roll carries its table, room and result", () => {
  const room = walk(freshRoom(3), () => "area");
  roller.searchArea(room, room.areas[0].id);
  for (const r of store.rollLog()) {
    ok(r.table, "log row with no table");
    ok(typeof r.roll === "number" && r.roll >= 1 && r.roll <= 100, "bad roll in log");
    ok(r.result, "log row with no result");
    ok(r.ts, "log row with no timestamp");
  }
});
check("the roll log is capped", () => {
  const room = walk(freshRoom(3), () => "area");
  for (let i = 0; i < data.ROLL_LOG_CAP + 40; i++) roller.rollMeaningPair(room, "descriptors");
  ok(store.rollLog().length <= data.ROLL_LOG_CAP, "log grew past its cap");
});

// ── Encounter and hidden stubs (R9, R10, R24) ────────────────────────────────
check("R9/R10 the encounter answer is recorded, and can be cleared", () => {
  const room = walk(freshRoom(3), () => "area");
  eq(room.encounter, null);
  lifecycle.recordEncounter(room, "exYes", "a sleeping troll");
  eq(store.room(room.id).encounter.answerName, "Exceptional Yes");
  lifecycle.clearEncounter(room);
  eq(store.room(room.id).encounter, null);
});
check("R24 hidden searches are recorded, not automated", () => {
  const room = walk(freshRoom(3), () => "area");
  lifecycle.recordHidden(room, "Is something hidden found?", "Yes", "a loose board");
  eq(store.room(room.id).hidden.length, 1);
});

check("R25 the multi-room note persists on the record", () => {
  resetStorage();
  const c = store.createCrawl("Test");
  const rm = lifecycle.newRoom(c.id, { label: "The flat", multiRoomNote: "kitchen and the bathroom off it" }, 6);
  eq(store.room(rm.id).context.multiRoomNote, "kitchen and the bathroom off it");
});
check("R27 a room type the house-aid list has never heard of is accepted", () => {
  resetStorage();
  const c = store.createCrawl("Test");
  const rm = lifecycle.newRoom(c.id, { label: "Odd", roomType: "The inside of a whale" }, 6);
  eq(store.room(rm.id).context.roomType, "The inside of a whale");
  eq(store.room(rm.id).context.houseAidType, false);
});

// ── Persistence, migration, export (§6) ──────────────────────────────────────
check("normalization back-fills an old-shape record without crashing", () => {
  const old = JSON.parse(readFileSync("tests/fixtures/old-shape-room.json", "utf8"));
  const r = derived.normalizeRoom(old);
  eq(r.budget, 6);
  eq(r.hidden, []);
  eq(r.areas.length, 2);
  ok(r.areas.every(a => a.id && typeof a.order === "number"));
  eq(r.areas[0].search, null);
  eq(r.context.roomType, "");
  eq(derived.searchState(r), "described");
  eq(r.progress, null);                       // P16 field back-filled
});
check("P16 an old crawl back-fills explorer and goal as empty", () => {
  const c = derived.normalizeCrawl({ id: "c1", name: "Old" });
  eq(c.explorer, ""); eq(c.goal, "");
});
check("P16 progress has a setter, a reader and a clearer — and touches no roll", () => {
  const room = walk(freshRoom(3), () => "area");
  roller.searchArea(room, room.areas[0].id);
  const before = JSON.stringify(room.areas.map(a => a.search));
  eq(lifecycle.setProgress(room, "closer"), "closer");
  eq(store.room(room.id).progress, "closer");
  eq(lifecycle.setProgress(room, "further"), "further");
  eq(lifecycle.setProgress(room, "further"), null);   // the same answer again clears it
  eq(JSON.stringify(room.areas.map(a => a.search)), before);
  const t = lifecycle.progressTally(room.crawlId);
  eq(t.closer + t.same + t.further, 0);
});
check("P16 a journal line is written beside the roll, never over it", () => {
  const room = walk(freshRoom(3), () => "area");
  const r = roller.searchArea(room, room.areas[0].id);
  const roll = r.find.roll, el = r.find.elementId;
  lifecycle.setLine(room, room.areas[0].search, "  a box of wet matches  ");
  const saved = store.room(room.id).areas[0].search;
  eq(saved.note, "a box of wet matches");
  eq(saved.roll, roll); eq(saved.elementId, el);
  ok(store.roomAsText(store.room(room.id)).includes("a box of wet matches"), "the line reaches the read-aloud text");
});
check("export round-trips through import", () => {
  const room = walk(freshRoom(6), () => "area");
  roller.searchArea(room, room.areas[0].id);
  const json = store.exportJSON();
  const roomCount = store.rooms().length;
  store.wipeAll();
  eq(store.rooms().length, 0);
  const res = store.importJSON(json);
  eq(res.ok, true);
  eq(store.rooms().length, roomCount);
  eq(store.room(room.id).areas.length, room.areas.length);
  ok(store.room(room.id).areas[0].search, "the find did not survive the round trip");
});
check("import refuses a file it did not write", () => {
  eq(store.importJSON('{"app":"something-else"}').ok, false);
  eq(store.importJSON("not json at all").ok, false);
});
check("read-aloud text names every Area and the General Area", () => {
  const room = walk(freshRoom(6), () => "area");
  roller.searchGeneralArea(room);
  const text = store.roomAsText(store.room(room.id));
  for (const a of room.areas) ok(text.includes(a.name), "missing Area: " + a.name);
  ok(text.includes("General Area"));
});
check("undo restores the state before a destructive action", () => {
  const room = walk(freshRoom(6), () => "area");
  const id = room.id;
  store.deleteRoom(id);
  eq(store.room(id), null);
  store.undo();
  ok(store.room(id), "undo did not bring the room back");
});
check("the data check repairs a dangling room reference", () => {
  const room = walk(freshRoom(6), () => "area");
  const c = store.crawl(room.crawlId);
  store.updateCrawl(c.id, { rooms: [...c.rooms, "room_does_not_exist"] });
  const repairs = store.checkData();
  ok(repairs.length > 0, "the check reported nothing");
  eq(store.crawl(c.id).rooms.includes("room_does_not_exist"), false);
});

// ── Report ───────────────────────────────────────────────────────────────────
// ── A-97: undo history is bounded by size, and a full browser trims it, never your data.
check("A-97 undo copies stay under the byte cap however long the campaign, newest kept", () => {
  resetStorage();
  const c = store.createCrawl("Big");
  for (let i = 0; i < 40; i++) {
    const r = store.createRoom(c.id, { label: "R" + i, roomType: "x".repeat(4000) }, 6);
    store.snapshot("step " + i);
    ok(r);
  }
  const undo = localStorage.getItem("rc.undo");
  ok(undo.length <= data.UNDO_BYTES + 200000, "undo is " + undo.length + " bytes");
  eq(store.lastUndo().label, "step 39");
});
check("A-97 a save at the storage limit drops old undo steps and still saves the data", () => {
  resetStorage();
  const c = store.createCrawl("Quota");
  for (let i = 0; i < 5; i++) store.snapshot("s" + i);
  const before = JSON.parse(localStorage.getItem("rc.undo")).length;
  const real = localStorage.setItem.bind(localStorage);
  const limit = [...localStorage.map.values()].reduce((a, v) => a + v.length, 0) + 10;
  localStorage.setItem = (k, v) => {
    const total = [...localStorage.map.entries()].reduce((a, [kk, vv]) => a + (kk === k ? 0 : vv.length), 0) + String(v).length;
    if (total > limit) { const e = new Error("QuotaExceededError"); e.name = "QuotaExceededError"; throw e; }
    real(k, v);
  };
  try {
    store.updateCrawl(c.id, { name: "Quota, renamed with a longer name than before" });
    eq(store.crawl(c.id).name, "Quota, renamed with a longer name than before");
    ok(JSON.parse(localStorage.getItem("rc.undo") || "[]").length < before, "undo was not trimmed");
  } finally { localStorage.setItem = real; }
});

// ── Home-screen icons (A-96): iOS ignores an SVG touch icon; Android wants PNGs.
check("A-96 the manifest has 192 and 512 PNG icons and a maskable one, and every file exists", () => {
  const m = JSON.parse(readFileSync("manifest.json", "utf8"));
  const png = m.icons.filter(i => i.type === "image/png");
  ok(png.some(i => i.sizes === "192x192") && png.some(i => i.sizes === "512x512"), "192/512 PNG");
  ok(png.some(i => /maskable/.test(i.purpose)), "maskable PNG");
  for (const i of m.icons) readFileSync(i.src.replace("./", ""));
});
check("A-96 the page names a PNG apple-touch-icon, and the worker caches every icon", () => {
  const html = readFileSync("index.html", "utf8");
  const href = (html.match(/rel="apple-touch-icon"[^>]*href="([^"]+)"/) || [])[1] || "";
  ok(/\.png$/.test(href), "apple-touch-icon is " + href);
  readFileSync(href.replace("./", ""));
  const sw = readFileSync("service-worker.js", "utf8");
  for (const i of JSON.parse(readFileSync("manifest.json", "utf8")).icons) ok(sw.includes('"' + i.src + '"'), i.src + " not in SHELL");
  ok(sw.includes('"' + href + '"'), href + " not in SHELL");
});

// ── Playtest mode (P19): a dev aid, kept honest like everything else ─────────
{
  const pt = await import("../src/playtest.js");
  const { PLAYTEST_STEPS } = await import("../data-playtest.js");
  check("P19 the playtest steps are the script: data-playtest.js is in sync with docs/PLAYTEST.md", () => {
    execFileSync("node", ["tools/gen-playtest.mjs", "--check"], { stdio: "pipe" });
  });
  check("P19 the steps run 1…N with no gap, each with something to do", () => {
    PLAYTEST_STEPS.forEach((s, i) => { eq(s.n, i + 1); ok(s.do.length > 5, "step " + s.n + " empty"); });
  });
  check("P19 crc32 matches the standard check value", () => {
    eq(pt.crc32(new TextEncoder().encode("123456789")), 0xcbf43926);
  });
  const { writeFileSync, mkdtempSync } = await import("node:fs");
  const { tmpdir } = await import("node:os");
  const blob = pt.zip([{ name: "a.txt", bytes: new TextEncoder().encode("hello") }, { name: "dir/b.bin", bytes: new Uint8Array([0, 1, 2, 255]) }]);
  const zp = mkdtempSync(tmpdir() + "/ptz-") + "/t.zip";
  writeFileSync(zp, Buffer.from(await blob.arrayBuffer()));
  check("P19 the zip writer makes an archive unzip accepts, byte for byte", () => {
    execFileSync("unzip", ["-tq", zp]);
    eq(execFileSync("unzip", ["-p", zp, "a.txt"]).toString(), "hello");
    eq(Array.from(execFileSync("unzip", ["-p", zp, "dir/b.bin"])), [0, 1, 2, 255]);
  });
  check("P19 the report leaves out what consent switched off", () => {
    const ss = { id: "x", startedAt: 0, step: 1, results: { 1: { status: "pass", note: "fine", ms: 1000 } }, trail: [{ t: 1, kind: "tap", label: "Go" }], errors: [], shots: [] };
    const all = pt.reportMarkdown(ss, { steps: true, trail: true, errors: true, snapshot: true, shots: true }, null);
    const none = pt.reportMarkdown(ss, { steps: false, trail: false, errors: false, snapshot: false, shots: false }, null);
    ok(/Every step/.test(all) && /Tap trail/.test(all) && /## Errors/.test(all));
    ok(!/Every step/.test(none) && !/Tap trail/.test(none) && !/## Errors/.test(none));
  });
}

console.log("\n" + pass + " passed, " + fail + " failed");
if (fail) {
  for (const f of failures) console.error("  FAIL " + f);
  process.exit(1);
}
