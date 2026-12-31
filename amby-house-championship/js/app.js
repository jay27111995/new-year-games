(() => {
  const STORAGE_KEY = "faahc-state-v3";
  const GAME_CACHE_KEY = "faahc-game-cache-v1";
  const TEAM_COLORS = ["#e10600", "#ffd000", "#ff7a00", "#fff8e8", "#ff4b6e", "#ffb000"];

  const els = {
    boot: document.getElementById("view-boot"),
    bootStatus: document.getElementById("boot-status"),
    setup: document.getElementById("view-setup"),
    board: document.getElementById("view-board"),
    subtitle: document.getElementById("setup-subtitle"),
    setupLead: document.getElementById("setup-lead"),
    setupError: document.getElementById("setup-error"),
    draftStatus: document.getElementById("draft-status"),
    draftBoard: document.getElementById("draft-board"),
    btnShuffle: document.getElementById("btn-shuffle"),
    btnStart: document.getElementById("btn-start"),
    btnResume: document.getElementById("btn-resume"),
    btnClearSave: document.getElementById("btn-clear-save"),
    jsonInput: document.getElementById("json-input"),
    grid: document.getElementById("board-grid"),
    scoreboard: document.getElementById("scoreboard"),
    overlayClue: document.getElementById("overlay-clue"),
    overlayHost: document.getElementById("overlay-host"),
    clueCategory: document.getElementById("clue-category"),
    clueValue: document.getElementById("clue-value"),
    clueReady: document.getElementById("clue-ready"),
    clueQuestion: document.getElementById("clue-question"),
    clueMedia: document.getElementById("clue-media"),
    clueAnswer: document.getElementById("clue-answer"),
    clueScoring: document.getElementById("clue-scoring"),
    btnClueGo: document.getElementById("btn-clue-go"),
    btnReveal: document.getElementById("btn-reveal"),
    btnCloseClue: document.getElementById("btn-close-clue"),
    btnRestoreTile: document.getElementById("btn-restore-tile"),
    btnFullscreen: document.getElementById("btn-fullscreen"),
    btnHost: document.getElementById("btn-host"),
    btnCloseHost: document.getElementById("btn-close-host"),
    btnResetTiles: document.getElementById("btn-reset-tiles"),
    btnResetScores: document.getElementById("btn-reset-scores"),
    btnNewGame: document.getElementById("btn-new-game"),
    hostTeams: document.getElementById("host-teams"),
    hostWagers: document.getElementById("host-wagers"),
    overlayFaahcd: document.getElementById("overlay-faahcd"),
    faahcdTitle: document.getElementById("faahcd-title"),
    faahcdCopy: document.getElementById("faahcd-copy"),
    faahcdTeams: document.getElementById("faahcd-teams"),
    faahcdForm: document.getElementById("faahcd-form"),
    faahcdAmount: document.getElementById("faahcd-amount"),
    faahcdRange: document.getElementById("faahcd-range"),
    btnFaahcdGo: document.getElementById("btn-faahcd-go"),
    btnFaahcdCancel: document.getElementById("btn-faahcd-cancel"),
    btnWagerFace: document.getElementById("btn-wager-face"),
    btnWagerAll: document.getElementById("btn-wager-all"),
    clueFaahcdBadge: document.getElementById("clue-faahcd-badge"),
    overlayEnd: document.getElementById("overlay-end"),
    overlayWinner: document.getElementById("overlay-winner"),
    endTitle: document.getElementById("end-title"),
    endLead: document.getElementById("end-lead"),
    endBody: document.getElementById("end-body"),
    winnerTeam: document.getElementById("winner-team"),
    winnerRoster: document.getElementById("winner-roster"),
    winnerScore: document.getElementById("winner-score"),
    btnEndGame: document.getElementById("btn-end-game"),
    btnHostEnd: document.getElementById("btn-host-end"),
    btnCloseEnd: document.getElementById("btn-close-end"),
    btnCrown: document.getElementById("btn-crown"),
    btnWinnerClose: document.getElementById("btn-winner-close"),
  };

  const state = {
    view: "setup",
    game: null,
    teams: [],
    used: {},
    wagerKeys: [],
    faahcd: null,
    active: null,
    timedHold: false,
    revealed: false,
    hasSave: false,
    people: [],
    rosterTeams: [],
    selectedPersonId: null,
  };

  function showView(name) {
    state.view = name;
    for (const view of [els.boot, els.setup, els.board]) {
      const on = view.dataset.view === name;
      view.classList.toggle("hidden", !on);
      view.hidden = !on;
    }
  }

  function setOverlay(el, on) {
    el.classList.toggle("hidden", !on);
    el.hidden = !on;
  }

  function money(value) {
    const n = Number(value) || 0;
    const abs = Math.abs(n);
    return n < 0 ? `−${abs}` : String(abs);
  }

  function tileKey(col, row) {
    return `${col}-${row}`;
  }

  function allTileKeys() {
    const keys = [];
    state.game.categories.forEach((_, col) => {
      state.game.values.forEach((__, row) => keys.push(tileKey(col, row)));
    });
    return keys;
  }

  function wagerEligibleKeys() {
    const keys = [];
    if (!state.game) return keys;
    state.game.categories.forEach((_, col) => {
      state.game.values.forEach((__, row) => {
        if (valueAt(col, row) >= 600) keys.push(tileKey(col, row));
      });
    });
    return keys;
  }

  function shuffle(list) {
    const copy = [...list];
    for (let i = copy.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  function pinnedWagerKeys() {
    const pinned = [];
    state.game.categories.forEach((category, col) => {
      category.clues.forEach((clue, row) => {
        if (clue.wager) pinned.push(tileKey(col, row));
      });
    });
    return [...new Set(pinned)];
  }

  function pickWagerTiles(keepExisting = false) {
    const available = wagerEligibleKeys();
    const count = Math.min(state.game.wagerCount ?? 3, available.length);
    const pinned = pinnedWagerKeys().filter((key) => available.includes(key));
    const kept = keepExisting
      ? state.wagerKeys.filter((key) => available.includes(key) && !pinned.includes(key))
      : [];
    const taken = new Set([...pinned, ...kept]);
    const unused = shuffle(available.filter((key) => !taken.has(key) && !state.used[key]));
    const usedRest = shuffle(available.filter((key) => !taken.has(key) && state.used[key]));
    state.wagerKeys = [...pinned, ...kept, ...unused, ...usedRest].slice(0, count);
  }

  function isWagerTile(col, row) {
    return state.wagerKeys.includes(tileKey(col, row));
  }

  function wagerCap(team) {
    return Math.max(0, Number(team?.score) || 0);
  }

  function setHidden(el, hidden) {
    el.classList.toggle("hidden", hidden);
    el.hidden = hidden;
  }

  function uid() {
    return crypto.randomUUID ? crypto.randomUUID() : `t-${Date.now()}-${Math.random()}`;
  }

  function showError(message) {
    els.setupError.hidden = !message;
    els.setupError.textContent = message || "";
  }

  function validateGame(data) {
    if (!data || !Array.isArray(data.categories) || data.categories.length === 0) {
      throw new Error("JSON must include a categories array.");
    }
    const values = Array.isArray(data.values) && data.values.length
      ? data.values
      : [200, 400, 600, 800, 1000];
    for (const category of data.categories) {
      if (!category?.name || !Array.isArray(category.clues)) {
        throw new Error("Each category needs a name and a clues array.");
      }
      if (category.clues.length !== values.length) {
        throw new Error(`“${category.name}” needs ${values.length} clues.`);
      }
      for (const clue of category.clues) {
        const hasImage = Boolean(clue?.image) || (Array.isArray(clue?.images) && clue.images.some(Boolean));
        const hasQuestion = Boolean(String(clue?.question || "").trim());
        if (!hasQuestion && !hasImage) {
          throw new Error(`Every clue in “${category.name}” needs question text or an image.`);
        }
        if (clue.answer == null) clue.answer = "";
      }
    }
    return {
      title: data.title || "Ash Jay Quiz Championship",
      subtitle: data.subtitle || "New Year Games",
      values,
      categories: data.categories,
      wagerCount: Number.isFinite(Number(data.wagerCount))
        ? Math.max(0, Math.floor(Number(data.wagerCount)))
        : 3,
    };
  }

  function persist() {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        v: 2,
        teams: state.teams,
        used: state.used,
        wagerKeys: state.wagerKeys,
        view: state.view === "clue" ? "board" : state.view,
      })
    );
    if (state.game) {
      localStorage.setItem(GAME_CACHE_KEY, JSON.stringify(state.game));
    }
    state.hasSave =
      Object.keys(state.used).length > 0 ||
      state.teams.some((team) => team.score !== 0 || (team.contestants || []).length > 0);
  }

  function restore() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      const saved = raw ? JSON.parse(raw) : null;
      hydrateTeams(saved?.teams);
      state.used = saved?.used && typeof saved.used === "object" ? saved.used : {};
      state.wagerKeys = Array.isArray(saved?.wagerKeys) ? saved.wagerKeys.filter((key) => typeof key === "string") : [];
      state.hasSave =
        Object.keys(state.used).length > 0 ||
        state.teams.some((team) => team.score !== 0 || (team.contestants || []).length > 0);
    } catch {
      hydrateTeams([]);
      state.hasSave = false;
    }
  }

  function cacheGame(game) {
    localStorage.setItem(GAME_CACHE_KEY, JSON.stringify(game));
  }

  function readCachedGame() {
    try {
      const raw = localStorage.getItem(GAME_CACHE_KEY);
      return raw ? validateGame(JSON.parse(raw)) : null;
    } catch {
      return null;
    }
  }

  async function loadPeopleJson() {
    const response = await fetch("data/people.json", { cache: "no-store" });
    if (!response.ok) throw new Error(`Could not load data/people.json (${response.status})`);
    const data = await response.json();
    if (!Array.isArray(data.people) || data.people.length === 0) {
      throw new Error("people.json needs a people array.");
    }
    state.people = data.people
      .filter((item) => item?.id && item?.name)
      .map((item) => ({
        id: String(item.id),
        name: String(item.name).trim(),
      }));
    const fallback = [
      { id: "red", name: "Red", color: TEAM_COLORS[0] },
      { id: "yellow", name: "Yellow", color: TEAM_COLORS[1] },
    ];
    const listed = Array.isArray(data.teams) ? data.teams.filter((team) => team?.id && team?.name) : [];
    state.rosterTeams = (listed.length ? listed : fallback).slice(0, 2).map((team, index) => ({
      id: String(team.id),
      name: String(team.name).trim(),
      color: team.color || TEAM_COLORS[index],
    }));
  }

  function emptyTeamsFromRoster() {
    return state.rosterTeams.map((team) => ({
      id: team.id,
      name: team.name,
      color: team.color,
      score: 0,
      contestants: [],
    }));
  }

  function normalizeContestant(person) {
    return { id: person.id };
  }

  function hydrateTeams(savedTeams) {
    const saved = Array.isArray(savedTeams) ? savedTeams : [];
    const byId = new Map(saved.map((team) => [team.id, team]));
    const seated = new Set();
    const known = new Set(state.people.map((person) => person.id));
    if (!state.rosterTeams.length) {
      state.teams = [];
      return;
    }
    state.teams = state.rosterTeams.map((base) => {
      const prior = byId.get(base.id);
      const contestants = [];
      for (const person of prior?.contestants || []) {
        if (!person?.id || !known.has(person.id) || seated.has(person.id)) continue;
        seated.add(person.id);
        contestants.push(normalizeContestant(person));
      }
      return {
        id: base.id,
        name: prior?.name?.trim() || base.name,
        color: base.color,
        score: Number(prior?.score) || 0,
        contestants,
      };
    });
  }

  function personById(id) {
    return state.people.find((item) => item.id === id);
  }

  function allContestants() {
    return state.teams.flatMap((team) => team.contestants || []);
  }

  function seatedIds() {
    return new Set(allContestants().map((person) => person.id));
  }

  function unassignedPeople() {
    const taken = seatedIds();
    return state.people.filter((person) => !taken.has(person.id));
  }

  function seatEveryoneRandomly() {
    if (!state.teams.length || !state.people.length) return;
    for (const team of state.teams) team.contestants = [];
    const deck = shuffle(state.people.map((person) => person.id));
    deck.forEach((id, index) => {
      state.teams[index % state.teams.length].contestants.push({ id });
    });
    state.selectedPersonId = null;
    persist();
  }

  function findContestant(id) {
    for (const team of state.teams) {
      const person = (team.contestants || []).find((item) => item.id === id);
      if (person) return { team, person };
    }
    return null;
  }

  function takeContestant(id) {
    const found = findContestant(id);
    if (found) {
      found.team.contestants = found.team.contestants.filter((item) => item.id !== id);
      return found.person;
    }
    return { id };
  }

  function movePerson(personId, teamId) {
    if (!personById(personId)) return;
    const person = takeContestant(personId);
    if (teamId) {
      const team = state.teams.find((item) => item.id === teamId);
      if (team) team.contestants.push(person);
    }
    state.selectedPersonId = null;
    persist();
    renderSetup();
    if (state.view === "board") renderBoardChrome();
  }

  function renameTeam(id, name) {
    const team = state.teams.find((item) => item.id === id);
    const next = name.trim();
    if (!team || !next) return;
    team.name = next;
    persist();
    renderSetup();
    renderBoardChrome();
  }







  function openEndGame() {
    setOverlay(els.overlayHost, false);
    renderEndGame();
    setOverlay(els.overlayEnd, true);
  }

  function closeEndGame() {
    setOverlay(els.overlayEnd, false);
  }

  function renderEndGame() {
    els.endBody.replaceChildren();
    els.endTitle.textContent = "Final scores";
    els.endLead.textContent = "Here is how the night ended.";
    const ranked = [...state.teams].sort((a, b) => b.score - a.score);
    let rank = 0;
    ranked.forEach((team, index) => {
      if (index === 0 || team.score !== ranked[index - 1].score) rank = index + 1;
      const row = document.createElement("article");
      row.className = "end-person";
      row.style.borderLeft = `10px solid ${team.color}`;
      const name = document.createElement("strong");
      name.textContent = `${rank}. ${team.name} · ${money(team.score)}`;
      row.append(name);
      const members = teamRoster(team);
      if (members.length) {
        const text = document.createElement("p");
        text.textContent = members.join(" · ");
        row.append(text);
      }
      els.endBody.append(row);
    });
  }

  function leadingTeams() {
    if (!state.teams.length) return [];
    const top = Math.max(...state.teams.map((team) => team.score));
    return state.teams.filter((team) => team.score === top);
  }

  function teamRoster(team) {
    return (team.contestants || [])
      .map((person) => personById(person.id)?.name)
      .filter(Boolean);
  }

  function crownWinner() {
    const winners = leadingTeams();
    if (!winners.length) return;
    closeEndGame();
    setOverlay(els.overlayHost, false);
    if (winners.length === 1) {
      els.winnerTeam.textContent = winners[0].name;
      els.winnerRoster.textContent = teamRoster(winners[0]).join(" · ");
      els.winnerScore.textContent = `${money(winners[0].score)} points`;
    } else {
      els.winnerTeam.textContent = winners.map((team) => team.name).join(" & ");
      els.winnerRoster.textContent = winners
        .map((team) => {
          const names = teamRoster(team);
          return names.length ? `${team.name}: ${names.join(" · ")}` : team.name;
        })
        .join("  ·  ");
      els.winnerScore.textContent = `Tie at ${money(winners[0].score)}`;
    }
    setHidden(els.winnerRoster, !els.winnerRoster.textContent);
    setOverlay(els.overlayWinner, true);
  }

  async function loadGameJson() {
    const response = await fetch(`data/game.json?t=${Date.now()}`, { cache: "no-store" });
    if (!response.ok) throw new Error(`Could not load data/game.json (${response.status})`);
    return validateGame(await response.json());
  }

  function pruneUsed() {
    if (!state.game) return;
    const valid = new Set(allTileKeys());
    for (const key of Object.keys(state.used)) {
      if (!valid.has(key)) delete state.used[key];
    }
    const eligible = new Set(wagerEligibleKeys());
    state.wagerKeys = state.wagerKeys.filter((key) => valid.has(key) && eligible.has(key));
  }

  function setGame(game) {
    state.game = game;
    document.title = `${game.title} — ${game.subtitle}`;
    els.subtitle.textContent = game.subtitle;
    pruneUsed();
    cacheGame(game);
  }


  function bindDraftColumn(column, teamId) {
    column.addEventListener("click", () => {
      if (!state.selectedPersonId) return;
      movePerson(state.selectedPersonId, teamId);
    });
    column.addEventListener("dragover", (event) => {
      event.preventDefault();
      column.classList.add("is-over");
    });
    column.addEventListener("dragleave", () => column.classList.remove("is-over"));
    column.addEventListener("drop", (event) => {
      event.preventDefault();
      column.classList.remove("is-over");
      const id = event.dataTransfer.getData("text/plain");
      if (id) movePerson(id, teamId);
    });
  }

  function makeChip(guest) {
    const chip = document.createElement("button");
    chip.type = "button";
    chip.className = `draft-chip${state.selectedPersonId === guest.id ? " is-selected" : ""}`;
    chip.textContent = guest.name;
    chip.draggable = true;
    chip.addEventListener("click", (event) => {
      event.stopPropagation();
      const home = findContestant(guest.id);
      if (state.selectedPersonId && state.selectedPersonId !== guest.id && home) {
        movePerson(state.selectedPersonId, home.team.id);
        return;
      }
      state.selectedPersonId = state.selectedPersonId === guest.id ? null : guest.id;
      renderSetup();
    });
    chip.addEventListener("dblclick", (event) => {
      event.stopPropagation();
      movePerson(guest.id, null);
    });
    chip.addEventListener("dragstart", (event) => {
      event.dataTransfer.setData("text/plain", guest.id);
      event.dataTransfer.effectAllowed = "move";
      state.selectedPersonId = guest.id;
    });
    chip.addEventListener("dragover", (event) => event.preventDefault());
    return chip;
  }

  function adjustScore(id, delta) {
    const team = state.teams.find((item) => item.id === id);
    if (!team) return;
    team.score += delta;
    persist();
    renderScoreboard();
    renderClueScoring();
    renderHostTeams();
    renderHostWagers();
    if (!els.overlayEnd.hidden) renderEndGame();
  }

  function renderSetup() {
    const leftover = unassignedPeople();
    const seated = allContestants().length;
    els.draftStatus.textContent = leftover.length
      ? `${leftover.length} unassigned · ${seated} seated`
      : `All ${seated} guests seated`;
    els.draftBoard.replaceChildren();

    const pool = document.createElement("section");
    pool.className = "draft-col";
    pool.style.setProperty("--team", "#111111");
    const poolHead = document.createElement("div");
    poolHead.className = "draft-col-head";
    const poolTitle = document.createElement("strong");
    poolTitle.textContent = "Unassigned";
    const poolCount = document.createElement("span");
    poolCount.className = "draft-col-count";
    poolCount.textContent = String(leftover.length);
    poolHead.append(poolTitle, poolCount);
    const poolList = document.createElement("div");
    poolList.className = "draft-col-list";
    if (!leftover.length) {
      const empty = document.createElement("p");
      empty.className = "draft-empty";
      empty.textContent = "Everyone has a team.";
      poolList.append(empty);
    } else {
      leftover.forEach((guest) => poolList.append(makeChip(guest)));
    }
    pool.append(poolHead, poolList);
    bindDraftColumn(pool, null);
    els.draftBoard.append(pool);

    for (const team of state.teams) {
      const column = document.createElement("section");
      column.className = "draft-col";
      column.style.setProperty("--team", team.color);
      const head = document.createElement("div");
      head.className = "draft-col-head";
      const name = document.createElement("input");
      name.value = team.name;
      name.maxLength = 24;
      name.setAttribute("aria-label", "Team name");
      name.addEventListener("click", (event) => event.stopPropagation());
      name.addEventListener("change", () => renameTeam(team.id, name.value));
      const count = document.createElement("span");
      count.className = "draft-col-count";
      count.textContent = String((team.contestants || []).length);
      head.append(name, count);
      const list = document.createElement("div");
      list.className = "draft-col-list";
      if (!(team.contestants || []).length) {
        const empty = document.createElement("p");
        empty.className = "draft-empty";
        empty.textContent = "Click a guest, then this column.";
        list.append(empty);
      } else {
        for (const person of team.contestants) {
          const guest = personById(person.id);
          if (guest) list.append(makeChip(guest));
        }
      }
      column.append(head, list);
      bindDraftColumn(column, team.id);
      els.draftBoard.append(column);
    }

    const ready = state.teams.length === 2 && state.teams.every((team) => (team.contestants || []).length > 0);
    els.btnStart.disabled = !ready;
    const inProgress =
      ready &&
      (Object.keys(state.used).length > 0 || state.teams.some((team) => team.score !== 0));
    els.btnResume.classList.toggle("hidden", !inProgress);
    els.btnResume.hidden = !inProgress;
    els.btnStart.textContent = inProgress ? "New board (keep teams)" : "Begin Championship";
  }

  function clueAt(col, row) {
    return state.game.categories[col].clues[row];
  }

  function valueAt(col, row) {
    const clue = clueAt(col, row);
    return Number(clue.value ?? state.game.values[row]);
  }

  function renderBoard() {
    const { categories, values } = state.game;
    els.grid.style.setProperty("--cols", String(categories.length));
    els.grid.style.setProperty("--rows", String(values.length));
    els.grid.replaceChildren();

    for (const category of categories) {
      const header = document.createElement("div");
      header.className = "category";
      header.textContent = category.name;
      els.grid.append(header);
    }

    values.forEach((_, row) => {
      categories.forEach((_, col) => {
        const used = Boolean(state.used[tileKey(col, row)]);
        const button = document.createElement("button");
        button.type = "button";
        button.className = `tile${used ? " is-used" : ""}`;
        button.textContent = money(valueAt(col, row));
        button.setAttribute("aria-label", `${categories[col].name} for ${money(valueAt(col, row))}`);
        button.addEventListener("click", () => {
          if (isWagerTile(col, row) && !used) openFaahcd(col, row);
          else openClue(col, row);
        });
        els.grid.append(button);
      });
    });

    renderBoardChrome();
  }

  function renderBoardChrome() {
    renderScoreboard();
    renderHostTeams();
    renderHostWagers();
  }

  function renderHostWagers() {
    if (!els.hostWagers) return;
    els.hostWagers.replaceChildren();
    if (!state.wagerKeys.length) {
      els.hostWagers.textContent = "Start a championship to place them.";
      return;
    }
    const list = document.createElement("ul");
    for (const key of state.wagerKeys) {
      const [col, row] = key.split("-").map(Number);
      const item = document.createElement("li");
      const category = state.game?.categories[col]?.name ?? "Unknown";
      item.textContent = `${category} · ${money(valueAt(col, row))}`;
      list.append(item);
    }
    els.hostWagers.append(list);
  }

  function renderScoreboard() {
    els.scoreboard.style.setProperty("--teams", String(Math.max(state.teams.length, 1)));
    els.scoreboard.replaceChildren();
    for (const team of state.teams) {
      const card = document.createElement("article");
      card.className = "team-card";
      card.style.setProperty("--team", team.color);
      const name = document.createElement("p");
      name.className = "team-name";
      name.textContent = team.name;
      const score = document.createElement("p");
      score.className = "team-score";
      score.textContent = money(team.score);
      const buttons = document.createElement("div");
      buttons.className = "score-btns";
      const minus = document.createElement("button");
      minus.type = "button";
      minus.textContent = "−100";
      minus.addEventListener("click", () => adjustScore(team.id, -100));
      const plus = document.createElement("button");
      plus.type = "button";
      plus.textContent = "+100";
      plus.addEventListener("click", () => adjustScore(team.id, 100));
      buttons.append(minus, plus);
      card.append(name, score, buttons);
      els.scoreboard.append(card);
    }
  }

  function renderHostTeams() {
    els.hostTeams.replaceChildren();
    for (const team of state.teams) {
      const row = document.createElement("div");
      row.className = "host-team-row";
      const input = document.createElement("input");
      input.value = team.name;
      input.addEventListener("change", () => {
        const next = input.value.trim();
        if (next) team.name = next;
        persist();
        renderSetup();
        renderScoreboard();
        renderClueScoring();
      });
      const score = document.createElement("span");
      score.textContent = money(team.score);
      row.append(input, score);
      els.hostTeams.append(row);
    }
  }

  function openClue(col, row, extras = {}) {
    state.active = { col, row, ...extras };
    state.revealed = false;
    state.used[tileKey(col, row)] = true;
    persist();
    renderBoard();
    const category = state.game.categories[col];
    const clue = clueAt(col, row);
    const face = valueAt(col, row);
    const value = extras.isWager ? extras.wager : face;
    els.clueCategory.textContent = category.name;
    els.clueValue.textContent = extras.isWager
      ? `${money(extras.wager)} + ${money(face)}`
      : money(value);
    els.clueQuestion.textContent = String(clue.question || "").trim();
    els.clueQuestion.classList.toggle("is-long", els.clueQuestion.textContent.length > 160);
    els.clueQuestion.classList.remove("is-dim");
    els.clueAnswer.textContent = clue.answer;
    els.clueAnswer.classList.add("hidden");
    els.clueAnswer.hidden = true;
    els.btnReveal.textContent = "Show answer";
    setHidden(els.clueFaahcdBadge, !extras.isWager);
    renderClueScoring();
    state.timedHold = Boolean(clue.timed);
    if (state.timedHold) {
      setHidden(els.clueReady, false);
      setHidden(els.btnClueGo, false);
      setHidden(els.clueQuestion, true);
      els.clueMedia.replaceChildren();
      setHidden(els.clueMedia, true);
      els.overlayClue.classList.remove("has-media");
      els.clueQuestion.classList.remove("has-media");
      setHidden(els.btnReveal, true);
      setHidden(els.clueScoring, true);
    } else {
      setHidden(els.clueReady, true);
      setHidden(els.btnClueGo, true);
      setHidden(els.clueQuestion, !els.clueQuestion.textContent);
      renderClueMedia(clue);
      setHidden(els.btnReveal, false);
      setHidden(els.clueScoring, false);
    }
    setOverlay(els.overlayClue, true);
    state.view = "clue";
  }

  function startTimedChallenge() {
    if (!state.active || !state.timedHold) return;
    state.timedHold = false;
    const clue = clueAt(state.active.col, state.active.row);
    setHidden(els.clueReady, true);
    setHidden(els.btnClueGo, true);
    setHidden(els.clueQuestion, !els.clueQuestion.textContent);
    renderClueMedia(clue);
    setHidden(els.btnReveal, false);
    setHidden(els.clueScoring, false);
  }

  function clueImageUrls(clue) {
    const urls = [];
    if (clue?.image) urls.push(String(clue.image));
    if (Array.isArray(clue?.images)) {
      for (const src of clue.images) {
        if (src) urls.push(String(src));
      }
    }
    return urls;
  }

  function renderClueMedia(clue) {
    const urls = clueImageUrls(clue);
    const labels = Array.isArray(clue?.imageLabels) ? clue.imageLabels.map((item) => String(item || "")) : [];
    els.clueMedia.replaceChildren();
    els.overlayClue.classList.toggle("has-media", urls.length > 0);
    els.clueQuestion.classList.toggle("has-media", urls.length > 0);
    if (!urls.length) {
      setHidden(els.clueMedia, true);
      return;
    }
    urls.forEach((src, index) => {
      const figure = document.createElement("figure");
      const img = document.createElement("img");
      img.src = src;
      img.alt = labels[index] || `Clue image ${index + 1}`;
      img.decoding = "async";
      figure.append(img);
      if (urls.length > 1 && labels[index]) {
        const cap = document.createElement("figcaption");
        cap.textContent = labels[index];
        figure.append(cap);
      }
      els.clueMedia.append(figure);
    });
    if (urls.length === 1 && labels.length > 1) {
      const row = document.createElement("div");
      row.className = "clue-media-labels";
      row.style.setProperty("--labels", String(labels.length));
      for (const label of labels) {
        const cap = document.createElement("p");
        cap.textContent = label;
        row.append(cap);
      }
      els.clueMedia.append(row);
    }
    els.clueMedia.classList.toggle("is-single", urls.length === 1);
    setHidden(els.clueMedia, false);
  }

  function openFaahcd(col, row) {
    state.faahcd = { col, row, teamId: null };
    els.faahcdCopy.textContent = "Wager extra points. A hit pays wager + the tile; a miss loses only the wager.";
    setHidden(els.btnFaahcdGo, false);
    setHidden(els.faahcdTeams, true);
    setHidden(els.faahcdForm, true);
    renderFaahcdTeams();
    els.faahcdTitle.style.animation = "none";
    void els.faahcdTitle.offsetWidth;
    els.faahcdTitle.style.animation = "";
    setOverlay(els.overlayFaahcd, true);
  }

  function showFaahcdTeams() {
    if (!state.faahcd) return;
    setHidden(els.btnFaahcdGo, true);
    setHidden(els.faahcdTeams, false);
    els.faahcdCopy.textContent = "Who picked this tile?";
  }

  function renderFaahcdTeams() {
    els.faahcdTeams.replaceChildren();
    for (const team of state.teams) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = `faahcd-team${state.faahcd?.teamId === team.id ? " is-picked" : ""}`;
      button.style.borderTop = `10px solid ${team.color}`;
      const name = document.createElement("span");
      name.textContent = team.name;
      const score = document.createElement("small");
      score.textContent = money(team.score);
      button.append(name, score);
      button.addEventListener("click", () => pickFaahcdTeam(team.id));
      els.faahcdTeams.append(button);
    }
  }

  function pickFaahcdTeam(id) {
    if (!state.faahcd) return;
    state.faahcd.teamId = id;
    renderFaahcdTeams();
    const team = state.teams.find((item) => item.id === id);
    const face = valueAt(state.faahcd.col, state.faahcd.row);
    const max = wagerCap(team);
    els.faahcdAmount.min = "0";
    els.faahcdAmount.max = String(max);
    els.faahcdAmount.value = String(Math.min(face, max));
    els.faahcdRange.textContent = `${team.name} can wager 0–${money(max)} (points they have). Tile is ${money(face)}.`;
    els.faahcdCopy.textContent = `${team.name}, how many points?`;
    setHidden(els.faahcdForm, false);
    els.faahcdAmount.focus();
    els.faahcdAmount.select();
  }

  function setFaahcdAmount(amount) {
    if (!state.faahcd?.teamId) return;
    const team = state.teams.find((item) => item.id === state.faahcd.teamId);
    const max = wagerCap(team);
    const next = Math.min(max, Math.max(0, Math.round(Number(amount) || 0)));
    els.faahcdAmount.value = String(next);
  }

  function lockFaahcdWager(event) {
    event.preventDefault();
    if (!state.faahcd?.teamId) return;
    const { col, row, teamId } = state.faahcd;
    const team = state.teams.find((item) => item.id === teamId);
    const face = valueAt(col, row);
    const max = wagerCap(team);
    const wager = Math.min(max, Math.max(0, Math.round(Number(els.faahcdAmount.value) || 0)));
    closeFaahcd();
    openClue(col, row, { isWager: true, wager, face, wagerTeamId: teamId });
  }

  function closeFaahcd() {
    setOverlay(els.overlayFaahcd, false);
    state.faahcd = null;
  }

  function toggleAnswer() {
    if (!state.active) return;
    if (state.timedHold) {
      startTimedChallenge();
      return;
    }
    state.revealed = !state.revealed;
    els.clueAnswer.classList.toggle("hidden", !state.revealed);
    els.clueAnswer.hidden = !state.revealed;
    els.clueQuestion.classList.toggle("is-dim", state.revealed);
    els.btnReveal.textContent = state.revealed ? "Hide answer" : "Show answer";
  }

  function closeClue() {
    setOverlay(els.overlayClue, false);
    setHidden(els.clueFaahcdBadge, true);
    els.clueMedia.replaceChildren();
    setHidden(els.clueMedia, true);
    els.overlayClue.classList.remove("has-media");
    els.clueQuestion.classList.remove("has-media");
    setHidden(els.clueReady, true);
    setHidden(els.btnClueGo, true);
    setHidden(els.clueQuestion, false);
    setHidden(els.btnReveal, false);
    setHidden(els.clueScoring, false);
    state.active = null;
    state.timedHold = false;
    state.revealed = false;
    state.view = "board";
    persist();
  }

  function restoreActiveTile() {
    if (!state.active) return;
    delete state.used[tileKey(state.active.col, state.active.row)];
    persist();
    renderBoard();
    closeClue();
  }

  function renderClueScoring() {
    els.clueScoring.replaceChildren();
    if (!state.active) return;
    const wagering = Boolean(state.active.isWager);
    const face = valueAt(state.active.col, state.active.row);
    const wager = Number(state.active.wager) || 0;
    const correct = wagering ? wager + face : face;
    const wrong = wagering ? wager : face;
    const teams = wagering
      ? state.teams.filter((team) => team.id === state.active.wagerTeamId)
      : state.teams;
    for (const team of teams) {
      const wrap = document.createElement("div");
      wrap.className = "award";
      wrap.style.borderTop = `3px solid ${team.color}`;
      const label = document.createElement("span");
      label.textContent = wagering ? `${team.name} · tile ${money(face)}` : team.name;
      const row = document.createElement("div");
      row.className = "award-row";
      const plus = document.createElement("button");
      plus.className = "btn-plus";
      plus.type = "button";
      plus.textContent = `+${money(correct)}`;
      plus.addEventListener("click", () => {
        adjustScore(team.id, correct);
        closeClue();
      });
      const minus = document.createElement("button");
      minus.className = "btn-minus";
      minus.type = "button";
      minus.textContent = `−${money(wrong)}`;
      minus.addEventListener("click", () => {
        adjustScore(team.id, -wrong);
        if (wagering) closeClue();
      });
      row.append(plus, minus);
      wrap.append(label, row);
      els.clueScoring.append(wrap);
    }
  }

  function startChampionship(resume) {
    closeEndGame();
    setOverlay(els.overlayWinner, false);
    if (!resume) {
      state.used = {};
      for (const team of state.teams) team.score = 0;
      pickWagerTiles();
    } else {
      pickWagerTiles(true);
    }
    persist();
    showView("board");
    renderBoard();
  }

  function resetAssignments() {
    state.used = {};
    state.wagerKeys = [];
    state.selectedPersonId = null;
    hydrateTeams([]);
    persist();
  }

  function newChampionship() {
    if (!confirm("Start a new championship? Team assignments, scores, and used tiles will be cleared.")) return;
    resetAssignments();
    setOverlay(els.overlayHost, false);
    setOverlay(els.overlayClue, false);
    setOverlay(els.overlayWinner, false);
    closeFaahcd();
    closeEndGame();
    showView("setup");
    renderSetup();
  }

  async function toggleFullscreen() {
    if (!document.fullscreenElement) {
      await document.documentElement.requestFullscreen().catch(() => {});
    } else {
      await document.exitFullscreen().catch(() => {});
    }
  }

  function onKeydown(event) {
    const typing = ["INPUT", "TEXTAREA"].includes(event.target.tagName);
    if (event.key === "Escape") {
      if (!els.overlayWinner.hidden) {
        setOverlay(els.overlayWinner, false);
        return;
      }
      if (!els.overlayFaahcd.hidden) {
        closeFaahcd();
        return;
      }
      if (!els.overlayClue.hidden) {
        closeClue();
        return;
      }
      if (!els.overlayEnd.hidden) {
        closeEndGame();
        return;
      }
      if (!els.overlayHost.hidden) {
        setOverlay(els.overlayHost, false);
        return;
      }
      return;
    }
    if (typing) return;
    if (!els.overlayEnd.hidden || !els.overlayWinner.hidden) return;
    if (event.key === " " && !els.overlayFaahcd.hidden) {
      event.preventDefault();
      if (!els.btnFaahcdGo.hidden) showFaahcdTeams();
      return;
    }
    if (event.key === " " && !els.overlayClue.hidden) {
      event.preventDefault();
      if (state.timedHold) startTimedChallenge();
      else toggleAnswer();
    }
    if (event.key.toLowerCase() === "f") toggleFullscreen();
    if (event.key.toLowerCase() === "h" && state.view === "board") {
      setOverlay(els.overlayHost, els.overlayHost.hidden);
    }
  }

  async function boot() {
    try {
      await loadPeopleJson();
    } catch (error) {
      showError(error.message);
    }
    restore();
    try {
      setGame(await loadGameJson());
    } catch (error) {
      showError(error.message);
      const cached = readCachedGame();
      if (cached) {
        setGame(cached);
        els.setupLead.textContent = `${error.message} Using the last loaded board.`;
      } else {
        els.bootStatus.textContent =
          "Open this folder through a local server, or load a game JSON file below.";
        showView("setup");
        renderSetup();
        return;
      }
    }
    showView("setup");
    renderSetup();
    if (!els.setupError.textContent && state.hasSave && Object.keys(state.used).length) {
      els.setupLead.textContent = "A championship is already in progress in this browser.";
    }
  }

  els.btnShuffle.addEventListener("click", () => {
    seatEveryoneRandomly();
    renderSetup();
  });
  els.btnStart.addEventListener("click", () => {
    const inProgress =
      Object.keys(state.used).length > 0 || state.teams.some((team) => team.score !== 0);
    if (inProgress && !confirm("Reset the board and scores? Teams will stay.")) return;
    startChampionship(false);
  });
  els.btnResume.addEventListener("click", () => startChampionship(true));
  els.btnClearSave.addEventListener("click", () => {
    localStorage.removeItem(STORAGE_KEY);
    resetAssignments();
    renderSetup();
  });
  els.jsonInput.addEventListener("change", async () => {
    const file = els.jsonInput.files?.[0];
    if (!file) return;
    try {
      setGame(validateGame(JSON.parse(await file.text())));
      showError("");
      els.setupLead.textContent = `Loaded ${file.name}. ${state.game.categories.length} categories ready.`;
    } catch (error) {
      showError(error.message || "Could not parse that JSON file.");
    }
    els.jsonInput.value = "";
  });
  els.btnClueGo.addEventListener("click", startTimedChallenge);
  els.btnReveal.addEventListener("click", toggleAnswer);
  els.btnCloseClue.addEventListener("click", closeClue);
  els.btnRestoreTile.addEventListener("click", restoreActiveTile);
  els.btnFaahcdGo.addEventListener("click", showFaahcdTeams);
  els.btnFaahcdCancel.addEventListener("click", closeFaahcd);
  els.faahcdForm.addEventListener("submit", lockFaahcdWager);
  els.btnWagerFace.addEventListener("click", () => {
    if (!state.faahcd) return;
    setFaahcdAmount(valueAt(state.faahcd.col, state.faahcd.row));
  });
  els.btnWagerAll.addEventListener("click", () => {
    if (!state.faahcd?.teamId) return;
    const team = state.teams.find((item) => item.id === state.faahcd.teamId);
    setFaahcdAmount(wagerCap(team));
  });
  els.btnFullscreen.addEventListener("click", toggleFullscreen);
  els.btnHost.addEventListener("click", () => setOverlay(els.overlayHost, true));
  els.btnCloseHost.addEventListener("click", () => setOverlay(els.overlayHost, false));
  els.btnResetTiles.addEventListener("click", () => {
    state.used = {};
    persist();
    renderBoard();
  });
  els.btnResetScores.addEventListener("click", () => {
    for (const team of state.teams) team.score = 0;
    persist();
    renderBoardChrome();
    if (!els.overlayEnd.hidden) renderEndGame();
  });
  els.btnNewGame.addEventListener("click", newChampionship);
  els.btnEndGame.addEventListener("click", openEndGame);
  els.btnHostEnd.addEventListener("click", openEndGame);
  els.btnCloseEnd.addEventListener("click", closeEndGame);
  els.btnCrown.addEventListener("click", crownWinner);
  els.btnWinnerClose.addEventListener("click", () => setOverlay(els.overlayWinner, false));
  document.addEventListener("keydown", onKeydown);

  boot();
})();
