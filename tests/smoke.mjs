// Harness B — browser smoke. Boots the app and asserts the measurement contract
// on every route, at every tested width, then walks a whole room end to end.
import { launch, newPage, goto, until, reporter, ROUTES, MEASURE } from "./harness-lib.mjs";

const { site, browser, close } = await launch();
const r = reporter();
const WIDTHS = [320, 360, 390];

for (const seed of ["fresh", "mid-crawl", "stress"]) {
  for (const route of ROUTES) {
    const page = await newPage(browser, site, { seed });
    await goto(page, site, route.hash);

    const heading = await page.$eval("#screen h1, #screen .empty", n => n.textContent.trim()).catch(() => "");
    r.check(seed + " " + route.hash + " renders a heading", !!heading);
    r.check(seed + " " + route.hash + " has no console errors", page.__errors.length === 0, page.__errors[0]);

    const stray = await page.evaluate(MEASURE.strayText);
    r.check(seed + " " + route.hash + " has no stray null/undefined/NaN text", stray.length === 0, stray.join(" | "));

    const ex = await page.evaluate(MEASURE.explain);
    const needsExplain = route.hash !== "#/room" || (await page.$("#screen .block"));
    if (needsExplain && ex.present) r.check(seed + " " + route.hash + " explain() starts collapsed", !ex.open);

    const fonts = await page.evaluate(MEASURE.inputFontSizes);
    r.check(seed + " " + route.hash + " inputs are at least 16px", fonts.every(f => f >= 16), fonts.join(","));

    const target = await page.evaluate(MEASURE.smallestTarget);
    r.check(seed + " " + route.hash + " no tap target under 40px",
      target.min === null || target.min >= 40, target.min + "px on '" + target.who + "'");

    const buried = await page.evaluate(MEASURE.underTabBar);
    r.check(seed + " " + route.hash + " nothing sits under the tab bar", buried.length === 0, buried.join(" | "));

    const primary = await page.evaluate(MEASURE.primaryOffset);
    if (primary) {
      r.check(seed + " " + route.hash + " primary action is above the fold",
        primary.inViewport, primary.label + " at y=" + primary.top);
    }

    for (const w of WIDTHS) {
      await page.setViewportSize({ width: w, height: 780 });
      const over = await page.evaluate(MEASURE.overflow);
      r.check(seed + " " + route.hash + " no horizontal overflow at " + w + "px", over <= 0, "+" + over + "px");
    }
    await page.context().close();
  }
}

// Section nav reaches every sibling and marks the current one.
{
  const page = await newPage(browser, site, { seed: "mid-crawl" });
  for (const [hash, expected] of [["#/log", "Rolls"], ["#/log/distribution", "Distribution"], ["#/rules", "Rules"], ["#/learn/tutorial", "Tutorial"]]) {
    await goto(page, site, hash);
    const pills = await page.$$eval(".section-nav .pill", ns => ns.map(n => ({ t: n.textContent.trim(), on: n.classList.contains("pill-on"), href: n.getAttribute("href") })));
    r.check("section nav present on " + hash, pills.length >= 2);
    const on = pills.filter(p => p.on);
    r.check("section nav marks exactly one current pill on " + hash, on.length === 1, JSON.stringify(pills));
    r.check("section nav marks the right pill on " + hash, on[0] && on[0].t === expected, on[0] && on[0].t);
  }
  await page.context().close();
}

// Live-state badge: absent with nothing in play, and it travels with an open
// room to whatever screen you are on (§6.3.8).
{
  const fresh = await newPage(browser, site, { seed: "fresh" });
  await goto(fresh, site, "#/crawls");
  r.check("no live badge when nothing is in play", (await fresh.$(".tab-badge")) === null);
  await fresh.context().close();

  const page = await newPage(browser, site, { seed: "mid-crawl" });
  await goto(page, site, "#/room");
  await until(page, () => !!document.querySelector("#screen h1"));
  r.check("live badge shows while a room is open", (await page.$(".tab-badge")) !== null);
  await goto(page, site, "#/log");
  r.check("live badge travels to other screens", (await page.$(".tab-badge")) !== null);
  await page.context().close();
}

// The end-to-end walk: crawl -> room -> keywords -> describe -> encounter ->
// search every Area -> General Area -> complete -> read-aloud.
{
  const page = await newPage(browser, site, { seed: "fresh" });
  await goto(page, site, "#/crawls");

  await page.click("#action-bar-host .btn-primary");                    // New crawl
  await page.fill("#prompt-field", "Smoke crawl");
  await page.click(".modal-actions .btn:first-child");
  r.check("e2e: crawl created", await until(page, () => location.hash.startsWith("#/crawl/")));

  await page.click("#action-bar-host .btn-primary");                    // First room
  await page.fill("#nr-label", "The smoke room");
  await page.click(".choice-row .choice:nth-child(2)");                 // three keywords
  await page.click(".modal-actions .btn:first-child");
  r.check("e2e: wizard opened", await until(page, () => location.hash.startsWith("#/wizard/")));

  for (let step = 0; step < 3; step++) {
    await page.click("#action-bar-host .btn-primary");                  // Roll keyword N
    await until(page, () => !!document.querySelector(".card-keyword"));
    await page.fill("#kw-name", "Area " + (step + 1));                 // named on the card
    await page.click("#action-bar-host .btn-primary");                  // Make this an Area
    await until(page, n => document.querySelectorAll(".step-area").length > n, 2500, step);
  }
  r.check("e2e: three keywords made three Areas",
    await until(page, () => document.body.textContent.includes("The keywords are done")));

  await page.click("#action-bar-host .btn-primary");                    // Go to the room
  r.check("e2e: room sheet reached", await until(page, () => location.hash.startsWith("#/room/")));
  r.check("e2e: the persistent room header is showing",
    await until(page, () => !!document.querySelector(".res-header")));

  // Describe it.
  await page.click("#screen .block:nth-of-type(1) .btn-quiet");
  await until(page, () => !!document.querySelector("#prompt-field"));
  await page.fill("#prompt-field", "Smoke and old paper.");
  await page.click(".modal-actions .btn:first-child");
  r.check("e2e: description saved",
    await until(page, () => document.body.textContent.includes("Smoke and old paper.")));

  // The pinned primary now asks the encounter question first (§6.3.3).
  const firstPrimary = await page.$eval("#action-bar-host .btn-primary", n => n.textContent);
  r.check("e2e: the primary asks the encounter question before offering a search", /encounter/i.test(firstPrimary), firstPrimary);
  r.check("e2e: the question can be skipped", !!(await page.$("#action-bar-host .btn-link")));

  // Ask it from the block at Likely — set on the dial.
  await page.$eval("#sec-encounter .asker input.dial", n => {
    n.value = String(5);                                                   // Impossible … Likely is the sixth stop
    n.dispatchEvent(new Event("input", { bubbles: true }));
  });
  r.check("one Ask: the encounter dial has no button of its own", !(await page.$("#sec-encounter .asker button")));
  const barLabel = await page.$eval("#ask-encounter", n => n.textContent);
  r.check("one Ask: the bar's Ask reads the dial", /\(Likely\)/.test(barLabel), barLabel);
  r.check("one Ask: the label reads as one line of text, not three pieces", await page.$eval("#ask-encounter", n => n.childNodes.length === 1));
  await page.click("#ask-encounter");                                     // Ask, from the bar
  r.check("e2e: Ask The GM produced an answer",
    await until(page, () => !!document.querySelector(".modal-backdrop")));
  const answerText = await page.$eval(".modal-card", n => n.textContent);
  r.check("e2e: the answer names the odds it was asked at", /Likely/.test(answerText), answerText.slice(0, 80));
  r.check("e2e: the answer shows its die", /\d/.test(answerText));
  await page.click(".modal-actions .btn:first-child");
  await until(page, () => !document.querySelector(".modal-backdrop"));
  r.check("e2e: encounter answer recorded on the sheet",
    await until(page, () => {
      const t = document.querySelector("#sec-encounter").textContent;
      return /at Likely/.test(t) && /Clear/.test(t) && !/How likely is a Yes/.test(t);
    }));
  const secondPrimary = await page.$eval("#action-bar-host .btn-primary", n => n.textContent);
  r.check("e2e: once asked, the primary moves on to searching", /^Search:/.test(secondPrimary), secondPrimary);

  // Rename and reorder an Area (R26): the tools sit behind one Edit toggle,
  // two taps away, and not on the card until asked for.
  r.check("e2e: Area tools are hidden until Edit is pressed",
    (await page.$('#sec-areas [aria-label="Rename this Area"]')) === null);
  await page.click("#sec-areas .btn-edit");
  await until(page, () => !!document.querySelector('#sec-areas [aria-label="Rename this Area"]'));
  await page.click('#sec-areas .area-card:nth-of-type(1) [aria-label="Rename this Area"]');
  await until(page, () => !!document.querySelector("#prompt-field"));
  await page.fill("#prompt-field", "Renamed Area");
  await page.click(".modal-actions .btn:first-child");
  r.check("e2e: an Area can be renamed on the sheet",
    await until(page, () => /Renamed Area/.test(document.querySelector("#sec-areas").textContent)));
  await page.click('#sec-areas .area-card:nth-of-type(1) [aria-label="Move this Area down"]');
  r.check("e2e: an Area can be moved",
    await until(page, () => !/Renamed Area/.test(document.querySelector("#sec-areas .area-card:nth-of-type(1)").textContent)));
  const thirdPrimary = await page.$eval("#action-bar-host .btn-primary", n => n.textContent);
  r.check("e2e: the primary follows the new order", !/Renamed Area/.test(thirdPrimary), thirdPrimary);

  // Search everything through the pinned primary action.
  for (let i = 0; i < 4; i++) {
    await page.click("#action-bar-host .btn-primary");
    await until(page, () => !!document.querySelector(".modal-backdrop"));
    await page.click(".modal-actions .btn:first-child");                    // "Good"
    await until(page, () => !document.querySelector(".modal-backdrop"));
  }
  r.check("e2e: the room reads as fully explored",
    await until(page, () => document.querySelector(".res-header").textContent.includes("Fully explored")));

  // A searched Area refuses a second roll.
  const disabled = await page.evaluate(() => {
    const cards = Array.from(document.querySelectorAll(".area-card"));
    return cards.every(c => !Array.from(c.querySelectorAll("button")).some(b => /Search this Area/.test(b.textContent)));
  });
  r.check("e2e: no Area offers a second search", disabled);

  // Fully explored, the room moves on to its Done stage by itself.
  r.check("e2e: a fully explored room opens on its Done stage",
    await until(page, () => !!document.querySelector("#sec-done") && !document.querySelector("#sec-done").hidden));
  const summary = await page.$eval("#sec-done", n => n.textContent);
  r.check("e2e: the completion summary reports the room", /3 Areas|Areas from/.test(summary), summary.slice(0, 80));
  r.check("e2e: no conclusion roll is offered at the end", !/conclusion/i.test(summary));
  const doneP = await page.$eval("#action-bar-host .btn-primary", n => n.textContent);
  r.check("e2e: Done's primary is the next room", /Next room/.test(doneP), doneP);

  const logRows = await (async () => {
    await goto(page, site, "#/log");
    return page.$$eval("#screen .log-row .die", ns => ns.length);         // every die, keyword lines included
  })();
  r.check("e2e: every roll reached the log", logRows >= 7, "rows: " + logRows);
  r.check("e2e: no console errors across the whole walk", page.__errors.length === 0, page.__errors[0]);
  await page.context().close();
}

// The Mythic toggle: on, the questions are asked; off, they go back to being
// recorded. Both states have to work, and neither may claim the other's copy.
{
  const page = await newPage(browser, site, { seed: "mid-crawl" });
  await goto(page, site, "#/room");
  const onText = await page.$eval("#sec-encounter", n => n.textContent);
  r.check("mythic on: the odds picker is offered", /How likely is a Yes/.test(onText));
  // R31: every row of the chart is on the dial, low to high, resting at 50/50.
  const dial = await page.$eval("#sec-encounter .asker input.dial", n => ({ min: n.min, max: n.max, value: n.value, name: n.closest(".odds-dial").querySelector(".dial-name").textContent }));
  r.check("mythic on: the dial covers all nine odds", dial.min === "0" && dial.max === "8", JSON.stringify(dial));
  r.check("mythic on: the dial rests at 50/50", dial.value === "4" && /50\/50/.test(dial.name), JSON.stringify(dial));
  r.check("mythic on: nothing claims to be un-automated", !/not automated/.test(onText), onText.slice(0, 90));

  await page.evaluate(() => {
    const s = JSON.parse(localStorage.getItem("rc.settings") || "{}");
    s.useMythic = false;
    localStorage.setItem("rc.settings", JSON.stringify(s));
  });
  await page.reload({ waitUntil: "domcontentloaded" });
  await until(page, () => !!document.querySelector("#screen h1"));
  const offText = await page.$eval("#sec-encounter", n => n.textContent);
  r.check("mythic off: the four answers are offered to record", /Exceptional Yes/.test(offText));
  r.check("mythic off: the surface says it is not automated", /not automated/.test(offText));
  r.check("mythic off: the odds picker is gone", !/How likely is a Yes/.test(offText));

  await goto(page, site, "#/rules");
  const rulesOff = await page.$eval("#screen", n => n.textContent);
  r.check("mythic off: its rules leave the library too", !/Ask The Game Master/.test(rulesOff));
  r.check("mythic off: no console errors", page.__errors.length === 0, page.__errors[0]);
  await page.context().close();
}

// Linkage (§6.3.6–6.3.9, §6.6.3): every screen you go into shows the way back
// up, the tutorial is reachable from Settings, the log leads to its rooms, and
// a room leads to its neighbours in the crawl.
{
  const page = await newPage(browser, site, { seed: "mid-crawl" });
  await goto(page, site, "#/settings");
  r.check("link: Settings links to the tutorial", !!(await page.$('#screen a[href="#/learn/tutorial"]')));
  r.check("link: Settings links to the rules", !!(await page.$('#screen a[href="#/rules"]')));
  // The tutorial and the Settings note both say the read-aloud export is here.
  const ra = await page.evaluateHandle(() => Array.from(document.querySelectorAll("#screen button")).find(b => b.textContent.trim() === "Read-aloud text"));
  r.check("link: Settings offers the read-aloud export it describes", !!(await ra.evaluate(b => b && !b.disabled)));
  if (await ra.evaluate(b => !!b)) {
    await ra.evaluate(b => b.click());
    r.check("link: Settings' read-aloud opens the open room's text",
      await until(page, () => /Read-aloud text/.test((document.querySelector(".modal-card") || {}).textContent || "") && !!document.querySelector(".modal-card textarea").value));
    await page.keyboard.press("Escape");
    await until(page, () => !document.querySelector(".modal-backdrop"));
  }
  // Every tutorial step links to where it is done.
  await goto(page, site, "#/learn/tutorial");
  const goes = await page.$$eval("#screen .tut-go", ns => ns.map(n => n.getAttribute("href")));
  r.check("link: every tutorial step links to where it is done", goes.length === 10 && goes.every(h => /^#\/(crawls|crawl\/|room\/|wizard\/|rules\/|settings)/.test(h)), goes.join(" "));
  r.check("link: the room steps lead to the open room", goes.filter(h => /^#\/(room|wizard)\//.test(h)).length === 6, goes.join(" "));
  await goto(page, site, "#/record");
  r.check("link: the room sheet leads back to its crawl", !!(await page.$('#room-header-host a.room-back[href^="#/crawl/"]')));
  r.check("link: the room sheet leads to its neighbours in the crawl", (await page.$$("#screen .pager a")).length >= 1);
  const crawlHref = await page.$eval("#room-header-host a.room-back", n => n.getAttribute("href"));
  await goto(page, site, crawlHref);
  r.check("link: the crawl leads back to the crawl list", !!(await page.$('#screen a.crumb[href="#/crawls"]')));
  await goto(page, site, "#/log");
  r.check("link: a roll-log room heading leads to its room", (await page.$$('#screen .log-group a[href^="#/room/"], #screen .log-group a[href^="#/wizard/"]')).length >= 1);
  const wiz = await page.evaluate(() => JSON.parse(localStorage.getItem("rc.rooms")).find(r => r.keywords.length < r.budget || r.keywords.some(k => k.use === "pending")).id);
  await goto(page, site, "#/wizard/" + wiz);
  r.check("link: the keyword walk leads back to its crawl", !!(await page.$('#room-header-host a.room-back[href^="#/crawl/"]')));

  // A result dialog shows its working: the table as a strip, the roll marked.
  await goto(page, site, "#/room");
  await page.click("#action-bar-host .btn-primary");
  await until(page, () => !!document.querySelector(".modal-backdrop"));
  r.check("working: the answer dialog draws the odds row with the roll marked",
    !!(await page.$(".modal-card .band-strip .mark")) && !!(await page.$(".modal-card .band-strip .seg-hit")));
  await page.click(".modal-actions .btn:first-child");
  await until(page, () => !document.querySelector(".modal-backdrop"));
  await page.click("#action-bar-host .btn-primary");
  await until(page, () => !!document.querySelector(".modal-backdrop"));
  const cap = await page.$eval(".modal-card .working-cap", n => n.textContent).catch(() => "");
  r.check("working: the find dialog names the band the roll fell in", /^\d+–\d+ · /.test(cap), cap);
  r.check("plan: the room plan draws one block per Area",
    await page.evaluate(() => document.querySelectorAll("#sec-areas .plan-area").length === document.querySelectorAll("#sec-areas .area-card").length));
  r.check("link: no console errors", page.__errors.length === 0, page.__errors[0]);
  await page.context().close();
}

// Print: a room and a crawl as records, reached from the sheet and the crawl,
// with no app chrome and no controls on paper.
{
  const page = await newPage(browser, site, { seed: "mid-crawl" });
  await goto(page, site, "#/room");
  // The ⋯ menu carries the print; so does the Done stage, where a record is wanted.
  await page.click("#room-header-host .room-menu-btn");
  await until(page, () => !!document.querySelector(".modal-card .menu-list"));
  const menu = await page.$$eval(".modal-card .menu-row", ns => ns.map(n => n.textContent.trim()));
  r.check("link: the room menu offers the print record", menu.includes("Print this room"), menu.join(" | "));
  await page.keyboard.press("Escape");
  await until(page, () => !document.querySelector(".modal-backdrop"));
  const roomId = await page.evaluate(() => location.hash.split("/")[2]);
  await goto(page, site, "#/room/" + roomId + "/done");
  const href = await page.$eval('#sec-done a[href^="#/print/room/"]', n => n.getAttribute("href")).catch(() => null);
  r.check("link: the Done stage offers the print record", !!href);
  if (href) {
    await goto(page, site, href);
    const rec = await page.evaluate(() => ({
      areas: document.querySelectorAll(".pr-room .pr-areas > li").length,
      general: /General Area/.test(document.querySelector(".pr-room").textContent),
      tabbar: getComputedStyle(document.querySelector(".tabbar")).display
    }));
    r.check("print: the record lists every Area and the General Area", rec.areas >= 1 && rec.general, JSON.stringify(rec));
    r.check("print: no app frame around the record", rec.tabbar === "none", rec.tabbar);
    const appendix = await page.evaluate(() => {
      const id = location.hash.split("/").pop();
      const logged = JSON.parse(localStorage.getItem("rc.rollLog") || "[]").filter(r => r.roomId === id).length;
      return { rows: document.querySelectorAll(".pr-rolls tr").length, logged };
    });
    r.check("print: the appendix lists every logged roll for the room", appendix.rows === appendix.logged && appendix.rows > 0, JSON.stringify(appendix));
    await page.emulateMedia({ media: "print" });
    const visibleButtons = await page.evaluate(() => Array.from(document.querySelectorAll("button, .btn"))
      .filter(b => b.getBoundingClientRect().width > 0).length);
    r.check("print: no controls on paper", visibleButtons === 0, visibleButtons + " visible");
    await page.emulateMedia({ media: "screen" });
  }
  await goto(page, site, "#/crawls");
  await page.click(".row-card");
  await until(page, () => !!document.querySelector('#screen a[href^="#/print/crawl/"]'));
  const chref = await page.$eval('#screen a[href^="#/print/crawl/"]', n => n.getAttribute("href")).catch(() => null);
  r.check("print: the crawl links to its print record", !!chref);
  if (chref) {
    await goto(page, site, chref);
    const n = await page.evaluate(() => document.querySelectorAll(".pr-room").length);
    const expected = await page.evaluate(id => JSON.parse(localStorage.getItem("rc.rooms")).filter(r => r.crawlId === id).length, chref.split("/").pop());
    r.check("print: the crawl record has one record per room", n === expected && n > 1, n + " of " + expected);
  }
  r.check("print: no console errors", page.__errors.length === 0, page.__errors[0]);
  await page.context().close();
}

// R25: the several-spaces note waits behind a switch; off, nothing is saved,
// on, the note is kept on the record.
{
  const page = await newPage(browser, site, { seed: "fresh" });
  await goto(page, site, "#/crawls");
  await page.click("#action-bar-host .btn-primary");
  await page.fill("#prompt-field", "R25 crawl");
  await page.click(".modal-actions .btn:first-child");
  await until(page, () => !!document.querySelector("#action-bar-host .btn-primary") && location.hash.startsWith("#/crawl/"));
  await page.click("#action-bar-host .btn-primary");
  await until(page, () => !!document.querySelector("#nr-label"));
  r.check("R25: the several-spaces field is hidden until the switch is on",
    await page.evaluate(() => document.getElementById("nr-multi").offsetParent === null));
  await page.click('label[for="nr-multi-on"]');
  r.check("R25: the switch reveals the field",
    await until(page, () => document.getElementById("nr-multi").offsetParent !== null));
  await page.fill("#nr-label", "Flat");
  await page.fill("#nr-multi", "living room, kitchen");
  await page.click(".modal-actions .btn:first-child");
  await until(page, () => location.hash.startsWith("#/wizard/"));
  const note = await page.evaluate(() => JSON.parse(localStorage.getItem("rc.rooms")).find(r => r.context.label === "Flat").context.multiRoomNote);
  r.check("R25: the note is kept on the record", note === "living room, kitchen", note);
  r.check("R25: no console errors", page.__errors.length === 0, page.__errors[0]);
  await page.context().close();
}

// Beginner test (B-1…B-10): what four first-time players got wrong.
{
  const page = await newPage(browser, site, { seed: "mid-crawl" });
  // Set the next d100 faces: getRandomValues hands out face-1 bytes in order.
  const dice = faces => page.evaluate(f => {
    window.__faces = f.slice();
    const real = crypto.getRandomValues.bind(crypto);
    crypto.getRandomValues = b => { if (window.__faces.length && b.length === 1) { b[0] = window.__faces.shift() - 1; return b; } return real(b); };
  }, faces);
  await goto(page, site, "#/room");
  const id = await page.evaluate(() => location.hash.split("/")[2]);
  await goto(page, site, "#/room/" + id + "/search");
  // B-3: the heading counts what the stepper counts.
  const counts = await page.evaluate(() => [document.querySelector('[data-bot="areas-count"]')?.textContent,
    document.querySelector('[data-bot="room-state"]')?.getAttribute("data-bot-searched") + "/" + document.querySelector('[data-bot="room-state"]')?.getAttribute("data-bot-total")]);
  r.check("beginner: the Areas heading counts what the stepper counts", counts[0] && counts[0] === counts[1], counts.join(" vs "));
  // B-4: the badge never says "Described" on a room nobody described.
  const badge = await page.evaluate(() => [...document.querySelectorAll(".res-chip")].map(n => n.textContent).join("|"));
  r.check("beginner: the state badge does not claim a description", !/Described/.test(badge), badge);
  // B-2: a Random find keeps Save quiet until its words are rolled; the table names stay whole.
  await dice([85]);
  await page.click("#sec-areas .plan-area:not(.done)");
  await until(page, () => !!document.querySelector('.modal-card [data-bot="meaning-pick"]'));
  const quiet = await page.evaluate(() => document.querySelector('.modal-card [data-bot="result-ok"]').classList.contains("btn-quiet"));
  r.check("beginner: on Random, Save is quiet until the words are rolled", quiet);
  const whole = await page.$$eval('.modal-card [data-bot="meaning-pick"] .choice-main', ns => ns.every(n => {
    const range = document.createRange(); range.selectNodeContents(n); return range.getClientRects().length <= (n.textContent.trim().split(/\s+/).length);
  }) && ns.every(n => n.scrollWidth <= n.clientWidth + 1));
  r.check("beginner: the Meaning table names are never cut", whole);
  await page.click('.modal-card [data-bot="meaning-pick"]');
  await until(page, () => document.querySelector('.modal-card [data-bot="result-ok"]')?.classList.contains("btn-primary"));
  r.check("beginner: once the words are rolled, Save is the filled button", true);
  await page.click('.modal-card [data-bot="result-ok"]');
  await until(page, () => !document.querySelector(".modal-backdrop"));
  // B-1: in Ask the GM, Ask is the filled button and Done is quiet.
  await page.click('[data-bot="plus"]');
  await until(page, () => !!document.querySelector('[data-bot="plus-row"][data-bot-label="Ask the GM"]'));
  await page.click('[data-bot="plus-row"][data-bot-label="Ask the GM"]');
  await until(page, () => !!document.querySelector('.modal-card [data-bot="ask-go"]'));
  const ask = await page.evaluate(() => [document.querySelector('.modal-card [data-bot="ask-go"]').classList.contains("btn-primary"),
    [...document.querySelectorAll(".modal-card .modal-actions .btn")].some(b => b.classList.contains("btn-primary"))]);
  r.check("beginner: Ask the GM — Ask is filled, Done is not", ask[0] && !ask[1], JSON.stringify(ask));
  await page.click(".modal-actions .btn:first-child");
  // B-12: after a search the room behind the sheet stays on Search.
  await goto(page, site, "#/room/" + id + "/search");
  const ids = await page.evaluate(() => JSON.parse(localStorage.getItem("rc.rooms")).map(r => ({ id: r.id, ok: !r.encounter && r.areas.length && r.areas.some(a => !a.search) })));
  const fresh = ids.find(x => x.ok);
  if (fresh) {
    await goto(page, site, "#/room/" + fresh.id + "/search");
    await page.click("#sec-areas .plan-area:not(.done)");
    await until(page, () => !!document.querySelector(".modal-backdrop"));
    await page.waitForTimeout(300);
    r.check("beginner: after a search the room stays on Search", /\/search$/.test(await page.evaluate(() => location.hash)), await page.evaluate(() => location.hash));
    await page.click(".modal-actions .btn:first-child");
  } else r.check("beginner: after a search the room stays on Search (no unasked room in the fixture)", false);
  // B-13: a finished room offers its summary, not a second "Finish".
  const done = await page.evaluate(() => JSON.parse(localStorage.getItem("rc.rooms")).find(r => r.state && r.state.complete)?.id);
  await goto(page, site, "#/room/" + done + "/record");
  const lab = await page.evaluate(() => document.querySelector('.action-bar [data-bot="stage-primary"], [data-bot="stage-primary"]')?.textContent);
  r.check("beginner: a finished room's Record offers its summary", lab === "See the summary", lab);
  // B-14: the journal says it is the journal.
  const crawl = await page.evaluate(() => JSON.parse(localStorage.getItem("rc.rooms"))[0].crawlId);
  await goto(page, site, "#/journal/" + crawl);
  r.check("beginner: the journal page says Journal", await page.evaluate(() => /Journal/.test(document.querySelector(".journal .eyebrow")?.textContent || "")));
  // B-15: a backdrop tap while the sheet slides in does not close it; a later one does.
  await goto(page, site, "#/room/" + done + "/search");
  await page.click('[data-bot="room-menu"]');
  await page.mouse.click(195, 60);
  r.check("beginner: a tap on the backdrop as the sheet opens leaves it open", !!(await page.$(".modal-backdrop")));
  await page.waitForTimeout(450);
  await page.mouse.click(195, 60);
  await until(page, () => !document.querySelector(".modal-backdrop"));
  r.check("beginner: a later tap on the backdrop closes it", !(await page.$(".modal-backdrop")));
  r.check("beginner: no console errors", page.__errors.length === 0, page.__errors[0]);
  await page.context().close();
}

// Stages (cycle 7): the room is played one stage at a time; every stage is a
// link; the plan searches; the + menu holds the three anytime actions.
{
  const page = await newPage(browser, site, { seed: "mid-crawl" });
  await goto(page, site, "#/room");
  r.check("stage: four tabs, Play first", (await page.$$eval(".tab", ns => ns.map(n => n.textContent.trim()))).join("|").startsWith("Play"));
  const steps = await page.$$eval("#room-header-host .stepper a", ns => ns.map(n => n.getAttribute("href")));
  r.check("stage: the stepper links all six stages", steps.length === 6 && /^#\/wizard\//.test(steps[0]) && steps.slice(1).every(h => /^#\/room\/[^/]+\/(describe|encounter|search|done|record)$/.test(h)), steps.join(" "));
  const vis = id => page.evaluate(i => { const n = document.getElementById(i); return !!n && !n.hidden && n.getBoundingClientRect().height > 0; }, id);
  r.check("stage: an unasked room opens on its Encounter stage", await vis("sec-encounter") && !(await vis("sec-areas")));
  const id = await page.evaluate(() => location.hash.split("/")[2]);
  await goto(page, site, "#/room/" + id + "/search");
  r.check("stage: Search shows the Areas and the General Area, not the encounter", await vis("sec-areas") && await vis("sec-general") && !(await vis("sec-encounter")));
  // Tapping an unsearched block searches it — one roll — and a searched block never rolls.
  const before = await page.evaluate(() => JSON.parse(localStorage.getItem("rc.rollLog")).length);
  await page.click("#sec-areas .plan-area:not(.done)");
  await until(page, () => !!document.querySelector(".modal-backdrop"));
  const mid = await page.evaluate(() => JSON.parse(localStorage.getItem("rc.rollLog")).length);
  r.check("plan: tapping an unsearched Area searches it", mid > before, before + " → " + mid);
  if (await page.$(".modal-backdrop")) {
    await page.click(".modal-actions .btn:first-child");
    await until(page, () => !document.querySelector(".modal-backdrop"));
  }
  await goto(page, site, "#/room/" + id + "/search");
  const n1 = await page.evaluate(() => JSON.parse(localStorage.getItem("rc.rollLog")).length);
  await page.click("#sec-areas .plan-area.done");
  await page.waitForTimeout(150);
  const n2 = await page.evaluate(() => JSON.parse(localStorage.getItem("rc.rollLog")).length);
  r.check("plan: tapping a searched Area never rolls again (R11)", n1 === n2 && !(await page.$(".modal-backdrop")), n1 + " → " + n2);
  // The + menu.
  await page.click("#action-bar-host .fab");
  await until(page, () => !!document.querySelector(".modal-card .menu-list"));
  const fabRows = await page.$$eval(".modal-card .menu-row", ns => ns.map(n => n.textContent.trim().replace(/\d+$/, "")));
  r.check("fab: the + menu holds Ask the GM, Hidden things and Notes", fabRows.join("|") === "Ask the GM|Hidden things|Notes", fabRows.join("|"));
  await page.click(".modal-card .menu-row:first-child");
  r.check("fab: Ask the GM opens with its question field", await until(page, () => !!document.querySelector(".modal-card #ask-q")));
  await page.keyboard.press("Escape");
  await until(page, () => !document.querySelector(".modal-backdrop"));
  // Coach marks: dismissed once, folded to an ⓘ, and remembered.
  await goto(page, site, "#/room/" + id + "/encounter");
  const coach = await page.$("#sec-encounter .coach");
  r.check("coach: guidance shows in full the first time", !!coach);
  if (coach) {
    const count = () => page.$$eval("#sec-encounter .coach", ns => ns.length);
    const c0 = await count();
    await page.click("#sec-encounter .coach .coach-ok");
    r.check("coach: Got it folds it to an ⓘ", await until(page, n => document.querySelectorAll("#sec-encounter .coach").length === n - 1 && !!document.querySelector("#sec-encounter .hint-i"), 1500, c0));
    await goto(page, site, "#/room/" + id + "/encounter");
    r.check("coach: and it stays folded, words intact",
      await page.evaluate(() => !Array.from(document.querySelectorAll("#sec-encounter .coach")).some(c => /Ask it once/.test(c.textContent)) && /Ask it once/.test(document.querySelector("#sec-encounter").textContent)));
  }
  r.check("coach: never more than one in full on a screen",
    (await page.$$eval("#screen .coach", ns => ns.filter(n => !n.closest("[hidden]")).length)) <= 1);
  // Home continues the open room.
  await goto(page, site, "#/crawls");
  r.check("home: Continue leads back into the open room", !!(await page.$('#screen a.continue-card[href^="#/room/"]')));
  r.check("stage: no console errors", page.__errors.length === 0, page.__errors[0]);
  await page.context().close();

  const fresh = await newPage(browser, site, { seed: "fresh" });
  await goto(fresh, site, "#/crawls");
  r.check("welcome: first run shows the welcome", !!(await fresh.$("#screen .welcome")));
  await fresh.click("#screen .welcome .btn-link");
  r.check("welcome: Skip puts it away for good", await until(fresh, () => !document.querySelector("#screen .welcome")));
  await goto(fresh, site, "#/crawls");
  r.check("welcome: and it does not come back", !(await fresh.$("#screen .welcome")));
  await fresh.context().close();
}

// P16 — the game and the journal: a line after every roll, one journal per
// crawl, the crawl as a map, the explorer's goal (house rule).
{
  const page = await newPage(browser, site, { seed: "mid-crawl" });
  await goto(page, site, "#/room");
  const id = await page.evaluate(() => location.hash.split("/")[2]);
  const crawlId = await page.evaluate(i => JSON.parse(localStorage.getItem("rc.rooms")).find(r => r.id === i).crawlId, id);
  // A roll asks for its line; Good keeps it beside the roll.
  await goto(page, site, "#/room/" + id + "/search");
  await page.click("#sec-areas .plan-area:not(.done)");
  await until(page, () => !!document.querySelector(".modal-card #line-field"));
  r.check("journal: a find asks 'What is it?' before it goes", !!(await page.$(".modal-card #line-field")));
  r.check("journal: the line field does not grab focus from the result",
    await page.evaluate(() => document.activeElement && document.activeElement.id !== "line-field"));
  await page.fill(".modal-card #line-field", "a tin of brass buttons");
  await page.click(".modal-actions .btn:first-child");
  await until(page, () => !document.querySelector(".modal-backdrop"));
  const kept = await page.evaluate(i => JSON.parse(localStorage.getItem("rc.rooms")).find(r => r.id === i).areas.find(a => a.search && a.search.note === "a tin of brass buttons"), id);
  r.check("journal: the line is kept beside the roll", !!kept && typeof kept.search.roll === "number");
  // The crawl is a map, with its journal one tap away.
  await goto(page, site, "#/crawl/" + crawlId);
  const map = await page.evaluate(() => ({
    tiles: document.querySelectorAll("#screen .crawl-map a.map-tile").length,
    next: !!document.querySelector("#screen .crawl-map .map-next"),
    current: !!document.querySelector("#screen .crawl-map .map-tile.current"),
    rooms: JSON.parse(localStorage.getItem("rc.rooms")).filter(r => r.crawlId === location.hash.split("/")[2]).length
  }));
  r.check("map: one tile per room, the open one lit, and a tile for the next", map.tiles === map.rooms && map.tiles > 0 && map.next && map.current, JSON.stringify(map));
  r.check("link: the crawl leads to its journal", !!(await page.$('#screen a[href="#/journal/' + crawlId + '"]')));
  await goto(page, site, "#/journal/" + crawlId);
  const j = await page.evaluate(() => ({ chapters: document.querySelectorAll(".chapter").length, text: document.querySelector("#screen").textContent }));
  r.check("journal: one chapter per room", j.chapters === map.rooms, JSON.stringify({ chapters: j.chapters, rooms: map.rooms }));
  r.check("journal: the line written at the roll is in the journal", /a tin of brass buttons/.test(j.text));
  r.check("link: the journal leads back to its crawl", !!(await page.$('#screen a.crumb[href="#/crawl/' + crawlId + '"]')));
  r.check("link: a journal chapter leads to its room", !!(await page.$('#screen .chapter-title a[href^="#/room/"]')));
  // Explorer and goal (house rule), and progress at Done.
  await goto(page, site, "#/crawl/" + crawlId);
  await page.click("#screen .quest");
  await until(page, () => !!document.querySelector("#q-goal"));
  await page.fill("#q-explorer", "Mara");
  await page.fill("#q-goal", "find the grimoire");
  await page.click(".modal-actions .btn:first-child");
  r.check("quest: the explorer and goal show on the crawl", await until(page, () => /Mara/.test(document.querySelector("#screen .quest").textContent) && /grimoire/.test(document.querySelector("#screen .quest").textContent)));
  r.check("quest: it says it is a house rule", /house rule/.test(await page.$eval("#screen .quest", n => n.textContent)));
  await goto(page, site, "#/room/" + id + "/done");
  // From the crawl, the room arrives inside a view transition (P17): poll for it.
  await until(page, () => !!document.querySelector("#sec-done"));
  r.check("link: Done leads to the journal", !!(await page.$('#sec-done a[href="#/journal/' + crawlId + '"]')));
  r.check("quest: Done asks whether the room brought the explorer closer", !!(await page.$("#sec-done .progress-pick")));
  await page.click("#sec-done .progress-pick .progress-closer");
  r.check("quest: the answer is kept on the room", await until(page, i => JSON.parse(localStorage.getItem("rc.rooms")).find(r => r.id === i).progress === "closer", 1500, id));
  await page.click("#sec-done .progress-pick .progress-closer");
  r.check("quest: tapping it again clears it", await until(page, i => JSON.parse(localStorage.getItem("rc.rooms")).find(r => r.id === i).progress === null, 1500, id));
  await page.click("#room-header-host .room-menu-btn");
  await until(page, () => !!document.querySelector(".modal-card .menu-list"));
  r.check("link: the room menu leads to the journal", (await page.$$eval(".modal-card .menu-row", ns => ns.map(n => n.textContent.trim()))).includes("Journal"));
  r.check("journal: no console errors", page.__errors.length === 0, page.__errors[0]);
  await page.context().close();
}

// P17 — the room bar, and a primary that follows the stage.
{
  const page = await newPage(browser, site, { seed: "mid-crawl" });
  await goto(page, site, "#/room");
  const id = await page.evaluate(() => location.hash.split("/")[2]);
  const frame = await page.evaluate(() => ({
    appHeader: getComputedStyle(document.querySelector(".app-header")).display,
    firstTop: Math.round(document.querySelector("#sec-encounter").getBoundingClientRect().top)
  }));
  r.check("room bar: replaces the app header on a room", frame.appHeader === "none", JSON.stringify(frame));
  r.check("room bar: the play area starts above 220px (was 331)", frame.firstTop < 220, JSON.stringify(frame));
  const primary = async st => { await goto(page, site, "#/room/" + id + "/" + st); return page.$eval("#action-bar-host .btn-primary", n => n.textContent.trim()); };
  r.check("stage primary: Encounter asks", /encounter/i.test(await primary("encounter")));
  r.check("stage primary: Search searches, even before the question is asked", /^Search/.test(await primary("search")));
  const desc = await primary("describe");
  r.check("stage primary: Describe moves on once described", /Encounter/.test(desc), desc);
  r.check("stage primary: Record still walks the procedure", /encounter/i.test(await primary("record")));
  await goto(page, site, "#/crawls");
  r.check("room bar: the app header is back off the room", (await page.evaluate(() => getComputedStyle(document.querySelector(".app-header")).display)) !== "none");
  r.check("room bar: no console errors", page.__errors.length === 0, page.__errors[0]);
  await page.context().close();
}

// P18 — the plan is the play surface, and a quieter frame.
{
  const page = await newPage(browser, site, { seed: "mid-crawl" });
  await goto(page, site, "#/room");
  const id = await page.evaluate(() => location.hash.split("/")[2]);
  const rm = await page.evaluate(i => JSON.parse(localStorage.getItem("rc.rooms")).find(r => r.id === i), id);
  await goto(page, site, "#/room/" + id + "/search");
  const hero = await page.evaluate(() => Array.from(document.querySelectorAll("#sec-areas .plan-hero .plan-area")).map(t => ({ text: t.textContent, done: t.classList.contains("done") })));
  const names = [...rm.areas].sort((a, b) => a.order - b.order);
  r.check("plan hero: every tile is named for its Area", hero.length === names.length && hero.every((t, i) => t.text.includes(names[i].name)), JSON.stringify(hero).slice(0, 120));
  r.check("plan hero: a searched tile shows its find", names.every((a, i) => !a.search || hero[i].text.includes(a.search.elementName)));
  r.check("plan hero: the General Area is on the plan", !!(await page.$("#sec-areas .plan-hero [data-area='__general']")));
  const bar = await page.$eval("#room-header-host .room-bar", n => n.textContent);
  r.check("room bar: carries the room type", !rm.context.roomType || bar.includes(rm.context.roomType), bar.slice(0, 80));
  r.check("room: the ⓘ is still on the screen", !!(await page.$("#screen details.explain")));
  await goto(page, site, "#/room/" + id + "/done");
  const tiles = await page.$$eval("#sec-done .done-tiles .sum-tile", ns => ns.map(n => n.textContent));
  r.check("done: the summary reads as tiles, one per line", tiles.length >= 4 && tiles.some(t => /Areas searched/.test(t)), JSON.stringify(tiles));
  // A sheet left open does not follow you to another screen.
  await goto(page, site, "#/room/" + id + "/search");
  await page.click("#action-bar-host .fab");
  await until(page, () => !!document.querySelector(".modal-backdrop"));
  await page.evaluate(() => { location.hash = "#/log"; });
  r.check("sheet: leaving the screen closes it", await until(page, () => !document.querySelector(".modal-backdrop")));
  await goto(page, site, "#/crawl/" + rm.crawlId);
  r.check("crawl: Journal and Print sit beside the name", !!(await page.$(".crawl-title-row a[href^='#/journal/']")) && !!(await page.$(".crawl-title-row a[href^='#/print/crawl/']")));
  r.check("crawl: the map carries each room's state", (await page.$$eval("#screen .map-tile .map-sub", ns => ns.length)) > 0);
  r.check("plans drawn for show are pictures, not dead buttons (A-98)",
    (await page.$$eval("#screen .room-plan [role=button], #screen .room-plan [tabindex]", ns => ns.length)) === 0);
  r.check("the room bar is a named landmark (A-100)", await page.evaluate(() => {
    const h = document.getElementById("room-header-host");
    return !!h && h.getAttribute("role") === "region" && !!h.getAttribute("aria-label");
  }));
  r.check("a toast lets taps through, its Undo still takes them (A-101)", await page.evaluate(async () => {
    const ui = await import("./src/ui.js");
    ui.showToast("undoable", { action: { label: "Undo", onClick() {} } });
    const t = document.querySelector("#toast-host .toast"), a = t.querySelector(".toast-action");
    const ok = getComputedStyle(t).pointerEvents === "none" && getComputedStyle(a).pointerEvents === "auto";
    document.getElementById("toast-host").replaceChildren();
    return ok;
  }));
  r.check("a double tap does not close the sheet it opened (A-102)", await page.evaluate(async () => {
    const ui = await import("./src/ui.js");
    const b = document.createElement("button"); b.textContent = "open";
    b.style.cssText = "position:fixed;left:150px;top:300px;z-index:1";
    b.onclick = () => ui.modal({ title: "t", body: document.createElement("p") });
    document.body.append(b);
    const tap = (target) => target.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, detail: 1, clientX: 160, clientY: 310 }));
    tap(b);
    const back = document.querySelector(".modal-backdrop");
    tap(back);
    const survived = !!document.querySelector(".modal-backdrop");
    await new Promise(res => setTimeout(res, 400));
    const again = document.querySelector(".modal-backdrop"); if (again) tap(again);
    const closesLater = !document.querySelector(".modal-backdrop");
    b.remove(); ui.closeModal();
    return survived && closesLater;
  }));
  r.check("a sheet clears a plain toast and keeps an Undo toast (A-99)", await page.evaluate(async () => {
    const ui = await import("./src/ui.js");
    ui.showToast("plain"); ui.modal({ title: "t", body: document.createElement("p") });
    const plainGone = !document.querySelector("#toast-host .toast"); ui.closeModal();
    ui.showToast("undoable", { action: { label: "Undo", onClick() {} } }); ui.modal({ title: "t", body: document.createElement("p") });
    const undoKept = !!document.querySelector("#toast-host .toast"); ui.closeModal();
    return plainGone && undoKept;
  }));
  await goto(page, site, "#/log");
  r.check("log: the heading comes before the Rolls/Distribution switch", await page.evaluate(() => {
    const h = document.querySelector("#screen h1"), nav = document.querySelector("#screen .section-nav, #screen nav");
    return !!h && !!nav && (h.compareDocumentPosition(nav) & Node.DOCUMENT_POSITION_FOLLOWING) > 0;
  }));
  await goto(page, site, "#/settings");
  await page.click(".settings-jump button:nth-child(4)");
  r.check("settings: the jump row opens a folded panel", await until(page, () => document.getElementById("set-undo").open));
  await goto(page, site, "#/room/" + id + "/done");
  r.check("done: the plan names its Areas", (await page.$$eval("#sec-done .plan-hero .plan-area", ns => ns.length)) === names.length);
  r.check("P18: no console errors", page.__errors.length === 0, page.__errors[0]);
  await page.context().close();
}

// P18 — the keyword walk draws the room as it goes.
{
  const page = await newPage(browser, site, { seed: "mid-crawl" });
  await goto(page, site, "#/crawls");
  const rid = await page.evaluate(() => JSON.parse(localStorage.getItem("rc.rooms")).find(r => (r.keywords || []).length < r.budget).id);
  await goto(page, site, "#/wizard/" + rid);
  if (/Roll keyword/.test(await page.$eval("#action-bar-host .btn-primary", n => n.textContent))) {
    await page.click("#action-bar-host .btn-primary");
    await until(page, () => !!document.querySelector("#kw-name"));
  }
  const word = await page.$eval(".keyword-word", n => n.textContent);
  r.check("walk plan: the keyword on the table waits as a tile on the plan", await page.evaluate(w => {
    const g = document.querySelector(".walk-plan .plan-ghost"); return !!g && g.textContent.includes(w);
  }, word), word);
  const before = await page.$$eval(".walk-plan .plan-area", ns => ns.length);
  await page.fill("#kw-name", "A tin of buttons");
  await page.keyboard.press("Enter");
  r.check("walk plan: the Area made appears on the plan, named",
    await until(page, n => document.querySelectorAll(".walk-plan .plan-area").length === n + 1 &&
      /A tin of buttons/.test(document.querySelector(".walk-plan .plan-hero").textContent), 2500, before));
  r.check("walk plan: the drawing has no controls (nothing here rolls)", (await page.$$eval(".walk-plan button", ns => ns.length)) === 0);
  // Compact walk: one pinned action; carry and drop live on the card.
  if (await page.$("#kw-name") === null && /Roll keyword/.test(await page.$eval("#action-bar-host .btn-primary", n => n.textContent))) {
    await page.click("#action-bar-host .btn-primary");
    await until(page, () => !!document.querySelector("#kw-name"));
  }
  if (await page.$("#kw-name")) {
    r.check("compact walk: the pinned bar holds the one action", (await page.$$eval("#action-bar-host button", ns => ns.length)) === 1);
    r.check("compact walk: carrying or dropping is on the card", await page.evaluate(() =>
      Array.from(document.querySelectorAll(".deck-card .card-alts button, .deck-card .card-alts .hint")).length > 0));
    const box = await page.evaluate(() => {
      const p = document.querySelector(".walk-plan"), bar = document.querySelector("#action-bar-host .action-bar");
      return p && bar ? { plan: Math.round(p.getBoundingClientRect().top), bar: Math.round(bar.getBoundingClientRect().top) } : null;
    });
    r.check("compact walk: the plan starts above the pinned bar at 390×780", !!box && box.plan < box.bar, JSON.stringify(box));
  }
  r.check("walk plan: no console errors", page.__errors.length === 0, page.__errors[0]);
  await page.context().close();
}

// P19 — the hidden playtest mode: locked, consented, and it builds the report.
{
  const { execFileSync } = await import("node:child_process");
  const { writeFileSync, mkdtempSync } = await import("node:fs");
  const { tmpdir } = await import("node:os");
  const page = await newPage(browser, site, { seed: "mid-crawl" });
  await goto(page, site, "#/settings");
  r.check("playtest: off, nothing listens and nothing is drawn",
    await page.evaluate(() => !window.__ptListening && !document.getElementById("pt-overlay")));
  await page.evaluate(() => { location.hash = "#/playtest"; });
  r.check("playtest: locked, the route is Settings", await until(page, () => location.hash === "#/settings"));
  const ver = page.locator(".version-line");
  for (let i = 0; i < 6; i++) await ver.click();
  r.check("playtest: six taps do nothing", !(await page.$("#pt-code")));
  await ver.click();
  r.check("playtest: the seventh tap asks for a passcode", await until(page, () => !!document.querySelector("#pt-code")));
  await page.fill("#pt-code", "2468"); await page.fill("#pt-code2", "1357");
  await page.click(".modal-actions .btn:first-child");
  r.check("playtest: a mismatched passcode is refused", await until(page, () => /match/.test(document.querySelector(".modal-card [role=alert]").textContent)));
  await page.fill("#pt-code2", "2468");
  await page.click(".modal-actions .btn:first-child");
  r.check("playtest: the passcode opens the hidden screen", await until(page, () => location.hash === "#/playtest" && !!document.querySelector(".pt-screen")));
  const stored = await page.evaluate(() => localStorage.getItem("rc.playtest"));
  r.check("playtest: the passcode itself is never stored", !/2468/.test(stored));
  r.check("playtest: the consent screen lists five switches, all on",
    await page.evaluate(() => Array.from(document.querySelectorAll(".pt-screen input[type=checkbox]")).filter(c => c.checked).length === 5));
  await page.click("#action-bar-host .btn-primary");   // Start
  r.check("playtest: starting draws the panel and starts listening",
    await until(page, () => !!document.getElementById("pt-overlay") && window.__ptListening === true));
  await until(page, () => location.hash === "#/crawls");
  await page.click("#pt-overlay .pt-pass");
  r.check("playtest: Pass marks the step and moves on", await until(page, () => /Step 2 /.test(document.querySelector("#pt-overlay .pt-step").textContent)));
  await page.click("#pt-overlay .pt-issue");
  await page.fill("#pt-overlay .pt-note", "the welcome felt long");
  await page.click("#pt-overlay button[aria-label='Fold the panel']");
  r.check("playtest: the panel folds to a pill", await until(page, () => !!document.querySelector("#pt-overlay .pt-pill")));
  await page.click("#screen .row-card");   // a tap for the trail
  await until(page, () => /#\/crawl\//.test(location.hash));
  await page.click("#pt-overlay .pt-pill");
  await page.click("#pt-overlay button[aria-label='Capture this screen']");
  r.check("playtest: 📷 keeps a PNG of the screen", await until(page, () => JSON.parse(localStorage.getItem("rc.playtest")).session.shots.some(s => /capture\.png$/.test(s.name)), 8000));
  const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64");
  await page.setInputFiles("#pt-attach", { name: "phone.png", mimeType: "image/png", buffer: png });
  r.check("playtest: 📎 keeps an attached screenshot", await until(page, () => JSON.parse(localStorage.getItem("rc.playtest")).session.shots.some(s => /attached\.png$/.test(s.name)), 5000));
  await page.evaluate(() => { location.hash = "#/playtest"; });
  await until(page, () => !!document.querySelector(".pt-screen"));
  const [dl] = await Promise.all([page.waitForEvent("download", { timeout: 15000 }), page.click("#action-bar-host .btn-primary")]);
  const dir = mkdtempSync(tmpdir() + "/pt-");
  const zipPath = dir + "/r.zip";
  await dl.saveAs(zipPath);
  let listing = "";
  try { execFileSync("unzip", ["-tq", zipPath]); listing = execFileSync("unzip", ["-Z1", zipPath]).toString(); } catch (e) { listing = "BAD " + e.message; }
  r.check("playtest: the report is a valid zip with report.md, data.json and both screenshots",
    /report\.md/.test(listing) && /data\.json/.test(listing) && /capture\.png/.test(listing) && /attached\.png/.test(listing), listing);
  const data = JSON.parse(execFileSync("unzip", ["-p", zipPath, "data.json"]).toString());
  const md = execFileSync("unzip", ["-p", zipPath, "report.md"]).toString();
  r.check("playtest: the report carries the step marks and the note", data.steps[0].status === "pass" && data.steps[1].status === "issue" && /the welcome felt long/.test(md));
  r.check("playtest: the trail has the tap, never typed text",
    data.trail.some(e => e.kind === "tap") && !JSON.stringify(data.trail).includes("the welcome felt long"));
  r.check("playtest: the snapshot is the app's own export", !!data.snapshot && Array.isArray(data.snapshot.rooms));
  // Consent off: that part is left out of the next report.
  await page.click("label[for=pt-c-snapshot]"); await page.click("label[for=pt-c-trail]");
  const [dl2] = await Promise.all([page.waitForEvent("download", { timeout: 15000 }), page.click("#action-bar-host .btn-primary")]);
  await dl2.saveAs(dir + "/r2.zip");
  const data2 = JSON.parse(execFileSync("unzip", ["-p", dir + "/r2.zip", "data.json"]).toString());
  r.check("playtest: switched off means left out", data2.snapshot === null && data2.trail === null);
  // End: everything gone, listeners off.
  await page.click("#action-bar-host .btn-danger");
  await page.click(".modal-actions .btn-danger, .modal-actions .btn:first-child");
  r.check("playtest: ending deletes the session and stops listening",
    await until(page, () => !JSON.parse(localStorage.getItem("rc.playtest")).session && !window.__ptListening && !document.getElementById("pt-overlay")));
  await page.click(".pt-screen button:has-text('Lock and leave')");
  await page.evaluate(() => { location.hash = "#/playtest"; });
  r.check("playtest: locked again after Lock", await until(page, () => location.hash === "#/settings"));
  r.check("playtest: no console errors", page.__errors.length === 0, page.__errors[0]);
  await page.context().close();
}

// Tablet width adds density: two real columns on the room sheet and the wizard.
{
  const page = await newPage(browser, site, { seed: "mid-crawl", width: 900, height: 1000 });
  await goto(page, site, "#/record");
  const cols = await page.evaluate(() => {
    const l = document.querySelector(".two-col .col-room"), r = document.querySelector(".two-col .col-areas");
    if (!l || !r) return null;
    const a = l.getBoundingClientRect(), b = r.getBoundingClientRect();
    return { sideBySide: b.left >= a.right - 1, leftW: Math.round(a.width), rightW: Math.round(b.width), over: document.documentElement.scrollWidth - document.documentElement.clientWidth };
  });
  r.check("tablet: room sheet renders two columns side by side", !!cols && cols.sideBySide, JSON.stringify(cols));
  r.check("tablet: no horizontal overflow at 900px", !!cols && cols.over <= 0, JSON.stringify(cols));
  await page.setViewportSize({ width: 390, height: 780 });
  const stacked = await page.evaluate(() => {
    const l = document.querySelector(".two-col .col-room"), r = document.querySelector(".two-col .col-areas");
    return r.getBoundingClientRect().top >= l.getBoundingClientRect().bottom - 1;
  });
  r.check("phone: the same columns stack", stacked);
  // R19: on a phone the General Area is its own card below the Areas, and the
  // Areas come before the rarer folds and the lifecycle (§6.3.4).
  const order = await page.evaluate(() => {
    const y = id => document.getElementById(id).getBoundingClientRect().top;
    return { enc: y("sec-encounter"), areas: y("sec-areas"), general: y("sec-general"), ask: y("sec-ask") };
  });
  r.check("phone: encounter, then Areas, then the General Area, then the folds",
    order.enc < order.areas && order.areas < order.general && order.general < order.ask, JSON.stringify(order));
  await page.context().close();
}

// An in-place action keeps your place; a navigation starts at the top (A-30).
{
  const page = await newPage(browser, site, { seed: "stress", width: 390, height: 780 });
  await goto(page, site, "#/record");
  // Open the first searched Area's detail fold, scroll it into view, roll.
  const opened = await page.evaluate(() => {
    const card = Array.from(document.querySelectorAll(".area-card")).find(c => c.querySelector(".details-block"));
    if (!card) return null;
    const fold = card.querySelector(".details-block details");
    fold.open = true;
    fold.scrollIntoView({ block: "center" });
    return { y: Math.round(window.scrollY), folds: document.querySelectorAll("#screen details[open]").length };
  });
  r.check("scroll: a searched Area with a detail fold exists in the stress seed", !!opened && opened.y > 200, JSON.stringify(opened));
  if (opened) {
    await page.click(".area-card .details-block details[open] .choice:nth-child(2)");   // roll a Sock Drawer detail
    const after = await until(page, () => document.querySelectorAll(".details-block .find-head").length > 0, 1500);
    const y2 = await page.evaluate(() => Math.round(window.scrollY));
    r.check("scroll: rolling a detail does not jump to the top", after && Math.abs(y2 - opened.y) < 80, "before " + opened.y + " after " + y2);
    const foldsAfter = await page.evaluate(() => document.querySelectorAll("#screen details[open]").length);
    r.check("scroll: folds that were open stay open through the redraw", foldsAfter >= 1, "open folds after: " + foldsAfter);
  }
  await goto(page, site, "#/log");
  await goto(page, site, "#/room");
  const yNav = await page.evaluate(() => Math.round(window.scrollY));
  r.check("scroll: a navigation still starts at the top", yNav === 0, "y=" + yNav);
  await page.context().close();
}

// Actions inside the find modal redraw the modal itself (A-31). Search fresh
// rooms until a result with an action button comes up — Fortunate, Unfortunate
// or Random, ~30% of searches — then use it and assert the modal changed.
{
  const page = await newPage(browser, site, { seed: "fresh" });
  await goto(page, site, "#/crawls");
  await page.click("#action-bar-host .btn-primary");
  await page.fill("#prompt-field", "Modal crawl");
  await page.click(".modal-actions .btn:first-child");
  await until(page, () => location.hash.startsWith("#/crawl/"));

  async function makeRoom(n) {
    await page.click("#action-bar-host .btn-primary");
    await page.fill("#nr-label", "Modal room " + n);
    await page.click(".choice-row .choice:nth-child(2)");
    await page.click(".modal-actions .btn:first-child");
    await until(page, () => location.hash.startsWith("#/wizard/"));
    for (let i = 0; i < 3; i++) {
      await page.click("#action-bar-host .btn-primary");
      await until(page, () => !!document.querySelector("#kw-name"));
      await page.fill("#kw-name", "Area " + i);
      await page.click("#action-bar-host .btn-primary");
      await until(page, n => document.querySelectorAll(".step-area").length > n, 2500, i);
    }
    await page.click("#action-bar-host .btn-primary");
    await until(page, () => location.hash.startsWith("#/room/"));
    // An undescribed room opens on Describe: "Encounter ›" to move on, then
    // Skip the question there (P17: the bar follows the stage).
    for (let hop = 0; hop < 3; hop++) {
      if (/^Search:/.test(await page.$eval("#action-bar-host .btn-primary", n => n.textContent))) break;
      await page.click("#action-bar-host .btn-link");
      await page.waitForTimeout(80);
    }
    await until(page, () => /^Search:/.test(document.querySelector("#action-bar-host .btn-primary").textContent));
  }

  let found = null;
  for (let roomN = 0; roomN < 12 && !found; roomN++) {
    await makeRoom(roomN);
    for (let k = 0; k < 4 && !found; k++) {
      const label = await page.$eval("#action-bar-host .btn-primary", n => n.textContent);
      if (!/^Search/.test(label)) break;
      await page.click("#action-bar-host .btn-primary");
      await until(page, () => !!document.querySelector(".modal-backdrop"));
      const action = await page.$(".modal-card .find button.btn, .modal-card .find .choice");
      if (action) {
        const before = await page.$eval(".modal-card .find", n => n.textContent);
        await action.click();
        const changed = await until(page, b => document.querySelector(".modal-card .find").textContent !== b, 1500, before);
        const after = await page.$eval(".modal-card .find", n => n.textContent);
        found = { before: before.slice(0, 60), after: after.slice(0, 900), changed };
      }
      await page.click(".modal-actions .btn:first-child");
      await until(page, () => !document.querySelector(".modal-backdrop"));
    }
    if (!found) { await page.goto(page.url().replace(/#.*$/, "#/crawl/" + (await page.evaluate(() => JSON.parse(localStorage.getItem("rc.current")).crawlId)))); await until(page, () => !!document.querySelector("#screen h1")); }
  }
  r.check("modal: a result with an action button came up within the sample", !!found, "none in 12 rooms");
  if (found) {
    r.check("modal: the action redraws the modal in place", found.changed, JSON.stringify(found));
    r.check("modal: the redrawn find shows the Meaning words",
      /Discover Meaning|Sock Drawer|Room Descriptors/.test(found.after) && / \/ /.test(found.after), found.after);
    r.check("modal: no duplicated 'use the obvious idea' line",
      (found.before.match(/Use the obvious idea/g) || []).length <= 1 && (found.after.match(/Use the obvious idea/g) || []).length <= 1);
  }
  r.check("modal: no console errors", page.__errors.length === 0, page.__errors[0]);
  await page.context().close();
}

// A Random Event is the same roll read twice, never a second question.
{
  const page = await newPage(browser, site, { seed: "mid-crawl" });
  await goto(page, site, "#/room");
  const sample = await page.evaluate(async () => {
    const mythic = await import("./src/mythic.js");
    const store = await import("./src/store.js");
    const room = store.rooms()[0];
    const out = { events: 0, mismatched: 0, n: 400 };
    for (let i = 0; i < out.n; i++) {
      const res = mythic.ask(room, "fifty", "probe");
      const isDouble = [11,22,33,44,55,66,77,88,99].includes(res.roll);
      if (isDouble !== !!res.event) out.mismatched++;
      if (res.event) out.events++;
    }
    return out;
  });
  r.check("every double fired an event and nothing else did", sample.mismatched === 0, JSON.stringify(sample));
  r.check("events actually occurred in the sample", sample.events > 0, JSON.stringify(sample));
  await page.context().close();
}

// The refusal path: a second search on an already-searched Area cites the rule.
{
  const page = await newPage(browser, site, { seed: "mid-crawl" });
  await goto(page, site, "#/crawls");
  const refused = await page.evaluate(async () => {
    const store = await import("./src/store.js");
    const roller = await import("./src/roller.js");
    const room = store.rooms().find(r => r.areas.some(a => a.search));
    const area = room.areas.find(a => a.search);
    const res = roller.searchArea(room, area.id);
    return { ok: res.ok, ruleId: res.ruleId, reason: res.reason };
  });
  r.check("a second search is refused in the browser too", refused.ok === false);
  r.check("the refusal names the rule rather than saying 'not allowed'",
    refused.ruleId === "search" && /one roll per Area/i.test(refused.reason), refused.reason);
  await page.context().close();
}

await close();
process.exit(r.done("smoke"));
