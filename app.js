const $ = (id) => document.getElementById(id);
const MIN_TEAMS = 1, MAX_TEAMS = 10;
const questions = QUESTIONS;
let teamCount = 2, names = [], scores = [], awarded = [], index = 0;

const SCREENS = ["start-screen", "setup-screen", "quiz-screen", "result-screen"];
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
  index = 0;
  show("quiz-screen");
  renderQuestion();
}

function renderScoreboard() {
  $("scoreboard").replaceChildren(...names.map((name, i) => {
    const d = document.createElement("div");
    d.className = "team";
    d.textContent = `${name}: ${scores[i]}`;
    return d;
  }));
}

function renderQuestion() {
  const q = questions[index];
  awarded = names.map(() => false);
  renderScoreboard();
  $("progress").textContent = `Question ${index + 1} / ${questions.length}`;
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
  const q = questions[index];
  [...$("options").children].forEach((el, i) => el.classList.toggle("correct", i === q.answer));
  $("reveal-btn").hidden = true;
  $("award-buttons").replaceChildren(...names.map((name, i) => {
    const b = document.createElement("button");
    b.textContent = name;
    b.onclick = () => toggleAward(i, b);
    return b;
  }));
  $("award").hidden = false;
  $("next-btn").textContent = index + 1 < questions.length ? "Next" : "Finish";
  $("next-btn").hidden = false;
}

function toggleAward(team, button) {
  const pts = pointsFor(questions[index]);
  awarded[team] = !awarded[team];
  scores[team] += awarded[team] ? pts : -pts;
  button.classList.toggle("on", awarded[team]);
  renderScoreboard();
}

function next() {
  if (++index < questions.length) renderQuestion();
  else showResults();
}

// ---- results ----
function showResults() {
  const ranked = names.map((name, i) => ({name, score: scores[i]})).sort((a, b) => b.score - a.score);
  let rank = 0;
  const items = ranked.map((t, i) => {
    if (i === 0 || t.score !== ranked[i - 1].score) rank = i + 1;
    const li = document.createElement("li");
    li.value = rank;
    li.textContent = `${t.name}: ${t.score}`;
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
$("restart-btn").onclick = () => { renderSetup(); show("setup-screen"); };
