// wizard.js — room generation: the sequential keyword walk.
// The app enforces the order, the cap and the count. The interpretation is yours
// — that is the one thing this tool exists to leave alone.
import { el, add, clear, uid, buzz } from "./core.js";
import { explain, actionBar, showToast, refuse, ruleLink, houseAidBadge, radioGroup, modal, closeModal } from "./ui.js";
import { MAX_COMBINE, BUDGETS, EXPLAIN } from "../data.js";
import { ROOM_TYPES, HOUSE_AID } from "../data-house-roomtypes.js";
import * as store from "./store.js";
import * as lifecycle from "./lifecycle.js";
import * as roller from "./roller.js";
import { Settings } from "./settings.js";
import { budgetInfo, isWalkDone as walkDone, areaWords, totalExplorable } from "./derived.js";
import { planHero } from "./graphics.js";

export function pending(room) {
  return (room.keywords || []).filter(k => k.use === "pending");
}
function rolledCount(room) {
  return (room.keywords || []).length;
}
function stepsLeft(room) {
  return (room.budget || 6) - rolledCount(room);
}
export function canCarry(room) {
  return pending(room).length < MAX_COMBINE && stepsLeft(room) > 0;
}
// Ruling A8: only the final keyword may be dropped. Ruling A17 (§2: "if the last
// Keyword yields nothing, drop it"): Drop removes that one keyword — a keyword
// carried into it stays on the card to be made an Area — and is refused when it
// would end the walk under the budget's minimum (§2: 3–6 Areas, 2–3 at three).
export function canDrop(room) {
  return dropRefusal(room) === null;
}
function dropRefusal(room) {
  const pend = pending(room);
  if (stepsLeft(room) !== 0 || !pend.length || pend[pend.length - 1].n !== (room.budget || 6)) {
    return { reason: "Only the final keyword may be dropped. Carry this one forward instead.", ruleId: "drop-last" };
  }
  const after = (room.areas || []).length + (pend.length > 1 ? 1 : 0);
  if (after < budgetInfo(room).areas[0]) {
    return { reason: "Dropping it would leave " + after + " Area" + (after === 1 ? "" : "s") + "; the rules give " +
      budgetInfo(room).areas[0] + " or more. Make it an Area.", ruleId: "generation" };
  }
  return null;
}
// One definition lives in derived.js; re-exported for the harnesses.
export const isWalkDone = walkDone;

// ── Engine ───────────────────────────────────────────────────────────────────
export function rollNext(room) {
  if (stepsLeft(room) <= 0) {
    return { ok: false, reason: "Every keyword for this room has been rolled.", ruleId: "generation" };
  }
  if (!canCarry(room) && pending(room).length >= MAX_COMBINE) {
    return { ok: false, reason: "Two keywords are already carried. Combining stops at two.", ruleId: "combine-cap" };
  }
  const kw = roller.rollKeyword(room, rolledCount(room) + 1);
  room.keywords = [...(room.keywords || []), kw];
  store.saveRoom(room);
  return { ok: true, keyword: kw };
}

export function makeArea(room, name) {
  const pend = pending(room);
  if (!pend.length) return { ok: false, reason: "Roll a keyword first." };
  if (!name || !name.trim()) return { ok: false, reason: "Type a name in the box first — the grey words are only an example." };
  const nums = pend.map(k => k.n);
  pend.forEach((k, i) => { k.use = i === pend.length - 1 ? "area" : "combined"; });
  room.areas = [...(room.areas || []), {
    id: uid("area"), name: name.trim(), fromKeywords: nums,
    order: (room.areas || []).length, search: null, note: ""
  }];
  store.saveRoom(room);
  return { ok: true };
}

export function carryForward(room) {
  if (!canCarry(room)) {
    return {
      ok: false,
      reason: pending(room).length >= MAX_COMBINE
        ? "Combining stops at two keywords. Chaining three would let six keywords make only two Areas, and the rules say three to six."
        : "There is no next keyword to combine with — this is the last one.",
      ruleId: pending(room).length >= MAX_COMBINE ? "combine-cap" : "drop-last"
    };
  }
  return rollNext(room);
}

export function dropLast(room) {
  const no = dropRefusal(room);
  if (no) return { ok: false, ...no };
  const pend = pending(room);
  pend[pend.length - 1].use = "dropped";
  store.saveRoom(room);
  return { ok: true };
}

// ── Screen ───────────────────────────────────────────────────────────────────
export function render(params) {
  const room = store.room(params.roomId);
  if (!room) {
    return { title: "Room", content: el("p", { class: "prose", text: "That room is gone." }) };
  }
  const content = el("div", {});
  const info = budgetInfo(room);
  const pend = pending(room);

  add(content,
    // The room bar above carries the way back, the name and the stepper (P17).
    el("h1", { class: "screen-title sr-only", text: room.context.label || "New room" }),
    // The same facts as chips, the counts set large (P18).
    el("p", { class: "walk-chips", "data-bot": "walk-state", "data-bot-rolled": String(rolledCount(room)), "data-bot-budget": String(room.budget),
      "data-bot-areas": String((room.areas || []).length), "data-bot-min": String(info.areas[0]), "data-bot-max": String(info.areas[1]),
      "data-bot-pending": String(pend.length), "data-bot-done": isWalkDone(room) ? "1" : "0" },
      el("span", { class: "chip-fact" }, info.label),
      el("span", { class: "chip-fact" }, el("b", { text: rolledCount(room) + " of " + room.budget }), " rolled"),
      el("span", { class: "chip-fact" }, el("b", { text: String((room.areas || []).length) }),
        " Area" + ((room.areas || []).length === 1 ? "" : "s") + " so far (expect " + info.areas[0] + "–" + info.areas[1] + ")"))
  );

  // Progress: one cell per keyword in the budget, showing the word and what it
  // became. The next one to roll is outlined.
  const steps = el("ol", { class: "steps steps-" + room.budget, "aria-label": "Keyword progress" });
  const nextN = rolledCount(room) + 1;
  for (let i = 1; i <= room.budget; i++) {
    const kw = (room.keywords || []).find(k => k.n === i);
    add(steps, el("li", {
      class: "step " + (kw ? "step-" + kw.use : (i === nextN && !pend.length ? "step-next" : "")),
      "data-bot": "keyword-step", "data-bot-n": String(i), "data-bot-roll": kw ? String(kw.roll) : null,
      "data-bot-word": kw ? kw.word : null, "data-bot-use": kw ? kw.use : "unrolled",
      title: kw ? kw.word + " — " + (USE_LABEL[kw.use] || kw.use) : "not rolled yet"
    },
      el("span", { class: "step-n", text: String(i) }),
      el("span", { class: "step-w", text: kw ? kw.word : "—" }),
      kw ? el("span", { class: "sr-only", text: USE_LABEL[kw.use] || kw.use }) : null));
  }
  add(content, steps);

  let bar = null;

  if (isWalkDone(room)) {
    add(content, el("div", { class: "card card-good" },
      el("h2", { text: "The keywords are done" }),
      el("p", { class: "prose", text: "You have " + (room.areas || []).length +
        " Areas, plus the General Area (the room as a whole): " + totalExplorable(room) +
        " places to search. Next: say what the room looks like, then ask whether anything is here." })
    ));
    const [b, spacer] = actionBar(
      el("a", { class: "btn btn-primary btn-wide", href: "#/room/" + room.id, "data-bot": "go-room" }, "Go to the room")
    );
    bar = b;
    add(content, areaList(room), keywordTrail(room), spacer);
    footInfo(content);
    return { title: "Room", content, bar };
  }

  if (pend.length === 0) {
    const n = rolledCount(room) + 1;
    add(content, el("div", { class: "card" },
      el("h2", { text: "Keyword " + n + " of " + room.budget }),
      el("p", { class: "prose", text: n === 1
        ? "Roll the first keyword. If it suggests something in this room, make it an Area."
        : "Roll the next keyword and see what it gives you." })
    ));
    const [b, spacer] = actionBar(
      el("button", { class: "btn btn-primary btn-wide", type: "button", "data-bot": "roll-keyword", onclick: () => {
        const r = rollNext(room);
        if (!r.ok) return refuse(r.reason, r.ruleId);
        buzz(8);
        rerender();
      } }, "Roll keyword " + n)
    );
    bar = b;
    add(content, areaList(room), keywordTrail(room), spacer);
    footInfo(content);
    return { title: "Room", content, bar };
  }

  // A keyword (or a carried pair) is on the table: one card off the deck, the
  // Area named on the card itself. The deck behind it is the keywords still
  // to come (R1: one at a time); a carried card sits on top of the next (R3,
  // capped at two — R4).
  const words = pend.map(k => k.word).join(" + ");
  const left = stepsLeft(room);
  const card = el("div", { class: "card card-keyword deck-card", "data-bot": "keyword", "data-bot-n": pend.map(k => k.n).join(","),
    "data-bot-rolls": pend.map(k => k.roll).join(","), "data-bot-words": pend.map(k => k.word).join("|"),
    "data-bot-can-carry": canCarry(room) ? "1" : "0", "data-bot-can-drop": canDrop(room) ? "1" : "0" });
  const cols = el("div", { class: "two-col" });
  const leftCol = el("div", { class: "col" });
  const rightCol = el("div", { class: "col" });
  add(card, el("p", { class: "eyebrow", text: pend.length > 1 ? "Combined" : "Keyword " + pend[0].n }));
  // The word and its die on one line (P18: the compact walk).
  add(card, el("div", { class: "keyword-line" },
    el("p", { class: "keyword-word" }, words),
    el("p", { class: "keyword-dice", "aria-label": "Rolled " + pend.map(k => "d100 " + k.roll).join(", ") },
      pend.map(k => el("span", { class: "die die-sm", text: String(k.roll) })))));
  const nameField = el("input", { class: "field kw-name", type: "text", id: "kw-name", autocomplete: "off",
    placeholder: "e.g. a shelf of tonics", "aria-label": words + " — what is it?", "data-bot": "area-name" });
  const make = () => {
    const r = makeArea(room, nameField.value);
    if (!r.ok) { showToast(r.reason); nameField.focus(); return; }
    rerender();
  };
  nameField.addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); make(); } });
  add(card, el("label", { class: "field-label kw-label", for: "kw-name", text: words + " — what is it?" }), nameField,
    el("p", { class: "prose kw-prompt", text: pend.length > 1
      ? "Two words together. What is it in this room?"
      : "Does this suggest something in this room? If it does, name it. " +
        (canCarry(room) ? "If not, carry it forward." : canDrop(room) ? "If not, drop it." : "Name it to go on.") }));
  add(leftCol, el("div", { class: "deck" + (left > 0 ? " deck-" + Math.min(left, 3) : "") }, card));

  // One pinned action; carrying and dropping (R3–R5) sit on the card under
  // the field, each its own control with its own refusal.
  const controls = el("div", { class: "card-alts" });

  if (canCarry(room)) {
    add(controls, el("button", { class: "btn btn-quiet", type: "button", "data-bot": "carry-keyword", onclick: () => {
      const r = carryForward(room);
      if (!r.ok) return refuse(r.reason, r.ruleId);
      rerender();
    } }, "Nothing yet — carry it forward"));
  } else if (pend.length >= MAX_COMBINE) {
    add(controls, el("p", { class: "hint", "data-bot": "combine-cap" },
      "Combining stops at two — see ", ruleLink("combine-cap", "why"), "."));
  }

  if (canDrop(room)) {
    add(controls, el("button", { class: "btn btn-quiet", type: "button", "data-bot": "drop-keyword", onclick: () => {
      const r = dropLast(room);
      if (!r.ok) return refuse(r.reason, r.ruleId);
      showToast(pending(room).length ? "Dropped. Make the keyword left on the card an Area." : "Dropped. Going with the Areas you have.");
      rerender();
    } }, "Drop it and finish"));
  }

  if (controls.children.length) add(card, controls);
  const [b2, spacer2] = actionBar(el("button", { class: "btn btn-primary btn-wide", type: "button", "data-bot": "make-area", onclick: make }, "Make this an Area"));
  bar = b2;
  add(rightCol, areaList(room, words), keywordTrail(room));
  add(cols, leftCol, rightCol);
  // With a card on the table the card comes first; the strip moves under it.
  add(content, cols, steps, spacer2);
  footInfo(content);
    return { title: "Room", content, bar };
}

// The ⓘ at the foot, as on the room (P18), above the pinned bar's spacer.
function footInfo(content) {
  const spacer = content.querySelector(".action-bar-spacer");
  content.insertBefore(el("div", { class: "screen-foot" }, explain(EXPLAIN.wizard)), spacer);
}

// The room drawn as the walk goes (P18): each Area made is a tile on the
// plan, captioned with its keywords; the keyword on the table waits as a
// dashed tile where the next Area would go. A drawing — nothing here rolls.
function areaList(room, ghost = null) {
  if (!(room.areas || []).length && !ghost) return null;
  const box = el("section", { class: "block walk-plan" });
  add(box, el("h2", { class: "block-title", text: "Areas so far" }));
  add(box, planHero(room, { sub: a => areaWords(room, a).join(" + "), ghost }));
  return box;
}

const USE_LABEL = {
  pending: "on the table",
  area: "became an Area",
  combined: "carried into the next",
  dropped: "dropped"
};

// A timeline of every keyword so far. Open from tablet width up, where it has
// a column of its own; folded on a phone.
function keywordTrail(room) {
  if (!(room.keywords || []).length) return null;
  const d = el("details", { class: "fold" });
  if (typeof matchMedia === "function" && matchMedia("(min-width: 760px)").matches) d.open = true;
  add(d, el("summary", { text: "Keyword trail (" + room.keywords.length + ")" }));
  const ul = el("ul", { class: "trail" });
  for (const k of room.keywords) {
    const area = (room.areas || []).find(a => (a.fromKeywords || []).includes(k.n));
    add(ul, el("li", { class: "t-" + k.use },
      el("span", { class: "list-main", text: k.n + ". " + k.word }),
      el("span", { class: "list-sub", text: "d100 " + k.roll + " · " + (USE_LABEL[k.use] || k.use) +
        (area && k.use === "area" ? ": " + area.name : "") })
    ));
  }
  add(d, ul);
  return d;
}

// ── New-room flow ────────────────────────────────────────────────────────────
export function newRoomForm(crawlId, onCreated, fromRoom = null) {
  const label = el("input", { class: "field", type: "text", id: "nr-label", placeholder: "The lich's study", "data-bot": "room-label" });
  const typeInput = el("input", { class: "field", type: "text", id: "nr-type", placeholder: "Bedroom, cavern, cockpit…", list: "roomtypes", "data-bot": "room-type" });
  const dl = el("datalist", { id: "roomtypes" });
  if (Settings.showHouseAids()) for (const t of ROOM_TYPES) add(dl, el("option", { value: t }));

  let budget = fromRoom ? (fromRoom.budget || 6) : 6;
  const budgetRow = radioGroup({
    label: "Keyword budget",
    options: BUDGETS.map(b => ({ id: String(b.keywords), label: b.label, sub: b.areas[0] + "–" + b.areas[1] + " Areas" })),
    value: String(budget),
    wrap: false, bot: "budget",
    onChange: id => { budget = Number(id); }
  });

  // R25 is a permission most rooms never use, so it waits behind a switch:
  // off, nothing is asked; on, the field to name the spaces appears.
  const multi = el("input", { class: "field", type: "text", id: "nr-multi",
    placeholder: "living room, kitchen, the bathroom off it",
    "aria-label": "Does this room cover several spaces?", "data-bot": "multi-note" });
  const multiWrap = el("div", { class: "reveal", hidden: true }, multi);
  const multiOn = el("input", { type: "checkbox", id: "nr-multi-on", "data-bot": "multi-on", onchange: e => {
    multiWrap.hidden = !e.target.checked;
    if (e.target.checked) multi.focus();
  } });
  const multiRow = el("label", { class: "toggle", for: "nr-multi-on" }, multiOn,
    el("span", { class: "toggle-text" },
      el("span", { class: "toggle-main", text: "Does this room cover several spaces?" }),
      el("span", { class: "toggle-hint", text: "A simple apartment can be one room if a thirty-second walk shows you all of it. Put the Areas wherever they fit." })));
  const rolled = el("p", { class: "hint", "data-bot": "rolled-room-type" });
  const rollBtn = Settings.showHouseAids()
    ? el("button", { class: "btn btn-quiet", type: "button", "data-bot": "roll-room-type", onclick: () => {
        const pick = roller.rollRoomType(null, ROOM_TYPES);
        typeInput.value = pick;
        clear(rolled);
        add(rolled, "Rolled: " + pick + " ", houseAidBadge());
      } }, "Roll a room type")
    : null;

  const body = el("div", {});
  add(body,
    el("label", { class: "field-label", for: "nr-label", text: "What is this room?" }), label,
    el("label", { class: "field-label", for: "nr-type", text: "Room type" }), typeInput, dl,
    rollBtn, rolled,
    Settings.showHouseAids()
      ? el("p", { class: "hint" }, "Suggestions come from a list made up for this app ", houseAidBadge(), " — the Room Crafter article it is built on has no room-type table. Type anything.")
      : null,
    multiRow, multiWrap,
    el("p", { class: "field-label", text: "Keyword budget" }),
    el("p", { class: "hint", text: "The app rolls this many keywords, one at a time. Each one you name becomes an Area: one thing in the room you can search." }),
    budgetRow,
    el("p", { class: "hint", text: "Three keywords is the crawl variant: fewer Areas, faster rooms." })
  );

  return { body, create: () => {
    const context = {
      label: label.value.trim() || "Untitled room",
      roomType: typeInput.value.trim(),
      houseAidType: HOUSE_AID && ROOM_TYPES.includes(typeInput.value.trim()),
      multiRoomNote: multiOn.checked ? multi.value.trim() : ""
    };
    // Through the lifecycle boundary, never store.createRoom directly: that
    // boundary is what guarantees a new room starts with no spent search flags.
    const rm = fromRoom
      ? lifecycle.nextRoom({ ...fromRoom, budget }, context, budget)
      : lifecycle.newRoom(crawlId, context, budget);
    onCreated && onCreated(rm);
    return rm;
  } };
}

// The one dialog that starts a room, from the crawl ("New room") or from a
// room ("Next room", budget inherited — R28). Either way it lands in the walk.
export function openNewRoom(crawlId, fromRoom = null) {
  const form = newRoomForm(crawlId, rm => { location.hash = "#/wizard/" + rm.id; }, fromRoom);
  modal({
    title: fromRoom ? "Next room" : "New room",
    body: form.body,
    actions: [
      { label: "Start the keyword walk", bot: "start-walk", onClick: () => { closeModal(); form.create(); } },
      { label: "Cancel" }
    ]
  });
}

let rerender = () => {};
export function setRerender(fn) { rerender = fn; }
