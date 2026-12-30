# New Year Games

Simple quiz site for a host running a game with several teams. No dependencies.

## Run
Open `index.html` in a browser. No server needed.

## How it plays
1. Start, then choose the number of teams and optionally name them.
2. Pick a topic. Scores add up across topics, and a finished topic is marked with a tick.
3. For each question, read it out, click **Reveal answer**, then click the teams that got it right.
   Clicking a team again undoes the points.
4. When you are done with topics, click **Show final results** for the ranking, winner and per-topic scores.

## Add questions
Edit `questions.js`. Add a new object to `TOPICS` for a new topic. `answer` is the 0-based index into `options`.
Optional `points` per question (default 1).

## Tests
```bash
npm install   # once, installs jsdom
npm test
```
The tests load the real `index.html` in jsdom and click through it (setup, scoring, topics, results),
and also check that every question in `questions.js` is well formed. Needs Node 10 or newer.
