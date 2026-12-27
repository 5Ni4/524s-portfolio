// Render the list once, so the archive remains readable without JavaScript.
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const rows = require("../activity/events.json");
const source = path.join(__dirname, "../activity");
const destination = process.argv[2];
const escape = (s) => s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
const years = new Map();
const unique = new Set();

function checkLink(url, date) {
  const target = new URL(url);
  assert(target.protocol === "https:" && !target.username && !target.password && !/\s/.test(url),
    "Expected an HTTPS link on " + date);
}

for (const row of rows) {
  const { date, event, calendarName, category, url, slides } = row;
  assert(/^\d{4}-\d{2}-\d{2}$/.test(date) && new Date(date).toISOString().slice(0, 10) === date, date);
  assert(event.trim() && category.trim(), "Missing event name or role on " + date);
  if (calendarName !== undefined) {
    assert(typeof calendarName === "string" && calendarName.trim() && calendarName === calendarName.trim(),
      "Invalid calendar name on " + date);
  }
  if (url !== undefined) checkLink(url, date);
  if (slides !== undefined) {
    assert(url && category.split("・").includes("登壇") && slides?.title?.trim() && slides.url !== url,
      "Expected a separate deck and title for a talk on " + date);
    checkLink(slides.url, date);
  }
  const key = JSON.stringify([date, event, category]);
  assert(!unique.has(key), "Duplicate entry " + key);
  unique.add(key);
}
for (const row of rows.sort((a, b) => b.date.localeCompare(a.date))) {
  const year = row.date.slice(0, 4);
  if (!years.has(year)) years.set(year, []);
  years.get(year).push(row);
}

const links = [];
const sections = [];
for (const [year, events] of years) {
  links.push(`<a href="#y${year}" data-year="${year}" aria-label="${year}年">${year}<span>年</span></a>`);
  const list = events.map(({ date, event, calendarName, category, url, linkLabel, slides }, i) => {
    const [, month, day] = date.split("-");
    const divider = i && events[i - 1].date.slice(5, 7) !== month ? ' class="month"' : "";
    const short = calendarName ? ` data-calendar-name="${escape(calendarName)}"` : "";
    const details = `<time datetime="${date}">${month}<span>/</span>${day}</time> ` +
      `<span class="event"${short}>${escape(event)}</span> <span class="role">${escape(category)}</span>`;
    if (!url) return `<li${divider}><div class="record">${details}</div></li>`;
    const kind = linkLabel || (category.includes("執筆") ? "執筆記事" : "イベントページ");
    const link = (cls, href, name, contents) => {
      const title = name + "を新しいタブで開く";
      const label = `${year}/${month}/${day} ${event} ${category} ${title}`;
      return `<a class="${cls}" href="${escape(href)}" target="_blank" rel="noopener noreferrer" ` +
        `title="${escape(title)}" aria-label="${escape(label)}">${contents}</a>`;
    };
    const deck = slides ? link("slides", slides.url, `登壇資料「${slides.title}」`, "<span>登壇資料</span>") : "";
    return `<li${divider}>${link("record", url, kind, details)}${deck}</li>`;
  });
  sections.push(`<section id="y${year}" aria-label="${year}年"><h2>${year}年</h2><ul>\n${list.join("\n")}\n</ul></section>`);
}

// Empty months use the same seasonal artwork from another year when available.
const images = {};
const seasonal = {};
const months = [...years.keys()].flatMap(year =>
  Array.from({length: 12}, (_, i) => year + "-" + String(i + 1).padStart(2, "0")));
fs.mkdirSync(path.join(destination, "art"), { recursive: true });
for (const month of months) {
  const file = "art/" + month + ".webp";
  if (!fs.existsSync(path.join(source, file))) continue;
  fs.copyFileSync(path.join(source, file), path.join(destination, file));
  images[month] = file;
  seasonal[month.slice(5)] ??= file;
}
assert(images["2026-07"], "Missing archive illustration");
for (const month of months) {
  const number = month.slice(5);
  // October has no dedicated illustration yet. Avoid repeating July's art within a year.
  const fallback = month === "2025-10" ? images["2026-09"] : images["2025-07"];
  images[month] ??= seasonal[number] || fallback || images["2026-07"];
}
const content = { index: links.join(""), sections: sections.join("\n"), art: JSON.stringify(images) };
const html = fs.readFileSync(path.join(source, "template.html"), "utf8")
  .replace(/@@(\w+)@@/g, (_, key) => {
    assert(Object.hasOwn(content, key), key);
    return content[key];
  });
fs.writeFileSync(path.join(destination, "index.html"), html);
for (const file of ["style.css", "calendar.js"]) {
  fs.copyFileSync(path.join(source, file), path.join(destination, file));
}
