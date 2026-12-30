const $ = (id) => document.getElementById(id);
let questions = [], index = 0, score = 0;

function show(screen) {
  for (const id of ["start-screen", "quiz-screen", "result-screen"]) $(id).hidden = id !== screen;
}

async function start() {
  if (!questions.length) questions = await (await fetch("questions.json")).json();
  index = 0; score = 0;
  show("quiz-screen");
  render();
}

function render() {
  const q = questions[index];
  $("progress").textContent = `Question ${index + 1} / ${questions.length}`;
  $("score").textContent = `Score: ${score}`;
  $("question").textContent = q.question;
  $("next-btn").hidden = true;
  $("options").replaceChildren(...q.options.map((text, i) => {
    const b = document.createElement("button");
    b.textContent = text;
    b.onclick = () => answer(i);
    return b;
  }));
}

function answer(choice) {
  const correct = questions[index].answer;
  if (choice === correct) score++;
  [...$("options").children].forEach((b, i) => {
    b.disabled = true;
    if (i === correct) b.classList.add("correct");
    else if (i === choice) b.classList.add("wrong");
  });
  $("score").textContent = `Score: ${score}`;
  $("next-btn").textContent = index + 1 < questions.length ? "Next" : "Finish";
  $("next-btn").hidden = false;
}

$("start-btn").onclick = start;
$("restart-btn").onclick = start;
$("next-btn").onclick = () => {
  if (++index < questions.length) render();
  else {
    $("final-score").textContent = `You scored ${score} out of ${questions.length}.`;
    show("result-screen");
  }
};
