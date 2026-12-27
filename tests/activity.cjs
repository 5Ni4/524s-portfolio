// Exercise the actual OUTPUTS link and check both views against the source record.
const assert = require("node:assert/strict");
const playwright = require("playwright");
const events = require("../activity/events.json")
  .map(({date, event, calendarName = event, category, url, slides}) => ({
    date, event, calendarName, category, url: url || null, slides: slides?.url || null,
  }))
  .sort((a, b) => b.date.localeCompare(a.date));
const listRows = items => items.map(({calendarName, ...item}) => item);
const calendarRows = items => items.map(({calendarName, ...item}) => ({...item, event: calendarName}));
const talks = events.filter(e => e.slides);
const filters = ["登壇", "運営", "参加", "会場", "出展", "執筆"];
const years = [...new Set(events.map(row => row.date.slice(0, 4)))];
const months = years.flatMap(year => Array.from({length:12}, (_,i) => year + "-" + String(12-i).padStart(2,"0")));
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
    url: li.querySelector("a.record")?.getAttribute("href") || null,
    slides: li.querySelector("a.slides")?.getAttribute("href") || null,
  })));
  // Intercept the tab navigation so tests can exercise real clicks without sending traffic to hosts.
  const openRecord = async (locator, expected, position) => {
    const archiveURL = page.url();
    const tab = page.context().waitForEvent("page", {timeout:10000});
    if (mobile) await locator.tap({position});
    else await locator.click({position});
    const opened = await tab;
    await opened.waitForURL(expected, {timeout: 10000});
    assert.equal(await opened.evaluate(() => window.opener === null), true);
    await opened.close();
    assert.equal(page.url(), archiveURL);
  };
  const choose = async month => {
    await page.selectOption("#month", month);
    await page.waitForFunction(m => document.querySelector("#days td[data-date]")?.dataset.date.startsWith(m), month);
  };
  const selectRole = async role => {
    const button = page.locator(`[data-category="${role}"]`);
    if (mobile) await button.tap();
    else await button.click();
  };
  const verifyFilter = async (period, ...roles) => {
    const calendar = period.length === 7;
    const matching = events.filter(e => !roles.length || roles.some(r => e.category.split("・").includes(r)));
    const expected = matching.filter(e => e.date.startsWith(period));
    if (!calendar) assert(expected.length);
    assert.deepEqual(await page.locator("[data-category][aria-pressed=true]").allTextContents(), roles.length ? roles : ["すべて"]);
    assert.deepEqual(new URL(page.url()).searchParams.getAll("role"), roles);
    assert.equal(await page.locator("#result-count b").innerText(), String(expected.length));
    assert.equal(await page.getAttribute("nav [aria-current]", "data-year"), period.slice(0, 4));
    assert.deepEqual(await page.locator("nav a[href]").evaluateAll(as => as.map(a => a.dataset.year)),
      calendar ? years : [...new Set(matching.map(e => e.date.slice(0, 4)))]);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
    if (calendar) {
      expected.sort((a, b) => a.date.localeCompare(b.date));
      assert.equal(await page.inputValue("#month"), period);
      assert.deepEqual(await page.locator("#month option").evaluateAll(os => os.map(o => [o.value, o.text])),
        months.map(m => [m, m.slice(0,4)+"年"+Number(m.slice(5))+"月　"+matching.filter(e=>e.date.startsWith(m)).length+"件"]));
      assert.equal(await page.isVisible("#empty-month"), !expected.length);
      assert.equal(await page.isVisible("#show-all"), !expected.length && events.some(e=>e.date.startsWith(period)));
      assert.deepEqual(await page.locator("#days td.marked").evaluateAll(cs => cs.map(c => c.dataset.date)),
        [...new Set(expected.map(e => e.date))]);
      assert.deepEqual(await page.locator("#days .name").allTextContents(), expected.map(e => e.calendarName));
      assert.deepEqual(await rows("#month-items li"), calendarRows(expected));
    } else {
      assert.deepEqual(await rows("#archive li:visible"), listRows(expected));
    }
  };
  try {
    await page.goto(new URL("#speakerdeck", base).href);
    const link = page.getByRole("link", {name: "活動の記録を見る", exact: true});
    assert.equal(await link.count(), 1);
    if (mobile) await page.click("#design-toggle");
    await page.evaluate(() => document.fonts.ready);
    await link.evaluate(el => el.scrollIntoView({block: "center", behavior: "instant"}));
    await link.click();
    await page.waitForURL(url);
    assert.equal(await page.locator("#archive").isVisible(), true);
    if (mobile) assert.equal(await page.getAttribute("html", "data-design"), "simple");
    assert.deepEqual(await rows("#archive li"), listRows(events));
    assert.deepEqual(await page.locator("[data-category]").allTextContents(), ["すべて", ...filters]);
    const targets = new Set(events.flatMap(e => [e.url, e.slides]).filter(Boolean).map(u => u.split("#")[0]));
    await page.context().route(u => targets.has(u.href.split("#")[0]), route =>
      route.fulfill({status: 200, contentType: "text/html", body: "<title>Link check</title>"}));
    await openRecord(page.locator("#archive a.record:visible").first(), events.find(e => e.url).url, {x: 10, y: 12});
    const firstTalk = talks.find(e => e.date.startsWith(months[0].slice(0,4)));
    if (firstTalk) {
      const talk = page.locator("#archive li:visible").filter({has: page.locator(`a.slides[href="${firstTalk.slides}"]`)}).first();
      await openRecord(talk.locator("a.slides"), firstTalk.slides);
      await openRecord(talk.locator(".event"), firstTalk.url);
    }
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
          url: el.getAttribute("href"),
          slides: el.nextElementSibling?.matches("a.slides") ? el.nextElementSibling.getAttribute("href") : null,
        }));
        const dayTargets = [...document.querySelectorAll("#days td.marked")].every(td => {
          const items = td.querySelectorAll(".entry");
          const picker = td.querySelector(".day-pick");
          const direct = items.length === 1 && items[0].matches("a") && !td.querySelector("a.slides");
          return direct ? picker.href === items[0].href && !picker.hasAttribute("aria-pressed")
            : picker.matches("button[aria-controls=month-items]");
        });
        const safe = [...document.querySelectorAll("li > a, #days a")].every(el =>
          el.protocol === "https:" && el.target === "_blank" && el.relList.contains("noreferrer")
            && el.relList.contains("noopener") && el.getAttribute("aria-label").includes("新しいタブ"));
        const dates = [...document.querySelectorAll("#days td[data-date]")];
        return {
          entries, dayTargets, safe, year: document.querySelector("nav [aria-current]").dataset.year,
          days: dates.length,
          aligned: dates.every(td => new Date(td.dataset.date).getUTCDay() === td.cellIndex),
          overflow: document.documentElement.scrollWidth > innerWidth,
          loaded: art.naturalWidth > 0 && art.currentSrc === art.src,
          visible: !!document.querySelector(".entry")?.offsetWidth,
          empty: !document.querySelector("#empty-month").hidden,
          count: Number(document.querySelector("#result-count b").textContent),
        };
      });
      assert.deepEqual(view.entries, calendarRows(expected), m);
      const targets = page.locator(mobile ? "#month-items .record" : "#days .entry");
      const labels = await targets.evaluateAll(elements => elements.map(el => ({
        title: el.title, accessible: el.getAttribute("aria-label"),
      })));
      for (const [i, row] of expected.entries()) {
        if (row.calendarName !== row.event) assert.equal(labels[i].title, row.event);
        if (row.url) assert(labels[i].accessible.includes(row.calendarName));
      }
      assert(view.dayTargets && view.safe, m);
      assert.equal(view.year, m.slice(0, 4));
      assert.equal(view.days, new Date(Date.UTC(Number(m.slice(0, 4)), Number(m.slice(5)), 0)).getUTCDate());
      assert(view.aligned && view.loaded && !view.overflow, JSON.stringify({m, view}));
      assert.equal(view.visible, !mobile && expected.length > 0);
      assert.equal(view.count, expected.length);
      assert.equal(view.empty, !expected.length);
      if (!expected.length) {
        assert.equal(await page.innerText("#empty-message"), "この月の記録はありません");
        assert.equal(await page.locator("#days .day-pick").count(), 0);
      }
      if (mobile) assert.deepEqual(await rows("#month-items li:visible"), calendarRows(expected));
      for (const talk of expected.filter(e => e.slides)) {
        const cell = page.locator(`#days td[data-date="${talk.date}"]`);
        if (mobile) {
          await cell.locator("button.day-pick").tap();
          assert.deepEqual(await rows("#month-items li:visible"), calendarRows(expected.filter(e => e.date === talk.date)));
        }
        const area = mobile ? page.locator("#month-items") : cell;
        const deck = area.locator(`a.slides[href="${talk.slides}"]`);
        assert.equal(await deck.innerText(), "登壇資料");
        assert((await deck.getAttribute("aria-label")).includes(talk.event));
        await openRecord(deck, talk.slides);
        if (talk === firstTalk) {
          const event = area.locator(mobile ? "a.record" : "a.entry").filter({hasText: talk.calendarName});
          await openRecord(event.locator(mobile ? ".event" : ".name"), talk.url);
        }
        if (mobile) await page.tap("#reset-day");
      }
      if (m === months[0]) assert(await page.isDisabled("#next"));
      if (m === months.at(-1)) assert(await page.isDisabled("#prev"));
      const article = expected.find(e => e.category === "執筆" && e.url);
      if (article) {
        const day = page.locator(`#days td[data-date="${article.date}"]`);
        await openRecord(day, article.url, {x: 8, y: 10});
      }
    }
    const step = async (id, period) => {
      await page.click(id);
      await page.waitForURL(u => u.hash === "#calendar-" + period);
      await page.waitForSelector(`td[data-date="${period}-01"]`);
    };
    await choose("2026-09");
    await step("#next", "2026-10");
    await verifyFilter("2026-10");
    await step("#next", "2026-11");
    await page.reload();
    await verifyFilter("2026-11");
    await step("#next", "2026-12");
    await step("#prev", "2026-11");
    await page.goBack();
    await verifyFilter("2026-12");
    await page.goForward();
    await verifyFilter("2026-11");
    await page.click('[data-view="list"]');
    await page.waitForSelector("#y2026:visible");
    await page.click('[data-view="calendar"]');
    await page.waitForSelector('td[data-date="2026-11-01"]');
    await choose("2025-12");
    await step("#next", "2026-01");
    await step("#prev", "2025-12");
    await selectRole("運営");
    await verifyFilter("2025-12", "運営");
    assert.equal(await page.innerText("#empty-message"), "選んだカテゴリの記録はありません");
    await step('[data-year="2024"]', "2024-12");
    await verifyFilter("2024-12", "運営");
    await step("#next", "2025-01");
    await verifyFilter("2025-01", "運営");
    await step('[data-year="2026"]', "2026-01");
    await verifyFilter("2026-01", "運営");
    await page.click("#show-all");
    await verifyFilter("2026-01");
    await choose("2026-04");
    if (mobile) {
      await page.tap('.day-pick[data-date="2026-04-19"]');
      assert.deepEqual(await rows("#month-items li"), calendarRows(events.filter(e => e.date === "2026-04-19")));
      await openRecord(page.locator("#month-items a.record").nth(1), events.filter(e => e.date === "2026-04-19")[1].url);
      await page.tap("#reset-day");
      assert.equal(await page.locator("#month-items li").count(), events.filter(e => e.date.startsWith("2026-04")).length);
    } else {
      await openRecord(page.locator('.multiple a.entry').nth(1), events.filter(e => e.date === "2026-04-19")[1].url);
    }
    await choose("2026-07");
    assert.equal(await page.locator('td[data-date="2026-07-22"] a').count(), 0);
    await page.click("[data-view=list]");
    await page.waitForSelector("#y2026:visible");
    assert.deepEqual(await rows("#archive li"), listRows(events));
    await page.click("[data-view=calendar]");
    await page.waitForURL(url + "#calendar-2026-07");
    await page.reload();
    await page.waitForSelector("#days td[data-date='2026-07-13']");
    if (mobile) await page.tap('.day-pick[data-date="2026-07-31"]');
    await selectRole("登壇");
    await verifyFilter("2026-07", "登壇");
    assert(await page.isHidden("#reset-day"));
    await selectRole("運営");
    await verifyFilter("2026-07", "登壇", "運営");
    await page.reload();
    await verifyFilter("2026-07", "登壇", "運営");
    await page.click("[data-view=list]");
    await page.waitForSelector("#y2026:visible");
    assert.equal(await page.evaluate(() => window.scrollY), 0);
    await verifyFilter("2026", "登壇", "運営");
    await selectRole("運営");
    await verifyFilter("2026", "登壇");
    await openRecord(page.locator("#archive a.slides:visible").first(), talks.find(t => t.date.startsWith("2026")).slides);
    await page.click('[data-year="2025"]');
    await page.waitForSelector("#y2025:visible");
    await verifyFilter("2025", "登壇");
    await selectRole("");
    await verifyFilter("2025");
    await page.goBack();
    await verifyFilter("2025", "登壇");
    await page.goForward();
    await verifyFilter("2025");
    for (const role of filters) {
      await selectRole(role);
      const year = await page.getAttribute("nav [aria-current]", "data-year");
      await verifyFilter(year, role);
      await selectRole("");
    }
    await page.click(".back");
    await page.waitForURL(new URL("#speakerdeck", base).href);
    await page.waitForFunction(() => {
      const rect = document.querySelector("#speakerdeck-title").getBoundingClientRect();
      return rect.top >= 0 && rect.bottom < innerHeight;
    });
    assert.deepEqual(problems, []);
    console.log(engine, width, events.length, "records,", months.length, "months, filters and navigation OK");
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
      assert.deepEqual(await plain.locator("#archive .event:visible").allTextContents(), events.map(e => e.event));
      assert.equal(await plain.locator("#archive a.record:visible").count(), events.filter(e => e.url).length);
      assert.equal(await plain.locator("#archive a.slides:visible").count(), talks.length);
      assert(await plain.isHidden(".categories"));
    } finally { await browser.close(); }
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
