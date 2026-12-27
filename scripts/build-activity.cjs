// Render the list once, so the archive remains readable without JavaScript.
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const rows = require("../activity/events.json");
const source = path.join(__dirname, "../activity");
const destination = process.argv[2];
const escape = (s) => s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
const years = new Map();
const unique = new Set();

for (const row of rows) {
  const { date, event, category } = row;
  assert(/^\d{4}-\d{2}-\d{2}$/.test(date) && new Date(date).toISOString().slice(0, 10) === date, date);
  assert(event.trim() && category.trim(), "Missing event name or role on " + date);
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
  const list = events.map(({ date, event, category }, i) => {
    const [, month, day] = date.split("-");
    const divider = i && events[i - 1].date.slice(5, 7) !== month ? ' class="month"' : "";
    return `<li${divider}><time datetime="${date}">${month}<span>/</span>${day}</time>` +
      `<span class="event">${escape(event)}</span><span class="role">${escape(category)}</span></li>`;
  });
  sections.push(`<section id="y${year}" aria-label="${year}年"><h2>${year}年</h2><ul>\n${list.join("\n")}\n</ul></section>`);
}

// Only publish the small illustrations in use, never the source records or templates.
const images = {};
fs.mkdirSync(path.join(destination, "art"), { recursive: true });
for (const month of new Set(["2026-07", ...rows.map(row => row.date.slice(0, 7))])) {
  const file = "art/" + month + ".webp";
  if (!fs.existsSync(path.join(source, file))) continue;
  fs.copyFileSync(path.join(source, file), path.join(destination, file));
  images[month] = file;
}
assert(images["2026-07"], "Missing archive illustration");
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
