// Smoke test for amby-house-championship/ (needs Node 14+ because the app uses ?? and ?.).
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const {JSDOM} = require("jsdom");

const ROOT = path.join(__dirname, "..", "amby-house-championship");

(async () => {
  const dom = await JSDOM.fromFile(path.join(ROOT, "index.html"), {
    runScripts: "dangerously",
    resources: "usable",
    pretendToBeVisual: true,
    beforeParse(window) {
      // file:// pages get no localStorage in jsdom, so use an in-memory one.
      const store = {};
      Object.defineProperty(window, "localStorage", {
        value: {
          getItem: (k) => (k in store ? store[k] : null),
          setItem: (k, v) => { store[k] = String(v); },
          removeItem: (k) => { delete store[k]; },
        },
      });
      // jsdom has no fetch; serve the data files from disk.
      window.fetch = async (url) => {
        const file = path.join(ROOT, String(url).split("?")[0]);
        if (!fs.existsSync(file)) return {ok: false, status: 404};
        const text = fs.readFileSync(file, "utf8");
        return {ok: true, status: 200, json: async () => JSON.parse(text)};
      };
    },
  });
  const {window} = dom;
  const doc = window.document;
  const $ = (id) => doc.getElementById(id);
  await new Promise((resolve) => window.addEventListener("load", resolve));
  await new Promise((resolve) => setTimeout(resolve, 300));

  const errors = [];
  window.addEventListener("error", (e) => errors.push(e.message));

  assert(!$("view-setup").hidden, "setup view should show after boot");
  assert.strictEqual($("draft-status").textContent.split(" ")[0], "8");

  $("btn-shuffle").click();
  assert(!$("btn-start").disabled, "start should be enabled once everyone is seated");
  $("btn-start").click();
  assert(!$("view-board").hidden, "board should show after starting");

  assert.strictEqual(doc.querySelectorAll("[id*=mission]").length, 0, "no mission elements should remain");

  $("btn-end-game").click();
  assert(!$("overlay-end").hidden, "end overlay should open");
  assert.strictEqual($("end-title").textContent, "Final scores");
  const rows = [...$("end-body").children].map((e) => e.textContent);
  assert.strictEqual(rows.length, 2, "one row per team");
  assert(!rows.join(" ").includes("Orange"), "there should be no Orange team");
  assert.deepStrictEqual(rows.map((r) => r.split(" ")[1]).sort(), ["Red", "Yellow"]);
  const everyone = ["Adi", "Harsh", "Gowtham", "Vimala", "Kishore", "Vasanth", "Vignesh", "Sneha"];
  for (const n of everyone) assert(rows.join(" ").includes(n), `${n} should be listed on a team`);
  assert(!/mission/i.test($("overlay-end").textContent), "end screen should not mention missions");

  $("btn-crown").click();
  assert(!$("overlay-winner").hidden, "crowning should show the winner overlay");
  assert.deepStrictEqual(errors, []);
  console.log("amby smoke test passed");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
