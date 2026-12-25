// sheet.js — the room sheet and its persistent header.
import { el, add, clear, buzz } from "./core.js";
import {
  explain, actionBar, modal, closeModal, promptModal, confirmModal, showToast,
  refuse, ruleLink, emptyState, shareText, iconTitle, icon, crumb, copyText, hint, houseAidBadge
} from "./ui.js";
import { GOAL_PROGRESS } from "../data-house-roomtypes.js";
import { planHero, bandStrip, elementBands, oddsBands, elementGlyph, illustration, findTone } from "./graphics.js";
import { EXPLAIN, MEANING_TABLES, ENCOUNTER_ANSWERS, ROOM_ELEMENTS } from "../data.js";
import * as store from "./store.js";
import * as roller from "./roller.js";
import * as lifecycle from "./lifecycle.js";
import * as mythic from "./mythic.js";
import { Settings } from "./settings.js";
import {
  areaCount, searchedAreas, searchedTotal, totalExplorable, generalDone,
  isComplete, searchState, STATE_LABEL, canSearchGeneral, nextStep,
  isWalkDone, roomHref, areaWords
} from "./derived.js";

// ── The room bar (sticky, replaces the app header on room screens) ──────────
// One bar holds what used to be four rows (P17, approved deviation from §6.2):
// the way back to the crawl, the room's name and state, the ⋯ menu, and the
// stepper — whose Keywords and Search stations carry the numbers that decide
// the next move (keywords rolled; Areas plus the General Area explored).
export function header(room, stage = null) {
  if (!room) return null;
  // A room whose keyword walk is unfinished is still being made, whatever
  // Areas it already has.
  const state = isWalkDone(room) ? searchState(room) : "building";
  const crawl = store.crawl(room.crawlId);
  const bar = el("div", { class: "res-header room-bar", "aria-label": "Room status" });
  add(bar, el("div", { class: "room-bar-top" },
    crawl ? el("a", { class: "room-back", href: "#/crawl/" + crawl.id, "aria-label": "Back to " + crawl.name }, icon("chev-l")) : null,
    el("div", { class: "res-title" },
      (crawl || room.context.roomType) ? el("span", { class: "res-crawl" },
        crawl ? crawl.name : "",
        room.context.roomType ? el("span", { class: "res-type", text: (crawl ? " · " : "") + room.context.roomType }) : null) : null,
      el("span", { class: "res-name", text: room.context.label || "Untitled room" })),
    el("span", { class: "res-chip res-" + state, text: STATE_LABEL[state],
      // Readings for the play bots (never shown): the room's derived counts.
      "data-bot": "room-state", "data-bot-state": state, "data-bot-areas": String(areaCount(room)),
      "data-bot-searched": String(searchedTotal(room)), "data-bot-total": String(totalExplorable(room)),
      "data-bot-general": generalDone(room) ? "1" : "0", "data-bot-complete": isComplete(room) ? "1" : "0",
      "data-bot-budget": String(room.budget), "data-bot-keywords": String((room.keywords || []).length) }),
    isWalkDone(room) ? el("button", { class: "icon-btn room-menu-btn", type: "button", "aria-label": "Room actions", "data-bot": "room-menu",
      onclick: () => roomMenu(room) }, icon("more")) : null));
  add(bar, stepper(room, stage || naturalStage(room)));
  return bar;
}

// ── Screen ───────────────────────────────────────────────────────────────────
// The room is played as stages, in the article's order (R9): Keywords →
// Describe → Encounter → Search → Done, plus Record, the whole sheet at once.
// Every block is rendered on every stage and the others are hidden, so state,
// links and folds are one record; a stage only decides what you look at.
// Every stage can be opened at any time — the order is guidance, not a gate
// (R23: search all, some or none).
export const STAGES = [
  { id: "keywords", label: "Keywords", icon: "grid" },
  { id: "describe", label: "Describe", icon: "quill" },
  { id: "encounter", label: "Encounter", icon: "eye" },
  { id: "search", label: "Search", icon: "search" },
  { id: "done", label: "Done", icon: "flag" },
  { id: "record", label: "Record", icon: "learn" }
];

// Where the procedure is up to, as a stage.
export function naturalStage(room) {
  if (!isWalkDone(room)) return "keywords";
  const next = nextStep(room).step;
  if (next === "ask") return room.description ? "encounter" : "describe";
  if (next === "search" || next === "general") return "search";
  return "done";
}

function stageHref(room, id) {
  return id === "keywords" ? "#/wizard/" + room.id : "#/room/" + room.id + "/" + id;
}

// After a search, stay on Search while there is more to search (B-12): the
// procedure's stage may still be Describe or Encounter (searching first is a
// permission, R23), but the room behind the find sheet is the one being searched.
function afterSearch(room) {
  if (isComplete(room)) return toNatural(room);
  const target = stageHref(room, "search");
  if (location.hash !== target) location.hash = target;
  else rerender();
}

// After a step of the procedure, follow it to wherever it now stands.
function toNatural(room) {
  const target = "#/room/" + room.id;
  if (location.hash !== target) location.hash = target;
  else rerender();
}

// The stepper: six stations, the current one lit, each a link.
export function stepper(room, current) {
  const done = {
    keywords: isWalkDone(room),
    describe: !!room.description,
    encounter: !!room.encounter || !!room.encounterSkipped,
    search: isComplete(room),
    done: false, record: false
  };
  const nav = el("nav", { class: "stepper", "aria-label": "Stages of the room" });
  for (const st of STAGES) {
    const on = st.id === current;
    const extra = st.id === "search" && isWalkDone(room) ? searchedTotal(room) + "/" + totalExplorable(room)
      : st.id === "keywords" && !isWalkDone(room) ? (room.keywords || []).length + "/" + room.budget : null;
    const label = st.id === "search" && isWalkDone(room)
      ? st.label + ": " + searchedTotal(room) + " of " + totalExplorable(room) + " explored, General Area " + (generalDone(room) ? "done" : "open")
      : extra ? st.label + ": " + extra : st.label;
    add(nav, el("a", {
      class: "step-link" + (on ? " on" : "") + (done[st.id] ? " ok" : ""),
      href: stageHref(room, st.id), "aria-current": on ? "step" : null, "aria-label": label,
      "data-bot": "stage", "data-bot-stage": st.id, "data-bot-on": on ? "1" : null
    }, el("span", { class: "step-ico" }, icon(st.icon)),
       el("span", { class: "step-label", text: st.label }),
       extra ? el("span", { class: "step-count", text: extra }) : null));
  }
  return nav;
}

export function render(params) {
  const room = store.room(params.roomId);
  if (!room) {
    return { title: "Room", content: emptyState("That room is gone.", "Back to crawls", "#/crawls", illustration("door")) };
  }
  if (!isWalkDone(room)) {
    return {
      title: "Room",
      content: emptyState("This room is still being made — its keywords are not finished.",
        "Continue the keyword walk", "#/wizard/" + room.id, illustration("plan"))
    };
  }
  const stage = STAGES.some(x => x.id === params.stage && x.id !== "keywords") ? params.stage : naturalStage(room);

  const content = el("div", { class: "room-screen stage-" + stage });
  // The bar above names the room and its type (P18); the heading stays for
  // screen readers. The several-spaces note (R25) keeps its own line when set;
  // the ⓘ sits at the foot of the screen.
  add(content,
    el("h1", { class: "screen-title sr-only", text: room.context.label || "Untitled room" }),
    room.context.multiRoomNote ? el("p", { class: "meta room-meta" },
      el("span", { class: "room-multi", text: "Covers several spaces: " + room.context.multiRoomNote })) : null,
    stage === "record" ? jumpRow() : null
  );

  // The article's order, top to bottom: the room, the encounter question, the
  // Areas, the General Area below them (R19), then the rarer folds. On Record
  // at tablet width (P8) the Areas and General Area are a right-hand column.
  const left = el("div", { class: "col col-room" });
  const right = el("div", { class: "col col-areas", id: "col-areas", "data-keep-scroll": "" });
  const more = el("div", { class: "col col-more" });
  add(left, show(descriptionBlock(room), stage, "describe"), show(encounterBlock(room), stage, "encounter"));
  add(right, show(areasBlock(room), stage, "search"), show(generalBlock(room), stage, "search"));
  add(more, show(askBlock(room), stage), show(hiddenBlock(room), stage), show(notesBlock(room), stage));
  add(content, el("div", { class: "two-col sheet-cols" + (stage === "record" ? "" : " one-stage") }, left, right, more));
  if (stage === "done") add(content, doneBlock(room));
  if (stage === "record") add(content, pager(room));
  add(content, el("div", { class: "screen-foot" }, explain(EXPLAIN.room)));

  // The pinned bar: on a play stage, the + beside that stage's own action.
  const playing = stage !== "done" && stage !== "record";
  const main = stage === "done" ? doneAction(room) : stage === "record" ? primaryAction(room) : stagePrimary(room, stage);
  const [bar, spacer] = actionBar(playing ? el("div", { class: "bar-row" }, fab(room), main) : main);
  add(content, spacer);
  return { title: "Room", content, bar };
}

// A block shows on its own stage and on Record; elsewhere it stays in the
// record but out of sight.
function show(node, stage, own = null) {
  if (stage !== "record" && stage !== own) node.hidden = true;
  return node;
}

// The ⋯ menu: everything you do *to* the room rather than *in* it.
function roomMenu(room) {
  const row = (iconName, label, fn, cls = "") =>
    el("button", { class: "menu-row " + cls, type: "button", "data-bot": "room-menu-row", "data-bot-label": label, onclick: () => { closeModal(); fn(); } },
      icon(iconName), el("span", { text: label }));
  modal({
    title: room.context.label || "Untitled room",
    body: el("div", { class: "menu-list" },
      row("quill", "Journal", () => { location.hash = "#/journal/" + room.crawlId; }),
      row("ask", "Read-aloud text", () => readAloud(room)),
      row("print", "Print this room", () => { location.hash = "#/print/room/" + room.id; }),
      row("door", "Next room in this crawl", () => nextRoomFlow(room)),
      row("crawls", "Back to the crawl", () => { location.hash = "#/crawl/" + room.crawlId; }),
      row("close", "Delete this room", () => deleteRoom(room), "menu-danger")),
    actions: []
  });
}

function deleteRoom(room) {
  confirmModal({
    title: "Delete this room?",
    message: "Deletes " + (room.context.label || "this room") + ", its " + areaCount(room) +
      " Areas and everything searching turned up. Its rolls stay in the log. One-step undo is offered afterwards.",
    confirmLabel: "Delete the room",
    onConfirm: () => {
      const crawlId = room.crawlId;
      store.deleteRoom(room.id);
      showToast("Room deleted.", { action: { label: "Undo", onClick: () => { store.undo(); rerender(); } } });
      location.hash = "#/crawl/" + crawlId;
    }
  });
}

// The + button: the three things you may do at any moment in a room — ask a
// question (R38), look for something hidden (R24), keep a note.
function fab(room) {
  const counts = { ask: (room.questions || []).length, hidden: (room.hidden || []).length };
  return el("button", { class: "fab fab-bar", type: "button", "aria-label": "Ask, search for hidden things, or add a note", "data-bot": "plus",
    onclick: () => {
      const row = (iconName, label, n, build) =>
        el("button", { class: "menu-row", type: "button", "data-bot": "plus-row", "data-bot-label": label, onclick: () => foldSheet(room, label, build) },
          icon(iconName), el("span", { text: label }), n ? el("span", { class: "menu-count", text: String(n) }) : null);
      modal({
        title: room.context.label || "Untitled room",
        body: el("div", { class: "menu-list" },
          row("ask", "Ask the GM", counts.ask, askBody),
          row("search", "Hidden things", counts.hidden, hiddenBody),
          row("quill", "Notes", 0, notesBody)),
        actions: []
      });
    } }, icon("plus"));
}

// A fold's body in a sheet of its own, redrawn in place after each action.
function foldSheet(room, title, build) {
  const host = el("div", {});
  const redraw = () => { clear(host); add(host, build(room, redraw)); rerender(); };
  add(host, build(room, redraw));
  // Done only closes the sheet: it stays quiet, so the sheet's own action (Ask)
  // is the one filled button (beginner test, B-1).
  modal({ title, body: host, actions: [{ label: "Done", quiet: true, onClick: () => rerender() }] });
}

// A summary line as a tile: its count (or its answer) large, the rest as the
// caption. The words are the summary's own, split, never rewritten (P18).
function summaryTile(line) {
  let m = line.match(/^(\d+(?: of \d+)?) (.+)$/);
  if (m) return el("li", { class: "sum-tile" }, el("b", { text: m[1] }), " ", el("span", { text: m[2] }));
  m = line.match(/^([^:]+): (.+)$/);
  if (m) return el("li", { class: "sum-tile sum-word" }, el("span", { text: m[1] + ":" }), " ", el("b", { text: m[2] }));
  return el("li", { class: "sum-tile", text: line });
}

// The end of the procedure: no conclusion roll (R22), a summary, the stamp
// when the room is fully explored, and every onward route (§6.3.6).
function doneBlock(room) {
  const box = el("section", { class: "block done-block", id: "sec-done" });
  const lines = lifecycle.roomSummary(room);
  add(box,
    isComplete(room) ? el("p", { class: "stamp stamp-lg", "aria-hidden": "true", text: STATE_LABEL.complete }) : null,
    planHero(room),
    el("ul", { class: "summary done-summary done-tiles", "data-bot": "done-summary" }, lines.map(summaryTile)),
    !isComplete(room) ? el("p", { class: "hint", text: (searchedAreas(room) === areaCount(room) && !generalDone(room)
      ? "The General Area is not searched yet."
      : "Some Areas are not searched yet.") + " That is a real state — the room is described rather than searched, and you can come back to it." }) : null,
    el("p", { class: "hint" }, "Searching is optional — a room you only looked at is a finished room. ", ruleLink("complete", "The rule"), "."),
    el("p", { class: "prose prose-strong", "data-bot": "done-stop", text: "You can stop here — the room is saved. Come back to it any time, or go on to the next room." }),
    progressPicker(room),
    el("div", { class: "done-actions" },
      el("a", { class: "btn btn-secondary", href: "#/journal/" + room.crawlId }, icon("quill"), "Journal"),
      el("button", { class: "btn btn-quiet", type: "button", onclick: () => readAloud(room) }, icon("ask"), "Read-aloud text"),
      el("a", { class: "btn btn-quiet", href: "#/print/room/" + room.id }, icon("print"), "Print this room"),
      el("a", { class: "btn btn-quiet", href: "#/crawl/" + room.crawlId }, icon("crawls"), "Back to the crawl")),
    pager(room));
  return box;
}

// House rule (P16): the crawl has a goal, so the end of a room asks whether it
// brought the explorer closer. Three answers, tap again to clear, no roll.
function progressPicker(room) {
  const crawl = store.crawl(room.crawlId);
  if (!crawl || !crawl.goal) return null;
  const box = el("div", { class: "progress-pick" });
  add(box, el("p", { class: "progress-q" },
    el("span", { text: (crawl.explorer || "The explorer") + " · " + crawl.goal }), houseAidBadge("house rule")));
  add(box, el("p", { class: "prose", "data-bot": "progress-ask", text: "Did this room bring " + (crawl.explorer || "the explorer") + " closer to the goal?" }));
  const row = el("div", { class: "choice-row" });
  for (const g of GOAL_PROGRESS) {
    add(row, el("button", { class: "choice progress-" + g.id + (room.progress === g.id ? " choice-on" : ""), type: "button",
      "data-bot": "progress", "data-bot-value": g.id, "data-bot-on": room.progress === g.id ? "1" : "0",
      "aria-pressed": room.progress === g.id ? "true" : "false",
      onclick: () => { lifecycle.setProgress(room, g.id); buzz([6, 40, 12]); rerender(); } }, el("span", { class: "choice-main", text: g.name })));
  }
  add(box, row);
  return box;
}

function doneAction(room) {
  return el("button", { class: "btn btn-primary btn-wide", type: "button", "data-bot": "next-room", onclick: () => nextRoomFlow(room) },
    "Next room in this crawl");
}

// The one control the screen exists for, always above the fold (§6.3.2), and
// it follows the article's own order: ask → search → General Area → finish.
function primaryAction(room) {
  const next = nextStep(room);
  if (next.step === "ask") return askPrimary(room);
  if (next.step === "search") {
    return el("button", { class: "btn btn-primary btn-wide", type: "button", "data-bot": "stage-primary", "data-bot-does": "search", onclick: () => doSearch(room, next.areaId) },
      "Search: " + trim(next.areaName, 28));
  }
  if (next.step === "general") {
    return el("button", { class: "btn btn-primary btn-wide", type: "button", "data-bot": "stage-primary", "data-bot-does": "general", onclick: () => doGeneral(room) },
      "Search the General Area");
  }
  // Nothing left to roll: the room is finished already (R20), so the way on
  // is its summary, not a second "finish" (B-13).
  return el("button", { class: "btn btn-primary btn-wide", type: "button", "data-bot": "stage-primary", "data-bot-does": "finish", onclick: () => finishRoom(room) },
    isComplete(room) ? "See the summary" : "Finish this room");
}

// The encounter question as the pinned action: ask it (or go and record it,
// with Mythic off), or pass it over — a permission, recorded (R9).
// The encounter dial sets the odds; this button reads them (one Ask, not two).
const encounterOdds = new Map();
const shortOdds = id => mythic.oddsById(id).name.split(" or ")[0];
function askPrimary(room) {
  {
    if (Settings.useMythic()) {
      const odds = () => encounterOdds.get(room.id) || mythic.DEFAULT_ODDS;
      return el("div", { class: "bar-stack" },
        el("button", { class: "btn btn-primary btn-wide", type: "button", id: "ask-encounter", "data-bot": "ask-encounter", onclick: () => askEncounter(room, odds()) },
          // One inline run: a .btn lays its children out as flex items (A-95).
          el("span", {}, "Ask: is there an encounter? (", el("span", { id: "ask-encounter-odds", text: shortOdds(odds()) }), ")")),
        el("button", { class: "btn-link", type: "button", "data-bot": "skip-encounter", onclick: () => { lifecycle.skipEncounter(room); toNatural(room); } },
          "Skip the question"));
    }
    return el("div", { class: "bar-stack" },
      el("button", { class: "btn btn-primary btn-wide", type: "button", "data-bot": "record-encounter", onclick: () => {
        const t = document.getElementById("sec-encounter");
        if (t) t.scrollIntoView({ block: "start" });
      } }, "Record: is there an encounter?"),
      el("button", { class: "btn-link", type: "button", "data-bot": "skip-encounter", onclick: () => { lifecycle.skipEncounter(room); toNatural(room); } },
        "Skip the question"));
  }
}

// The primary on a play stage is that stage's own action (P17, superseding
// P13's single procedure-walker; Record keeps it). The room still opens on the
// procedure's stage (R9), so an unasked room lands on Encounter first.
function stagePrimary(room, stage) {
  const btn = (label, fn, does) => el("button", { class: "btn btn-primary btn-wide", type: "button", "data-bot": "stage-primary", "data-bot-does": does, onclick: fn }, label);
  const go = id => () => { location.hash = stageHref(room, id); };
  const nextLink = (id, label) => el("button", { class: "btn-link", type: "button", "data-bot": "next-stage", "data-bot-stage": id, onclick: go(id) }, label + " ›");
  if (stage === "describe") {
    if (!room.description) return el("div", { class: "bar-stack" }, btn("Describe it", () => describeRoom(room), "describe"), nextLink("encounter", "Encounter"));
    if (isComplete(room)) return btn("See the summary", () => finishRoom(room), "finish");
    return btn("Next: Encounter", go("encounter"), "next");
  }
  if (stage === "encounter") {
    if (!room.encounter && !room.encounterSkipped) return askPrimary(room);
    if (isComplete(room)) return btn("See the summary", () => finishRoom(room), "finish");
    return btn("Next: Search", go("search"), "next");
  }
  // Search: the next unsearched Area in play order, then the General Area,
  // then the way to Done. One roll each, as ever (R11, R19).
  const area = [...room.areas].sort((a, b) => a.order - b.order).find(a => !a.search);
  if (area) return btn("Search: " + trim(area.name, 28), () => doSearch(room, area.id), "search");
  if (canSearchGeneral(room)) return btn("Search the General Area", () => doGeneral(room), "general");
  return btn(isComplete(room) ? "See the summary" : "Finish this room", () => finishRoom(room), "finish");
}

function trim(s, n) { return s.length > n ? s.slice(0, n - 1) + "…" : s; }

// In-page jumps, not links: the app routes on the hash, so an anchor href would
// navigate instead of scrolling.
function jumpRow() {
  const targets = [
    ["The room", "sec-room"], ["Encounter", "sec-encounter"],
    ["Areas", "sec-areas"], ["General", "sec-general"], ["Ask", "sec-ask"], ["Notes", "sec-notes"]
  ];
  const nav = el("nav", { class: "section-nav jump-row", "aria-label": "Jump to a section" });
  for (const [label, id] of targets) {
    add(nav, el("button", { class: "pill", type: "button", "data-bot": "jump", "data-bot-to": id, onclick: () => {
      const t = document.getElementById(id);
      if (t) t.scrollIntoView({ block: "start", behavior: "auto" });
    } }, label));
  }
  return nav;
}

// ── Blocks ───────────────────────────────────────────────────────────────────
function descriptionBlock(room) {
  const box = el("section", { class: "block", id: "sec-room" });
  // Described, the room reads as a page: tap it, or the quill, to edit (P18).
  add(box, iconTitle("h2", "block-title", "door", "The room",
    room.description ? el("button", { class: "icon-btn btn-edit-desc", type: "button", "aria-label": "Edit description",
      title: "Edit description", onclick: () => describeRoom(room) }, icon("quill")) : null));
  if (room.description) {
    add(box, el("p", { class: "prose prose-read prose-page", "data-bot": "description", onclick: () => describeRoom(room) , text: room.description }));
  } else {
    add(box, hint("describe", "Not described yet. The Areas are its main features — write the room from them, and add whatever else obviously belongs."));
    add(box, el("button", { class: "btn btn-quiet", type: "button", "data-bot": "describe", onclick: () => describeRoom(room) }, "Describe it"));
  }
  return box;
}

// One prompt for the description, from the block or from the pinned bar.
// Embellishments are scenery, not Areas (R8).
function describeRoom(room) {
  promptModal({
    title: "Describe the room",
    label: "What does it look like?",
    value: room.description,
    multiline: true,
    hint: "Extras you add here are scenery, not Areas — they cannot be searched.",
    onConfirm: v => { room.description = v; store.saveRoom(room); rerender(); }
  });
}

function encounterBlock(room) {
  const box = el("section", { class: "block", id: "sec-encounter" });
  add(box, iconTitle("h2", "block-title", "eye", "Is there an encounter?"));
  add(box, el("p", { class: "prose", "data-bot": "encounter-what", text: "Is someone or something here — a creature, a person, a trap? The dice say only yes or no. If Yes, you decide who or what, and write it in the line." }));

  if (room.encounter) {
    add(box, answerCard(room.encounter));
    add(box, el("button", { class: "btn btn-quiet", type: "button", "data-bot": "clear-encounter", onclick: () => {
      confirmModal({
        title: "Clear the encounter answer?",
        message: "This removes the recorded answer for this room, and the Random Event with it if one fired. The roll stays in the log.",
        confirmLabel: "Clear it",
        onConfirm: () => { lifecycle.clearEncounter(room); rerender(); }
      });
    } }, "Clear the answer"));
    return box;
  }

  if (room.encounterSkipped) {
    add(box,
      el("p", { class: "prose", text: "Not asked for this room.", "data-bot": "encounter-skipped" }),
      el("button", { class: "btn btn-quiet", type: "button", "data-bot": "ask-after-all", onclick: () => {
        lifecycle.clearEncounter(room); rerender();
      } }, "Ask it after all"));
    return box;
  }

  add(box, hint("encounter-when",
    "Ask it once, after describing the room and before searching — see ", ruleLink("encounter", "the rule"), "."));
  if (!room.description) {
    add(box, hint("encounter-describe-first", "The article asks you to describe the room before you ask. You can answer now anyway — this is guidance, not a gate."));
  }

  if (Settings.useMythic()) {
    // The pinned bar asks whenever this dial shows (both read nextStep "ask"),
    // so the dial carries no button of its own.
    add(box, oddsAsker(room, "Is there an encounter?", null, {
      initial: encounterOdds.get(room.id),
      onChange: o => {
        encounterOdds.set(room.id, o);
        const l = document.getElementById("ask-encounter-odds");
        if (l) l.textContent = shortOdds(o);
      } }));
  } else {
    add(box, el("p", { class: "prose", text: "Mythic is switched off, so roll the question on your own tables and record what you got." }),
      el("span", { class: "badge badge-guidance", text: "not automated" }));
    const row = el("div", { class: "choice-row choice-wrap" });
    for (const a of ENCOUNTER_ANSWERS) {
      add(row, el("button", { class: "choice", type: "button", "data-bot": "record-answer", "data-bot-answer": a.id, onclick: () => {
        promptModal({
          title: a.name, label: "Anything to note?", value: "",
          hint: a.blurb, confirmLabel: "Record",
          onConfirm: note => { lifecycle.recordEncounter(room, a.id, note); showToast("Recorded: " + a.name); rerender(); }
        });
      } }, el("span", { class: "choice-main", text: a.name })));
    }
    add(box, row);
  }
  return box;
}

function askEncounter(room, odds) {
  const res = mythic.ask(room, odds, "Is there an encounter?");
  lifecycle.recordEncounter(room, res.answer, "", res);
  toNatural(room);
  showAnswer(res, "Is there an encounter?", room.encounter, room);
}

// The odds dial (P15, superseding P13's chips): all nine rows of the chart on
// one slider, least likely on the left, the chosen row named above it and
// drawn below it. Every row is one drag away (R31); 50/50 is where it rests
// (DEFAULT_ODDS). Shared by every question the app asks.
let dialSeq = 0;
function oddsAsker(room, question, onAsk, { buttonLabel = "Ask", initial = null, onChange = null } = {}) {
  // The chart lists Certain first; the dial reads left to right, low to high.
  const rows = [...mythic.ODDS].reverse();
  let odds = initial || mythic.DEFAULT_ODDS;
  const id = "odds-" + (++dialSeq);
  const wrap = el("div", { class: "asker" });
  const name = el("output", { class: "dial-name", for: id, text: mythic.oddsById(odds).name });
  const gauge = el("div", { class: "odds-gauge" });
  const draw = () => {
    name.textContent = mythic.oddsById(odds).name;
    range.setAttribute("aria-valuetext", mythic.oddsById(odds).name);
    gauge.replaceChildren(bandStrip(oddsBands(mythic.oddsById(odds), mythic.ANSWERS), null,
      { label: "The chart at " + mythic.oddsById(odds).name }));
  };
  const range = el("input", { class: "dial", type: "range", id, min: "0", max: String(rows.length - 1), step: "1",
    value: String(rows.findIndex(r => r.id === odds)), "aria-labelledby": id + "-l",
    "data-bot": "odds-dial", "data-bot-odds": odds, "data-bot-rows": rows.map(r => r.id).join(","),
    oninput: e => { odds = rows[Number(e.target.value)].id; e.target.setAttribute("data-bot-odds", odds); draw(); if (onChange) onChange(odds); } });
  const ticks = el("div", { class: "dial-ticks", "aria-hidden": "true" }, rows.map(() => el("i")));
  draw();
  add(wrap,
    el("p", { class: "field-label", id: id + "-l", text: "How likely is a Yes?" }),
    el("div", { class: "odds-dial" }, name, range, ticks,
      el("div", { class: "dial-ends", "aria-hidden": "true" },
        el("span", { text: rows[0].name }), el("span", { text: rows[rows.length - 1].name }))),
    gauge,
    el("p", { class: "working-cap", "data-bot": "gauge-explain", text: "The bar is 1 to 100 at these odds: the bands are Exceptional Yes, Yes, No and Exceptional No. The numbers are where each starts." }),
    onAsk ? el("button", { class: "btn btn-primary btn-wide", type: "button", "data-bot": "ask-go", onclick: () => onAsk(odds) }, buttonLabel) : null,
    hint("odds", mythic.MYTHIC_EXPLAIN.ask)
  );
  return wrap;
}

// One renderer for a Mythic answer, wherever it is shown.
function answerCard(rec, { working = false } = {}) {
  // Readings for the play bots: the die, the odds row and the answer it gave.
  const box = el("div", { class: "find", "data-bot": "answer", "data-bot-roll": rec.roll != null ? String(rec.roll) : null,
    "data-bot-odds": rec.odds || null, "data-bot-answer": rec.answer || null, "data-bot-working": working ? "1" : null,
    "data-bot-event-rolls": rec.event ? rec.event.rolls.join(",") : null, "data-bot-event-words": rec.event ? rec.event.words.join("|") : null,
    "data-bot-event-columns": rec.event && rec.event.columns ? rec.event.columns.join(",") : null });
  add(box, el("p", { class: "find-head" },
    rec.roll ? el("span", { class: "die", text: String(rec.roll) }) : null,
    el("b", { class: working ? "seal" : null, text: rec.answerName }),
    rec.oddsName ? el("span", { class: "list-sub", text: " at " + rec.oddsName }) : null));
  if (working && rec.roll && rec.odds) {
    const row = mythic.oddsById(rec.odds);
    add(box, workingStrip(row, r => oddsBands(r, mythic.ANSWERS), rec.roll, rec.answerName));
  }
  if (rec.answerBlurb) add(box, el("p", { class: "prose", text: rec.answerBlurb }));
  if (rec.note) add(box, el("p", { class: "prose prose-read", text: rec.note }));
  if (rec.event) {
    add(box, el("p", { class: "find-head" },
      el("span", { class: "die", text: rec.event.rolls.join(" · ") }),
      el("b", { text: "Random Event: " + rec.event.words.join(" / ") })));
    add(box, el("p", { class: "hint" },
      "Something new happens as well: decide what these two words mean here, and write it in the line. A double fired it alongside the answer — read it against what is going on now. ",
      ruleLink("mythic-event", "The rule"), "."));
  }
  return box;
}

// A result asks for its journal line before it goes (P16): one sentence for
// what the roll means, kept on the record beside it. Never required, never
// focused on its own — the result is what you look at first.
function lineField(value, label = "What is it?") {
  const f = el("input", { class: "field line-field", type: "text", id: "line-field", value: value || "",
    "data-nofocus": "", autocomplete: "off", "data-bot": "line-field" });
  return [el("label", { class: "field-label line-label", for: "line-field" }, icon("quill"), label), f];
}

function showAnswer(res, question, rec = null, room = null) {
  const [lab, f] = lineField(rec && rec.note, "What does it mean?");
  const save = () => { if (rec && room && f.value.trim() !== (rec.note || "")) lifecycle.setLine(room, rec, f.value); rerender(); };
  f.addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); save(); closeModal(); } });
  // A No says "if you cannot see how, Discover Meaning" (T11): the way to do
  // that sits under it (B-6). The words land on the room as a detail, the
  // record a Discover Meaning roll already has; the answer itself is untouched.
  const idea = el("div", {});
  if (rec && room && res.answer === "no" && Settings.useMythic()) {
    const btn = el("button", { class: "btn btn-secondary btn-wide", type: "button", "data-bot": "discover-meaning", onclick: () => {
      const m = mythic.discoverMeaning(room, ["action", "description"], "No answer");
      room.details = [...(room.details || []), { areaId: null, ...m, ts: Date.now() }];
      store.saveRoom(room);
      idea.replaceChildren(el("p", { class: "find-head" }, el("span", { class: "die", text: m.rolls.join(" · ") }),
        el("b", { text: m.words.join(" / ") })), el("p", { class: "hint", text: "Two words for an idea. Kept with the room's details." }));
    } }, "No idea — Discover Meaning");
    add(idea, btn);
  }
  modal({
    title: question || "Ask The Game Master",
    body: el("div", {}, answerCard(res, { working: true }), idea, rec && room ? el("div", { class: "line-box" }, lab, f) : null),
    result: true,
    actions: [{ label: "Save", bot: "result-ok", onClick: save }]
  });
}

// Free yes/no questions about the room (R38): is the door locked, is the chest
// trapped. Mythic-gated like the rest; with it off the fold explains why it is
// not here rather than vanishing.
function askBlock(room) {
  const n = (room.questions || []).length;
  return foldOf("sec-ask", "ask", "Ask the GM" + (n ? " (" + n + ")" : ""), askBody(room));
}

// One shape for the three folds: a <details> on the sheet, the same body in a
// sheet of its own from the + button.
function foldOf(id, iconName, label, body) {
  const d = el("details", { class: "fold", id });
  add(d, el("summary", { class: "has-ico" }, icon(iconName), el("span", { text: label })), body);
  return d;
}

function askBody(room, redraw = rerender) {
  const d = el("div", { class: "fold-body" });
  add(d, el("p", { class: "prose", text: "GM means Game Master. Here the dice answer for the Game Master: type a yes/no question, set how likely a Yes is, and press Ask." }));
  add(d, hint("ask-gm", "Any yes/no question about this room. Decide how likely a Yes is and roll it — ",
    ruleLink("mythic-ask", "the rule"), "."));
  for (const q of room.questions || []) {
    add(d, el("div", { class: "card" }, el("p", { class: "meta", text: q.question }), answerCard(q)));
  }
  if (!Settings.useMythic()) {
    add(d, el("p", { class: "hint", text: "One-Page Mythic is switched off in Settings; this needs its chart." }),
      el("span", { class: "badge badge-guidance", text: "not automated" }));
    return d;
  }
  const q = el("input", { class: "field", type: "text", id: "ask-q", placeholder: "Is the strongbox trapped?", "data-bot": "question-field" });
  add(d, el("label", { class: "field-label", for: "ask-q", text: "The question" }), q);
  add(d, oddsAsker(room, "", odds => {
    const text = q.value.trim();
    if (!text) { showToast("Type the question first."); q.focus(); return; }
    const res = mythic.ask(room, odds, text);
    lifecycle.recordQuestion(room, res, "");
    redraw();
    showAnswer(res, text, room.questions[room.questions.length - 1], room);
  }));
  return d;
}

// Rename and reorder (R26) are rare, so their tools sit behind one toggle
// rather than on every card. Two taps either way, and the find is never editable.
let editingAreas = false;

function areasBlock(room) {
  const box = el("section", { class: "block", id: "sec-areas" });
  // One count everywhere (B-3): the explorable total includes the General Area
  // (R6), as the stepper does, and says so.
  add(box, iconTitle("h2", "block-title", "grid", "Explorable Areas",
    el("span", { class: "count", "data-bot": "areas-count", text: searchedTotal(room) + "/" + totalExplorable(room) }),
    areaCount(room) ? el("span", { class: "count-note", text: "(" + areaCount(room) + " Areas + the General Area)" }) : null,
    areaCount(room) ? el("button", { class: "btn btn-quiet btn-edit", type: "button", "data-bot": "areas-edit",
      "aria-pressed": editingAreas ? "true" : "false",
      onclick: () => { editingAreas = !editingAreas; rerender(); } }, editingAreas ? "Done" : "Edit") : null));
  if (!areaCount(room)) {
    add(box, el("p", { class: "hint", text: "No Areas — every keyword was dropped." }));
    return box;
  }
  const list = [...room.areas].sort((a, b) => a.order - b.order);
  // The plan is the search surface: tap an unsearched block to search it, the
  // outline for the General Area. A searched block opens its card instead —
  // one roll per Area (R11) and one for the General Area (R19), never two.
  add(box, planHero(room, { onPick: id => {
    if (id === "__general") {
      if (canSearchGeneral(room)) return doGeneral(room);
    } else {
      const a = room.areas.find(x => x.id === id);
      if (a && !a.search) return doSearch(room, id);
    }
    const t = document.getElementById(id === "__general" ? "sec-general" : "area-" + id);
    if (t) t.scrollIntoView({ block: "start" });
  } }));
  list.forEach((a, i) => add(box, areaCard(room, a, i, list.length)));
  return box;
}

function areaCard(room, area, index, count) {
  const done = !!area.search;
  const card = el("article", { class: "card area-card " + (done ? "card-done " + findTone(area.search) : "card-open"), id: "area-" + area.id,
    "data-bot": "area", "data-bot-area": area.id, "data-bot-name": area.name, "data-bot-order": String(index + 1),
    "data-bot-searched": done ? "1" : "0", "data-bot-from": (area.fromKeywords || []).join(",") });
  const words = areaWords(room, area);

  const head = el("div", { class: "card-head" });
  add(head,
    el("span", { class: "area-num", "aria-hidden": "true", text: String(index + 1) }),
    el("div", { class: "card-head-text" },
      el("h3", { class: "card-title", text: area.name }),
      words.length ? el("p", { class: "meta", text: "from " + words.join(" + ") }) : null),
    !editingAreas ? null : el("div", { class: "card-tools" },
      el("button", { class: "icon-btn icon-sm", type: "button", "aria-label": "Rename this Area", title: "Rename", "data-bot": "area-rename", onclick: () => {
        promptModal({ title: "Rename the Area", label: "What is it?", value: area.name, onConfirm: v => {
          if (!lifecycle.renameArea(room, area.id, v)) return showToast("Give it a name.");
          rerender();
        } });
      } }, "✎"),
      el("button", { class: "icon-btn icon-sm", type: "button", "aria-label": "Move this Area up", title: "Move up", "data-bot": "area-up",
        disabled: index === 0 ? true : null,
        onclick: () => { lifecycle.moveArea(room, area.id, -1); rerender(); } }, "▲"),
      el("button", { class: "icon-btn icon-sm", type: "button", "aria-label": "Move this Area down", title: "Move down", "data-bot": "area-down",
        disabled: index === count - 1 ? true : null,
        onclick: () => { lifecycle.moveArea(room, area.id, 1); rerender(); } }, "▼")));
  add(card, head);

  if (done) {
    add(card, findBlock(room, area.search, { areaId: area.id }));
    add(card, hint("search-once", "Searched. One roll per Area — ", ruleLink("search", "the rule"), "."));
    // Detail rolls and notes are things you do to something you have found.
    add(card, detailBlock(room, area.id));
    add(card, noteControl(area.note, v => { area.note = v; store.saveRoom(room); rerender(); }));
  } else {
    add(card, el("button", { class: "btn btn-secondary btn-wide", type: "button", "data-bot": "search-area", "data-bot-area": area.id,
      onclick: () => doSearch(room, area.id) }, "Search this Area"));
  }
  return card;
}

function generalBlock(room) {
  const box = el("section", { class: "block", id: "sec-general" });
  add(box, iconTitle("h2", "block-title", "frame", "The General Area"));
  add(box, hint("general", "The room itself — everything not immediately noticeable. One roll, at any budget: it is what makes " +
    areaCount(room) + " Areas into " + totalExplorable(room) + " explorable places."));
  const card = el("article", { class: "card area-card " + (generalDone(room) ? "card-done " + findTone(room.generalArea) : "card-open") });
  if (generalDone(room)) {
    add(card, findBlock(room, room.generalArea, { areaId: null }));
    add(card, detailBlock(room, null));
  } else {
    add(card, el("button", { class: "btn btn-secondary btn-wide", type: "button", "data-bot": "search-general",
      onclick: () => doGeneral(room) }, "Search the General Area"));
  }
  add(box, card);
  return box;
}

function hiddenBlock(room) {
  const n = (room.hidden || []).length;
  return foldOf("sec-hidden", "search", "Hidden things" + (n ? " (" + n + ")" : ""), hiddenBody(room));
}

// R24's instruction stays in full every time: the app cannot run your game's
// search mechanic, so it says so rather than folding the words away.
function hiddenBody(room, redraw = rerender) {
  const d = el("div", { class: "fold-body" });
  add(d, el("p", { class: "prose" },
    "Room Crafter reports what is apparent. For a secret door or a stash, use your own game's search mechanic first, then ask — ",
    ruleLink("hidden", "the rule"), "."));
  for (const h of room.hidden || []) {
    add(d, el("div", { class: "card" }, el("p", { class: "meta", text: h.question }), answerCard(h)));
  }

  if (Settings.useMythic()) {
    add(d, oddsAsker(room, "Is something hidden found?", odds => {
      const res = mythic.ask(room, odds, "Is something hidden found?");
      lifecycle.recordHidden(room, "Is something hidden found?", res.answer, "", res);
      redraw();
      showAnswer(res, "Is something hidden found?", room.hidden[room.hidden.length - 1], room);
    }));
  } else {
    add(d, el("span", { class: "badge badge-guidance", text: "not automated" }));
    add(d, el("button", { class: "btn btn-quiet", type: "button", "data-bot": "record-hidden", onclick: () => {
      const q = el("input", { class: "field", type: "text", id: "hid-q", value: "Is something hidden found?", "data-bot": "hidden-question" });
      const ansSel = el("select", { class: "field", id: "hid-a", "data-bot": "hidden-answer" });
      for (const o of ["Yes", "Exceptional Yes", "No", "Exceptional No"]) add(ansSel, el("option", { value: o }, o));
      const note = el("input", { class: "field", type: "text", id: "hid-n", placeholder: "What was found?" });
      const body = el("div", {});
      add(body,
        el("label", { class: "field-label", for: "hid-q", text: "The question you asked" }), q,
        el("label", { class: "field-label", for: "hid-a", text: "Your answer" }), ansSel,
        el("label", { class: "field-label", for: "hid-n", text: "Note" }), note);
      modal({
        title: "Record a hidden search", body,
        actions: [
          { label: "Record", bot: "hidden-record", onClick: () => {
            lifecycle.recordHidden(room, q.value.trim(), ansSel.value, note.value.trim());
            showToast("Recorded."); redraw();
          } },
          { label: "Cancel" }
        ]
      });
    } }, "Record a hidden search"));
  }
  return d;
}

function notesBlock(room) {
  return foldOf("sec-notes", "quill", "Notes", notesBody(room));
}

function notesBody(room, redraw = rerender) {
  const d = el("div", { class: "fold-body" });
  add(d, room.notes ? el("p", { class: "prose prose-read", text: room.notes }) : el("p", { class: "hint", text: "Nothing yet." }));
  add(d, el("button", { class: "btn btn-quiet", type: "button", "data-bot": "edit-notes", onclick: () => {
    promptModal({ title: "Notes", label: "Anything you want to keep", value: room.notes, multiline: true,
      onConfirm: v => { room.notes = v; store.saveRoom(room); redraw(); } });
  } }, "Edit notes"));
  return d;
}

// The rooms either side of this one in the crawl's order (R28), so a finished
// crawl reads like a book and nothing needs the crawl list in between.
function pager(room) {
  const list = store.rooms(room.crawlId);
  const i = list.findIndex(r => r.id === room.id);
  if (i < 0 || list.length < 2) return null;
  const prev = list[i - 1], next = list[i + 1];
  return el("nav", { class: "pager", "aria-label": "Rooms in this crawl" },
    prev ? el("a", { class: "pager-link pager-prev", href: roomHref(prev) },
      icon("chev-l"), el("span", {}, el("small", { text: "Earlier room" }), el("b", { text: prev.context.label || "Untitled room" }))) : el("span"),
    next ? el("a", { class: "pager-link pager-next", href: roomHref(next) },
      el("span", {}, el("small", { text: "Later room" }), el("b", { text: next.context.label || "Untitled room" })), icon("chev-r")) : el("span"));
}

// ── Find rendering ───────────────────────────────────────────────────────────
// A result shows the dice, what they resolved to, and what it means (§6.4).
function findBlock(room, find, { areaId, redraw = rerender, working = false }) {
  // Readings for the play bots: the Room Elements roll and what it resolved to.
  const box = el("div", { class: "find", "data-bot": "find", "data-bot-roll": String(find.roll), "data-bot-element": find.elementId,
    "data-bot-area": areaId || "__general", "data-bot-working": working ? "1" : null,
    "data-bot-sub": (find.sub || []).map(x => x.roll + ":" + x.elementId + (x.substituted ? ":" + x.substituted : "")).join(",") });
  add(box, el("p", { class: "find-head tone-" + find.elementId },
    el("span", { class: "die", text: String(find.roll) }),
    elementGlyph(find.elementId),
    el("b", { text: find.elementName })));
  // In the result dialog, the working: where the die fell on Room Elements.
  if (working) add(box, workingStrip(ROOM_ELEMENTS, elementBands, find.roll, find.elementName));
  add(box, el("p", { class: "prose", text: elementBlurb(find.elementId) }));
  if (["expected", "enhanced", "minimized"].includes(find.elementId)) {
    add(box, el("p", { class: "hint" },
      "Read the thing at face value, not at what you were hoping for — ", ruleLink("expectations", "the rule"), "."));
  }

  for (const s of find.sub || []) {
    add(box, el("p", { class: "find-head find-sub tone-" + s.elementId },
      el("span", { class: "die", text: String(s.roll) }),
      elementGlyph(s.elementId),
      el("b", { text: s.elementName }),
      s.substituted ? el("span", { class: "list-sub", text: " (" + s.substituted + " became Expected)" }) : null));
    add(box, el("p", { class: "prose", text: elementBlurb(s.elementId) }));
  }

  if (find.meaning) {
    add(box, meaningBlock(room, find, areaId, redraw));
  } else if (roller.needsMeaning(find)) {
    add(box, el("p", { class: "prose" }, "Random: choose a Meaning table and roll a pair — ", ruleLink("random", "the rule"), "."));
    add(box, el("p", { class: "prose prose-strong", "data-bot": "meaning-first", text: "Roll two words first. Any table will do — each gives two words to spark an idea." }));
    const row = el("div", { class: "choice-row choice-stack" });
    if (Settings.useMythic()) {
      add(row, el("button", { class: "choice", type: "button", "data-bot": "meaning-pick", "data-bot-table": "mythic", onclick: () => {
        find.meaning = mythic.discoverMeaning(room, ["action", "description"], "Random element");
        store.saveRoom(room);
        redraw();
      } }, el("span", { class: "choice-main", text: "Discover Meaning" }),
         el("span", { class: "choice-sub", text: "Action + Description" })));
    }
    for (const t of MEANING_TABLES) {
      add(row, el("button", { class: "choice", type: "button", "data-bot": "meaning-pick", "data-bot-table": t.id, onclick: () => {
        roller.attachMeaning(room, { find, areaId }, t.id);
        redraw();
      } }, el("span", { class: "choice-main", text: t.name })));
    }
    add(box, row);
  }

  // Fortunate and Unfortunate already say "use the obvious idea" in their own
  // blurb; what they need under it is the way out when you have none.
  const swingy = find.elementId === "fortunate" || find.elementId === "unfortunate" ||
    (find.sub || []).some(x => x.elementId === "fortunate" || x.elementId === "unfortunate");
  if (swingy && !find.meaning) {
    if (Settings.useMythic()) {
      add(box, el("button", { class: "btn btn-secondary btn-wide", type: "button", "data-bot": "discover-meaning", onclick: () => {
        find.meaning = mythic.discoverMeaning(room, ["action", "description"], "Fortunate/Unfortunate");
        store.saveRoom(room);
        redraw();
      } }, "No idea — Discover Meaning"));
    } else {
      add(box, el("p", { class: "hint", text: "No idea? Ask a Fate Question or Discover Meaning on your own tables." }));
    }
  }
  // Last, the payoff: what you said it was (P16) — under the thing it answers.
  if (!working) add(box, journalLine(room, find, find.elementName));
  return box;
}

// One renderer for a rolled meaning, whichever table produced it.
function meaningBlock(room, find, areaId, redraw = rerender) {
  const m = find.meaning;
  const box = el("div", { "data-bot": "meaning", "data-bot-table": m.tableId, "data-bot-rolls": m.rolls.join(","),
    "data-bot-words": m.words.join("|"), "data-bot-columns": m.columns ? m.columns.join(",") : null, "data-bot-doubled": m.doubled ? "1" : "0" });
  add(box, el("p", { class: "find-head" },
    el("span", { class: "die", text: m.rolls.join(" · ") }),
    el("b", { text: m.words.join(" / ") }),
    el("span", { class: "list-sub", text: " " + m.tableName +
      (m.columns ? " (" + m.columns.join(" + ") + ")" : "") })));
  if (m.doubled) {
    add(box, el("p", { class: "hint", text: "The same word twice — on a meaning table that amplifies rather than repeats." }));
  }
  const row = el("div", { class: "choice-row choice-wrap" });
  if (m.tableId === "mythic") {
    for (const c of mythic.MEANING_COLUMNS) {
      add(row, el("button", { class: "choice choice-sm", type: "button", "data-bot": "another-word", "data-bot-column": c.id, onclick: () => {
        mythic.anotherWord(room, m, c.id);
        store.saveRoom(room);
        redraw();
      } }, el("span", { class: "choice-main", text: "+ " + c.name })));
    }
    add(box, hint("another-word", "Not clear yet? Roll another word — ", ruleLink("mythic-meaning", "the rule"), "."));
  } else {
    add(row, el("button", { class: "choice choice-sm", type: "button", "data-bot": "reroll-meaning", onclick: () => {
      roller.rerollMeaning(room, find, m.tableId, areaId);
      showToast("Rolled again."); redraw();
    } }, el("span", { class: "choice-main", text: "Roll that pair again" })));
  }
  add(box, row);
  return box;
}

// A d100 table drawn as a strip with the roll marked, and the band's range in
// words beneath it, so the picture never carries the reading alone.
function workingStrip(table, toBands, roll, name) {
  const bands = toBands(table);
  const hit = bands.find(b => roll >= b.min && roll <= b.max);
  const wrap = el("div", { class: "working" });
  wrap.append(bandStrip(bands, roll, { label: "Rolled " + roll + " — " + name + (hit ? ", " + hit.min + "–" + hit.max : "") }));
  if (hit) wrap.append(el("p", { class: "working-cap", "aria-hidden": "true", text: hit.min + "–" + hit.max + " · " + name }),
    el("p", { class: "working-cap", "data-bot": "strip-explain", "aria-hidden": "true", text: "The strip is the table from 1 to 100; each band is one result, and the marker is where your roll fell." }));
  return wrap;
}

// The sentence a roll carries, as a tap-to-write line. Shared by finds and
// answers wherever they sit on the sheet; the journal shows the same text.
function journalLine(room, rec, title) {
  const text = rec.note || "";
  return el("button", { class: "jl-line" + (text ? "" : " jl-empty"), type: "button", onclick: () => {
    promptModal({ title, label: "What is it?", value: text, multiline: true, confirmLabel: "Save",
      onConfirm: v => { lifecycle.setLine(room, rec, v); rerender(); } });
  } }, text ? el("span", { class: "jl-said", text }) : el("span", { text: "What is it?" }));
}

function elementBlurb(id) {
  const band = ROOM_ELEMENTS.find(x => x.id === id);
  return band ? band.blurb : "";
}

// One renderer for details, wherever they hang (§10.11: one record, not two).
function detailBlock(room, areaId) {
  const mine = (room.details || []).filter(d => d.areaId === areaId);
  const box = el("div", { class: "details-block" });
  for (const d of mine) {
    add(box, el("p", { class: "find-head", "data-bot": "detail", "data-bot-area": areaId || "__general", "data-bot-table": d.tableId,
      "data-bot-rolls": d.rolls.join(","), "data-bot-words": d.words.join("|"), "data-bot-doubled": d.doubled ? "1" : "0" },
      el("span", { class: "die", text: d.rolls.join(" · ") }),
      el("b", { text: d.words.join(" / ") }),
      el("span", { class: "list-sub", text: " " + d.tableName })));
  }
  const fold = el("details", { class: "fold fold-tight" });
  add(fold, el("summary", { text: mine.length ? "Roll another detail" : "Roll a detail", "data-bot": "detail-open", "data-bot-area": areaId || "__general" }));
  add(fold, hint("detail", "A keyword pair for one thing inside — the article's own use when you pick a single sock out of the drawer."));
  const row = el("div", { class: "choice-row choice-wrap" });
  for (const t of MEANING_TABLES) {
    add(row, el("button", { class: "choice choice-sm", type: "button", "data-bot": "detail-roll", "data-bot-table": t.id, "data-bot-area": areaId || "__general", onclick: () => {
      roller.rollDetail(room, t.id, areaId);
      rerender();
    } }, el("span", { class: "choice-main", text: t.name })));
  }
  add(fold, row);
  add(box, fold);
  return box;
}

function noteControl(value, onSave) {
  const d = el("details", { class: "fold fold-tight" });
  add(d, el("summary", { text: value ? "Note" : "Add a note" }));
  add(d, value ? el("p", { class: "prose prose-read", text: value }) : null);
  add(d, el("button", { class: "btn btn-quiet", type: "button", onclick: () => {
    promptModal({ title: "Note", label: "What happened here?", value, multiline: true, onConfirm: onSave });
  } }, value ? "Edit" : "Write it"));
  return d;
}

// ── Actions ──────────────────────────────────────────────────────────────────
function doSearch(room, areaId) {
  const r = roller.searchArea(room, areaId);
  if (!r.ok) return refuse(r.reason, r.ruleId);
  const area = room.areas.find(a => a.id === areaId);
  afterSearch(room);
  showFind(room, r.find, area.name, areaId);
}

function doGeneral(room) {
  const r = roller.searchGeneralArea(room);
  if (!r.ok) return refuse(r.reason, r.ruleId);
  afterSearch(room);
  showFind(room, r.find, "The General Area", null);
}

function showFind(room, find, label, areaId) {
  const host = el("div", {});
  let tone = () => {};
  const redraw = () => {
    clear(host);
    add(host, findBlock(room, find, { areaId, redraw, working: true }));
    tone();
    rerender();
  };
  add(host, findBlock(room, find, { areaId, redraw, working: true }));
  const [lab, f] = lineField(find.note);
  const save = () => { if (f.value.trim() !== (find.note || "")) lifecycle.setLine(room, find, f.value); rerender(); };
  f.addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); save(); closeModal(); } });
  // A Random find is not read until its words are rolled (R17): until then
  // Save stays quiet, so the tables are what the eye goes to (B-2).
  const waiting = () => roller.needsMeaning(find) && !find.meaning;
  modal({
    title: label,
    body: el("div", {}, host, el("div", { class: "line-box" }, lab, f)),
    result: true,
    actions: [{ label: "Save", bot: "result-ok", quiet: waiting(), onClick: save }]
  });
  const ok = document.querySelector('.modal-card [data-bot="result-ok"]');
  tone = () => { if (ok) { ok.classList.toggle("btn-primary", !waiting()); ok.classList.toggle("btn-quiet", waiting()); } };
}

// Finishing is a place, not a pop-up: the Done stage (R22, R23).
function finishRoom(room) {
  location.hash = stageHref(room, "done");
}

function nextRoomFlow(fromRoom) {
  import("./wizard.js").then(w => w.openNewRoom(fromRoom.crawlId, fromRoom));
}

export function readAloud(room) {
  const text = store.roomAsText(room);
  const ta = el("textarea", { class: "field mono", rows: 12, readonly: true, "aria-label": "Read-aloud text" });
  ta.value = text;
  const title = room.context.label || "Room";
  const actions = [];
  if (navigator.share) {
    actions.push({ label: "Share", onClick: () => {
      shareText(title, text).then(r => { if (r === "unsupported") showToast("Sharing is not available here — copy instead."); });
      return true;
    } });
  }
  actions.push({ label: "Copy", onClick: () => {
    copyText(ta, text);
    return true;
  } });
  actions.push({ label: "Close" });
  modal({
    title: "Read-aloud text",
    body: el("div", {}, ta, el("p", { class: "hint", text: navigator.share ? "Share sends it to another app; Copy puts it on the clipboard." : "Select and copy, or use the button." })),
    actions
  });
}

let rerender = () => {};
export function setRerender(fn) { rerender = fn; }
