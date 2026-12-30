// Run against a static build, a Cloudflare preview or the public worker.
const assert = require("node:assert/strict");
const playwright = require("playwright");
const base = process.argv[2] || "http://127.0.0.1:4174/";
const engines = (process.env.BROWSERS || "chromium,webkit,firefox").split(",");

async function check(browser, width, height, engine) {
  const mobile = width < 540;
  const context = await browser.newContext({
    viewport: { width, height }, isMobile: mobile && engine !== "firefox", hasTouch: mobile,
    reducedMotion: "no-preference", locale: "ja-JP",
  });
  try {
    const page = await context.newPage();
    const errors = [];
    page.setDefaultTimeout(8000);
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("response", (r) => {
      if (r.status() >= 400) errors.push(r.status() + " " + r.url());
    });
    const find = selector => page.locator(selector);
    const hit = locator => mobile ? locator.tap() : locator.click();
    const assertState = async (selector, name, value) => {
      await page.waitForFunction(([s, attr, expected]) =>
        document.querySelector(s)?.getAttribute(attr) === expected, [selector, name, value]);
    };
    const res = await page.goto(base, { waitUntil: "load", timeout: 30000 });
    assert.equal(res.status(), 200);
    await page.evaluate(() => document.fonts.ready);
    assert.equal(await find("h1").innerText(), "R-524");
    assert.deepEqual(await find("h2").allTextContents(), ["TOYS", "SHOP", "OUTPUTS", "CAMERA", "学生の頃"]);
    assert.equal(await find(".shop-sticker").count(), 8);
    for (const sticker of await find(".shop-sticker").all()) {
      const name = await sticker.locator("img").getAttribute("alt");
      assert(name);
      assert.equal(await page.getByRole("link", { name, exact: true }).count(), 1);
    }
    const share = await find('meta[property="og:image"]').getAttribute("content");
    assert.equal(share, await find('meta[name="twitter:image"]').getAttribute("content"));
    const coverAlt = await find('meta[property="og:image:alt"]').getAttribute("content");
    assert.equal(coverAlt, await find('meta[name="twitter:image:alt"]').getAttribute("content"));
    assert(coverAlt.includes(await find(".flyer img").getAttribute("alt")));
    assert.equal(await find(".flyer img").getAttribute("src"), "assets/sky/star-524.webp");
    assert.equal(await find(".star-map .guide-stars use").count(), 12);
    assert.equal(await find(".constellation .plane").count(), 1);
    assert.equal(await find(".constellation .star-book").evaluate(async img => { await img.decode(); return img.naturalWidth; }), 480);
    assert.equal(share, new URL("assets/sky/portfolio.png", await find('link[rel="canonical"]').getAttribute("href")).href);
    assert.deepEqual(await page.evaluate(async url => {
      const image = new Image();
      image.src = new URL(new URL(url).pathname, location.href);
      await image.decode();
      return [image.naturalWidth, image.naturalHeight];
    }, share), [1200, 630]);
    assert.equal(await find(".book-cover").count(), 3);
    const earlyWork = find("main > #hobby + #student-days:last-child");
    assert.match(await earlyWork.ariaSnapshot(), /^- region "学生の頃":/);
    assert.deepEqual(await earlyWork.locator("h3").allTextContents(), ["クリアファイル", "ねこふぃっしゅ"]);
    assert.deepEqual(await earlyWork.locator("figcaption").allTextContents(), ["2014", "2015", "2016"]);
    const neko = earlyWork.locator(".nekofish");
    assert.match(await neko.locator(".card-description").innerText(), /大きな魚の背に、猫がちょこん。\s*中3のころ、落書きから生まれました。/);
    assert.equal(await neko.locator("img").getAttribute("src"), "assets/nekofish.png");
    assert.equal(await earlyWork.locator(".compact-hobby-link").getAttribute("href"),
      "https://store.line.me/stickershop/product/33149529/ja");
    assert.equal(await find(".clear-file-flip").count(), 3);
    assert.equal(await find(".site-nav a").count(), 4);
    assert.equal(await find('a[target="_blank"]:not([rel~="noreferrer"])').count(), 0);
    assert.deepEqual(await page.evaluate(() => {
      const ids = [...document.querySelectorAll("[id]")].map(el => el.id);
      const anchors = [...document.querySelectorAll('a[href^="#"]')];
      return [...ids.filter((id, i) => ids.indexOf(id) !== i),
        ...anchors.filter(a => !document.querySelector(a.hash)).map(a => a.hash)];
    }), []);
    const toyLinks = await find(".projects-grid a").evaluateAll(all => all.map(a => a.href));
    assert.equal(new Set(toyLinks).size, 10);
    assert(toyLinks.includes("https://524-shrine.vercel.app/toshikoshi-soba/"));
    await assertState("html", "data-design", "colorful");
    await assertState("html", "data-motion", "on");
    const skyAnimations = () => find(".constellation").evaluate(el =>
      el.getAnimations({ subtree: true }).map(animation => animation.animationName));
    const floating = await skyAnimations();
    assert(floating.includes("tracing") && floating.includes("lift-book"));
    await hit(find(".flyer"));
    await find(".hero.flying").waitFor();
    const flight = await skyAnimations();
    assert.equal(flight.filter(name => name === "star-pop").length, 12);
    assert(flight.includes("book-hop") && flight.includes("dash-plane"));
    assert.equal(await find(".stardust").count(), 12);
    const checkSound = async () => {
      const sound = find(".sound-word");
      assert(await sound.isVisible());
      assert.equal(await sound.textContent(), "ふわっ");
      assert.match(await sound.evaluate(el => getComputedStyle(el).fontFamily), /524 Nazo/);
      assert.equal(await find(".poke").isVisible(), false);
    };
    await checkSound();
    // The previous animation changed back to ordinary hiragana after 830 ms.
    await page.waitForFunction(() => document.querySelector(".sound-word").getAnimations()
      .some(a => a.animationName === "speak" && a.currentTime >= 1100));
    await checkSound();
    await find(".poke").waitFor();
    assert.equal(await find(".sound-word").textContent(), "");
    await hit(find("#design-toggle"));
    await assertState("html", "data-design", "simple");
    await page.waitForTimeout(720);
    await hit(find("#motion-toggle"));
    await assertState("html", "data-motion", "off");
    assert.equal(await page.evaluate(() => document.getAnimations().length), 0);
    await page.reload({ waitUntil: "load", timeout: 30000 });
    await assertState("html", "data-design", "simple");
    await assertState("html", "data-motion", "off");
    await hit(find("#design-toggle"));
    await assertState("html", "data-design", "colorful");
    await hit(find(".scroll-cue"));
    await page.waitForURL("**/#works");
    await hit(find(".random-toy"));
    await find("dialog[open]").waitFor();
    const cycle = [];
    for (let n = 0; n < toyLinks.length; n++) {
      const choice = find(".draw-result a");
      const href = await choice.getAttribute("href");
      assert(toyLinks.includes(href));
      cycle.push(href);
      if (href.endsWith(".zip")) assert.match(await choice.innerText(), /ダウンロード/);
      await hit(find(".draw-again"));
    }
    assert.equal(new Set(cycle).size, toyLinks.length);
    assert.notEqual(await find(".draw-result a").getAttribute("href"), cycle.at(-1));
    assert.equal(context.pages().length, 1);
    if (mobile) await hit(find(".close-picker"));
    else await page.keyboard.press("Escape");
    await find("dialog").waitFor({ state: "hidden" });
    await page.waitForFunction(() => document.activeElement === document.querySelector(".random-toy"));
    for (const flip of await find(".clear-file-flip").all()) {
      for (const pressed of ["true", "false"]) {
        await hit(flip);
        assert.equal(await flip.getAttribute("aria-pressed"), pressed);
        assert.equal(await flip.locator(".clear-file-flip-front").getAttribute("aria-hidden"), pressed);
      }
    }
    const photos = () => find("#instagram-posts a").evaluateAll(all => all.map(a => a.href));
    const previous = await photos();
    await hit(find("#refresh-instagram-posts"));
    const fresh = await photos();
    assert.equal(new Set([...previous, ...fresh]).size, 6);
    if (mobile) {
      await hit(find("#instagram-scroll-next"));
      await page.waitForFunction(() => document.querySelector("#instagram-posts").scrollLeft > 20);
      await hit(find("#instagram-scroll-prev"));
      await page.waitForFunction(() => document.querySelector("#instagram-posts").scrollLeft < 3);
    }
    const failed = await page.evaluate(async () => {
      const list = [...document.images];
      await Promise.allSettled(list.map(img => { img.loading = "eager"; return img.decode(); }));
      return list.filter(img => !img.complete || !img.naturalWidth).map(img => img.src);
    });
    assert.deepEqual(failed, []);
    await hit(find(".back-top"));
    await page.waitForFunction(() => scrollY === 0);
    await hit(find("#motion-toggle"));
    await page.emulateMedia({ reducedMotion: "reduce" });
    await assertState("html", "data-motion", "off");
    assert.equal(await page.evaluate(() => document.getAnimations().length), 0);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
    assert.deepEqual(errors, []);
    console.log(engine, width, "OK");
  } finally { await context.close(); }
}

async function missingSoundFont(browser, engine) {
  const page = await browser.newPage({ reducedMotion: "no-preference" });
  try {
    await page.route("**/nazo-sounds.woff2", route => route.abort());
    await page.goto(base);
    await page.evaluate(() => document.fonts.ready);
    await page.locator(".flyer").click();
    await page.locator(".hero.flying").waitFor();
    assert.equal(await page.locator(".sound-word").isVisible(), false);
    assert(await page.locator(".poke").isVisible());
    console.log(engine, "no fallback kana when font unavailable OK");
  } finally { await page.close(); }
}

async function layout(browser, engine) {
  const page = await browser.newPage({ reducedMotion: "reduce", locale: "ja-JP" });
  try {
    await page.goto(base);
    await page.evaluate(() => document.fonts.ready);
    const widths = [320, 360, 375, 390, 430, 540, 541, 600, 739, 740, 768, 820,
      880, 881, 1024, 1060, 1061, 1280, 1340, 1440, 1600, 1920, 2560];
    for (const theme of ["colorful", "simple"]) {
      if (theme === "simple") await page.locator("#design-toggle").click();
      for (const width of widths) {
        await page.setViewportSize({ width, height: 830 });
        const problems = await page.evaluate(() => {
          const errors = [];
          const box = selector => document.querySelector(selector).getBoundingClientRect();
          function avoid(x, y) {
            const a = box(x), b = box(y);
            if (Math.min(a.right, b.right) > Math.max(a.left, b.left) + 1 &&
                Math.min(a.bottom, b.bottom) > Math.max(a.top, b.top) + 1) errors.push(x + " overlaps " + y);
          }
          avoid(".brand", ".site-nav");
          // The last yellow droplet ends at (1394, 1499) in the 2048px source.
          const frame = box(".brand-icon"), icon = box(".brand-icon img");
          const dx = icon.left + icon.width * 1394 / 2048 - (frame.left + frame.width / 2);
          const dy = icon.top + icon.height * 1499 / 2048 - (frame.top + frame.height / 2);
          if (Math.hypot(dx, dy) > frame.width / 2 - 1) errors.push("clipped 524 droplet");
          avoid(".header-controls", ".site-nav");
          avoid(".random-toy", ".toys .section-heading svg:last-child");
          avoid(".site-header", ".eyebrow");
          avoid(".about", ".socials");
          avoid(".socials a:last-child", ".cloud-small");
          avoid(".instagram-card-actions", "#student-days-title");
          avoid("#student-days", ".site-footer");
          const hint = box(".poke");
          if (hint.right > innerWidth || hint.left < 0) errors.push("clipped 524 hint");
          for (const description of document.querySelectorAll("#student-days .card-description")) {
            const lines = Math.round(description.offsetHeight / parseFloat(getComputedStyle(description).lineHeight));
            if (lines !== 2) errors.push(description.closest("article").className + " wraps to " + lines + " lines");
          }
          if (document.documentElement.scrollWidth > innerWidth) errors.push("horizontal overflow");
          const grid = document.querySelector("#instagram-posts");
          if (innerWidth > 540 && grid.scrollWidth > grid.clientWidth + 2) errors.push("hidden photo");
          return errors;
        });
        assert.deepEqual(problems, [], [engine, width, theme, ...problems].join(" "));
      }
    }
    console.log(engine, widths.length, "widths × 2 themes OK");
  } finally { await page.close(); }
}

(async () => {
  for (const engine of engines) {
    const browser = await playwright[engine].launch();
    try {
      await layout(browser, engine);
      await check(browser, 390, 844, engine);
      await check(browser, 1440, 900, engine);
      await missingSoundFont(browser, engine);
    } finally { await browser.close(); }
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
