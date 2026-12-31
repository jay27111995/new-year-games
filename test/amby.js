// Tests for amby-house-championship/. Loads the real index.html and js/app.js in jsdom and clicks through it.
// Needs Node 14+ because the app uses ?? and ?. syntax.
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const {JSDOM} = require("jsdom");

const ROOT = path.join(__dirname, "..", "amby-house-championship");
const STATE_KEY = "faahc-state-v3";
const FRIENDS = ["Adi", "Harsh", "Gowtham", "Vimala", "Kishore", "Vasanth", "Vignesh", "Sneha"];

// Small board with known positions. Tile order in the grid is row by row:
// A1 B1 / A2 B2 / A3 B3. A3 is pinned as the only wager tile, B2 is a timed clue.
const GAME = {
  title: "Test",
  subtitle: "Test board",
  values: [200, 400, 600],
  wagerCount: 1,
  categories: [
    {name: "Alpha", clues: [
      {question: "A1?", answer: "a1"},
      {question: "A2?", answer: "a2"},
      {question: "A3?", answer: "a3", wager: true},
    ]},
    {name: "Beta", clues: [
      {question: "B1?", answer: "b1"},
      {question: "B2?", answer: "b2", timed: true},
      {question: "B3?", answer: "b3"},
    ]},
  ],
};
const TILE = {A1: 0, B1: 1, A2: 2, B2: 3, A3: 4, B3: 5};
const clone = (x) => JSON.parse(JSON.stringify(x));

// opts.game: board JSON (null = fail to load), opts.store: shared fake localStorage, opts.confirm: answer to confirm()
async function load(opts = {}) {
  const game = opts.game === undefined ? GAME : opts.game;
  const store = opts.store || {};
  const dom = await JSDOM.fromFile(path.join(ROOT, "index.html"), {
    runScripts: "dangerously",
    resources: "usable",
    pretendToBeVisual: true,
    beforeParse(window) {
      Object.defineProperty(window, "localStorage", {
        value: {
          getItem: (k) => (k in store ? store[k] : null),
          setItem: (k, v) => { store[k] = String(v); },
          removeItem: (k) => { delete store[k]; },
        },
      });
      window.confirm = () => (opts.confirm === undefined ? true : opts.confirm);
      window.fetch = async (url) => {
        const name = String(url).split("?")[0];
        if (name === "data/game.json" && game !== "real") {
          if (game === null) return {ok: false, status: 500};
          return {ok: true, status: 200, json: async () => clone(game)};
        }
        const file = path.join(ROOT, name);
        if (!fs.existsSync(file)) return {ok: false, status: 404};
        const text = fs.readFileSync(file, "utf8");
        return {ok: true, status: 200, json: async () => JSON.parse(text)};
      };
    },
  });
  const {window} = dom;
  const doc = window.document;
  const $ = (id) => doc.getElementById(id);
  const errors = [];
  window.addEventListener("error", (e) => errors.push(e.message));
  await new Promise((resolve) => window.addEventListener("load", resolve));
  for (let i = 0; i < 100 && $("view-boot") && !$("view-boot").hidden; i++) {
    await new Promise((resolve) => setTimeout(resolve, 20));
  }

  const app = {
    window, doc, $, store, errors,
    click: (el) => (typeof el === "string" ? $(el) : el).click(),
    key: (key) => doc.dispatchEvent(new window.KeyboardEvent("keydown", {key, bubbles: true})),
    visible: (id) => !$(id).hidden,
    view: () => ["view-boot", "view-setup", "view-board"].find((id) => !$(id).hidden),
    tiles: () => [...doc.querySelectorAll("#board-grid .tile")],
    tile: (name) => app.tiles()[TILE[name]],
    scores: () => [...doc.querySelectorAll("#scoreboard .team-score")].map((e) => e.textContent),
    teamNames: () => [...doc.querySelectorAll("#scoreboard .team-name")].map((e) => e.textContent),
    // scoreboard +100 / -100 buttons of team i
    bump: (i, delta) => {
      const btns = doc.querySelectorAll("#scoreboard .team-card")[i].querySelectorAll(".score-btns button");
      (delta > 0 ? btns[1] : btns[0]).click();
    },
    award: (i) => doc.querySelectorAll("#clue-scoring .award")[i],
    plus: (i) => app.award(i).querySelector(".btn-plus"),
    minus: (i) => app.award(i).querySelector(".btn-minus"),
    columns: () => [...doc.querySelectorAll("#draft-board .draft-col")],
    chip: (name) => [...doc.querySelectorAll("#draft-board .draft-chip")].find((c) => c.textContent === name),
    seat: (name, col) => { app.click(app.chip(name)); app.columns()[col].click(); },
    shuffle: () => app.click("btn-shuffle"),
    startGame: () => { app.shuffle(); app.click("btn-start"); },
    host: () => app.click("btn-host"),
    submitWager: () => $("faahcd-form").dispatchEvent(new window.Event("submit", {cancelable: true, bubbles: true})),
    saved: () => JSON.parse(store[STATE_KEY]),
    close: () => window.close(),
  };
  return app;
}

const tests = [];
const test = (name, fn) => tests.push({name, fn});
async function withApp(opts, fn) {
  const app = await load(opts);
  try {
    await fn(app);
    assert.deepStrictEqual(app.errors, [], "page threw script errors");
  } finally {
    app.close();
  }
}

// ---------- real data files ----------
test("data/game.json is valid and all its images exist", () => {
  const game = JSON.parse(fs.readFileSync(path.join(ROOT, "data/game.json"), "utf8"));
  assert(game.categories.length > 0);
  for (const cat of game.categories) {
    assert.strictEqual(cat.clues.length, game.values.length, `${cat.name}: clue count must match values`);
    for (const clue of cat.clues) {
      const images = [clue.image, ...(clue.images || [])].filter(Boolean);
      assert(String(clue.question || "").trim() || images.length, `${cat.name}: clue needs question or image`);
      for (const img of images) assert(fs.existsSync(path.join(ROOT, img)), `missing image ${img}`);
    }
  }
});

test("the final board has 6 categories x 5 questions worth 18,000 points with no per-clue overrides", () => {
  const game = JSON.parse(fs.readFileSync(path.join(ROOT, "data/game.json"), "utf8"));
  assert.deepStrictEqual(game.values, [200, 400, 600, 800, 1000]);
  assert.strictEqual(game.categories.length, 6);
  assert.deepStrictEqual(game.categories.map((c) => c.name), [
    "🇮🇳 The Great Indian Rewind", "Which one is AI?", "🇸🇪 Fika & Facts", "🏆 The Sporting Scoop",
    "🎬 Popcorn & Plot Twists", "🧩 What’s the Connection?",
  ]);
  let total = 0;
  for (const cat of game.categories) {
    assert.strictEqual(cat.clues.length, 5, cat.name);
    cat.clues.forEach((clue, i) => {
      assert(!("value" in clue), `${cat.name} #${i + 1} overrides its value`);
      assert(clue.answer && clue.answer.trim(), `${cat.name} #${i + 1} has no answer`);
      total += game.values[i];
    });
  }
  assert.strictEqual(total, 18000);
});

test("data/people.json lists exactly our 8 friends and 2 teams", () => {
  const p = JSON.parse(fs.readFileSync(path.join(ROOT, "data/people.json"), "utf8"));
  assert.deepStrictEqual(p.people.map((x) => x.name), FRIENDS);
  assert.strictEqual(new Set(p.people.map((x) => x.id)).size, 8, "ids must be unique");
  assert.deepStrictEqual(p.teams.map((t) => t.name), ["Red", "Yellow"]);
  assert(p.people.every((x) => !("mission" in x)));
});

test("the real board renders every tile and places 3 wager tiles worth 600+", () =>
  withApp({game: "real"}, (app) => {
    app.startGame();
    const game = JSON.parse(fs.readFileSync(path.join(ROOT, "data/game.json"), "utf8"));
    const cells = game.categories.length * game.values.length;
    assert.strictEqual(app.tiles().length, cells);
    assert.strictEqual(app.doc.querySelectorAll("#board-grid .category").length, game.categories.length);
    app.host();
    const wagers = [...app.doc.querySelectorAll("#host-wagers li")].map((li) => li.textContent);
    assert.strictEqual(wagers.length, 3);
    for (const w of wagers) assert(Number(w.split("·")[1]) >= 600, `${w} is below 600`);
  }));

// ---------- setup ----------
test("setup starts with 8 unassigned guests, 2 empty teams and a disabled start button", () =>
  withApp({}, (app) => {
    assert.strictEqual(app.view(), "view-setup");
    assert(app.$("draft-status").textContent.startsWith("8 unassigned"));
    assert.strictEqual(app.columns().length, 3, "pool + two teams");
    assert.strictEqual(app.$("btn-start").disabled, true);
    assert.strictEqual(app.visible("btn-resume"), false);
  }));

test("clicking a guest then a team seats them; start needs both teams to have someone", () =>
  withApp({}, (app) => {
    app.seat("Adi", 1);
    assert(app.columns()[1].textContent.includes("Adi"));
    assert.strictEqual(app.$("btn-start").disabled, true, "only one team has a guest");
    app.seat("Harsh", 2);
    assert.strictEqual(app.$("btn-start").disabled, false);
    assert(app.$("draft-status").textContent.startsWith("6 unassigned"));
  }));

test("double-clicking a seated guest sends them back to unassigned", () =>
  withApp({}, (app) => {
    app.seat("Adi", 1);
    app.chip("Adi").dispatchEvent(new app.window.MouseEvent("dblclick", {bubbles: true}));
    assert(app.columns()[0].textContent.includes("Adi"));
    assert(app.$("draft-status").textContent.startsWith("8 unassigned"));
  }));

test("a guest can be moved from one team to the other", () =>
  withApp({}, (app) => {
    app.seat("Adi", 1);
    app.seat("Adi", 2);
    assert(!app.columns()[1].textContent.includes("Adi"));
    assert(app.columns()[2].textContent.includes("Adi"));
  }));

test("shuffle seats all 8 friends, 4 per team, each exactly once", () =>
  withApp({}, (app) => {
    app.shuffle();
    const teams = [app.columns()[1], app.columns()[2]].map((c) => [...c.querySelectorAll(".draft-chip")].map((x) => x.textContent));
    assert.deepStrictEqual(teams.map((t) => t.length), [4, 4]);
    assert.deepStrictEqual([...teams[0], ...teams[1]].sort(), [...FRIENDS].sort());
    assert(app.$("draft-status").textContent.startsWith("All 8 guests seated"));
    assert.strictEqual(app.$("btn-start").disabled, false);
  }));

test("renaming a team in setup shows on the board and survives a reload", async () => {
  const store = {};
  await withApp({store}, (app) => {
    app.shuffle();
    const input = app.columns()[1].querySelector("input");
    input.value = "Reds";
    input.dispatchEvent(new app.window.Event("change"));
    app.click("btn-start");
    assert.deepStrictEqual(app.teamNames(), ["Reds", "Yellow"]);
  });
  await withApp({store}, (app) => assert.strictEqual(app.columns()[1].querySelector("input").value, "Reds"));
});

test("a broken board file shows an error instead of crashing", async () => {
  await withApp({game: null}, (app) => {
    assert.strictEqual(app.view(), "view-setup");
    assert(app.$("setup-error").textContent.includes("500"));
  });
  const bad = clone(GAME);
  bad.categories[0].clues.pop();
  await withApp({game: bad}, (app) => assert(app.$("setup-error").textContent.includes("needs 3 clues")));
});

// ---------- board and clues ----------
test("starting shows the board with category headers, tiles and 0 scores", () =>
  withApp({}, (app) => {
    app.startGame();
    assert.strictEqual(app.view(), "view-board");
    assert.deepStrictEqual([...app.doc.querySelectorAll("#board-grid .category")].map((e) => e.textContent), ["Alpha", "Beta"]);
    assert.deepStrictEqual(app.tiles().map((t) => t.textContent), ["200", "200", "400", "400", "600", "600"]);
    assert.deepStrictEqual(app.scores(), ["0", "0"]);
  }));

test("opening a clue shows it, marks the tile used and saves that", () =>
  withApp({}, (app) => {
    app.startGame();
    app.click(app.tile("A1"));
    assert(app.visible("overlay-clue"));
    assert.strictEqual(app.$("clue-category").textContent, "Alpha");
    assert.strictEqual(app.$("clue-value").textContent, "200");
    assert.strictEqual(app.$("clue-question").textContent, "A1?");
    assert(app.tile("A1").classList.contains("is-used"));
    assert.strictEqual(app.saved().used["0-0"], true);
  }));

test("show answer toggles, via button and Space", () =>
  withApp({}, (app) => {
    app.startGame();
    app.click(app.tile("A1"));
    assert.strictEqual(app.visible("clue-answer"), false);
    app.click("btn-reveal");
    assert.strictEqual(app.visible("clue-answer"), true);
    assert.strictEqual(app.$("clue-answer").textContent, "a1");
    assert.strictEqual(app.$("btn-reveal").textContent, "Hide answer");
    app.key(" ");
    assert.strictEqual(app.visible("clue-answer"), false);
    app.key(" ");
    assert.strictEqual(app.visible("clue-answer"), true);
  }));

test("a correct answer adds the tile value to that team only and closes the clue", () =>
  withApp({}, (app) => {
    app.startGame();
    app.click(app.tile("A2"));
    app.click(app.plus(1));
    assert.deepStrictEqual(app.scores(), ["0", "400"]);
    assert.strictEqual(app.visible("overlay-clue"), false);
  }));

test("a wrong answer subtracts the value and the clue stays open for the other team", () =>
  withApp({}, (app) => {
    app.startGame();
    app.click(app.tile("A2"));
    app.click(app.minus(0));
    assert.deepStrictEqual(app.scores(), ["−400", "0"]);
    assert.strictEqual(app.visible("overlay-clue"), true);
    app.click(app.plus(1));
    assert.deepStrictEqual(app.scores(), ["−400", "400"]);
    assert.strictEqual(app.visible("overlay-clue"), false);
  }));

test("Escape and Back to board close a clue without scoring; the tile stays used", () =>
  withApp({}, (app) => {
    app.startGame();
    app.click(app.tile("B1"));
    app.key("Escape");
    assert.strictEqual(app.visible("overlay-clue"), false);
    app.click(app.tile("A1"));
    app.click("btn-close-clue");
    assert.strictEqual(app.visible("overlay-clue"), false);
    assert.deepStrictEqual(app.scores(), ["0", "0"]);
    assert(app.tile("B1").classList.contains("is-used") && app.tile("A1").classList.contains("is-used"));
  }));

test("Mark unused puts the tile back", () =>
  withApp({}, (app) => {
    app.startGame();
    app.click(app.tile("A1"));
    app.click("btn-restore-tile");
    assert.strictEqual(app.visible("overlay-clue"), false);
    assert(!app.tile("A1").classList.contains("is-used"));
    assert.strictEqual(app.saved().used["0-0"], undefined);
  }));

test("the +100 and -100 buttons adjust a team's score", () =>
  withApp({}, (app) => {
    app.startGame();
    app.bump(0, 1); app.bump(0, 1); app.bump(1, -1);
    assert.deepStrictEqual(app.scores(), ["200", "−100"]);
  }));

test("timed clues stay hidden until Reveal challenge", () =>
  withApp({}, (app) => {
    app.startGame();
    app.click(app.tile("B2"));
    assert.strictEqual(app.visible("btn-clue-go"), true);
    assert.strictEqual(app.visible("clue-question"), false);
    assert.strictEqual(app.visible("btn-reveal"), false);
    assert.strictEqual(app.visible("clue-scoring"), false);
    app.click("btn-clue-go");
    assert.strictEqual(app.visible("clue-question"), true);
    assert.strictEqual(app.visible("clue-scoring"), true);
    assert.strictEqual(app.$("clue-question").textContent, "B2?");
  }));

test("Space also reveals a timed challenge", () =>
  withApp({}, (app) => {
    app.startGame();
    app.click(app.tile("B2"));
    app.key(" ");
    assert.strictEqual(app.visible("clue-question"), true);
  }));

test("Which one is AI? shows a picture with Left/Right labels and reveals the answer", () =>
  withApp({game: "real"}, (app) => {
    app.startGame();
    app.click(app.tiles()[1]); // category 2, 200 points
    assert.strictEqual(app.$("clue-category").textContent, "Which one is AI?");
    assert.strictEqual(app.$("clue-question").textContent, "Which one is AI?");
    const img = app.$("clue-media").querySelector("img");
    assert(img && img.getAttribute("src") === "Pictures/AI1.png", "clue image should be AI1.png");
    assert.deepStrictEqual([...app.$("clue-media").querySelectorAll(".clue-media-labels p")].map((p) => p.textContent), ["Left", "Right"]);
    app.click("btn-reveal");
    assert.strictEqual(app.$("clue-answer").textContent, "Left");
  }));

test("multi-line clues (What's the Connection?) keep their line breaks", () =>
  withApp({game: "real"}, (app) => {
    app.startGame();
    app.click(app.tiles()[5]); // last category, 200 points
    assert.strictEqual(app.$("clue-category").textContent, "🧩 What’s the Connection?");
    assert.deepStrictEqual(app.$("clue-question").textContent.split("\n"), ["•  Pikachu", "•  Gotta Catch ’Em All", "•  30th anniversary"]);
    app.click("btn-reveal");
    assert(app.$("clue-answer").textContent.startsWith("Pokémon"));
  }));

test("very long questions get the smaller is-long style; short ones do not", () => {
  const game = clone(GAME);
  game.categories[0].clues[0].question = "x".repeat(200);
  return withApp({game}, (app) => {
    app.startGame();
    app.click(app.tile("A1"));
    assert(app.$("clue-question").classList.contains("is-long"));
    app.click("btn-close-clue");
    app.click(app.tile("B1"));
    assert(!app.$("clue-question").classList.contains("is-long"));
  });
});

// ---------- wager (FAAHC'd) tiles ----------
async function openWager(app, team) {
  app.click(app.tile("A3"));
  assert(app.visible("overlay-faahcd"), "wager tile should open the wager screen");
  app.click("btn-faahcd-go");
  [...app.doc.querySelectorAll("#faahcd-teams .faahcd-team")][team].click();
}

test("the pinned tile is the wager tile and the host panel lists it", () =>
  withApp({}, (app) => {
    app.startGame();
    app.host();
    assert.deepStrictEqual([...app.doc.querySelectorAll("#host-wagers li")].map((l) => l.textContent), ["Alpha · 600"]);
  }));

test("wagers are capped at the team's score; a team with 0 points can wager 0", () =>
  withApp({}, async (app) => {
    app.startGame();
    await openWager(app, 0);
    assert.strictEqual(app.$("faahcd-amount").max, "0");
    assert.strictEqual(app.$("faahcd-amount").value, "0");
  }));

test("Face value and All in presets respect the cap", () =>
  withApp({}, async (app) => {
    app.startGame();
    for (let i = 0; i < 4; i++) app.bump(0, 1); // Red has 400
    await openWager(app, 0);
    assert.strictEqual(app.$("faahcd-amount").value, "400"); // min(face 600, cap 400)
    app.$("faahcd-amount").value = "50";
    app.click("btn-wager-face");
    assert.strictEqual(app.$("faahcd-amount").value, "400");
    app.click("btn-wager-all");
    assert.strictEqual(app.$("faahcd-amount").value, "400");
  }));

test("a winning wager pays wager + tile value to the wagering team and closes the clue", () =>
  withApp({}, async (app) => {
    app.startGame();
    for (let i = 0; i < 4; i++) app.bump(0, 1);
    await openWager(app, 0);
    app.$("faahcd-amount").value = "150";
    app.submitWager();
    assert(app.visible("overlay-clue"));
    assert.strictEqual(app.$("clue-value").textContent, "150 + 600");
    assert(app.visible("clue-faahcd-badge"));
    assert.strictEqual(app.doc.querySelectorAll("#clue-scoring .award").length, 1, "only the wagering team is scored");
    assert.strictEqual(app.plus(0).textContent, "+750");
    assert.strictEqual(app.minus(0).textContent, "−150");
    app.click(app.plus(0));
    assert.deepStrictEqual(app.scores(), ["1150", "0"]);
    assert.strictEqual(app.visible("overlay-clue"), false);
  }));

test("a losing wager costs only the wager and closes the clue", () =>
  withApp({}, async (app) => {
    app.startGame();
    for (let i = 0; i < 4; i++) app.bump(1, 1);
    await openWager(app, 1);
    app.$("faahcd-amount").value = "150";
    app.submitWager();
    app.click(app.minus(0));
    assert.deepStrictEqual(app.scores(), ["0", "250"]);
    assert.strictEqual(app.visible("overlay-clue"), false);
  }));

test("a wager typed above the cap is clamped when locked", () =>
  withApp({}, async (app) => {
    app.startGame();
    for (let i = 0; i < 4; i++) app.bump(0, 1);
    await openWager(app, 0);
    app.$("faahcd-amount").value = "9999";
    app.submitWager();
    assert.strictEqual(app.$("clue-value").textContent, "400 + 600");
  }));

test("cancelling the wager screen leaves the tile unused and scores unchanged", () =>
  withApp({}, (app) => {
    app.startGame();
    app.click(app.tile("A3"));
    app.click("btn-faahcd-cancel");
    assert.strictEqual(app.visible("overlay-faahcd"), false);
    assert(!app.tile("A3").classList.contains("is-used"));
    assert.deepStrictEqual(app.scores(), ["0", "0"]);
  }));

test("once played, the wager tile opens as a normal clue", () =>
  withApp({}, (app) => {
    app.startGame();
    app.click(app.tile("A3"));
    app.click("btn-faahcd-go");
    app.doc.querySelectorAll("#faahcd-teams .faahcd-team")[0].click();
    app.submitWager();
    app.click("btn-close-clue");
    app.click(app.tile("A3"));
    assert.strictEqual(app.visible("overlay-faahcd"), false);
    assert.strictEqual(app.visible("overlay-clue"), true);
    assert.strictEqual(app.visible("clue-faahcd-badge"), false);
  }));

// ---------- host controls ----------
test("H opens the host panel and Escape closes it", () =>
  withApp({}, (app) => {
    app.startGame();
    app.key("h");
    assert(app.visible("overlay-host"));
    app.key("Escape");
    assert.strictEqual(app.visible("overlay-host"), false);
  }));

test("Reset scores zeroes every team but keeps used tiles", () =>
  withApp({}, (app) => {
    app.startGame();
    app.click(app.tile("A1"));
    app.click(app.plus(0));
    app.host();
    app.click("btn-reset-scores");
    assert.deepStrictEqual(app.scores(), ["0", "0"]);
    assert(app.tile("A1").classList.contains("is-used"));
  }));

test("Reset used tiles reopens every tile but keeps scores", () =>
  withApp({}, (app) => {
    app.startGame();
    app.click(app.tile("A1"));
    app.click(app.plus(0));
    app.host();
    app.click("btn-reset-tiles");
    assert(app.tiles().every((t) => !t.classList.contains("is-used")));
    assert.deepStrictEqual(app.scores(), ["200", "0"]);
  }));

test("renaming a team in the host panel updates the scoreboard", () =>
  withApp({}, (app) => {
    app.startGame();
    app.host();
    const input = app.doc.querySelector("#host-teams input");
    input.value = "Reds";
    input.dispatchEvent(new app.window.Event("change"));
    assert.deepStrictEqual(app.teamNames(), ["Reds", "Yellow"]);
  }));

test("New championship clears teams, scores and tiles when confirmed", () =>
  withApp({}, (app) => {
    app.startGame();
    app.bump(0, 1);
    app.host();
    app.click("btn-new-game");
    assert.strictEqual(app.view(), "view-setup");
    assert(app.$("draft-status").textContent.startsWith("8 unassigned"));
    assert.strictEqual(app.$("btn-start").disabled, true);
  }));

test("New championship does nothing when the host cancels the prompt", () =>
  withApp({confirm: false}, (app) => {
    app.startGame();
    app.bump(0, 1);
    app.host();
    app.click("btn-new-game");
    assert.strictEqual(app.view(), "view-board");
    assert.deepStrictEqual(app.scores(), ["100", "0"]);
  }));

// ---------- saving and resuming ----------
test("a reload offers Resume, which restores scores, used tiles and teams", async () => {
  const store = {};
  await withApp({store}, (app) => {
    app.startGame();
    app.click(app.tile("A1"));
    app.click(app.plus(0));
  });
  await withApp({store}, (app) => {
    assert.strictEqual(app.view(), "view-setup");
    assert.strictEqual(app.visible("btn-resume"), true);
    assert.strictEqual(app.$("btn-start").textContent, "New board (keep teams)");
    assert(app.$("draft-status").textContent.startsWith("All 8 guests seated"));
    app.click("btn-resume");
    assert.deepStrictEqual(app.scores(), ["200", "0"]);
    assert(app.tile("A1").classList.contains("is-used"));
  });
});

test("New board (keep teams) clears scores and tiles but keeps the seating", async () => {
  const store = {};
  let seating;
  await withApp({store}, (app) => {
    app.startGame();
    app.click(app.tile("A1"));
    app.click(app.plus(0));
    seating = app.saved().teams.map((t) => t.contestants.map((c) => c.id));
  });
  await withApp({store}, (app) => {
    app.click("btn-start");
    assert.strictEqual(app.view(), "view-board");
    assert.deepStrictEqual(app.scores(), ["0", "0"]);
    assert(app.tiles().every((t) => !t.classList.contains("is-used")));
    assert.deepStrictEqual(app.saved().teams.map((t) => t.contestants.map((c) => c.id)), seating);
  });
});

test("Clear saved game wipes seating and progress", async () => {
  const store = {};
  await withApp({store}, (app) => {
    app.startGame();
    app.bump(0, 1);
  });
  await withApp({store}, (app) => {
    app.click("btn-clear-save");
    assert(app.$("draft-status").textContent.startsWith("8 unassigned"));
    assert.strictEqual(app.visible("btn-resume"), false);
  });
});

test("an old 3-team save loads into the 2-team layout without errors", async () => {
  const store = {};
  store[STATE_KEY] = JSON.stringify({
    v: 2,
    teams: [
      {id: "red", name: "Red", score: 300, contestants: [{id: "adi", judged: true}]},
      {id: "yellow", name: "Yellow", score: 100, contestants: [{id: "harsh"}]},
      {id: "orange", name: "Orange", score: 900, contestants: [{id: "sneha"}]},
    ],
    used: {"0-0": true},
    wagerKeys: [],
  });
  await withApp({store}, (app) => {
    assert.strictEqual(app.columns().length, 3);
    assert(app.$("draft-status").textContent.startsWith("6 unassigned"), "Orange's guest goes back to unassigned");
    app.click("btn-resume");
    assert.deepStrictEqual(app.teamNames(), ["Red", "Yellow"]);
    assert.deepStrictEqual(app.scores(), ["300", "100"]);
  });
});

// ---------- end game ----------
test("End game ranks teams by score with members; a tie shares rank 1", () =>
  withApp({}, (app) => {
    app.startGame();
    app.bump(1, 1);
    app.click("btn-end-game");
    assert(app.visible("overlay-end"));
    let rows = [...app.$("end-body").children].map((r) => r.textContent);
    assert(rows[0].startsWith("1. Yellow · 100"), rows[0]);
    assert(rows[1].startsWith("2. Red · 0"), rows[1]);
    app.bump(0, 1);
    rows = [...app.$("end-body").children].map((r) => r.textContent);
    assert(rows.every((r) => r.startsWith("1. ")), "tied teams both rank 1");
    const members = rows.join(" ");
    for (const n of FRIENDS) assert(members.includes(n), `${n} missing`);
  }));

test("End game works from the host panel and Escape closes it", () =>
  withApp({}, (app) => {
    app.startGame();
    app.host();
    app.click("btn-host-end");
    assert(app.visible("overlay-end"));
    assert.strictEqual(app.visible("overlay-host"), false);
    app.key("Escape");
    assert.strictEqual(app.visible("overlay-end"), false);
  }));

test("Crown winner names the leading team, their roster and score", () =>
  withApp({}, (app) => {
    app.startGame();
    app.bump(0, 1); app.bump(0, 1); app.bump(1, 1);
    app.click("btn-end-game");
    app.click("btn-crown");
    assert(app.visible("overlay-winner"));
    assert.strictEqual(app.visible("overlay-end"), false);
    assert.strictEqual(app.$("winner-team").textContent, "Red");
    assert.strictEqual(app.$("winner-score").textContent, "200 points");
    const roster = app.$("winner-roster").textContent.split(" · ");
    assert.strictEqual(roster.length, 4);
    assert(roster.every((n) => FRIENDS.includes(n)));
    app.click("btn-winner-close");
    assert.strictEqual(app.visible("overlay-winner"), false);
  }));

test("Crown winner announces a tie", () =>
  withApp({}, (app) => {
    app.startGame();
    app.bump(0, 1); app.bump(1, 1);
    app.click("btn-end-game");
    app.click("btn-crown");
    assert.strictEqual(app.$("winner-team").textContent, "Red & Yellow");
    assert.strictEqual(app.$("winner-score").textContent, "Tie at 100");
  }));

test("Crown winner handles negative scores", () =>
  withApp({}, (app) => {
    app.startGame();
    app.bump(0, -1); app.bump(1, -1); app.bump(1, -1);
    app.click("btn-end-game");
    app.click("btn-crown");
    assert.strictEqual(app.$("winner-team").textContent, "Red");
    assert.strictEqual(app.$("winner-score").textContent, "−100 points");
  }));

test("the page is branded Ash Jay Quiz Championship with no leftover old name", () =>
  withApp({game: "real"}, (app) => {
    assert.strictEqual(app.doc.title, "Ash Jay Quiz Championship — New Year Games");
    assert.strictEqual(app.doc.querySelector(".display-title").textContent, "Ash Jay Quiz Championship");
    app.startGame();
    assert.strictEqual(app.doc.querySelector(".board-title").textContent, "Ash Jay Quiz Championship");
    const everything = app.doc.body.textContent + app.doc.title;
    assert(!/faahc|f\.a\.a\.h\.c|amby/i.test(everything), "old name still visible");
  }));

test("the real game.json carries the new title", () => {
  const game = JSON.parse(fs.readFileSync(path.join(ROOT, "data/game.json"), "utf8"));
  assert.strictEqual(game.title, "Ash Jay Quiz Championship");
});

test("the end screen has no mission wording anywhere on the page", () =>
  withApp({}, (app) => {
    app.startGame();
    assert.strictEqual(app.doc.querySelectorAll("[id*=mission]").length, 0);
    assert(!/mission/i.test(app.doc.body.textContent));
  }));

(async () => {
  let failed = 0;
  for (const {name, fn} of tests) {
    try {
      await fn();
      console.log(`  ok   ${name}`);
    } catch (e) {
      failed++;
      console.log(`  FAIL ${name}\n       ${String(e.stack || e.message).split("\n").slice(0, 4).join("\n       ")}`);
    }
  }
  console.log(`\n${tests.length - failed}/${tests.length} passed`);
  process.exit(failed ? 1 : 0);
})();
