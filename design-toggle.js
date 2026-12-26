(() => {
  const root = document.documentElement;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const themeKey = "r524-portfolio-design";
  const pauseKey = "r524-portfolio-paused";

  // Set both before first paint. A blocked storage API must not block the controls.
  function read(key) {
    try { return localStorage.getItem(key); } catch { return null; }
  }
  function save(key, value) {
    try { localStorage.setItem(key, value); } catch {}
  }
  if (read(themeKey) === "simple") root.dataset.design = "simple";
  root.dataset.motion = reduced.matches || read(pauseKey) === "true" ? "off" : "on";
  const themeColor = document.querySelector('meta[name="theme-color"]');
  const setBrowserColor = () => {
    themeColor.content = root.dataset.design === "colorful" ? "#39bad7" : "#ffffff";
  };
  setBrowserColor();

  document.addEventListener("DOMContentLoaded", () => {
    const paint = document.getElementById("design-toggle");
    const label = paint.querySelector(".theme-current");
    const motion = document.getElementById("motion-toggle");
    let change;

    function updateTheme() {
      const isSky = root.dataset.design === "colorful";
      label.textContent = isSky ? "524" : "WHITE";
      paint.setAttribute("aria-pressed", String(isSky));
      paint.title = isSky ? "白テーマに切り替え" : "524テーマに切り替え";
      paint.setAttribute("aria-label", label.textContent + "テーマ。" + paint.title);
      setBrowserColor();
    }
    updateTheme();
    paint.addEventListener("click", () => {
      change?.skipTransition();
      const swap = () => {
        root.dataset.design = root.dataset.design === "colorful" ? "simple" : "colorful";
        save(themeKey, root.dataset.design);
        updateTheme();
      };
      if (!document.startViewTransition || root.dataset.motion === "off") return swap();
      const rect = paint.getBoundingClientRect();
      root.style.setProperty("--paint-x", rect.left + rect.width / 2 + "px");
      root.style.setProperty("--paint-y", rect.top + rect.height / 2 + "px");
      change = document.startViewTransition(swap);
    });

    function setMotion(paused) {
      root.dataset.motion = paused ? "off" : "on";
      motion.title = paused ? "動きを再生する" : "動きを止める";
      motion.setAttribute("aria-label", motion.title);
      motion.setAttribute("aria-pressed", String(paused));
      if (paused) change?.skipTransition();
      document.dispatchEvent(new Event("portfolio:motion"));
    }
    setMotion(root.dataset.motion === "off");
    motion.addEventListener("click", () => {
      const pause = root.dataset.motion !== "off";
      setMotion(pause);
      save(pauseKey, String(pause));
    });
    reduced.addEventListener("change", () => {
      setMotion(reduced.matches || read(pauseKey) === "true");
    });
  });
})();
