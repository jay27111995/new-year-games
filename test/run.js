// End-to-end tests: load the real index.html (with its scripts) in jsdom and click through it.
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const {JSDOM, ResourceLoader} = require("jsdom");

const ROOT = path.join(__dirname, "..");
const SCREENS = ["start-screen", "setup-screen", "topics-screen", "quiz-screen", "result-screen"];

// Optionally replace questions.js with custom content.
class Loader extends ResourceLoader {
  constructor(questionsSource) {
    super();
    this.questionsSource = questionsSource;
  }
  fetch(url, options) {
    if (this.questionsSource && url.endsWith("/questions.js")) return Promise.resolve(Buffer.from(this.questionsSource));
    return super.fetch(url, options);
  }
}

async function load(questionsSource) {
  const dom = await JSDOM.fromFile(path.join(ROOT, "index.html"), {
    runScripts: "dangerously",
    resources: new Loader(questionsSource),
  });
  await new Promise((resolve) => dom.window.addEventListener("load", resolve));
  const doc = dom.window.document;
  const $ = (id) => doc.getElementById(id);
  const app = {
    doc,
    $,
    click: (el) => (typeof el === "string" ? $(el) : el).click(),
    text: (id) => $(id).textContent,
    visible: () => SCREENS.filter((id) => !$(id).hidden),
    teamButtons: () => [...$("award-buttons").children],
    scoreboard: (id = "scoreboard") => [...$(id).children].map((e) => e.textContent),
    // start -> setup(n teams, optional names) -> topics
    begin(n = 2, names = []) {
      app.click("start-btn");
      for (let i = 2; i < n; i++) app.click("team-plus");
      [...$("team-names").children].forEach((input, i) => {
        if (names[i] !== undefined) {
          input.value = names[i];
          input.dispatchEvent(new dom.window.Event("input"));
        }
      });
      app.click("begin-btn");
    },
    topicButtons: () => [...$("topic-list").children],
    // answer every question in the open topic; winners(qIndex) -> array of team indexes
    playTopic(winners = () => []) {
      let q = 0;
      while (!$("quiz-screen").hidden) {
        app.click("reveal-btn");
        const buttons = app.teamButtons();
        winners(q).forEach((t) => app.click(buttons[t]));
        app.click("next-btn");
        q++;
      }
      return q;
    },
  };
  return app;
}

const tests = [];
const test = (name, fn) => tests.push({name, fn});

const TWO_TOPICS = `const TOPICS = [
  {id: "a", title: "Alpha", questions: [
    {question: "A1", options: ["x", "y"], answer: 1, points: 3},
    {question: "A2", options: ["x", "y"], answer: 0}
  ]},
  {id: "b", title: "Beta", questions: [
    {question: "B1", options: ["x", "y"], answer: 0}
  ]}
];`;

// ---- question data ----
test("question data is well formed", () => {
  const sandbox = new Function(fs.readFileSync(path.join(ROOT, "questions.js"), "utf8") + "; return TOPICS;");
  const topics = sandbox();
  assert(topics.length >= 1);
  const ids = new Set();
  for (const t of topics) {
    assert(t.id && t.title, "topic needs id and title");
    assert(!ids.has(t.id), `duplicate topic id ${t.id}`);
    ids.add(t.id);
    assert(t.questions.length > 0, `${t.id} has no questions`);
    for (const q of t.questions) {
      assert(q.question, `${t.id}: empty question`);
      assert(q.options.length >= 2, `${t.id}: "${q.question}" needs 2+ options`);
      assert.strictEqual(new Set(q.options).size, q.options.length, `${t.id}: "${q.question}" has duplicate options`);
      assert(Number.isInteger(q.answer) && q.answer >= 0 && q.answer < q.options.length,
             `${t.id}: "${q.question}" answer index out of range`);
    }
  }
});

// ---- screens and setup ----
test("starts on the start screen", async () => {
  const app = await load();
  assert.deepStrictEqual(app.visible(), ["start-screen"]);
});

test("setup defaults to 2 teams and is limited to 1..10", async () => {
  const app = await load();
  app.click("start-btn");
  assert.deepStrictEqual(app.visible(), ["setup-screen"]);
  assert.strictEqual(app.text("team-count"), "2");
  assert.strictEqual(app.$("team-names").children.length, 2);
  for (let i = 0; i < 20; i++) app.click("team-plus");
  assert.strictEqual(app.text("team-count"), "10");
  assert.strictEqual(app.$("team-names").children.length, 10);
  for (let i = 0; i < 20; i++) app.click("team-minus");
  assert.strictEqual(app.text("team-count"), "1");
  assert.strictEqual(app.$("team-names").children.length, 1);
});

test("typed names are kept when changing the team count", async () => {
  const app = await load();
  app.click("start-btn");
  const input = app.$("team-names").children[0];
  input.value = "Reds";
  input.dispatchEvent(new app.doc.defaultView.Event("input"));
  app.click("team-plus");
  assert.strictEqual(app.$("team-names").children[0].value, "Reds");
});

test("blank names default to Team N, custom names are used", async () => {
  const app = await load();
  app.begin(3, ["Reds", "  ", undefined]);
  assert.deepStrictEqual(app.visible(), ["topics-screen"]);
  assert.deepStrictEqual(app.scoreboard("topics-scoreboard"), ["Reds: 0", "Team 2: 0", "Team 3: 0"]);
});

// ---- topics ----
test("topic menu lists all three topics", async () => {
  const app = await load();
  app.begin();
  const labels = app.topicButtons().map((b) => b.textContent);
  assert.strictEqual(labels.length, 3);
  assert(labels[0].includes("Stockholm"));
  assert(labels[1].includes("Tamil & Hindi"));
  assert(labels[2].includes("World events"));
});

const SHUFFLED = `const TOPICS = [{id: "s", title: "Shuf", shuffle: true, questions: [
  {question: "Q1", options: ["x", "y"], answer: 0},
  {question: "Q2", options: ["x", "y"], answer: 0},
  {question: "Q3", options: ["x", "y"], answer: 0},
  {question: "Q4", options: ["x", "y"], answer: 0}
]}];`;

// Collect the order in which a topic's questions are asked.
function askedOrder(app) {
  app.click(app.topicButtons()[0]);
  const asked = [];
  while (!app.$("quiz-screen").hidden) {
    asked.push(app.text("question"));
    app.click("reveal-btn");
    app.click("next-btn");
  }
  return asked;
}

test("shuffle topics ask every question exactly once, in a different order than the source", async () => {
  const app = await load(SHUFFLED);
  app.doc.defaultView.Math.random = () => 0; // deterministic: Fisher-Yates rotates the list
  app.begin();
  const asked = askedOrder(app);
  assert.deepStrictEqual(asked.slice().sort(), ["Q1", "Q2", "Q3", "Q4"]);
  assert.notDeepStrictEqual(asked, ["Q1", "Q2", "Q3", "Q4"]);
});

test("shuffle topics with real randomness still ask every question once", async () => {
  for (let run = 0; run < 5; run++) {
    const app = await load(SHUFFLED);
    app.begin();
    assert.deepStrictEqual(askedOrder(app).sort(), ["Q1", "Q2", "Q3", "Q4"]);
  }
});

test("topics without shuffle keep their written order", async () => {
  const app = await load(TWO_TOPICS);
  app.begin();
  assert.deepStrictEqual(askedOrder(app), ["A1", "A2"]);
});

// ---- quiz ----
test("reveal highlights exactly the correct option and shows award buttons", async () => {
  const app = await load(TWO_TOPICS);
  app.begin(2, ["Reds", "Blues"]);
  app.click(app.topicButtons()[0]);
  assert.deepStrictEqual(app.visible(), ["quiz-screen"]);
  assert.strictEqual(app.text("question"), "A1");
  assert.strictEqual(app.text("progress"), "Question 1 / 2");
  assert.strictEqual(app.text("points"), "3 pts");
  assert.strictEqual(app.$("award").hidden, true);
  assert.strictEqual(app.$("next-btn").hidden, true);
  app.click("reveal-btn");
  const correct = [...app.$("options").children].map((o) => o.classList.contains("correct"));
  assert.deepStrictEqual(correct, [false, true]);
  assert.strictEqual(app.$("award").hidden, false);
  assert.deepStrictEqual(app.teamButtons().map((b) => b.textContent), ["Reds", "Blues"]);
  assert.strictEqual(app.text("next-btn"), "Next");
});

test("awarding adds the question's points; clicking again undoes it", async () => {
  const app = await load(TWO_TOPICS);
  app.begin(2, ["Reds", "Blues"]);
  app.click(app.topicButtons()[0]);
  app.click("reveal-btn");
  const [reds, blues] = app.teamButtons();
  app.click(reds);
  assert.deepStrictEqual(app.scoreboard(), ["Reds: 3", "Blues: 0"]);
  assert(reds.classList.contains("on"));
  app.click(reds);
  assert.deepStrictEqual(app.scoreboard(), ["Reds: 0", "Blues: 0"]);
  assert(!reds.classList.contains("on"));
  app.click(reds);
  app.click(blues);
  assert.deepStrictEqual(app.scoreboard(), ["Reds: 3", "Blues: 3"]);
});

test("last question button says 'Finish topic' and returns to the topic menu", async () => {
  const app = await load(TWO_TOPICS);
  app.begin();
  app.click(app.topicButtons()[0]);
  app.click("reveal-btn");
  app.click("next-btn");
  app.click("reveal-btn");
  assert.strictEqual(app.text("next-btn"), "Finish topic");
  app.click("next-btn");
  assert.deepStrictEqual(app.visible(), ["topics-screen"]);
});

test("a finished topic is ticked and disabled, others stay available", async () => {
  const app = await load(TWO_TOPICS);
  app.begin();
  app.click(app.topicButtons()[0]);
  app.playTopic();
  const [a, b] = app.topicButtons();
  assert(a.textContent.startsWith("✓"));
  assert.strictEqual(a.disabled, true);
  assert.strictEqual(b.disabled, false);
});

test("a fresh award state is used for each question", async () => {
  const app = await load(TWO_TOPICS);
  app.begin(1);
  app.click(app.topicButtons()[0]);
  app.click("reveal-btn");
  app.click(app.teamButtons()[0]);
  app.click("next-btn");
  app.click("reveal-btn");
  assert(!app.teamButtons()[0].classList.contains("on"));
  assert.strictEqual(app.$("award").hidden, false);
});

// ---- results ----
test("scores accumulate across topics and results show ranking and breakdown", async () => {
  const app = await load(TWO_TOPICS);
  app.begin(2, ["Reds", "Blues"]);
  app.click(app.topicButtons()[0]);
  app.playTopic((q) => (q === 0 ? [0] : [1])); // Reds 3, Blues 1
  assert.deepStrictEqual(app.scoreboard("topics-scoreboard"), ["Reds: 3", "Blues: 1"]);
  app.click(app.topicButtons()[1]);
  app.playTopic(() => [1]); // Blues +1
  app.click("finish-btn");
  assert.deepStrictEqual(app.visible(), ["result-screen"]);
  assert.strictEqual(app.text("winner"), "Reds wins!");
  const rows = [...app.$("ranking").children].map((li) => li.textContent);
  assert.deepStrictEqual(rows, ["Reds: 3 (Alpha 3, Beta 0)", "Blues: 2 (Alpha 1, Beta 1)"]);
});

test("ties share a rank and are announced", async () => {
  const app = await load(TWO_TOPICS);
  app.begin(3, ["A", "B", "C"]);
  app.click(app.topicButtons()[0]);
  app.playTopic((q) => (q === 0 ? [] : [0, 1])); // A 1, B 1, C 0
  app.click("finish-btn");
  assert.strictEqual(app.text("winner"), "Tie: A, B");
  assert.deepStrictEqual([...app.$("ranking").children].map((li) => li.value), [1, 1, 3]);
});

test("results can be shown before playing any topic", async () => {
  const app = await load(TWO_TOPICS);
  app.begin(2);
  app.click("finish-btn");
  assert.strictEqual(app.text("winner"), "Tie: Team 1, Team 2");
});

test("play again returns to setup and resets scores", async () => {
  const app = await load(TWO_TOPICS);
  app.begin(2, ["Reds", "Blues"]);
  app.click(app.topicButtons()[0]);
  app.playTopic(() => [0]);
  app.click("finish-btn");
  app.click("restart-btn");
  assert.deepStrictEqual(app.visible(), ["setup-screen"]);
  app.click("begin-btn");
  assert.deepStrictEqual(app.scoreboard("topics-scoreboard"), ["Reds: 0", "Blues: 0"]);
  assert.strictEqual(app.topicButtons()[0].disabled, false);
});

test("the real Stockholm topic can be played end to end", async () => {
  const app = await load();
  app.begin(2);
  app.click(app.topicButtons()[0]);
  const played = app.playTopic(() => [0]);
  assert.strictEqual(played, 10);
  app.click("finish-btn");
  assert.strictEqual(app.text("winner"), "Team 1 wins!");
  assert(app.$("ranking").children[0].textContent.startsWith("Team 1: 10"));
});

test("the songs topic mixes Tamil and Hindi and can be played end to end", async () => {
  const topics = new Function(fs.readFileSync(path.join(ROOT, "questions.js"), "utf8") + "; return TOPICS;")();
  const songs = topics.find((x) => x.id === "songs");
  assert(songs.shuffle);
  const app = await load();
  app.begin(2);
  app.click(app.topicButtons()[1]);
  assert.strictEqual(app.playTopic(() => [1]), songs.questions.length);
  app.click("finish-btn");
  assert.strictEqual(app.text("winner"), "Team 2 wins!");
});

test("the world events topic can be played end to end", async () => {
  const topics = new Function(fs.readFileSync(path.join(ROOT, "questions.js"), "utf8") + "; return TOPICS;")();
  const topic = topics.find((x) => x.id === "current-affairs");
  const app = await load();
  app.begin(2);
  app.click(app.topicButtons()[2]);
  assert.strictEqual(app.playTopic(() => [0]), topic.questions.length);
  app.click("finish-btn");
  assert.strictEqual(app.text("winner"), "Team 1 wins!");
});

(async () => {
  let failed = 0;
  for (const {name, fn} of tests) {
    try {
      await fn();
      console.log(`  ok   ${name}`);
    } catch (e) {
      failed++;
      console.log(`  FAIL ${name}\n       ${e.message.split("\n").join("\n       ")}`);
    }
  }
  console.log(`\n${tests.length - failed}/${tests.length} passed`);
  process.exit(failed ? 1 : 0);
})();
