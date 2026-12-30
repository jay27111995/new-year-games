const $ = (id) => document.getElementById(id);
const MIN_TEAMS = 1, MAX_TEAMS = 10;
let teamCount = 2, names = [], scores = [], awarded = [], index = 0;
let topic = null, done = new Set(), breakdown = {};

const SCREENS = ["start-screen", "setup-screen", "topics-screen", "quiz-screen", "result-screen"];
function show(screen) {
  for (const id of SCREENS) $(id).hidden = id !== screen;
}

const pointsFor = (q) => q.points || 1;

// ---- setup ----
function renderSetup() {
  $("team-count").textContent = teamCount;
  const inputs = [];
  for (let i = 0; i < teamCount; i++) {
    const input = document.createElement("input");
    input.type = "text";
    input.placeholder = `Team ${i + 1}`;
    input.value = names[i] || "";
    input.oninput = () => (names[i] = input.value);
    inputs.push(input);
  }
  $("team-names").replaceChildren(...inputs);
}

function setTeams(n) {
  teamCount = Math.min(MAX_TEAMS, Math.max(MIN_TEAMS, n));
  renderSetup();
}

// ---- quiz ----
function beginQuiz() {
  names = Array.from({length: teamCount}, (_, i) => (names[i] || "").trim() || `Team ${i + 1}`);
  scores = names.map(() => 0);
  done = new Set();
  breakdown = {};
  showTopics();
}

function showTopics() {
  renderScoreboard("topics-scoreboard");
  $("topic-list").replaceChildren(...TOPICS.map((t) => {
    const b = document.createElement("button");
    const finished = done.has(t.id);
    b.textContent = `${finished ? "✓ " : ""}${t.title} (${t.questions.length} questions)`;
    b.disabled = finished;
    b.onclick = () => startTopic(t);
    return b;
  }));
  show("topics-screen");
}

function shuffled(list) {
  const copy = list.slice();
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function startTopic(t) {
  // Work on a copy so shuffling never changes the source data.
  topic = Object.assign({}, t, {questions: t.shuffle ? shuffled(t.questions) : t.questions});
  index = 0;
  breakdown[t.id] = names.map(() => 0);
  show("quiz-screen");
  renderQuestion();
}

function renderScoreboard(target = "scoreboard") {
  $(target).replaceChildren(...names.map((name, i) => {
    const d = document.createElement("div");
    d.className = "team";
    d.textContent = `${name}: ${scores[i]}`;
    return d;
  }));
}

function renderQuestion() {
  const q = topic.questions[index];
  awarded = names.map(() => false);
  renderScoreboard();
  $("progress").textContent = `Question ${index + 1} / ${topic.questions.length}`;
  $("points").textContent = `${pointsFor(q)} pt${pointsFor(q) === 1 ? "" : "s"}`;
  $("question").textContent = q.question;
  $("options").replaceChildren(...q.options.map((text) => {
    const d = document.createElement("div");
    d.className = "option";
    d.textContent = text;
    return d;
  }));
  $("reveal-btn").hidden = false;
  $("award").hidden = true;
  $("next-btn").hidden = true;
}

function reveal() {
  const q = topic.questions[index];
  [...$("options").children].forEach((el, i) => el.classList.toggle("correct", i === q.answer));
  $("reveal-btn").hidden = true;
  $("award-buttons").replaceChildren(...names.map((name, i) => {
    const b = document.createElement("button");
    b.textContent = name;
    b.onclick = () => toggleAward(i, b);
    return b;
  }));
  $("award").hidden = false;
  $("next-btn").textContent = index + 1 < topic.questions.length ? "Next" : "Finish topic";
  $("next-btn").hidden = false;
}

function toggleAward(team, button) {
  const pts = pointsFor(topic.questions[index]);
  awarded[team] = !awarded[team];
  const delta = awarded[team] ? pts : -pts;
  scores[team] += delta;
  breakdown[topic.id][team] += delta;
  button.classList.toggle("on", awarded[team]);
  renderScoreboard();
}

function next() {
  if (++index < topic.questions.length) renderQuestion();
  else {
    done.add(topic.id);
    showTopics();
  }
}

// ---- results ----
function showResults() {
  const ranked = names.map((name, i) => ({name, score: scores[i], i})).sort((a, b) => b.score - a.score);
  let rank = 0;
  const items = ranked.map((t, i) => {
    if (i === 0 || t.score !== ranked[i - 1].score) rank = i + 1;
    const li = document.createElement("li");
    li.value = rank;
    const parts = TOPICS.filter((tp) => breakdown[tp.id]).map((tp) => `${tp.title} ${breakdown[tp.id][t.i]}`);
    li.textContent = `${t.name}: ${t.score}` + (parts.length ? ` (${parts.join(", ")})` : "");
    return li;
  });
  const winners = ranked.filter((t) => t.score === ranked[0].score).map((t) => t.name);
  $("winner").textContent = winners.length === 1 ? `${winners[0]} wins!` : `Tie: ${winners.join(", ")}`;
  $("ranking").replaceChildren(...items);
  show("result-screen");
}

// ---- wiring ----
$("start-btn").onclick = () => { renderSetup(); show("setup-screen"); };
$("team-minus").onclick = () => setTeams(teamCount - 1);
$("team-plus").onclick = () => setTeams(teamCount + 1);
$("begin-btn").onclick = beginQuiz;
$("reveal-btn").onclick = reveal;
$("next-btn").onclick = next;
$("finish-btn").onclick = showResults;
$("restart-btn").onclick = () => { renderSetup(); show("setup-screen"); };
