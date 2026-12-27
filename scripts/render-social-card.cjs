// Run from the repository with Playwright installed. No network or page builds required.
const { chromium } = require("playwright");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

const project = path.resolve(__dirname, "..");
const output = path.join(project, "assets", "sky", "portfolio.png");

(async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({
      viewport: { width: 1200, height: 630 },
      deviceScaleFactor: 1, reducedMotion: "reduce", locale: "ja-JP", offline: true,
    });
    await page.goto(pathToFileURL(path.join(project, "index.html")).href);
    // The share card uses the actual cover. Keep controls and links off a still image.
    await page.addStyleTag({ content: `
      .site-header, .section, .site-footer, .scroll-cue, .socials, .poke, .about, .hero-note { display: none; }
      .hero { --spread: 87vw; height: 630px; padding: 0 0 32px; display: grid; align-items: center; }
      .hero-copy { margin-top: -8px; }
      .hero-art { scale: 1.04; translate: 6% 1%; }
      .eyebrow { font-size: 32px; }
      .logo-title { width: 108%; margin: 10px 0 0 -3%; }
      .cloud-west { top: 20%; }
      .cloud-east { top: 64%; right: -7%; }
      .cloud-small { width: 8%; right: 60%; top: 74%; }
      .s1 { left: 6%; top: 70%; }
      .s2 { left: 18%; top: 16%; }
      .s6 { right: 9%; top: 16%; }
    ` });
    await page.evaluate(async () => {
      await Promise.all([...document.querySelectorAll(".hero-art img")].map(image => image.decode()));
      await document.fonts.ready;
      if (!document.fonts.check("700 32px Fredoka") || !document.querySelector(".logo-title").offsetWidth) {
        throw new Error("Cover fonts or styles did not load");
      }
    });
    await page.screenshot({ path: output });
    console.log(output);
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
