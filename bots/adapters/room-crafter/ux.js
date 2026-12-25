/* Room Crafter UX bots (npx play-bots ux): what a person does, by visible label, with budgets.
   Each task is done three times by the newbie on one device (u.attempt 1, 2, 3); a task that
   needs a room starts from the app's own example rooms, the path a newcomer is offered. */

// The newcomer's way to a room to play: Learn → Tutorial → Load the example rooms → a room.
async function exampleRoom(u) {
  if (u.attempt > 1 && (await u.sees("Continue"))) { await u.tap({ tag: "continue" }); await u.expect("[data-bot=room-menu]", "The room opens"); return; }
  await u.tap("Learn");
  await u.tap("Tutorial");
  await u.tap("Load the example rooms");
  await u.tap({ tag: "map-room" });
  // A person whose tap went astray (a double tap's second tap lands on the new page) taps the room again.
  if (!(await u.eval(() => !!document.querySelector("[data-bot=room-menu]")))) { await u.wait(400); await u.tap({ tag: "map-room" }); }
  await u.expect("[data-bot=room-menu]", "The room opens");
}

module.exports = {
  firstLaunch: true,          // every task starts as a first launch: the welcome is part of the job
  tasks: [
    { id: "first-room", goal: "Start a crawl and make the first room's Areas", budget: { taps: 24, seconds: 150 },   // six keywords, one roll and one name each (R1, R2)
      async run(u) {
        if (u.attempt === 1 || (await u.sees("Skip"))) { if (await u.sees("Skip")) await u.tap("Skip"); }
        await u.tap("Play");
        await u.tap("New crawl");
        // An impatient person may close the name prompt; the crawl is then made untitled.
        if (await u.sees("Create")) { await u.type("What are you exploring?", "The tomb under the mill"); await u.tap("Create"); }
        await u.tap({ tag: "map-next" });
        await u.type("What is this room?", "The antechamber");
        await u.tap("Start the keyword walk");
        // Read the card, not a count: a name typed but not made is lost on a reload, and a
        // double tap on the pinned bar rolls the next keyword (P13: the roll is the roll).
        const card = () => u.eval(() => ({ roll: !!document.querySelector("[data-bot=roll-keyword]"),
          name: !!document.querySelector("[data-bot=area-name]"), done: !!document.querySelector("[data-bot=go-room]") }));
        for (let tries = 0, n = 1; tries < 14; tries++) {
          const c = await card();
          if (c.done) break;
          if (c.roll) { await u.tap({ tag: "roll-keyword" }, { result: true }); continue; }
          if (c.name) { await u.type("[data-bot=area-name]", "Area " + n++); await u.tap("Make this an Area"); }
        }
        await u.expect("Go to the room", "The walk ends with the way into the room");
        await u.tap("Go to the room");
      } },
    { id: "search-an-area", goal: "Open a room and search one of its Areas", budget: { taps: 10, seconds: 60 },
      async run(u) {
        if (await u.sees("Skip")) await u.tap("Skip");
        await exampleRoom(u);
        await u.tap("Search");
        await u.tap({ css: "[data-bot=plan-area]:not(.done)" }, { result: true });
        await u.expect("[data-bot=find][data-bot-working]", "A search shows what was found");
        await u.tap("Save");
      } },
    { id: "ask-the-gm", goal: "Ask a yes/no question about the room", budget: { taps: 11, seconds: 70 },
      async run(u) {
        if (await u.sees("Skip")) await u.tap("Skip");
        await exampleRoom(u);
        await u.tap({ tag: "plus" });
        await u.tap("Ask the GM");
        await u.type("[data-bot=question-field]", "Is the strongbox trapped?");
        await u.tap("Ask", { result: true });
        await u.expect("[data-bot=answer][data-bot-working]", "The answer appears with its die");
        await u.tap("Save");
      } },
    { id: "read-the-journal", goal: "Read the crawl's journal", budget: { taps: 8, seconds: 45 },
      async run(u) {
        if (await u.sees("Skip")) await u.tap("Skip");
        await exampleRoom(u);
        await u.tap({ tag: "room-menu" });
        await u.tap("Journal");
        await u.expect("[data-bot=journal-entry], .chapter", "The journal shows the rooms as chapters");
      } },
  ],
  // The rulebook's own words (docs/room-crafter-rules.md), and what the app must not call them.
  terms: [
    { use: "Area", not: ["zone", "hotspot"] },
    { use: "General Area", not: ["whole room", "general search"] },
    { use: "Keyword", not: ["tag", "prompt word"] },
    { use: "Multi-Element", not: ["double element", "combo"] },
    { use: "Meaning table", not: ["word list"] },
    { use: "Fate Question", not: ["yes/no roll"] },
  ],
  // Game words a newcomer may not know, with the plain words for them.
  jargon: [
    { word: "d100", plain: "a roll from 1 to 100" },
    { word: "Fate Question", plain: "a yes/no question the dice answer" },
    { word: "Mythic", plain: "the yes/no and meaning tables (One-Page Mythic)" },
  ],
  explained: ".hint, .coach, .explain, .find .prose",
  result: "[data-bot=find][data-bot-working], [data-bot=answer][data-bot-working]",
  dialog: "[role=dialog]",
  nav: "nav.tabbar, #tabbar",
  help: "details.explain > summary, .hint-i > summary",
  screens: ["Crawls", "Room", "Roll log", "The rules", "Settings"],
  update: { sw: "service-worker.js", prompt: ".toast" },
  undo: [{ id: "delete-room", what: "Delete a room by mistake",
    // The undo check's u has text taps only (no tags, no expect): the newcomer's path by label.
    async mistake(u) {
      if (await u.sees("Skip")) await u.tap("Skip");
      await u.tap("Learn"); await u.tap("Tutorial"); await u.tap("Load the example rooms");
      await u.tap("A locksmith's back room"); await u.wait(600);
      await u.tap("Room actions"); await u.tap("Delete this room"); await u.tap("Delete the room");
    },
    undo: ["Undo"] }],
  accept: [
    { kind: "choice-overload", screen: "#/rules", why: "the rules library is a list of entries by design (T6, 14 entries in session order); search opens a match" },
    { kind: "no-primary", screen: "#/rules", why: "a reference list: no entry is the next step" },
    { kind: "choice-overload", screen: "#/learn/tutorial", why: "the tutorial is ten numbered stations (T8); each links to where it is done" },
    { kind: "no-primary", screen: "#/learn/tutorial", why: "stations are read in order; none outranks another" },
    { kind: "choice-overload", screen: "#/room/", why: "the ⋯ room menu holds the room's actions (P14); the stage's primary stays in the bar" },
    { kind: "no-primary", screen: "#/room/", why: "flagged inside the ⋯ and + menu sheets, whose rows are peers; the room's primary is the pinned bar (P17)" },
    { kind: "no-primary", screen: "#/journal/", why: "the journal is for reading; its chapters are peers (P16)" },
    { kind: "no-primary", screen: "#/crawls", why: "the Continue hero and New crawl are the two ways in (P14/P17)" },
    { kind: "jargon", screen: "#/rules", why: "the rules library names One-Page Mythic as the source of its entries (rule 9: Mythic rules badged); content unchanged" },
    { kind: "dead-tap", screen: "#/crawls", why: "Skip to content moves keyboard focus to the screen; nothing visible changes by design" },
  ],
};
