// screens.js — home/crawls, crawl detail, roll log, distribution, rules, settings.
import { el, add, when, plural, CACHE_VERSION } from "./core.js";
import { armVersionTaps } from "./playtest.js";
import { explain, actionBar, modal, promptModal, confirmModal, showToast, emptyState, sectionNav, houseAidBadge, radioGroup, downloadText, pickFile, icon, crumb, copyText } from "./ui.js";
import { crawlStrip, heatGrid, illustration, fleuron, roomPlan, crawlMap } from "./graphics.js";
import { EXPLAIN, RULES_LIBRARY, ROLL_LOG_CAP, TUTORIAL } from "../data.js";
import { MYTHIC_RULES, MYTHIC } from "../data-mythic.js";
import * as store from "./store.js";
import * as settings from "./settings.js";
import { openNewRoom } from "./wizard.js";
import { readAloud, STAGES, naturalStage } from "./sheet.js";
import { loadDemos } from "./tutorial.js";
import { searchState, STATE_LABEL, areaCount, searchedAreas, isWalkDone, roomHref } from "./derived.js";
import { crawlSummary, progressTally } from "./lifecycle.js";
import { GOAL_PROGRESS } from "../data-house-roomtypes.js";

// ── Crawls (home) ────────────────────────────────────────────────────────────
export function crawls() {
  const content = el("div", {});
  add(content, el("div", { class: "title-row" },
    el("h1", { class: "screen-title", text: "Crawls" }), explain(EXPLAIN.crawls)));
  const list = store.crawls();

  if (!list.length) {
    if (!settings.get("welcomed")) add(content, welcome());
    add(content, emptyState("Nothing here yet. A crawl is a run of rooms — a dungeon, a house, one evening's exploring. One room is a perfectly good crawl.", null, null, illustration("map")));
    add(content, el("p", { class: "hint" }, "New to this? ", el("a", { class: "rule-link", href: "#/learn/tutorial" }, "Walk through a first room"), "."));
  } else {
    add(content, continueCard());
    const ul = el("ul", { class: "list list-cards shelf" });
    for (const c of list) {
      const s = crawlSummary(c.id);
      const rs = store.rooms(c.id);
      // The most recent room that has a plan to draw (a room still being made may not).
      const latest = [...rs].reverse().find(r => (r.areas || []).length);
      add(ul, el("li", {}, el("a", { class: "row-card", href: "#/crawl/" + c.id, "data-bot": "crawl-row", "data-bot-crawl": c.id, "data-bot-name": c.name },
        latest && (latest.areas || []).length ? el("span", { class: "row-thumb", "aria-hidden": "true" }, roomPlan(latest)) : null,
        el("span", { class: "row-main", text: c.name }),
        el("span", { class: "row-sub", text: plural(s.rooms, "room") + " · " + s.complete + " fully explored · " + when(c.lastOpenedAt) }),
        // One square per room, in crawl order, shaded by how far it was searched.
        crawlStrip(store.rooms(c.id).map(r => isWalkDone(r) ? searchState(r) : "building")) || rowMeter(0, 0)
      )));
    }
    add(content, ul);
  }

  const [bar, spacer] = actionBar(
    el("button", { class: "btn btn-primary btn-wide", type: "button", "data-bot": "new-crawl", onclick: newCrawl }, "New crawl")
  );
  add(content, spacer);
  return { title: "Crawls", content, bar };
}

// A thin progress line under a list row. Decorative: the row's own text
// already carries the numbers.
function rowMeter(done, total) {
  const pct = total ? Math.round(done / total * 100) : 0;
  return el("span", { class: "row-meter" + (total && done >= total ? " meter-complete" : ""), "aria-hidden": "true" },
    el("span", { style: "width:" + pct + "%" }));
}

// House rule (P16): who is exploring and what they are after, with the tally
// of rooms that brought them closer or further. Tap to set or change.
function questBanner(c) {
  const t = progressTally(c.id);
  const edit = () => {
    const ex = el("input", { class: "field", type: "text", id: "q-explorer", value: c.explorer, placeholder: "Mara, a lamplighter", "data-bot": "explorer" });
    const goal = el("input", { class: "field", type: "text", id: "q-goal", value: c.goal, placeholder: "find the grimoire", "data-bot": "goal" });
    modal({
      title: "Explorer and goal",
      body: el("div", {},
        el("label", { class: "field-label", for: "q-explorer", text: "Who is exploring?" }), ex,
        el("label", { class: "field-label", for: "q-goal", text: "What are they looking for?" }), goal,
        el("p", { class: "hint" }, "Not part of the article ", houseAidBadge("house rule"), " — it changes no roll. After each room, the Done stage asks whether it brought them closer.")),
      actions: [
        { label: "Save", bot: "quest-save", onClick: () => { store.updateCrawl(c.id, { explorer: ex.value.trim(), goal: goal.value.trim() }); rerender(); } },
        { label: "Cancel" }
      ]
    });
  };
  if (!c.explorer && !c.goal) {
    return el("button", { class: "quest quest-empty", type: "button", "data-bot": "quest", onclick: edit },
      icon("flag"), el("span", { text: "Add an explorer and a goal" }), houseAidBadge("house rule"));
  }
  return el("button", { class: "quest", type: "button", "data-bot": "quest", onclick: edit },
    icon("flag"),
    el("span", { class: "quest-text" },
      c.explorer ? el("b", { text: c.explorer }) : null,
      c.goal ? el("span", { class: "quest-goal", text: c.goal }) : null),
    el("span", { class: "quest-tally", "aria-label": GOAL_PROGRESS.map(g => g.name + " " + t[g.id]).join(", ") },
      GOAL_PROGRESS.map(g => el("span", { class: "tally tally-" + g.id, title: g.name }, el("i"), String(t[g.id])))),
    houseAidBadge("house rule"));
}

// The room you were in, first: one tap back into play.
function continueCard() {
  const cur = store.current();
  const rm = cur.roomId ? store.room(cur.roomId) : null;
  if (!rm || !store.crawl(rm.crawlId)) return null;
  const st = STAGES.find(x => x.id === naturalStage(rm));
  const state = isWalkDone(rm) ? searchState(rm) : "building";
  return el("a", { class: "continue-card", href: roomHref(rm), "data-bot": "continue", "data-bot-room": rm.id },
    (rm.areas || []).length ? roomPlan(rm) : illustration("plan"),
    el("span", { class: "continue-text" },
      el("span", { class: "eyebrow", text: "Continue · " + store.crawl(rm.crawlId).name }),
      el("span", { class: "continue-name", text: rm.context.label || "Untitled room" }),
      el("span", { class: "continue-meta" },
        el("span", { class: "res-chip res-" + state, text: STATE_LABEL[state] }),
        st ? el("span", { class: "continue-step" }, icon(st.icon), st.label) : null)),
    icon("chev-r"));
}

// First run: three panels, each a tutorial step with its drawing, then the
// way in. The words are the tutorial's own.
function welcome() {
  const panels = [[0, "map"], [2, "plan"], [5, "dice"]].map(([i, art]) => ({ step: TUTORIAL[i], art }));
  let at = 0;
  const box = el("section", { class: "welcome", "aria-roledescription": "carousel", "aria-label": "Welcome" });
  const draw = () => {
    const p = panels[at];
    box.replaceChildren(
      illustration(p.art),
      el("h2", { class: "welcome-title", text: p.step.title }),
      el("p", { class: "prose", text: p.step.body }),
      el("div", { class: "welcome-dots", "aria-hidden": "true" }, panels.map((_, i) => el("i", { class: i === at ? "on" : "" }))),
      el("div", { class: "welcome-actions" },
        at < panels.length - 1
          ? el("button", { class: "btn btn-secondary", type: "button", onclick: () => { at++; draw(); } }, "Next")
          : el("button", { class: "btn btn-secondary", type: "button", onclick: () => { settings.set("welcomed", true); loadDemos(); } }, "Load the example rooms"),
        el("button", { class: "btn-link", type: "button", onclick: () => { settings.set("welcomed", true); rerender(); } }, "Skip")));
  };
  draw();
  return box;
}

function newCrawl() {
  promptModal({
    title: "New crawl", label: "What are you exploring?", confirmLabel: "Create",
    hint: "The tomb under the mill. The Ashcroft house. The wreck on the reef.",
    onConfirm: name => {
      const c = store.createCrawl(name || "Untitled crawl");
      location.hash = "#/crawl/" + c.id;
    }
  });
}

// ── One crawl ────────────────────────────────────────────────────────────────
export function crawl(params) {
  const c = store.crawl(params.crawlId);
  if (!c) return { title: "Crawl", content: emptyState("That crawl is gone.", "Back to crawls", "#/crawls", illustration("map")) };
  store.touchCrawl(c.id);
  const rooms = store.rooms(c.id);
  const content = el("div", {});
  add(content,
    crumb("#/crawls", "Crawls"),
    // Journal and Print sit beside the name as icon chips (P18).
    el("div", { class: "title-row crawl-title-row" },
      el("h1", { class: "screen-title", text: c.name }),
      rooms.length ? el("div", { class: "crawl-links" },
        el("a", { class: "icon-chip", href: "#/journal/" + c.id, "aria-label": "Journal", title: "Journal" }, icon("quill"), el("span", { text: "Journal" })),
        el("a", { class: "icon-chip", href: "#/print/crawl/" + c.id, "aria-label": "Print the crawl", title: "Print the crawl" }, icon("print"), el("span", { text: "Print" }))) : null,
      explain(EXPLAIN.crawl)),
    questBanner(c),
    el("p", { class: "meta", text: crawlSummary(c.id).lines.join(" · ") })
  );

  // The crawl is a map (P16): its rooms along a winding path in the order they
  // were made (R28), the open room lit, a ghost tile for the next one.
  const cur = store.current();
  add(content, crawlMap(rooms.map(r => ({
    href: roomHref(r), label: r.context.label || "Untitled room", room: r,
    sub: (r.context.roomType ? r.context.roomType + " · " : "") + searchedAreas(r) + "/" + areaCount(r) + " Areas · " + STATE_LABEL[isWalkDone(r) ? searchState(r) : "building"],
    state: isWalkDone(r) ? searchState(r) : "building", current: r.id === cur.roomId
  })), { onNext: () => openNewRoom(c.id, rooms[rooms.length - 1] || null), nextLabel: rooms.length ? "Next room" : "First room" }));

  // The map is the index (P18): each tile carries what the list row did.
  if (!rooms.length) {
    add(content, emptyState("No rooms yet. Start the first one — six keywords, or three if you are making a lot of them.", null, null, illustration("plan")));
  }

  add(content, el("section", { class: "block block-end" },
    el("h2", { class: "block-title", text: "This crawl" }),
    el("div", { class: "stack" },
      el("button", { class: "btn btn-quiet btn-wide", type: "button", onclick: () => {
        promptModal({ title: "Rename crawl", label: "Name", value: c.name, onConfirm: v => {
          store.updateCrawl(c.id, { name: v || c.name }); rerender();
        } });
      } }, "Rename"),
      el("button", { class: "btn btn-danger btn-wide", type: "button", onclick: () => {
        confirmModal({
          title: "Delete this crawl?",
          message: "Deletes " + c.name + " and all " + plural(rooms.length, "room") + " in it, with every Area and everything searching turned up. One-step undo is offered afterwards.",
          confirmLabel: "Delete the crawl",
          onConfirm: () => {
            store.deleteCrawl(c.id);
            showToast("Crawl deleted.", { action: { label: "Undo", onClick: () => { store.undo(); rerender(); } } });
            location.hash = "#/crawls";
          }
        });
      } }, "Delete crawl")
    )
  ));

  // A room still being made is the one to go back to, not a new one (B-10);
  // the map's own tile still offers the next room.
  const last = rooms[rooms.length - 1] || null;
  const [bar, spacer] = actionBar(last && !isWalkDone(last)
    ? el("a", { class: "btn btn-primary btn-wide", href: roomHref(last), "data-bot": "crawl-continue" },
        "Continue: " + (last.context.label || "Untitled room"))
    : el("button", { class: "btn btn-primary btn-wide", type: "button", onclick: () => openNewRoom(c.id, last) },
        rooms.length ? "Next room" : "First room")
  );
  add(content, spacer);
  return { title: c.name, content, bar };
}

// ── Roll log ─────────────────────────────────────────────────────────────────
const LOG_PAGE = 25;
let logShown = LOG_PAGE;
let logFilter = "all";

export function log() {
  const content = el("div", {});
  add(content,
    el("h1", { class: "screen-title", text: "Roll log" }),
    explain(EXPLAIN.log),
    sectionNav([
      { id: "log", label: "Rolls", href: "#/log" },
      { id: "dist", label: "Distribution", href: "#/log/distribution" }
    ], "log")
  );

  const all = store.rollLog();
  const tables = Array.from(new Set(all.map(r => r.table)));
  const filter = radioGroup({
    label: "Filter by table",
    options: ["all", ...tables].map(t => ({ id: t, label: t === "all" ? "All" : t })),
    value: logFilter, compact: true, wrap: false,
    onChange: t => { logFilter = t; logShown = LOG_PAGE; rerender(); }
  });
  filter.classList.add("choice-scroll");
  add(content, filter);

  const rows = logFilter === "all" ? all : all.filter(r => r.table === logFilter);
  if (!rows.length) {
    add(content, emptyState("No rolls yet. Everything this app rolls lands here, with the table it came from.", null, null, illustration("dice")));
    return { title: "Roll log", content };
  }

  // Grouped by room, in the order the rolls happened: the room heads each run
  // and stays pinned while you read it.
  const shown = rows.slice(0, logShown);
  const runs = [];
  for (const r of shown) {
    const key = r.roomId || r.roomName || "";
    const last = runs[runs.length - 1];
    if (last && last.key === key) last.rows.push(r);
    else runs.push({ key, name: r.roomName || "No room", rows: [r] });
  }
  const wrap = el("div", { "aria-live": "polite" });
  for (const run of runs) {
    // The room heading leads back to the room, while it still exists.
    const rid = run.rows[0].roomId;
    const target = rid ? store.room(rid) : null;
    add(wrap, el("h2", { class: "log-group" },
      target ? el("a", { class: "log-room", href: roomHref(target) }, run.name, icon("chev-r")) : run.name,
      el("span", { class: "count", text: String(run.rows.length) }),
      el("span", { class: "log-when", text: when(run.rows[0].ts) })));
    const ul = el("ul", { class: "list" });
    // A room's keyword rolls read as one line of dice and words (P17): every
    // roll is still there, in the order rolled, each with its own die.
    const isKw = r => /^keyword \d+$/.test(r.context || "");
    for (let i = 0; i < run.rows.length; i++) {
      const r = run.rows[i];
      if (isKw(r)) {
        const chunk = [r];
        while (i + 1 < run.rows.length && isKw(run.rows[i + 1]) && run.rows[i + 1].table === r.table) chunk.push(run.rows[++i]);
        if (chunk.length > 1) {
          const asc = chunk.slice().reverse();
          add(ul, el("li", { class: "list-row log-row log-keywords", "data-bot": "log-row", "data-bot-table": r.table, "data-bot-rolls": asc.map(k => k.roll).join(","), "data-bot-results": asc.map(k => k.result).join("|") },
            el("span", { class: "log-dice" }, asc.map(k => el("span", { class: "die die-sm", text: String(k.roll) }))),
            el("span", { class: "list-main", text: asc.map(k => k.result).join(" · ") }),
            el("span", { class: "list-sub", text: r.table + " · " + asc[0].context + "–" + asc[asc.length - 1].context.replace(/^keyword /, "") })));
          continue;
        }
      }
      add(ul, el("li", { class: "list-row log-row", "data-bot": "log-row", "data-bot-table": r.table, "data-bot-rolls": String(r.roll), "data-bot-results": r.result, "data-bot-mythic": r.mythic ? "1" : null, "data-bot-house": r.houseAid ? "1" : null },
        el("span", { class: "die die-sm", text: String(r.roll) }),
        el("span", { class: "list-main", text: r.result },
          r.houseAid ? houseAidBadge() : null,
          r.mythic && MYTHIC ? el("span", { class: "badge", title: "From One-Page Mythic, not the Room Crafter article", text: "Mythic" }) : null),
        el("span", { class: "list-sub", text: r.table + (r.context ? " · " + r.context : "") })
      ));
    }
    add(wrap, ul);
  }
  add(content, wrap);

  if (rows.length > logShown) {
    add(content, el("button", { class: "btn btn-quiet btn-wide", type: "button",
      onclick: () => { logShown += LOG_PAGE; rerender(); } },
      "Show " + Math.min(LOG_PAGE, rows.length - logShown) + " more (" + (rows.length - logShown) + " left)"));
  }
  add(content, el("p", { class: "hint", text: "The log keeps the last " + ROLL_LOG_CAP + " rolls." }), fleuron());
  add(content, el("section", { class: "block block-end" },
    el("button", { class: "btn btn-danger btn-wide", type: "button", onclick: () => {
      confirmModal({
        title: "Clear the roll log?",
        message: "Removes all " + all.length + " logged rolls, and with them the distribution view's history. Rooms and their finds are untouched. One-step undo is offered afterwards.",
        confirmLabel: "Clear the log",
        onConfirm: () => {
          store.clearRollLog();
          showToast("Log cleared.", { action: { label: "Undo", onClick: () => { store.undo(); rerender(); } } });
          rerender();
        }
      });
    } }, "Clear the log")
  ));
  return { title: "Roll log", content };
}

export function distribution() {
  const content = el("div", {});
  add(content,
    el("h1", { class: "screen-title", text: "Distribution" }),
    explain(EXPLAIN.distribution),
    sectionNav([
      { id: "log", label: "Rolls", href: "#/log" },
      { id: "dist", label: "Distribution", href: "#/log/distribution" }
    ], "dist")
  );
  const { counts, total } = store.distribution();
  if (!total) {
    add(content, emptyState("Nothing rolled yet. Once there is a history, every face shows up here.", null, null, illustration("dice")));
    return { title: "Distribution", content };
  }
  const buckets = [];
  for (let lo = 1; lo <= 100; lo += 10) {
    let n = 0;
    for (let i = lo; i < lo + 10; i++) n += counts[i];
    buckets.push({ label: lo + "–" + (lo + 9), n });
  }
  const expected = total / 10;
  const max = Math.max(...buckets.map(b => b.n), expected, 1);
  const chart = el("div", { class: "chart" });
  const at = Math.round(expected / max * 1000) / 10;
  for (const b of buckets) {
    add(chart, el("div", { class: "chart-row" },
      el("span", { class: "chart-label", text: b.label }),
      el("span", { class: "chart-bar" },
        el("span", { class: "chart-fill", style: "width:" + Math.round(b.n / max * 100) + "%" }),
        el("span", { class: "chart-expect", style: "left:" + at + "%", "aria-hidden": "true" })),
      el("span", { class: "chart-val", text: String(b.n) })
    ));
  }
  add(chart, el("p", { class: "chart-legend", "aria-hidden": "true" }, el("i", {}), "expected"));
  // The bands and every face, side by side from tablet width (P18).
  add(content, el("div", { class: "dist-pair" },
    el("div", {}, chart,
      el("p", { class: "meta", text: total + " rolls · expected " + (total / 10).toFixed(1) + " per band" })),
    // Every face, 1 to 100 in rows of ten: darker means rolled more often.
    el("div", { class: "heat" }, heatGrid(counts),
      el("p", { class: "heat-axis", "aria-hidden": "true" }, el("span", { text: "1" }), el("span", { text: "100" })))));
  return { title: "Distribution", content };
}

// ── Rules library ────────────────────────────────────────────────────────────
export function rules(params) {
  const content = el("div", {});
  add(content,
    el("h1", { class: "screen-title", text: "The rules" }),
    explain(EXPLAIN.rules),
    sectionNav([
      { id: "rules", label: "Rules", href: "#/rules" },
      { id: "tutorial", label: "Tutorial", href: "#/learn/tutorial" }
    ], "rules")
  );

  // Arrived from a rule link: offer the way back to where you were (§6.3.9).
  if (params && params.ruleId && history.length > 1) {
    content.insertBefore(el("button", { class: "crumb crumb-btn", type: "button", onclick: () => history.back() },
      icon("chev-l"), el("span", { text: "Back" })), content.firstChild);
  }

  const search = el("input", { class: "field", type: "search", id: "rules-search", placeholder: "Search the rules" });
  add(content, el("label", { class: "sr-only", for: "rules-search", text: "Search the rules" }), search);

  // Mythic's own entries join the library only while its toggle is on: a rule
  // the app does not apply has no business being described as one that it does.
  const entries = settings.get("useMythic") ? [...RULES_LIBRARY, ...MYTHIC_RULES] : RULES_LIBRARY;
  const groups = [];
  for (const r of entries) {
    let g = groups.find(x => x.name === r.group);
    if (!g) { g = { name: r.group, items: [] }; groups.push(g); }
    g.items.push(r);
  }

  const host = el("div", {});
  const details = [];
  for (const g of groups) {
    add(host, el("h2", { class: "block-title rules-group", text: g.name }));
    for (const r of g.items) {
      const d = el("details", { class: "fold rule-entry", id: "rule-" + r.id });
      add(d, el("summary", { text: r.title }),
        el("p", { class: "prose", text: r.body }),
        el("p", { class: "meta", text: "Source " + r.cite }));
      if (params && params.ruleId === r.id) d.open = true;
      details.push({ d, r });
      add(host, d);
    }
  }
  add(content, host, fleuron());

  search.addEventListener("input", () => {
    const q = search.value.trim().toLowerCase();
    for (const { d, r } of details) {
      const hit = !q || (r.title + " " + r.body + " " + r.group).toLowerCase().includes(q);
      d.hidden = !hit;
      d.open = !!q && hit;
    }
  });

  if (params && params.ruleId) {
    setTimeout(() => {
      const target = document.getElementById("rule-" + params.ruleId);
      if (target) target.scrollIntoView({ block: "center", behavior: "auto" });
    }, 0);
  }
  return { title: "The rules", content };
}

// ── Settings ─────────────────────────────────────────────────────────────────
export function settingsScreen() {
  const content = el("div", {});
  add(content, el("h1", { class: "screen-title", text: "Settings" }), explain(EXPLAIN.settings));
  // A sticky jump row over the panels (P18); a folded panel opens on arrival.
  const jump = (id, label) => el("button", { class: "pill", type: "button", onclick: () => {
    const t = document.getElementById(id);
    if (!t) return;
    if (t.tagName === "DETAILS") t.open = true;
    t.scrollIntoView({ block: "start" });
  } }, label);
  add(content, el("nav", { class: "section-nav settings-jump", "aria-label": "Settings sections" },
    jump("set-appearance", "Appearance"), jump("set-content", "Content"), jump("set-data", "Your data"), jump("set-undo", "Undo and erase")));

  const grid = el("div", { class: "settings-grid" });
  const left = el("div", {}), right = el("div", {});
  add(grid, left, right);
  add(content, grid);

  add(left, el("section", { class: "block panel", id: "set-appearance" },
    el("h2", { class: "block-title", text: "Appearance" }),
    choiceRow("Theme", [
      { id: "system", label: "System" }, { id: "light", label: "Light" }, { id: "dark", label: "Dark" }
    ], settings.get("theme"), v => { settings.set("theme", v); rerender(); }, "theme-row"),
    choiceRow("Text size", [
      { id: "1", label: "Normal" }, { id: "1.15", label: "Larger" }, { id: "1.3", label: "Largest" }
    ], String(settings.get("textScale")), v => { settings.set("textScale", Number(v)); rerender(); }, "size-row")
  ));

  add(left, el("section", { class: "block panel", id: "set-content" },
    el("h2", { class: "block-title", text: "Content" }),
    toggleRow("Show house-aid suggestions", "The room-type list is made up for this app — the Room Crafter article has no such table. Turn it off to type your own only.",
      settings.get("showHouseAids"), v => { settings.set("showHouseAids", v); rerender(); }, "set-house-aids"),
    toggleRow("Use One-Page Mythic", "Answers the encounter and hidden-search questions on the Ask The Game Master chart, rolls Random Events on a double, and adds Discover Meaning to the Random element. Turn it off and those go back to recording an answer you rolled yourself.",
      settings.get("useMythic"), v => { settings.set("useMythic", v); rerender(); }, "set-mythic"),
    hintsRow()
  ));

  // Rarely touched: folded, one tap away (P17).
  add(right, el("details", { class: "block panel panel-fold", id: "set-data" },
    el("summary", { class: "block-title" }, icon("quill"), el("span", { text: "Your data" })),
    el("p", { class: "prose", text: "Everything lives in this browser and nowhere else. Export writes plain JSON you can read, keep and re-import." }),
    el("div", { class: "stack" },
      el("button", { class: "btn btn-secondary btn-wide", type: "button", onclick: exportFlow }, "Export JSON"),
      el("button", { class: "btn btn-quiet btn-wide", type: "button", onclick: importFlow }, "Import JSON"),
      // The tutorial and the Settings note promise the read-aloud export here
      // too; it reads the room you have open.
      readAloudButton(),
      el("button", { class: "btn btn-quiet btn-wide", type: "button", onclick: () => {
        const repairs = store.checkData();
        modal({
          title: "Data check",
          body: repairs.length
            ? el("ul", { class: "summary" }, repairs.map(r => el("li", { text: r })))
            : el("p", { class: "prose", text: "Nothing needed repairing." }),
          actions: [{ label: "Good" }]
        });
        rerender();
      } }, "Check my data")
    )
  ));

  const last = store.lastUndo();
  add(right, el("details", { class: "block panel panel-fold", id: "set-undo" },
    el("summary", { class: "block-title" }, icon("flag"), el("span", { text: "Undo and erase" })),
    el("div", { class: "stack" },
      el("button", { class: "btn btn-quiet btn-wide", type: "button", disabled: !last, onclick: () => {
        const label = store.undo();
        showToast(label ? "Undid: " + label : "Nothing to undo.");
        rerender();
      } }, last ? "Undo: " + last.label : "Nothing to undo"),
      el("button", { class: "btn btn-danger btn-wide", type: "button", onclick: () => {
        confirmModal({
          title: "Erase everything?",
          message: "Deletes every crawl, every room and the whole roll log from this browser. Export first if you want any of it. One-step undo is offered afterwards.",
          confirmLabel: "Erase everything",
          onConfirm: () => {
            store.wipeAll();
            showToast("Everything erased.", { action: { label: "Undo", onClick: () => { store.undo(); rerender(); } } });
            location.hash = "#/crawls";
          }
        });
      } }, "Erase everything")
    )
  ));

  add(content, el("section", { class: "block block-end about-foot" },
    el("h2", { class: "block-title", text: "About" }),
    el("p", { class: "prose", text: "A personal play aid for The Room Crafter, the room-exploration variation from Mythic Magazine Vol. 69, with One-Page Mythic underneath it for the questions the article defers to an emulator. Rules paraphrased; the tables belong to their publisher. Built for one person's own use from their own copies." }),
    el("p", { class: "hint" }, "The room-type list is an invented convenience ", houseAidBadge(), ", not part of the article."),
    // The tutorial is linked from Settings permanently (§6.6.3), and the rules with it.
    el("div", { class: "action-grid learn-links" },
      el("a", { class: "btn btn-quiet", href: "#/learn/tutorial" }, icon("learn"), "Tutorial"),
      el("a", { class: "btn btn-quiet", href: "#/rules" }, icon("door"), "The rules")),
    // The build, and the hidden way into playtest mode (P19).
    armVersionTaps(el("p", { class: "version-line", text: "Version " + CACHE_VERSION }))
  ));

  return { title: "Settings", content };
}

// Coach marks fold to an ⓘ once dismissed; this brings them all back.
function hintsRow() {
  const n = (settings.get("hintsSeen") || []).length;
  return el("div", { class: "setting" },
    el("button", { class: "btn btn-quiet btn-wide", type: "button", disabled: n ? null : true, onclick: () => {
      settings.set("hintsSeen", []);
      settings.set("welcomed", false);
      showToast("Hints are back.");
      rerender();
    } }, "Show hints again"));
}

function readAloudButton() {
  const cur = store.current();
  const rm = cur.roomId ? store.room(cur.roomId) : null;
  return el("button", { class: "btn btn-quiet btn-wide", type: "button", disabled: rm ? null : true, "data-spot": "readaloud",
    title: rm ? (rm.context.label || "Untitled room") : null,
    onclick: () => { if (rm) readAloud(rm); } }, "Read-aloud text");
}

function choiceRow(label, options, currentId, onPick, cls = "") {
  const wrap = el("div", { class: "setting " + cls });
  add(wrap, el("p", { class: "field-label", text: label }));
  add(wrap, radioGroup({ label, options, value: currentId, wrap: false, onChange: onPick }));
  return wrap;
}

function toggleRow(label, hint, on, onChange, bot = null) {
  const id = "t_" + label.replace(/\W+/g, "");
  const input = el("input", { type: "checkbox", id, checked: on ? true : null, "data-bot": bot,
    onchange: e => onChange(e.target.checked) });
  // The whole row is the tap target; the harness measures the label, not the box.
  const lab = el("label", { class: "toggle", for: id });
  add(lab, input, el("span", { class: "toggle-text" },
    el("span", { class: "toggle-main", text: label }),
    el("span", { class: "toggle-hint", text: hint })));
  return lab;
}

function exportFlow() {
  const text = store.exportJSON();
  const stamp = new Date().toISOString().slice(0, 10);
  // A file first; the textarea stays as the fallback for a browser that blocks
  // downloads, and for anyone who would rather read what they are exporting.
  if (downloadText("room-crafter-" + stamp + ".json", text)) {
    showToast("Exported room-crafter-" + stamp + ".json", {
      action: { label: "Show text", onClick: () => exportTextFlow(text) }
    });
    return;
  }
  exportTextFlow(text);
}

function exportTextFlow(text) {
  const ta = el("textarea", { class: "field mono", rows: 12, readonly: true, "aria-label": "Exported JSON" });
  ta.value = text;
  modal({
    title: "Export",
    body: el("div", {}, ta, el("p", { class: "hint", text: "Copy this and keep it somewhere. Import puts it back." })),
    actions: [
      { label: "Copy", onClick: () => {
        copyText(ta, text);
        return true;
      } },
      { label: "Close" }
    ]
  });
}

function importFlow() {
  const ta = el("textarea", { class: "field mono", rows: 8, placeholder: "…or paste an exported Room Crafter file here", "aria-label": "JSON to import" });
  const status = el("p", { class: "hint", text: "Choose the file you exported, or paste its contents." });
  const chooser = el("button", { class: "btn btn-secondary btn-wide", type: "button", onclick: () => {
    pickFile(".json,application/json", text => { ta.value = text; status.textContent = "File loaded — now Merge or Replace."; });
  } }, "Choose a file");
  const apply = merge => {
    if (!ta.value.trim()) { showToast("Nothing to import yet."); return true; }
    const r = store.importJSON(ta.value, { merge });
    showToast(r.ok ? (merge ? "Merged " : "Imported ") + r.rooms + " room(s)." : r.error);
    rerender();
  };
  modal({
    title: "Import",
    body: el("div", {}, chooser, status, ta,
      el("p", { class: "hint", text: "Replacing overwrites what is here. Merging keeps both and skips anything already present." })),
    actions: [
      { label: "Merge", onClick: () => apply(true) },
      { label: "Replace everything", danger: true, onClick: () => apply(false) },
      { label: "Cancel" }
    ]
  });
}

let rerender = () => {};
export function setRerender(fn) { rerender = fn; }
