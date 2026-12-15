/* Room Crafter UI checks (npx play-bots ui): every main screen, opened through the screen the way
   a person gets there, with the dice set so every picture is the same each run. */
const { D, newRoom, walkAll, onSearch, searchWith } = require("./rulebook").helpers;

const home = async (u) => { await u.tap("tab", { where: { tab: "play" } }); await u.wait(150); };
// Home → Continue: the room in play (room 2, part-walked) — or the finished room 1 from the crawl map.
const room1 = async (u, stage) => {
  await home(u);
  await u.tap("crawl-row");
  await u.wait(200);
  const tiles = await u.all("map-room");
  await u.tap("map-room", { where: { room: tiles[0].room } });
  await u.wait(250);
  if (stage) { await u.tap("stage", { where: { stage } }); await u.wait(200); }
};

module.exports = {
  mode: "solo",
  format: "jpeg",            // paper grain and lamplight: JPEG keeps the approved set small
  // One crawl with a goal; room 1 finished with set dice; room 2 halfway through its walk.
  async setup(u) {
    await newRoom(u, 6);
    await walkAll(u, [84, 79, 20, 70, 57, 9]);          // Helen's keywords (§11)
    await u.tap("go-room"); await u.wait(250);
    await u.tap("stage-primary", { where: { does: "describe" } });
    await u.type("prompt-field", "A captain's cabin: a flag on the wall, a cramped bed, a shelf of tonics, crates.");
    await u.tap("prompt-ok"); await u.wait(150);
    await u.tap("stage", { where: { stage: "encounter" } }); await u.wait(150);
    await u.dice(D(62)); await u.tap("ask-encounter"); await u.wait(200);
    await u.type("line-field", "Only the creak of the hull."); await u.tap("result-ok"); await u.wait(150);
    for (const faces of [[58], [97, 88, 12], [20], [45], [5], [10]]) {
      const left = (await u.all("area")).filter((a) => a.searched === "0").length;
      if (!left && !(await u.has("stage"))) break;
      await onSearch(u);
      if (!(await u.all("area")).some((a) => a.searched === "0")) break;
      await searchWith(u, faces);
    }
    await searchWith(u, [68], true);
    // The crawl's explorer and goal, and room 2: three keywords, two rolled.
    await u.tap("room-menu"); await u.tap("room-menu-row", { where: { label: "Back to the crawl" } }); await u.wait(200);
    if (!(await u.waitFor("quest", null, 3000))) throw new Error("the crawl screen (its quest banner) did not open; hash " + (await u.eval(() => location.hash)));
    await u.tap("quest"); await u.type("explorer", "Helen"); await u.type("goal", "find the grimoire"); await u.tap("quest-save"); await u.wait(150);
    await u.tap("map-next"); await u.type("room-label", "The hold"); await u.type("room-type", "Cargo hold");
    await u.tap("budget-option", { where: { value: "3" } }); await u.tap("start-walk"); await u.wait(200);
    await u.dice(D(18, 74));
    await u.tap("roll-keyword"); await u.type("area-name", "A sealed sea-chest"); await u.tap("make-area"); await u.wait(100);
    await u.tap("roll-keyword"); await u.wait(150);
  },
  screens: [
    { name: "First run", storage: false, init: "(() => { try { localStorage.setItem('bots.init', '1'); } catch (_) {} })()", async open(u) { await u.wait(300); } },
    { name: "Home", async open(u) { await home(u); } },
    { name: "Crawl map", async open(u) { await home(u); await u.tap("crawl-row"); await u.wait(250); } },
    { name: "Keyword walk", async open(u) { await home(u); await u.tap("continue"); await u.wait(300); } },
    { name: "Room — describe", async open(u) { await room1(u, "describe"); } },
    { name: "Room — encounter", async open(u) { await room1(u, "encounter"); } },
    { name: "Room — search", async open(u) { await room1(u, "search"); } },
    { name: "Ask before the answer", async open(u) {
        await room1(u, "search"); await u.tap("plus"); await u.tap("plus-row", { where: { label: "Ask the GM" } }); await u.wait(200);
        await u.type("question-field", "Is the strongbox trapped?"); } },
    { name: "Ask after the answer", async open(u) {
        await room1(u, "search"); await u.tap("plus"); await u.tap("plus-row", { where: { label: "Ask the GM" } }); await u.wait(200);
        await u.type("question-field", "Is the strongbox trapped?"); await u.dice(D(34)); await u.tap("ask-go"); await u.wait(400); } },
    { name: "Room — done", async open(u) { await room1(u, "done"); } },
    { name: "Room — record", async open(u) { await room1(u, "record"); } },
    { name: "Journal", async open(u) { await room1(u); await u.tap("room-menu"); await u.tap("room-menu-row", { where: { label: "Journal" } }); await u.wait(250); } },
    { name: "Print record", async open(u) { await room1(u); await u.tap("room-menu"); await u.tap("room-menu-row", { where: { label: "Print this room" } }); await u.wait(250); } },
    { name: "Roll log", async open(u) { await u.tap("tab", { where: { tab: "log" } }); await u.wait(200); } },
    { name: "Distribution", async open(u) { await u.tap("tab", { where: { tab: "log" } }); await u.wait(150); await u.page.click("text=Distribution"); await u.wait(250); } },
    { name: "Rules", async open(u) { await u.tap("tab", { where: { tab: "learn" } }); await u.wait(250); } },
    { name: "Tutorial", async open(u) { await u.tap("tab", { where: { tab: "learn" } }); await u.wait(150); await u.page.click("nav.section-nav >> text=Tutorial"); await u.wait(250); } },
    { name: "Settings", async open(u) { await u.tap("tab", { where: { tab: "settings" } }); await u.wait(250); } },
  ],
};
