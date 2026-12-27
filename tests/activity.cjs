// Exercise the actual OUTPUTS link and check both views against the source record.
const assert = require("node:assert/strict");
const playwright = require("playwright");
const events = require("../activity/events.json").slice().sort((a, b) => b.date.localeCompare(a.date));
const months = [...new Set(events.map(row => row.date.slice(0, 7)))];
const base = process.argv[2] || "http://127.0.0.1:4174/";
const url = new URL("activity/", base).href;
const engines = (process.env.BROWSERS || "chromium,webkit,firefox").split(",");

async function check(browser, width, engine) {
  const mobile = width < 780;
  const page = await browser.newPage({
    viewport: {width, height: 844}, hasTouch: mobile, isMobile: mobile && engine !== "firefox",
    reducedMotion: "reduce", locale: "ja-JP",
  });
  const problems = [];
  page.on("pageerror", error => problems.push(error.message));
  page.on("response", r => { if (r.status() >= 400) problems.push(r.status() + " " + r.url()); });
  page.setDefaultTimeout(15000);
  const rows = selector => page.locator(selector).evaluateAll(items => items.map(li => ({
    date: li.querySelector("time").dateTime,
    event: li.querySelector(".event").textContent,
    category: li.querySelector(".role").textContent,
  })));
  const choose = async month => {
    await page.selectOption("#month", month);
    await page.waitForFunction(m => document.querySelector("#days td[data-date]")?.dataset.date.startsWith(m), month);
  };
  try {
    await page.goto(new URL("#speakerdeck", base).href);
    const link = page.getByRole("link", {name: "活動の記録を見る", exact: true});
    assert.equal(await link.count(), 1);
    if (mobile) await page.click("#design-toggle");
    await link.click();
    await page.waitForURL(url);
    assert.equal(await page.locator("#archive").isVisible(), true);
    if (mobile) assert.equal(await page.getAttribute("html", "data-design"), "simple");
    assert.deepEqual(await rows("#archive li"), events);
    await page.click("[data-view=calendar]");
    await page.waitForSelector("#days td");
    assert.deepEqual(await page.locator("#month option").evaluateAll(os => os.map(o => o.value)), months);
    for (const m of months) {
      await choose(m);
      await page.waitForFunction(() => {
        const art = document.querySelector("#spot");
        return art.complete && art.naturalWidth && art.currentSrc === art.src;
      });
      const expected = events.filter(e => e.date.startsWith(m)).sort((a, b) => a.date.localeCompare(b.date));
      const view = await page.evaluate(async () => {
        const art = document.querySelector("#spot");
        await new Promise(requestAnimationFrame);
        await art.decode();
        await document.fonts.ready;
        const entries = [...document.querySelectorAll("#days .entry")].map(el => ({
          date: el.closest("td").dataset.date,
          event: el.querySelector(".name").textContent,
          category: [...el.querySelectorAll(".tag")].map(el => el.textContent).join("・"),
        }));
        const dates = [...document.querySelectorAll("#days td[data-date]")];
        return {
          entries, year: document.querySelector("nav [aria-current]").dataset.year,
          days: dates.length,
          aligned: dates.every(td => new Date(td.dataset.date).getUTCDay() === td.cellIndex),
          overflow: document.documentElement.scrollWidth > innerWidth,
          loaded: art.naturalWidth > 0 && art.currentSrc === art.src,
          visible: document.querySelector(".entry").offsetWidth > 0,
        };
      });
      assert.deepEqual(view.entries, expected, m);
      assert.equal(view.year, m.slice(0, 4));
      assert.equal(view.days, new Date(Date.UTC(Number(m.slice(0, 4)), Number(m.slice(5)), 0)).getUTCDate());
      assert(view.aligned && view.loaded && !view.overflow, JSON.stringify({m, view}));
      assert.equal(view.visible, !mobile);
      if (mobile) assert.deepEqual(await rows("#month-items li:visible"), expected);
      if (m === months[0]) assert(await page.isDisabled("#next"));
      if (m === months.at(-1)) assert(await page.isDisabled("#prev"));
    }
    await choose("2026-04");
    if (mobile) {
      await page.tap('.day-pick[data-date="2026-04-19"]');
      assert.deepEqual(await rows("#month-items li"), events.filter(e => e.date === "2026-04-19"));
      await page.tap("#reset-day");
      assert.equal(await page.locator("#month-items li").count(), events.filter(e => e.date.startsWith("2026-04")).length);
    }
    await choose("2026-07");
    await page.click("[data-view=list]");
    await page.waitForSelector("#y2026:visible");
    await page.click("[data-view=calendar]");
    await page.waitForURL(url + "#calendar-2026-07");
    await page.reload();
    await page.waitForSelector("#days td[data-date='2026-07-13']");
    await page.click(".back");
    await page.waitForURL(new URL("#speakerdeck", base).href);
    await page.waitForFunction(() => {
      const rect = document.querySelector("#speakerdeck-title").getBoundingClientRect();
      return rect.top >= 0 && rect.bottom < innerHeight;
    });
    assert.deepEqual(problems, []);
    console.log(engine, width, events.length, "records,", months.length, "months, navigation OK");
  } finally { await page.close(); }
}

(async () => {
  for (const engine of engines) {
    const browser = await playwright[engine].launch();
    try {
      await check(browser, 390, engine);
      await check(browser, 1280, engine);
      const plain = await browser.newPage({javaScriptEnabled: false});
      await plain.goto(url);
      assert.equal(await plain.locator("#archive li:visible").count(), events.length);
    } finally { await browser.close(); }
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
