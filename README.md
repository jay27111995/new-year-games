# New Year Games

Simple quiz site for a host running a game with several teams. No dependencies.

## Run
Open `index.html` in a browser. No server needed.

## How it plays
1. Start, then choose the number of teams and optionally name them.
2. For each question, read it out, click **Reveal answer**, then click the teams that got it right.
   Clicking a team again undoes the points.
3. After the last question, the final ranking and winner are shown.

## Add questions
Edit `questions.js`. `answer` is the 0-based index into `options`.
Optional `points` per question (default 1).
