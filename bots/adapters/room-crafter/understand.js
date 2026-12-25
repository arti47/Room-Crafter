/* Room Crafter understanding checks (npx play-bots understand): what a person who has never
   played makes of each screen. Every screen is opened the way a person gets there, from the
   ui block's crawl (room 1 finished, room 2 halfway through its keyword walk), with the dice set.
   `truth` is what a player should understand there: what is true, and what to do next. */
const { D } = require("./rulebook").helpers;
const ui = require("./ui");

const home = async (u) => { await u.tap("tab", { where: { tab: "play" } }); await u.wait(150); };
const room1 = async (u, stage) => {
  await home(u); await u.tap("crawl-row"); await u.wait(200);
  const tiles = await u.all("map-room");
  await u.tap("map-room", { where: { room: tiles[0].room } }); await u.wait(250);
  if (stage) { await u.tap("stage", { where: { stage } }); await u.wait(200); }
};
// Room 2: finish its walk (keyword 2 is on the card) and go in. Three Areas, nothing searched.
const room2 = async (u, stage) => {
  await home(u); await u.tap("continue"); await u.wait(300);
  await u.type("area-name", "A coil of tarred rope"); await u.tap("make-area"); await u.wait(100);
  await u.dice(D(41)); await u.tap("roll-keyword"); await u.wait(100);
  await u.type("area-name", "A swinging lamp"); await u.tap("make-area"); await u.wait(150);
  await u.tap("go-room"); await u.wait(300);
  if (stage) { await u.tap("stage", { where: { stage } }); await u.wait(200); }
};
// A search in room 2 with these faces; the result sheet is left open.
const find = (faces) => async (u) => {
  await room2(u, "search");
  await u.dice(D(...faces));
  const a = (await u.all("area")).find((x) => x.searched === "0");
  await u.tap("plan-area", { where: { area: a.area } });
  await u.waitFor("find", { working: "1" }, 2000); await u.wait(250);
};
// A free question in room 1 with these faces; the answer is left open.
const ask = (faces) => async (u) => {
  await room1(u, "search"); await u.tap("plus"); await u.tap("plus-row", { where: { label: "Ask the GM" } }); await u.wait(200);
  await u.type("question-field", "Is the strongbox trapped?");
  await u.dice(D(...faces)); await u.tap("ask-go"); await u.waitFor("answer", { working: "1" }, 2000); await u.wait(300);
};
const S = (name) => ui.screens.find((s) => s.name === name);

const FIND_NEXT = "Write a few words in \"What is it?\" for what you found (or leave it empty) and press Save. You can ignore the coloured strip: it only shows where the roll fell.";

module.exports = {
  hint: "It's a game you play alone. The app rolls dice to help you invent a room, then you search it and write down what you find.",
  setup: ui.setup,
  sel: { nav: "nav.tabbar, .room-bar" },
  dice: [[100, 12], [100, 58], [100, 45], [100, 68], [100, 75], [100, 85], [100, 40], [100, 60], [100, 97], [100, 30], [100, 20], [100, 33],
    [100, 7], [100, 72], [100, 50], [100, 91], [100, 22], [100, 66], [100, 3], [100, 88]],
  screens: [
    { ...S("First run"), truth: "This is the first time the app is opened. It explains itself in a few pages: press Next to read them, or Skip. Then press New crawl to start." },
    { name: "New crawl", async open(u) { await home(u); await u.tap("new-crawl"); await u.wait(250); },
      truth: "Name what you are exploring (a ship, a tomb — anything) in the box, then press Create. A crawl is a set of rooms you explore one after another." },
    { ...S("Home"), truth: "This is the list of crawls. To carry on where you stopped, press Continue (the room in play). New crawl starts another. Coming back another day starts here too." },
    { ...S("Crawl map"), truth: "This crawl's rooms on a path. Tap a room to open it; tap Next room to make the next one (while a room is still being made, the big button continues it). Journal reads the story so far. 'Add an explorer and a goal' is optional." },
    { name: "New room", async open(u) { await home(u); await u.tap("crawl-row"); await u.wait(200); await u.tap("map-next"); await u.wait(250); },
      truth: "Name the room (and its type if you like), choose six keywords (or three for a quick room), then press Start the keyword walk." },
    { ...S("Keyword walk"), truth: "A word was rolled. If it suggests something in the room, type what it is in the box and press Make this an Area. If not, press Nothing yet — carry it forward, and it joins the next word." },
    { name: "Keyword walk — nothing typed", async open(u) { await home(u); await u.tap("continue"); await u.wait(300); await u.tap("make-area"); await u.wait(250); },
      truth: "Something went wrong: an Area needs a name. Type what the word suggests in the box, then press Make this an Area again." },
    { name: "Keyword walk — done", async open(u) {
        await home(u); await u.tap("continue"); await u.wait(300);
        await u.type("area-name", "A coil of tarred rope"); await u.tap("make-area"); await u.wait(100);
        await u.dice(D(41)); await u.tap("roll-keyword"); await u.wait(100);
        await u.type("area-name", "A swinging lamp"); await u.tap("make-area"); await u.wait(250); },
      truth: "All the keywords are used: the room's Areas are made. Press Go to the room to play it." },
    { name: "Room — describe, empty", async open(u) { await room2(u); },
      truth: "The room is made but not described yet. Press Describe it and write in a sentence or two what the room looks like, using its Areas. Then go on to Encounter." },
    { name: "Room — encounter, before asking", async open(u) { await room2(u, "encounter"); },
      truth: "Ask whether anything is waiting in the room. Move the slider if it is more or less likely, then press Ask: is there an encounter? Or Skip the question." },
    { ...S("Room — describe"), truth: "Room 1 is described: this is its description. Nothing to do here; you can change it with the pen, or go on with the stages at the top." },
    { ...S("Room — encounter"), truth: "The encounter was asked: the answer was No (rolled 62). Nothing is waiting. This room is already fully searched, so See the summary goes to its end." },
    { ...S("Room — search"), truth: "Room 1 is fully searched: every Area and the General Area show what was found. Tapping one shows its result again; it never rolls twice. Press See the summary." },
    { name: "Search — before the first search", async open(u) { await room2(u, "search"); },
      truth: "Tap an Area on the plan to search it: the dice decide what you find there. Each Area is searched once. The General Area is the rest of the room." },
    { name: "Find — Expected", open: find([12]), truth: "Searching found what you would expect there: decide what that is. " + FIND_NEXT },
    { name: "Find — Enhanced Expected", open: find([45]), truth: "You found what you expected, but more of it, or better. " + FIND_NEXT },
    { name: "Find — Minimized Expected", open: find([58]), truth: "You found what you expected, but less of it, or worse. " + FIND_NEXT },
    { name: "Find — Fortunate", open: find([68]), truth: "Something good for you is here. If you have an obvious idea, use it; if not, press the button to roll words for an idea. " + FIND_NEXT },
    { name: "Find — Unfortunate", open: find([75]), truth: "Something goes wrong: a danger or a setback is here. If you have an obvious idea, use it; if not, roll words for an idea. " + FIND_NEXT },
    { name: "Find — Random", open: find([85]), truth: "Something unexpected: choose a word table and roll two words, then decide what they mean here. Then write it and press Save." },
    { name: "Find — Multi-Element", open: find([97, 30, 60]), truth: "Two things are here at once: the two results are shown. Decide what both mean. " + FIND_NEXT },
    { name: "Searched Area tapped again", async open(u) { await room1(u, "search"); const a = (await u.all("area"))[0]; await u.tap("plan-area", { where: { area: a.area } }); await u.wait(300); },
      truth: "This Area was already searched: the app shows what was found and does not roll again. Close it and tap an Area you have not searched, or finish the room." },
    { ...S("Ask before the answer"), truth: "Type a yes/no question about the room, set how likely a Yes is with the slider, then press Ask. The dice answer it." },
    { name: "Answer — Exceptional Yes", open: ask([5]), truth: "Yes, and more than you thought. Write what it means in \"What does it mean?\" if you like, then press Save." },
    { ...S("Ask after the answer"), truth: "The answer is Yes (rolled 34). Write what it means if you like, then press Save." },
    { name: "Answer — No", open: ask([72]), truth: "The answer is No. If you cannot see what that means here, press No idea — Discover Meaning for two idea words. Write what it means if you like, then press Save." },
    { name: "Answer — Exceptional No", open: ask([95]), truth: "No, and even less than you thought. Write what it means if you like, then press Save." },
    { name: "Answer — Random Event", open: ask([33, 12, 57]), truth: "The answer is Yes, and the double (33) also set off a Random Event: two words describe something new that happens. Decide what it is, write it, press Save." },
    { ...S("Room — done"), truth: "This room is finished (a scene ends): the stamp and the summary say what was found. Press Next room in this crawl to go on, or open the Journal from ⋯." },
    { ...S("Room — record"), truth: "The whole room on one page: everything written and rolled. Nothing to do here unless you want to read or change notes." },
    { name: "Room deleted by mistake", async open(u) { await room1(u); await u.tap("room-menu"); await u.tap("room-menu-row", { where: { label: "Delete this room" } }); await u.wait(200); await u.tap("dialog-primary"); await u.wait(300); },
      truth: "The room was deleted. If that was a mistake, press Undo in the black message at the bottom right away." },
    { ...S("Journal"), truth: "The story so far: each room a chapter, each roll a line with what you wrote. Tap a line to write it. This is the ending's record of the crawl." },
    { ...S("Print record"), truth: "A page for printing or saving the room. Press Print. Nothing here changes the game." },
    { ...S("Roll log"), truth: "Every roll made, newest first. Only for reading; nothing to do." },
    { ...S("Distribution"), truth: "How often each number came up, to show the dice are fair. Only for reading." },
    { ...S("Rules"), truth: "The rules, one heading at a time: tap a heading to read it. Nothing here changes the game." },
    { ...S("Tutorial"), truth: "Ten steps that walk you through a first room; each one links to where it is done. You can load example rooms to try." },
    { ...S("Settings"), truth: "Look and options: theme, text size, and switches. Nothing must be done here. Your data and undo are further down." },
  ],
};
