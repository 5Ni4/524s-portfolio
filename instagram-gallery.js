(() => {
  const instagramShortcodes = [
    "DIYSW4AStBI", "DISSq33StOn", "DIPo4V8yYS8", "DPnVjpNkc7e",
    "DMc6jL3Slzd", "DMIXK75Sp6a", "DL2Tto7yr4Z", "DJmMSoeSXHE",
    "DJeRcSVSLu_", "DJZDLUqSYVR", "DJSuTLKSWuv", "DJRKTZhS3Mr",
    "DJQPQBnyWbZ", "DJO60OSS0nL", "DJJpCi6yGDL", "DJCJwANSMQ4",
    "DI1ABwcyCed", "DItefReyuDh", "DId6OY6SXd5", "DId3l6Oyz_O",
    "DIbhFhKSkSV", "DINEnBpyLd2", "DIJWF1MS_Ol", "DIGmz0_yLIU",
    "DIB80lpS17d", "DH52i5oSqx_", "DH17tmHSDTX", "DHvgEGqy7-z",
    "DHpA1oZy4rT", "DHkzi-KyoCG", "DHcQsoyBJ2S", "DHD4OVtyk4x",
    "DG4IbRuy54j", "DG0YpFgyi5j", "DGr9QmByRKd", "DGiNSHISt1k"
  ];
  const instagramPostDates = {
    "DIYSW4AStBI": "2025-04-13",
    "DISSq33StOn": "2025-04-10",
    "DIPo4V8yYS8": "2025-04-09",
    "DPnVjpNkc7e": "2025-10-09",
    "DMc6jL3Slzd": "2025-07-23",
    "DMIXK75Sp6a": "2025-07-15",
    "DL2Tto7yr4Z": "2025-07-08",
    "DJmMSoeSXHE": "2025-05-13",
    "DJeRcSVSLu_": "2025-05-10",
    "DJZDLUqSYVR": "2025-05-08",
    "DJSuTLKSWuv": "2025-05-05",
    "DJRKTZhS3Mr": "2025-05-05",
    "DJQPQBnyWbZ": "2025-05-04",
    "DJO60OSS0nL": "2025-05-04",
    "DJJpCi6yGDL": "2025-05-02",
    "DJCJwANSMQ4": "2025-04-29",
    "DI1ABwcyCed": "2025-04-24",
    "DItefReyuDh": "2025-04-21",
    "DId6OY6SXd5": "2025-04-15",
    "DId3l6Oyz_O": "2025-04-15",
    "DIbhFhKSkSV": "2025-04-14",
    "DINEnBpyLd2": "2025-04-08",
    "DIJWF1MS_Ol": "2025-04-07",
    "DIGmz0_yLIU": "2025-04-06",
    "DIB80lpS17d": "2025-04-04",
    "DH52i5oSqx_": "2025-04-01",
    "DH17tmHSDTX": "2025-03-30",
    "DHvgEGqy7-z": "2025-03-28",
    "DHpA1oZy4rT": "2025-03-25",
    "DHkzi-KyoCG": "2025-03-24",
    "DHcQsoyBJ2S": "2025-03-20",
    "DHD4OVtyk4x": "2025-03-11",
    "DG4IbRuy54j": "2025-03-06",
    "DG0YpFgyi5j": "2025-03-05",
    "DGr9QmByRKd": "2025-03-01",
    "DGiNSHISt1k": "2025-02-26"
  };

  const instagramPosts = document.querySelector("#instagram-posts");
  const instagramStatus = document.querySelector("#instagram-status");
  const refreshInstagramButton = document.querySelector("#refresh-instagram-posts");
  const scrollNavigation = document.querySelector("#instagram-scroll-navigation");
  const previousPostButton = document.querySelector("#instagram-scroll-prev");
  const nextPostButton = document.querySelector("#instagram-scroll-next");
  if (!instagramPosts || !instagramStatus || !refreshInstagramButton) return;

  function updateScrollControls() {
    if (!scrollNavigation || !previousPostButton || !nextPostButton) return;
    const hasOverflow = window.matchMedia("(max-width: 540px)").matches
      && instagramPosts.scrollWidth > instagramPosts.clientWidth + 4;
    scrollNavigation.hidden = !hasOverflow;
    previousPostButton.hidden = !hasOverflow;
    nextPostButton.hidden = !hasOverflow;
    previousPostButton.disabled = instagramPosts.scrollLeft < 3;
    nextPostButton.disabled = instagramPosts.scrollLeft + instagramPosts.clientWidth >= instagramPosts.scrollWidth - 3;
  }

  function scrollToAdjacentPost(direction) {
    const firstPost = instagramPosts.firstElementChild;
    if (!firstPost) return;
    const stride = firstPost.nextElementSibling.offsetLeft - firstPost.offsetLeft;
    const behavior = document.documentElement.dataset.motion === "off" ? "instant" : "smooth";
    instagramPosts.scrollBy({ left: direction * stride, behavior });
  }

  instagramPosts.addEventListener("scroll", updateScrollControls, { passive: true });
  window.addEventListener("resize", updateScrollControls);
  previousPostButton?.addEventListener("click", () => scrollToAdjacentPost(-1));
  nextPostButton?.addEventListener("click", () => scrollToAdjacentPost(1));

  let previousSelection = [];

  function pickThreeAtRandom(items) {
    const shuffled = [...items];
    for (let i = shuffled.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    return shuffled.slice(0, 3);
  }

  function createPolaroidCaption(shortcode, tagName) {
    const caption = document.createElement(tagName);
    caption.className = "instagram-polaroid-caption";
    const publishedOn = instagramPostDates[shortcode];
    if (publishedOn) {
      const time = document.createElement("time");
      time.dateTime = publishedOn;
      time.textContent = publishedOn.split("-").join(".");
      caption.append(time);
    } else {
      caption.textContent = "R-524 · CAMERA";
    }
    return caption;
  }

  function createPhotoCard(shortcode) {
    const link = document.createElement("a");
    link.className = "instagram-polaroid instagram-photo-card";
    link.href = `https://www.instagram.com/p/${shortcode}/`;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    const publishedOn = instagramPostDates[shortcode];
    link.setAttribute("aria-label", publishedOn
      ? `${publishedOn} の写真をInstagramで見る`
      : "Instagramで写真を見る");
    const viewport = document.createElement("span");
    viewport.className = "instagram-photo";
    const image = document.createElement("img");
    image.src = `assets/camera-previews/${shortcode}.webp`;
    image.alt = "R-524の写真";
    image.loading = "lazy";
    image.decoding = "async";
    image.addEventListener("error", () => {
      const fallback = document.createElement("span");
      fallback.className = "instagram-fallback-image";
      fallback.textContent = "Instagramで写真を見る ↗";
      image.replaceWith(fallback);
    }, { once: true });
    viewport.append(image);
    link.append(viewport, createPolaroidCaption(shortcode, "span"));
    return link;
  }

  function showRandomInstagramPosts(event) {
    const fresh = instagramShortcodes.filter((code) => !previousSelection.includes(code));
    const selected = pickThreeAtRandom(fresh.length >= 3 ? fresh : instagramShortcodes);
    previousSelection = selected;
    instagramPosts.replaceChildren(...selected.map(createPhotoCard));
    instagramPosts.scrollTo({ left: 0, behavior: "instant" });
    if (event) {
      refreshInstagramButton.classList.remove("rolled");
      void refreshInstagramButton.offsetWidth;
      refreshInstagramButton.classList.add("rolled");
    }
    instagramPosts.setAttribute("aria-busy", "false");
    instagramStatus.textContent = event ? "別の写真を3枚表示しました。" : "";
    requestAnimationFrame(updateScrollControls);
  }

  refreshInstagramButton.addEventListener("click", showRandomInstagramPosts);
  showRandomInstagramPosts();
})();
