/* Room Crafter referee — every expected result is worked out from the RULEBOOK, never from the
   app's code. The rulebook here is docs/room-crafter-rules.md, the project's distilled copy of
   Mythic Magazine Vol. 69, "Variations: Single Room Explorations"; its tables are parsed at load
   time, so the referee and the app share no data. Rulings A1–A16 (docs/STAGE-A-CHECKPOINT.md,
   signed off) settle the book's ambiguities and are cited where used.

   Each check returns a list of findings; index.js reports them with ctx.verify(bot, ruleId, …). */
const fs = require("fs");
const path = require("path");

const BOOK = path.join(__dirname, "..", "..", "..", "docs", "room-crafter-rules.md");
const book = fs.readFileSync(BOOK, "utf8");

// A two-column "| # | Keyword | # | Keyword |" table under a heading → { roll: word }.
function keywordTable(heading) {
  const start = book.indexOf(heading);
  if (start < 0) throw new Error("rulebook: no section " + heading);
  const rows = book.slice(start).split("\n").slice(1);
  const out = {};
  let seen = false;
  for (const line of rows) {
    if (/^## /.test(line) && seen) break;
    const m = line.match(/^\|\s*(\d+)\s*\|\s*([^|]+?)\s*\|\s*(\d+)\s*\|\s*([^|]+?)\s*\|/);
    if (m) { seen = true; out[+m[1]] = m[2]; out[+m[3]] = m[4]; }
  }
  return out;
}
const DESCRIPTORS = keywordTable("## 3. Room Descriptors Meaning Table");
const SOCK = keywordTable("## 9. Sock Drawer Meaning Table");

// §4 Room Elements: "| 1–40 | **Expected** — …".
const ELEMENT_IDS = { "Expected": "expected", "Enhanced Expected": "enhanced", "Minimized Expected": "minimized",
  "Fortunate": "fortunate", "Unfortunate": "unfortunate", "Random": "random", "Multi-Element": "multi" };
const ELEMENTS = [];
for (const line of book.slice(book.indexOf("### Room Elements (d100)")).split("\n")) {
  const m = line.match(/^\|\s*(\d+)[–-](\d+)\s*\|\s*\*\*([^*]+)\*\*/);
  if (m) ELEMENTS.push({ min: +m[1], max: +m[2], name: m[3].trim(), id: ELEMENT_IDS[m[3].trim()] });
  if (ELEMENTS.length && /^## /.test(line)) break;
}
// §2 and §5: budgets and Area ranges. Six keywords → 3–6 Areas; three → 2–3.
const AREA_RANGE = { 6: [3, 6], 3: [2, 3] };

const num = (v) => (v === undefined || v === null || v === "" ? null : Number(v));
const elementFor = (roll) => ELEMENTS.find((e) => roll >= e.min && roll <= e.max) || null;
const list = (s, sep = ",") => (s ? String(s).split(sep).filter((x) => x !== "") : []);

// R1/T1 — a keyword is the Room Descriptors entry for its roll (§3).
function keyword(roll, word) {
  const want = DESCRIPTORS[num(roll)];
  if (!want) return [{ message: `A keyword roll of ${roll} is off the d100 table` }];
  return want === word ? [] : [{ message: `Keyword roll ${roll}: the app says "${word}", Room Descriptors §3 says "${want}"` }];
}

// R11/R13/R14 — a search is the Room Elements band for its roll (§4); a Multi-Element expands to
// exactly two sub-Elements (ruling A3), each its own band unless it is another Multi-Element or a
// repeat of the one before, which is treated as Expected (§4, ruling A4).
function find(r) {
  const out = [];
  const roll = num(r.roll);
  const band = elementFor(roll);
  if (!band) return [{ message: `A Room Elements roll of ${r.roll} is off the d100 table` }];
  if (band.id !== r.element) out.push({ message: `Room Elements roll ${roll}: the app says ${r.element}, §4 says ${band.id} (${band.min}–${band.max})` });
  const subs = list(r.sub).map((s) => { const [roll2, id, was] = s.split(":"); return { roll: num(roll2), id, was }; });
  if (band.id === "multi") {
    if (subs.length !== 2) out.push({ message: `Multi-Element on ${roll} gave ${subs.length} sub-Elements; §4 and ruling A3 say exactly two` });
    const prior = [];
    for (const s of subs) {
      const b = elementFor(s.roll);
      if (!b) { out.push({ message: `A Multi-Element sub-roll of ${s.roll} is off the table` }); continue; }
      const want = b.id === "multi" || prior.includes(b.id) ? "expected" : b.id;
      if (s.id !== want) out.push({ message: `Multi-Element sub-roll ${s.roll} (${b.name}${prior.length ? ", after " + prior.join(" + ") : ""}): the app says ${s.id}, §4 / ruling A4 say ${want}` });
      prior.push(s.id);
    }
  } else if (subs.length) {
    out.push({ message: `A ${band.name} search (roll ${roll}) carries ${subs.length} sub-Elements; only Multi-Element expands (§4)` });
  }
  return out;
}

// R17/R18 — a Meaning pair on Room Descriptors (§3) or Sock Drawer (§9): two rolls, one word each,
// doubles kept (ruling A10).
function meaningPair(m) {
  const table = m.table === "descriptors" ? DESCRIPTORS : m.table === "sock" ? SOCK : null;
  if (!table) return [];          // Mythic's Discover Meaning: see the "mythic-meaning" gap in rules
  const rolls = list(m.rolls).map(Number), words = list(m.words, "|");
  const out = [];
  if (rolls.length !== 2) out.push({ message: `A ${m.table} Meaning roll gave ${rolls.length} words; ruling A10 rolls them in pairs` });
  rolls.forEach((r, i) => { if (table[r] !== words[i]) out.push({ message: `${m.table} roll ${r}: the app says "${words[i]}", the table says "${table[r]}"` }); });
  return out;
}

// R4/R6 — the walk ends with an Area count inside the budget's range (§2), and combining stops at
// two keywords (ruling A7, which is what keeps six keywords at three Areas or more).
function walkDone(w) {
  const [lo, hi] = AREA_RANGE[num(w.budget)] || [null, null];
  const n = num(w.areas);
  if (lo === null) return [{ message: `A keyword budget of ${w.budget}: the book has six (§2) or three (§2, variant)` }];
  return n >= lo && n <= hi ? [] : [{ message: `${w.budget} keywords gave ${n} Areas; §2 says ${lo}–${hi}` }];
}
function carryCap(pendingCount, canCarry) {
  return pendingCount >= 2 && canCarry ? [{ message: "Two keywords are already combined and the app still offers to carry; ruling A7 caps a combination at two" }] : [];
}
function dropOnlyLast(n, budget, canDrop) {
  const last = num(n) === num(budget);
  return canDrop && !last ? [{ message: `"Drop" is offered on keyword ${n} of ${budget}; §2 and ruling A8 allow dropping only the last` }] : [];
}

// R19/R20/R21 — the room's state from what has been searched (§4, §5, ruling A14).
function roomState(s) {
  const out = [];
  const areas = num(s.areas), searched = num(s.searched), total = num(s.total);
  if (total !== areas + 1) out.push({ message: `${areas} Areas make ${total} explorable places; §5 says every room has exactly one General Area (${areas + 1})` });
  const complete = searched === total;
  if ((s.complete === "1") !== complete) out.push({ message: `${searched} of ${total} searched: the app says ${s.complete === "1" ? "complete" : "not complete"}, §4 says ${complete ? "complete" : "not complete"}` });
  return out;
}

module.exports = { DESCRIPTORS, SOCK, ELEMENTS, AREA_RANGE, elementFor, keyword, find, meaningPair, walkDone, carryCap, dropOnlyLast, roomState, num, list };
