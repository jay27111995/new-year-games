# F.A.A.H.C

**Fourth Annual Amby House Championship** — a local, full-screen Jeopardy-style board. No backend. Open it on a laptop, fling it to a TV, and host from the same browser.

## Quick start

This is a static site. Serve the folder (do not double-click `index.html` if you can help it — the browser may block `fetch` for `data/game.json`).

```bash
cd "AAHC Template"
python3 -m http.server 8080
```

Then open [http://localhost:8080](http://localhost:8080).

If Python is unavailable:

```bash
npx --yes serve .
```

On a TV: open the page, click **Fullscreen**, hide the browser chrome, and sit about ten feet back. The board is sized in viewport units for 1080p and 4K.

## Set up a game

1. Edit `data/game.json` with six categories and five clues each.
2. Edit `data/people.json`: put the real guest names.
3. Refresh the page. Drag guests onto Red and Yellow — or click a name, then a team. Rename the teams if you want.
4. Click **Begin Championship**. If a match is already saved in this browser, choose **Resume Championship** or **New board (keep teams)**.

Used tiles, team names, and scores are stored in `localStorage` for this browser only. Clue text is always read from JSON, so you can rewrite questions between matches without losing a mid-game save — unless you click **New championship**.

If you must open the files directly (`file://`), use **Load JSON** on the title screen and pick `data/game.json`. The board is cached in the browser after that.

## JSON shape

```json
{
  "title": "F.A.A.H.C",
  "subtitle": "Fourth Annual Amby House Championship",
  "values": [200, 400, 600, 800, 1000],
  "categories": [
    {
      "name": "History",
      "clues": [
        { "question": "Shown first.", "answer": "Revealed second." }
      ]
    }
  ]
}
```

Rules the board enforces:

- `categories` can be any count; six is the intended layout.
- Every category must have the same number of clues as `values`.
- Each clue needs `question` text and/or an image. `answer` can be blank while you write.
- Optional `image` (one file) or `images` (several) — paths like `Pictures/AI1.png`.
- Optional `imageLabels` (e.g. `["Left", "Right"]`) sit under the picture.
- Optional per-clue `value` overrides the column’s default from `values`.
- `wagerCount` (default 3) is how many hidden FAAHCd! tiles are placed each new board.
- Set `"wager": true` on a clue to pin that tile as a FAAHCd!

The bundled file is sample trivia so the template is playable. Replace it with Amby House questions when you are ready.

## Hosting the room

| Control | What it does |
| --- | --- |
| Click a point tile | Opens that clue and marks the tile used |
| Hidden **FAAHC'd** tiles | Three random wager tiles. A hit pays wager + the tile; a miss loses only the wager |
| **Show answer** or `Space` | Reveals or hides the response |
| Green / red award buttons | Add or subtract that clue’s value. A correct award returns to the board |
| **−100 / +100** on the scoreboard | Fine-tune a score |
| **Mark unused** | Puts the tile back on the board |
| **Host** or `H` | Rename teams, reset tiles or scores, start over |
| **End game** | Show the final scores for each team, then crown the winner |
| `Esc` | Close clue, FAAHC'd, end-game, or host panel |
| `F` | Fullscreen |

Used tiles stay dark. Hover a used tile if you need to reopen it.

## Files

```
index.html
css/styles.css
js/app.js
data/game.json
data/people.json
```

Change clues in `data/game.json`. Change guest names in `data/people.json`. Game behavior lives in `js/app.js`.

## Guests and ending the night

Guests are listed in `data/people.json`:

```json
{ "id": "adi", "name": "Adi" }
```

1. Put all guest names in that file, then refresh.
2. On the title screen, seat people onto the two teams.
3. Play the board as usual.
4. When the night is over, click **End game** to see the final scores for each team.
5. **Crown winner** pops the highest score with “You’re FAAHC’ing Amazing!”

Team seating saves in this browser. A new board keeps the same seating and clears scores. **New championship** puts everyone back in Unassigned.

## Tests
From the repo root (`new-year-games`), after `npm install`:
```bash
npm run test:amby   # needs Node 14 or newer
```
These load the real page in jsdom and cover setup, clue scoring, wager tiles, host controls, save and resume, and the final screen.
