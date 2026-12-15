/* Room Crafter UX bots (npx play-bots ux): what a person does, by visible label, with budgets.
   Each task is done three times by the newbie on one device (u.attempt 1, 2, 3); a task that
   needs a room starts from the app's own example rooms, the path a newcomer is offered. */

// The newcomer's way to a room to play: Learn → Tutorial → Load the example rooms → a room.
async function exampleRoom(u) {
  if (u.attempt > 1 && (await u.sees("Continue"))) { await u.tap({ tag: "continue" }); return; }
  await u.tap("Learn");
  await u.tap("Tutorial");
  await u.tap("Load the example rooms");
  await u.tap({ tag: "map-room" });
}

module.exports = {
  firstLaunch: true,          // every task starts as a first launch: the welcome is part of the job
  tasks: [
    { id: "first-room", goal: "Start a crawl and make the first room's Areas", budget: { taps: 22, seconds: 150 },
      async run(u) {
        if (u.attempt === 1 || (await u.sees("Skip"))) { if (await u.sees("Skip")) await u.tap("Skip"); }
        await u.tap("Play");
        await u.tap("New crawl");
        await u.type("What are you exploring?", "The tomb under the mill");
        await u.tap("Create");
        await u.tap({ tag: "map-next" });
        await u.type("What is this room?", "The antechamber");
        await u.tap("Start the keyword walk");
        for (let n = 1; n <= 6; n++) {
          if (await u.sees("Go to the room")) break;
          if (await u.sees("Roll keyword " + n)) await u.tap("Roll keyword " + n, { result: true });
          await u.type({ css: "[data-bot=area-name]" }, "Area " + n);
          await u.tap("Make this an Area");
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
        await u.tap("Good");
      } },
    { id: "ask-the-gm", goal: "Ask a yes/no question about the room", budget: { taps: 11, seconds: 70 },
      async run(u) {
        if (await u.sees("Skip")) await u.tap("Skip");
        await exampleRoom(u);
        await u.tap({ tag: "plus" });
        await u.tap("Ask the GM");
        await u.type("The question", "Is the strongbox trapped?");
        await u.tap("Ask", { result: true });
        await u.expect("[data-bot=answer][data-bot-working]", "The answer appears with its die");
        await u.tap("Good");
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
    async mistake(u) { if (await u.sees("Skip")) await u.tap("Skip"); await exampleRoom(u); await u.tap({ tag: "room-menu" }); await u.tap("Delete this room"); await u.tap("Delete the room"); },
    undo: ["Undo"] }],
  accept: [],
};
