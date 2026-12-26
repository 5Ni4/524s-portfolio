(() => {
  const root = document.documentElement;
  const moving = () => root.dataset.motion === "on";
  const hero = document.querySelector(".hero");
  const art = document.querySelector(".hero-art");
  const flyer = document.querySelector(".flyer");
  const word = document.querySelector(".sound-word");
  const words = ["ふわっ", "ぴょん", "びゅん", "すいすい", "ぽよん"];
  let turn = 0;
  let translateTimer;
  let clearTimer;

  function finishFlight() {
    hero.classList.remove("flying");
    clearTimeout(translateTimer);
    clearTimeout(clearTimer);
    word.textContent = "";
    word.classList.remove("coded");
    art.querySelectorAll(".stardust").forEach(star => star.remove());
  }

  function flingStars() {
    for (let i = 0; i < 12; i++) {
      const star = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      const use = document.createElementNS(star.namespaceURI, "use");
      const angle = i * Math.PI / 6;
      const length = 40 + (i % 3) * 8;
      star.setAttribute("viewBox", "0 0 50 50");
      star.setAttribute("aria-hidden", "true");
      use.setAttribute("href", i % 2 ? "#spark" : "#star");
      star.append(use);
      star.classList.add("stardust");
      star.style.setProperty("--dx", Math.cos(angle) * length * 20 + "%");
      star.style.setProperty("--dy", Math.sin(angle) * length * 19 + "%");
      star.style.animationDelay = 90 + (i % 3) * 48 + "ms";
      art.append(star);
    }
  }

  // The character is the approved transparent drawing, including the two drops.
  // Only the placement changes. The Japanese sound appears first in 524 Nazo Kana.
  flyer.addEventListener("click", () => {
    finishFlight();
    word.textContent = words[turn++ % words.length];
    word.classList.add("coded");
    if (moving()) {
      void flyer.offsetWidth;
      hero.classList.add("flying");
      flingStars();
    }
    translateTimer = setTimeout(() => word.classList.remove("coded"), 830);
    clearTimer = setTimeout(finishFlight, 1880);
  });

  let pointerFrame = 0;
  hero.addEventListener("pointermove", event => {
    if (event.pointerType !== "mouse" || !moving() || pointerFrame) return;
    pointerFrame = requestAnimationFrame(() => {
      pointerFrame = 0;
      if (!moving()) return;
      const box = hero.getBoundingClientRect();
      hero.style.setProperty("--px", (event.clientX / box.width - .5).toFixed(3));
      hero.style.setProperty("--py", ((event.clientY - box.top) / box.height - .5).toFixed(3));
    });
  }, { passive: true });
  function centerLayers() {
    cancelAnimationFrame(pointerFrame);
    pointerFrame = 0;
    hero.style.removeProperty("--px");
    hero.style.removeProperty("--py");
  }
  hero.addEventListener("pointerleave", centerLayers);
  document.addEventListener("portfolio:motion", () => {
    if (!moving()) {
      finishFlight();
      centerLayers();
    }
  });

  if ("IntersectionObserver" in window) {
    // Never conceal content while waiting for JS or a scroll event.
    const reveal = new IntersectionObserver((entries, observer) => {
      let delay = 0;
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        const item = entry.target;
        observer.unobserve(item);
        if (!moving() || item.classList.contains("seen")) continue;
        item.style.setProperty("--delay", Math.min(delay++ * 65, 195) + "ms");
        item.classList.add("seen");
      }
    }, { rootMargin: "0px 0px 18px", threshold: .06 });
    document.querySelectorAll("[data-reveal]").forEach(node => reveal.observe(node));
    const cover = new IntersectionObserver(([entry]) => {
      hero.classList.toggle("away", !entry.isIntersecting);
    });
    cover.observe(hero);
  }

  // Keep the bonsai fixed where it has a gutter. On narrow displays it rests
  // in the sky and comes back at the footer, leaving the copy and controls clear.
  const bonsai = document.querySelector(".bonsai-link");
  const footer = document.querySelector(".site-footer");
  let layoutFrame = 0;
  function fitBonsai() {
    layoutFrame = 0;
    const y = innerHeight - 80;
    bonsai.classList.toggle("tucked",
      hero.getBoundingClientRect().bottom < y + 36 && footer.getBoundingClientRect().top > y);
  }
  function updateLayout() {
    if (!layoutFrame) layoutFrame = requestAnimationFrame(fitBonsai);
  }
  fitBonsai();
  addEventListener("resize", updateLayout);
  addEventListener("scroll", updateLayout, { passive: true });
  addEventListener("pageshow", updateLayout);
  document.fonts.ready.then(updateLayout);

  // No replacement within one pass through the work. Never auto-open a link
  // (one of the toys is a ZIP file). The cards are the single source of truth.
  const toys = Array.from(document.querySelectorAll(".projects-grid .project-card"));
  const picker = document.querySelector(".toy-picker");
  const result = picker.querySelector(".draw-result");
  const random = document.querySelector(".random-toy");
  let pool = [];
  let last;
  function draw() {
    if (!pool.length) pool = toys.slice();
    let index = Math.floor(Math.random() * pool.length);
    if (pool.length > 1 && pool[index] === last) index = (index + 1) % pool.length;
    [last] = pool.splice(index, 1);
    const card = last.cloneNode(true);
    card.removeAttribute("id");
    card.removeAttribute("style");
    card.removeAttribute("data-reveal");
    card.classList.remove("seen");
    card.querySelector("img").loading = "eager";
    card.querySelector(".external")?.remove();
    const action = document.createElement("span");
    action.className = "shop-all";
    action.textContent = card.querySelector(".zip") ? "ZIPをダウンロード" : "ひらく ↗";
    card.append(action);
    result.replaceChildren(card);
    picker.scrollTop = 0;
  }
  if (typeof picker.showModal === "function" && toys.length) {
    random.hidden = false;
    random.addEventListener("click", () => {
      draw();
      picker.showModal();
    });
    picker.querySelector(".draw-again").addEventListener("click", draw);
    picker.querySelector(".close-picker").addEventListener("click", () => picker.close());
    picker.addEventListener("click", event => {
      if (event.target !== picker) return;
      const r = picker.getBoundingClientRect();
      if (event.clientX < r.left || event.clientX > r.right ||
          event.clientY < r.top || event.clientY > r.bottom) picker.close();
    });
    picker.addEventListener("close", () => {
      result.replaceChildren();
      random.focus({ preventScroll: true });
    });
  }

  for (const sticker of document.querySelectorAll(".shop-sticker")) {
    const title = sticker.querySelector("img").alt;
    sticker.dataset.caption = title;
    // Keep the visible tooltip and the image alt from being read as two titles.
    sticker.setAttribute("aria-label", title);
  }

  document.querySelectorAll(".clear-file-flip").forEach(button => {
    const front = button.querySelector(".clear-file-flip-front");
    const back = button.querySelector(".clear-file-flip-back");
    function face() {
      const flipped = button.classList.contains("is-flipped");
      const side = flipped ? "back" : "front";
      const label = button.dataset[side + "Label"];
      const description = button.dataset[side + "Description"];
      const next = flipped ? "表面" : "裏面";
      button.setAttribute("aria-label", label + (description ? "。" + description : "") + "。" + next + "に切り替え");
      button.setAttribute("aria-pressed", String(flipped));
      front.setAttribute("aria-hidden", String(flipped));
      back.setAttribute("aria-hidden", String(!flipped));
    }
    button.addEventListener("click", () => {
      button.classList.toggle("is-flipped");
      face();
    });
    face();
  });
})();
