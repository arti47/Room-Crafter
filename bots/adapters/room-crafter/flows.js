/* Room Crafter flows — how a player does each thing, through the screen only (data-bot tags).
   Every rules check goes through ctx.verify with an id from index.js `rules`; the expected values
   come from referee.js (the rulebook), never from the app. */
const R = require("./referee");

const wait = (ctx, ms) => ctx.page.waitForTimeout(ms);
const pick = (ctx, arr) => arr[Math.floor(ctx.rng.next() * arr.length)];
const chance = (ctx, p) => ctx.rng.next() < p;
const DOUBLES = [11, 22, 33, 44, 55, 66, 77, 88, 99];   // One-Page Mythic: a double digit fires a Random Event

const NAMES = ["a shelf of tonics", "a cracked mirror", "the iron stove", "a heap of sacks", "a locked chest",
  "the mural", "a cot under the window", "a rack of tools", "the cold hearth", "a reading desk", "a pool of oil"];
const LINES = ["a tin of brass buttons", "someone was here recently", "it smells of lamp oil", "nothing worth taking",
  "a note in a child's hand", "the hinges are new"];
const ROOMS = [["The scullery", "Kitchen"], ["The vestry", "Chapel"], ["The cell", "Prison"], ["The map room", "Study"],
  ["A flooded passage", "Tunnel"], ["The bathysphere", "Bathysphere"]];

// Style leanings: how often a bot carries a keyword instead of naming it, searches every Area,
// writes a line under a result, asks extra questions. Read from index.js styleHints.
function lean(ctx, bot) { return ((ctx.adapter && ctx.adapter.styleHints) || {})[bot.style] || {}; }

async function settle(ctx) { await wait(ctx, 120); }

// The bottom tabs — the way a player moves between the app's parts.
async function tab(ctx, bot, id) {
  await ctx.need(bot, "tab", { where: { tab: id } }, "The " + id + " tab");
  await settle(ctx);
}

async function stage(ctx, bot, id) {
  if (!(await ctx.screen.has("stage", { stage: id }))) return false;
  await ctx.screen.tap("stage", { where: { stage: id } });
  await settle(ctx);
  return true;
}

// ── A crawl and a room ───────────────────────────────────────────────────────
async function newCrawl(ctx, bot, name) {
  await tab(ctx, bot, "play");
  if (!(await ctx.need(bot, "new-crawl", null, "Start a crawl"))) return false;
  await ctx.screen.type("prompt-field", name);
  await ctx.need(bot, "prompt-ok", null, "Create the crawl");
  await settle(ctx);
  return true;
}

async function setQuest(ctx, bot) {
  if (!(await ctx.screen.has("quest"))) return;
  await ctx.screen.tap("quest");
  await ctx.screen.type("explorer", "Mara, a lamplighter");
  await ctx.screen.type("goal", "find the grimoire");
  await ctx.need(bot, "quest-save", null, "Save the explorer and goal");
  await settle(ctx);
}

async function openNewRoom(ctx, bot, budget) {
  const [label, type] = pick(ctx, ROOMS);
  if (!(await ctx.screen.waitFor("room-label", null, 1500))) return ctx.find("stall", "The new-room form did not open", "", bot);
  await ctx.screen.type("room-label", label + " " + (ctx.mem.roomNo = (ctx.mem.roomNo || 0) + 1));
  if (chance(ctx, 0.3) && (await ctx.screen.has("roll-room-type"))) await ctx.screen.tap("roll-room-type");
  else await ctx.screen.type("room-type", type);
  if (budget) await ctx.need(bot, "budget-option", { where: { value: String(budget) } }, "Choose " + budget + " keywords");
  if (chance(ctx, 0.15)) { await ctx.screen.tap("multi-on"); await ctx.screen.type("multi-note", "the hall and the pantry off it"); }
  await ctx.need(bot, "start-walk", null, "Start the keyword walk");
  await settle(ctx);
  return true;
}

async function startRoomFromCrawl(ctx, bot, budget) {
  if (!(await ctx.need(bot, "map-next", null, "The next-room tile on the crawl map"))) return false;
  await settle(ctx);
  return openNewRoom(ctx, bot, budget);
}

// Back to the room in play, the way a person does after a reload, a week away or another tab:
// Home → Continue. A dialog left open (an unfinished new-room form) is closed first.
async function resume(ctx, bot) {
  if ((await ctx.screen.has("walk-state")) || (await ctx.screen.has("room-state"))) return true;
  await ctx.screen.closeDialogs();
  await tab(ctx, bot, "play");
  if (await ctx.screen.has("continue")) { await ctx.screen.tap("continue"); await settle(ctx); return true; }
  return false;
}

// ── The keyword walk (R1–R7) ─────────────────────────────────────────────────
async function walk(ctx, bot) {
  const L = lean(ctx, bot);
  await resume(ctx, bot);
  for (let guard = 0; guard < 20; guard++) {
    const w = await ctx.screen.read("walk-state");
    if (!w) {
      // Already walked (a reload landed on the room itself): nothing to do here.
      const s = await ctx.screen.read("room-state");
      if (s && s.state !== "building") return true;
      return ctx.find("stall", "The keyword walk is not on screen", "", bot);
    }
    if (w.done === "1") {
      await ctx.verify(bot, "area-range", R.walkDone(w));
      // R1/T1: every rolled keyword is its Room Descriptors word.
      for (const k of await ctx.screen.all("keyword-step")) if (k.roll) await ctx.verify(bot, "descriptor-table", R.keyword(k.roll, k.word));
      await ctx.need(bot, "go-room", null, "Go to the room");
      await settle(ctx);
      return true;
    }
    if (w.pending === "0") {
      if (!(await ctx.need(bot, "roll-keyword", null, "Roll the next keyword"))) return false;
      await settle(ctx);
      continue;
    }
    const k = await ctx.screen.read("keyword");
    const ns = R.list(k.n).map(Number), rolls = R.list(k.rolls), words = R.list(k.words, "|");
    // R1: one at a time, in order — the card holds the next keyword(s) after the last used.
    // Everything before the card is spent (an Area or carried into one); nothing after it is
    // rolled, except the final keyword when it was dropped (ruling A17).
    const steps = await ctx.screen.all("keyword-step");
    const bad = steps.filter((st) => { const n = +st.n;
      if (n < ns[0]) return !["area", "combined"].includes(st.use);
      if (n > ns[ns.length - 1]) return !(st.use === "unrolled" || (st.use === "dropped" && n === +w.budget));
      return false; });
    await ctx.verify(bot, "one-at-a-time", ns.every((n, i) => i === 0 || n === ns[i - 1] + 1) && !bad.length ? [] :
      [{ message: `The card shows keyword(s) ${ns.join("+")} while keyword(s) ${bad.map((b) => b.n + " (" + b.use + ")").join(", ")} are out of order; §2 rolls them one at a time, in order` }]);
    for (let i = 0; i < rolls.length; i++) await ctx.verify(bot, "descriptor-table", R.keyword(rolls[i], words[i]));
    await ctx.verify(bot, "combine-cap", R.carryCap(ns.length, k.canCarry === "1"));
    await ctx.verify(bot, "drop-last", R.dropOnlyLast(ns[ns.length - 1], w.budget, k.canDrop === "1"));
    if (k.canDrop === "1" && chance(ctx, L.drop ?? 0.25)) {
      await ctx.need(bot, "drop-keyword", null, "Drop the last keyword");
    } else if (k.canCarry === "1" && chance(ctx, L.carry ?? 0.3)) {
      await ctx.need(bot, "carry-keyword", null, "Carry the keyword forward");
    } else {
      await ctx.screen.type("area-name", pick(ctx, NAMES));
      if (!(await ctx.need(bot, "make-area", null, "Make this an Area"))) return false;
    }
    await settle(ctx);
  }
  return ctx.find("stall", "The keyword walk did not end after 20 steps", "", bot);
}

// ── Result sheets ────────────────────────────────────────────────────────────
async function writeLine(ctx, bot) {
  if (chance(ctx, lean(ctx, bot).line ?? 0.5) && (await ctx.screen.has("line-field"))) await ctx.screen.type("line-field", pick(ctx, LINES));
  await ctx.need(bot, "result-ok", null, "Close the result with Good");
  await settle(ctx);
}

async function checkAnswer(ctx, bot, a) {
  if (!a || !a.roll) return;
  const roll = R.num(a.roll), isDouble = DOUBLES.includes(roll);
  await ctx.verify(bot, "mythic-event", isDouble === !!a.eventRolls ? [] :
    [{ message: `An Ask The GM roll of ${roll} ${isDouble ? "is a double but fired no" : "is not a double but fired a"} Random Event` }]);
  await ctx.verify(bot, "mythic-answer-order", ["exYes", "yes", "no", "exNo"].includes(a.answer) ? [] : [{ message: `Answer "${a.answer}" is not one of the chart's four` }]);
}

async function setDial(ctx) {
  const rows = await ctx.page.$eval('[data-bot="odds-dial"]', (e) => e.max).catch(() => null);
  if (rows === null) return null;
  const i = Math.floor(ctx.rng.next() * (Number(rows) + 1));
  await ctx.page.$$eval('[data-bot="odds-dial"]', (els, v) => { const e = els[els.length - 1]; e.value = String(v); e.dispatchEvent(new Event("input", { bubbles: true })); }, i);
  return i;
}

// A search result: check the band, settle a Random with a Meaning pair, sometimes Discover Meaning.
async function readFind(ctx, bot) {
  if (!(await ctx.screen.waitFor("find", { working: "1" }, 2000))) return ctx.find("stall", "A search showed no result", "", bot);
  const f = await ctx.screen.read("find", { working: "1" });
  await ctx.verify(bot, f.element === "multi" ? "multi-element" : "element-table", R.find(f));
  if (f.element === "multi" && R.list(f.sub).some((s) => s.split(":")[2])) await ctx.verify(bot, "multi-substitute", R.find(f));
  if (await ctx.screen.has("meaning-pick")) {
    const opts = await ctx.screen.all("meaning-pick");
    const t = pick(ctx, opts).table;
    await ctx.screen.tap("meaning-pick", { where: { table: t } });
    await settle(ctx);
    const m = await ctx.screen.read("meaning");
    if (!m) await ctx.find("stall", "Chose a Meaning table for Random but no words appeared", "", bot);
    else if (m.table !== "mythic") await ctx.verify(bot, "meaning-pair", R.meaningPair(m));
  } else if ((await ctx.screen.has("discover-meaning")) && chance(ctx, 0.5)) {
    await ctx.screen.tap("discover-meaning");
    await settle(ctx);
    if (!(await ctx.screen.has("meaning"))) await ctx.find("stall", "Discover Meaning showed no words", "", bot);
  }
  // Only the open sheet's own meaning: an earlier Area's "+ Action" sits behind it on the sheet.
  const inSheet = '[data-bot="dialog"] [data-bot="another-word"]';
  const sheetWords = () => ctx.page.$eval('[data-bot="dialog"] [data-bot="meaning"]', (e) => e.dataset.botWords.split("|").length).catch(() => null);
  if ((await ctx.page.$(inSheet)) && chance(ctx, 0.3)) {
    const before = await sheetWords();
    await ctx.page.click(inSheet);
    await settle(ctx);
    const after = await sheetWords();
    await ctx.verify(bot, "mythic-another-word", after === before + 1 ? [] : [{ message: `Another word took the meaning from ${before} to ${after} words; it should add one` }]);
  }
  await writeLine(ctx, bot);
  return f;
}

// ── A room, stage by stage ───────────────────────────────────────────────────
async function describe(ctx, bot) {
  if (!(await stage(ctx, bot, "describe"))) return;
  if (await ctx.screen.has("stage-primary", { does: "describe" })) {
    await ctx.screen.tap("stage-primary", { where: { does: "describe" } });
    await ctx.screen.type("prompt-field", "Low, dry and colder than the stair behind you.");
    await ctx.need(bot, "prompt-ok", null, "Save the description");
    await settle(ctx);
  }
}

async function encounter(ctx, bot, mythicOn) {
  if (!(await stage(ctx, bot, "encounter"))) return;
  if (!(await ctx.screen.has("ask-encounter")) && !(await ctx.screen.has("record-encounter")) && !(await ctx.screen.has("record-answer"))) return;
  if (chance(ctx, lean(ctx, bot).skip ?? 0.15)) {
    await ctx.need(bot, "skip-encounter", null, "Skip the encounter question");
    await settle(ctx);
    await ctx.verify(bot, "encounter-skip", (await ctx.screen.has("encounter-skipped")) || (await ctx.screen.has("stage", { stage: "search", on: "1" })) ? [] :
      [{ message: "Skipping the encounter question left no record that it was skipped" }]);
    return;
  }
  if (mythicOn) {
    await setDial(ctx);
    if (!(await ctx.need(bot, "ask-encounter", null, "Ask: is there an encounter?"))) return;
    await settle(ctx);
    const a = await ctx.screen.read("answer", { working: "1" });
    if (!a) return ctx.find("stall", "Asked the encounter question but no answer appeared", "", bot);
    await checkAnswer(ctx, bot, a);
    await writeLine(ctx, bot);
  } else {
    const opts = await ctx.screen.all("record-answer");
    if (!opts.length) return ctx.find("stall", "Mythic is off but there is no way to record the encounter answer", "", bot);
    await ctx.screen.tap("record-answer", { where: { answer: pick(ctx, opts).answer } });
    await ctx.need(bot, "prompt-ok", null, "Record the answer");
    await settle(ctx);
  }
}

async function search(ctx, bot) {
  if (!(await stage(ctx, bot, "search"))) return;
  const L = lean(ctx, bot);
  const areas = await ctx.screen.all("area");
  for (const a of areas) {
    if (a.searched === "1") continue;
    if (!chance(ctx, L.searchAll ?? 0.85)) continue;          // R23: search all, some or none
    await ctx.need(bot, "plan-area", { where: { area: a.area } }, "Search " + a.name + " from the plan");
    await settle(ctx);
    await readFind(ctx, bot);
    await checkState(ctx, bot);
  }
  // R11: a searched tile never rolls again.
  const done = (await ctx.screen.all("area")).find((a) => a.searched === "1");
  if (done) {
    await ctx.screen.tap("plan-area", { where: { area: done.area } });
    await settle(ctx);
    await ctx.verify(bot, "once-per-area", (await ctx.screen.has("find", { working: "1" })) ? [{ message: `Tapping the searched Area "${done.name}" rolled again; §4 and ruling A2 allow one roll per Area` }] : []);
    await ctx.screen.closeDialogs();
  }
  if (chance(ctx, L.general ?? 0.8) && (await ctx.screen.has("plan-general"))) {
    const s = await ctx.screen.read("room-state");
    if (s && s.general === "0") {
      await ctx.need(bot, "plan-general", null, "Search the General Area");
      await settle(ctx);
      await readFind(ctx, bot);
      const s2 = await ctx.screen.read("room-state");
      await ctx.verify(bot, "general-once", s2 && s2.general === "1" ? [] : [{ message: "Searched the General Area but the room does not show it searched" }]);
      await ctx.screen.tap("plan-general");
      await settle(ctx);
      await ctx.verify(bot, "general-once", (await ctx.screen.has("find", { working: "1" })) ? [{ message: "Tapping the searched General Area rolled again; §5 says exactly one roll" }] : []);
      await ctx.screen.closeDialogs();
    }
  }
  // A detail roll on something found (R18).
  if (chance(ctx, L.detail ?? 0.4) && (await ctx.screen.has("detail-open"))) {
    await ctx.screen.tap("detail-open", { index: 0 });
    const opts = await ctx.screen.all("detail-roll");
    if (opts.length) {
      const o = pick(ctx, opts);
      const before = await ctx.screen.count("detail");
      await ctx.screen.tap("detail-roll", { where: { table: o.table, area: o.area } });
      await settle(ctx);
      const ds = await ctx.screen.all("detail", { area: o.area });
      if ((await ctx.screen.count("detail")) !== before + 1) await ctx.find("stall", "Rolled a detail but no new detail appeared", "", bot);
      else await ctx.verify(bot, "meaning-pair", R.meaningPair(ds[ds.length - 1]));
    }
  }
  await checkState(ctx, bot);
}

async function checkState(ctx, bot) {
  const s = await ctx.screen.read("room-state");
  if (s && s.state !== "building") await ctx.verify(bot, "room-complete", R.roomState(s));
}

async function extras(ctx, bot, mythicOn) {
  const L = lean(ctx, bot);
  if (!chance(ctx, L.ask ?? 0.35)) return;
  if (!(await ctx.screen.has("plus"))) return;
  await ctx.screen.tap("plus");
  const which = chance(ctx, 0.5) ? "Ask the GM" : "Hidden things";
  await ctx.need(bot, "plus-row", { where: { label: which } }, which);
  await settle(ctx);
  if (!mythicOn) {
    if (which === "Hidden things" && (await ctx.screen.has("record-hidden"))) {
      await ctx.screen.tap("record-hidden");
      await ctx.need(bot, "hidden-record", null, "Record the hidden search");
      await settle(ctx);
    }
    await ctx.screen.closeDialogs();
    return;
  }
  if (which === "Ask the GM") await ctx.screen.type("question-field", "Is the strongbox trapped?");
  await setDial(ctx);
  if (!(await ctx.need(bot, "ask-go", null, "Ask"))) return ctx.screen.closeDialogs();
  await settle(ctx);
  const a = await ctx.screen.read("answer", { working: "1" });
  if (!a) await ctx.find("stall", "Asked a question but no answer appeared", "", bot);
  else { await checkAnswer(ctx, bot, a); await writeLine(ctx, bot); }
  await ctx.screen.closeDialogs();
}

async function done(ctx, bot) {
  if (!(await stage(ctx, bot, "done"))) return;
  const sum = await ctx.screen.read("done-summary");
  await ctx.verify(bot, "no-conclusion", sum && /conclusion/i.test(sum.text) ? [{ message: "The Done summary mentions a Conclusion; §4 says there is no Conclusion Element" }] : []);
  if (await ctx.screen.has("progress")) await ctx.screen.tap("progress", { where: { value: pick(ctx, ["closer", "same", "further"]) } });
}

async function playRoom(ctx, bot, mythicOn) {
  await resume(ctx, bot);
  await describe(ctx, bot);
  await encounter(ctx, bot, mythicOn);
  await search(ctx, bot);
  await extras(ctx, bot, mythicOn);
  await done(ctx, bot);
}

async function nextRoom(ctx, bot, budget) {
  await resume(ctx, bot);
  await stage(ctx, bot, "done");
  if (!(await ctx.need(bot, "next-room", null, "Next room in this crawl"))) return false;
  await settle(ctx);
  // R28: the next room inherits the budget — the form opens on it.
  const on = (await ctx.screen.all("budget-option")).find((o) => o.text && (o.text.includes("keyword")));
  const chosen = await ctx.page.$$eval('[data-bot="budget-option"][aria-checked="true"]', (els) => els.map((e) => e.dataset.botValue)).catch(() => []);
  if (budget) await ctx.verify(bot, "crawl-inherits", chosen[0] === String(budget) ? [] : [{ message: `The next room's form opened on ${chosen[0] || "nothing"} keywords; the last room used ${budget} (R28, §8)` }]);
  if (on === undefined) await ctx.find("stall", "The next-room form has no keyword budget to choose", "", bot);
  return openNewRoom(ctx, bot, null);
}

async function wander(ctx, bot) {
  const t = pick(ctx, ["play", "log", "learn", "settings"]);
  await tab(ctx, bot, t);
}

module.exports = { wait, tab, stage, newCrawl, setQuest, startRoomFromCrawl, openNewRoom, walk, playRoom, nextRoom, readFind, checkState, wander, DOUBLES };
