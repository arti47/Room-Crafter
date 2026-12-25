// ui.js — themed primitives. No native alert/confirm/prompt anywhere in the app.
import { el, add, clear, $ } from "./core.js";
import { get as getSetting, set as setSetting } from "./settings.js";

let openModal = null;

// An icon from the sprite in index.html. SVG needs its own namespace.
export function icon(name) {
  const NS = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(NS, "svg");
  svg.setAttribute("class", "ico");
  svg.setAttribute("aria-hidden", "true");
  const use = document.createElementNS(NS, "use");
  use.setAttribute("href", "#i-" + name);
  svg.append(use);
  return svg;
}

// `result` marks a dialog that reveals a roll: the die is drawn large, and a
// phone that can buzz gives one short tick. Nothing about the roll changes.
export function modal({ title, body, actions = [], onClose, result = false }) {
  closeModal();
  clearPlainToast();
  const prevFocus = document.activeElement;

  const card = el("div", { class: "modal-card" + (result ? " modal-result" : ""), role: "dialog", "aria-modal": "true",
    "aria-label": title || "Dialog", "data-bot": "dialog", "data-bot-title": title || "" });
  const handle = el("span", { class: "modal-handle", "aria-hidden": "true" });
  const top = el("div", { class: "modal-top" }, handle, el("h2", { class: "modal-title", text: title || "" }));
  add(card, top);
  const bodyWrap = el("div", { class: "modal-body" });
  add(bodyWrap, body);
  add(card, bodyWrap);

  // Primary-first, everywhere, without exception (§6.4).
  const row = el("div", { class: "modal-actions" });
  actions.forEach((a, i) => {
    add(row, el("button", {
      class: "btn " + (i === 0 && !a.quiet ? "btn-primary" : (a.danger ? "btn-danger" : "btn-quiet")),
      type: "button", "data-bot": a.bot || (i === 0 ? "dialog-primary" : "dialog-action"),
      onclick: () => { const keep = a.onClick && a.onClick(); if (!keep) closeModal(); }
    }, a.label));
  });
  if (actions.length) add(card, row);
  const closer = el("button", { class: "icon-btn modal-close", type: "button", "aria-label": "Close", "data-bot": "dialog-close", onclick: () => closeModal() });
  closer.append(icon("close"));
  add(top, closer);

  // Drag the sheet down by its handle or title to dismiss it, as a phone expects.
  let startY = null;
  const grab = e => { startY = e.touches[0].clientY; };
  const drag = e => {
    if (startY === null) return;
    const dy = Math.max(0, e.touches[0].clientY - startY);
    card.style.transform = dy ? "translateY(" + dy + "px)" : "";
  };
  const drop = e => {
    if (startY === null) return;
    const dy = e.changedTouches[0].clientY - startY;
    startY = null;
    card.style.transform = "";
    if (dy > 90) closeModal();
  };
  for (const t of [handle, card.querySelector(".modal-title")]) {
    t.addEventListener("touchstart", grab, { passive: true });
    t.addEventListener("touchmove", drag, { passive: true });
    t.addEventListener("touchend", drop);
  }

  // A tap on the backdrop while the sheet is still sliding up is a tap aimed at
  // a row that has not arrived yet, not a wish to close it (B-15).
  const back = el("div", { class: "modal-backdrop", onclick: e => {
    if (e.target === back && performance.now() - openedAt >= SHEET_SETTLE_MS) closeModal();
  } }, card);
  // The second tap of a double tap lands on the sheet that the first opened: a
  // tap within 350 ms, at the spot of the tap that opened it, with nothing typed
  // in between, is ignored (A-102). Keys are never ignored (detail 0).
  const openedAt = performance.now(), opener = lastTap && openedAt - lastTap.t < 1000 ? lastTap : null;
  let typed = false;
  back.addEventListener("input", () => { typed = true; }, true);
  back.addEventListener("click", e => {
    if (e.detail > 0 && opener && !typed && performance.now() - openedAt < SHEET_SETTLE_MS &&
      Math.hypot(e.clientX - opener.x, e.clientY - opener.y) < 48) { e.stopPropagation(); e.preventDefault(); }
  }, true);

  function onKey(e) {
    if (e.key === "Escape") { e.preventDefault(); closeModal(); return; }
    if (e.key !== "Tab") return;
    const f = card.querySelectorAll("button, [href], input, select, textarea, [tabindex]:not([tabindex='-1'])");
    if (!f.length) return;
    const first = f[0], last = f[f.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }

  document.addEventListener("keydown", onKey);
  document.body.append(back);
  // A field if there is one, else the primary action — never the close button.
  const focusTarget = card.querySelector(".modal-body input:not([data-nofocus]), .modal-body textarea:not([data-nofocus]), .modal-body select") ||
    card.querySelector(".modal-actions .btn") || closer;
  if (focusTarget) focusTarget.focus();
  if (result && navigator.vibrate) { try { navigator.vibrate(12); } catch { /* not every browser */ } }

  openModal = () => {
    document.removeEventListener("keydown", onKey);
    back.remove();
    openModal = null;
    if (prevFocus && prevFocus.focus) prevFocus.focus();
    if (onClose) onClose();
  };
  return closeModal;
}

export function closeModal() {
  if (openModal) openModal();
}

export function confirmModal({ title, message, confirmLabel = "Do it", danger = true, onConfirm }) {
  return modal({
    title,
    body: el("p", { class: "prose", text: message }),
    actions: [
      { label: confirmLabel, danger, onClick: () => { onConfirm && onConfirm(); } },
      { label: "Cancel" }
    ]
  });
}

export function promptModal({ title, label, value = "", multiline = false, confirmLabel = "Save", onConfirm, hint }) {
  const input = multiline
    ? el("textarea", { class: "field", rows: 5, id: "prompt-field", "data-bot": "prompt-field" })
    : el("input", { class: "field", type: "text", id: "prompt-field", "data-bot": "prompt-field" });
  input.value = value;
  const body = el("div", {});
  add(body,
    el("label", { class: "field-label", for: "prompt-field", text: label }),
    input,
    hint ? el("p", { class: "hint", text: hint }) : null
  );
  input.addEventListener("keydown", e => {
    if (e.key === "Enter" && !multiline) {
      e.preventDefault();
      onConfirm && onConfirm(input.value.trim());
      closeModal();
    }
  });
  return modal({
    title, body,
    actions: [
      { label: confirmLabel, bot: "prompt-ok", onClick: () => { onConfirm && onConfirm(input.value.trim()); } },
      { label: "Cancel", bot: "prompt-cancel" }
    ]
  });
}

const SHEET_SETTLE_MS = 350;
// Where and when the last pointer tap landed, read by modal() for A-102.
let lastTap = null;
if (typeof document !== "undefined") document.addEventListener("click", e => { if (e.detail > 0) lastTap = { x: e.clientX, y: e.clientY, t: performance.now() }; }, true);
let toastTimer = null;
// A sheet opening clears a toast with no button (it would sit over the sheet's
// rows, A-99); a toast carrying Undo keeps its time.
function clearPlainToast() {
  const host = $("#toast-host");
  if (host && host.firstChild && !host.querySelector(".toast-action")) { clearTimeout(toastTimer); clear(host); }
}
export function showToast(message, { action } = {}) {
  const host = $("#toast-host");
  if (!host) return;
  clear(host);
  const t = el("div", { class: "toast", role: "status", "data-bot": "toast" }, el("span", { text: message }));
  if (action) {
    add(t, el("button", {
      class: "toast-action", type: "button",
      onclick: () => { action.onClick(); clear(host); }
    }, action.label));
  }
  add(host, t);
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => clear(host), action ? 9000 : 4000);
}

// The collapsible "what this does" note every screen carries (§6.6). It sits
// in the title row as a small ⓘ; the words stay one tap away.
export function explain(text) {
  const d = el("details", { class: "explain" });
  add(d, el("summary", { "aria-label": "What this does" }, el("span", { class: "explain-label", text: "What this does" })),
    el("p", { class: "prose", text }));
  return d;
}

// Guidance the first time, an ⓘ after that (coach marks). The words are never
// removed — once dismissed they fold behind the ⓘ and open on a tap. Rules a
// surface cannot enforce keep their own always-visible copy; this is only for
// the how-to.
export function hint(key, ...children) {
  const seen = (getSetting("hintsSeen") || []).includes(key);
  if (seen) {
    const d = el("details", { class: "hint-i" });
    add(d, el("summary", { "aria-label": "How this works" }), el("p", { class: "hint" }, ...children));
    return d;
  }
  const box = el("div", { class: "coach", role: "note" });
  add(box, el("p", { class: "hint" }, ...children),
    el("button", { class: "coach-ok", type: "button", onclick: () => {
      setSetting("hintsSeen", [...(getSetting("hintsSeen") || []), key]);
      box.replaceWith(hint(key, ...children.map(c => (c && c.cloneNode) ? c.cloneNode(true) : c)));
    } }, "Got it"));
  return box;
}

// Returns [bar, spacer] together so a caller cannot forget the spacer (§6.2).
export function actionBar(...children) {
  const bar = el("div", { class: "action-bar" });
  add(bar, ...children);
  const spacer = el("div", { class: "action-bar-spacer", "aria-hidden": "true" });
  return [bar, spacer];
}

export function houseAidBadge(label = "house aid") {
  return el("span", { class: "badge badge-house", title: "Invented for this app, not from the source", text: label });
}

// Refusals explain the rule (§6.4). Never "Not allowed".
export function refuse(message, ruleId) {
  showToast(message, ruleId ? {
    action: { label: "Why", onClick: () => location.hash = "#/rules/" + ruleId }
  } : undefined);
}

export function sectionNav(items, currentId) {
  const nav = el("nav", { class: "section-nav", "aria-label": "Sections" });
  for (const it of items) {
    add(nav, el("a", {
      class: "pill" + (it.id === currentId ? " pill-on" : ""),
      href: it.href,
      "aria-current": it.id === currentId ? "page" : null
    }, it.label, it.badge ? el("span", { class: "pill-badge", text: String(it.badge) }) : null));
  }
  return nav;
}

// A radiogroup with real radiogroup keyboard behaviour: arrows move the
// selection, Home/End jump. Every choice row in the app goes through here.
export function radioGroup({ label, options, value, onChange, compact = false, wrap = true, bot = null }) {
  const row = el("div", {
    class: "choice-row" + (wrap ? " choice-wrap" : ""),
    role: "radiogroup", "aria-label": label, "data-bot": bot
  });
  let current = value;
  const buttons = options.map(o => el("button", {
    class: "choice" + (compact ? " choice-sm" : "") + (o.id === current ? " choice-on" : ""),
    type: "button", role: "radio", "data-bot": bot ? bot + "-option" : null, "data-bot-value": bot ? o.id : null,
    "aria-checked": o.id === current ? "true" : "false",
    tabindex: o.id === current ? "0" : "-1",
    onclick: () => select(o.id, true),
    onkeydown: e => {
      const i = options.findIndex(x => x.id === current);
      let next = null;
      if (e.key === "ArrowRight" || e.key === "ArrowDown") next = (i + 1) % options.length;
      else if (e.key === "ArrowLeft" || e.key === "ArrowUp") next = (i - 1 + options.length) % options.length;
      else if (e.key === "Home") next = 0;
      else if (e.key === "End") next = options.length - 1;
      if (next === null) return;
      e.preventDefault();
      select(options[next].id, true);
      buttons[next].focus();
    }
  }, el("span", { class: "choice-main", text: o.label }),
     o.sub ? el("span", { class: "choice-sub", text: o.sub }) : null));
  function select(id, fire) {
    current = id;
    buttons.forEach((b, i) => {
      const on = options[i].id === id;
      b.className = "choice" + (compact ? " choice-sm" : "") + (on ? " choice-on" : "");
      b.setAttribute("aria-checked", on ? "true" : "false");
      b.setAttribute("tabindex", on ? "0" : "-1");
    });
    if (fire && onChange) onChange(id);
  }
  add(row, ...buttons);
  row.getValue = () => current;
  row.setValue = id => select(id, false);
  return row;
}

// Hands the viewer a file. Falls back to the textarea path where a browser
// blocks programmatic downloads.
export function downloadText(filename, text, type = "application/json") {
  try {
    const blob = new Blob([text], { type });
    const url = URL.createObjectURL(blob);
    const a = el("a", { href: url, download: filename });
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    return true;
  } catch { return false; }
}

export function pickFile(accept, onText) {
  const input = el("input", { type: "file", accept, class: "sr-only", "aria-label": "Choose a file" });
  input.addEventListener("change", () => {
    const f = input.files && input.files[0];
    if (!f) return;
    f.text().then(onText).finally(() => input.remove());
  });
  document.body.append(input);
  input.click();
}

export async function shareText(title, text) {
  if (navigator.share) {
    try { await navigator.share({ title, text }); return "shared"; }
    catch (e) { return e && e.name === "AbortError" ? "cancelled" : "unsupported"; }
  }
  return "unsupported";
}

// `art` names a drawing from graphics.illustration; without one the box keeps
// its plain dashed frame.
export function emptyState(message, actionLabel, href, art = null) {
  const box = el("div", { class: "empty" + (art ? " empty-art" : "") });
  if (art) add(box, art);
  add(box, el("p", { class: "prose", text: message }));
  if (actionLabel && href) add(box, el("a", { class: "btn btn-primary", href }, actionLabel));
  return box;
}

// A block heading with its icon. The words are the heading; the icon is decoration.
export function iconTitle(tag, cls, iconName, text, ...extra) {
  return el(tag, { class: cls + " has-ico" }, icon(iconName), el("span", { class: "title-text", text }), ...extra);
}

// The way back up (§6.3.9): a link to the parent screen, named.
export function crumb(href, label) {
  return el("a", { class: "crumb", href }, icon("chev-l"), el("span", { text: label }));
}

// Copy a textarea's text, falling back to leaving it selected for the hand.
export function copyText(ta, text) {
  ta.select();
  if (navigator.clipboard) navigator.clipboard.writeText(text).then(() => showToast("Copied."), () => showToast("Select the text and copy."));
  else showToast("Select the text and copy.");
}

// A link into the rules library from an automated surface (§6.6 layer 2).
export function ruleLink(id, label = "the rule") {
  return el("a", { class: "rule-link", href: "#/rules/" + id }, label);
}
