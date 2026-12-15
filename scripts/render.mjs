// Renders data/profile.json + config.json into animated SVG cards and README.md.
// Every card is built from "contribution squares" that pop in one by one.
import { readFileSync, writeFileSync } from "node:fs";
import * as icons from "simple-icons";
import { TECH, GROUPS } from "./tech.mjs";

const root = new URL("../", import.meta.url);
const data = JSON.parse(readFileSync(new URL("data/profile.json", root), "utf8"));
const config = JSON.parse(readFileSync(new URL("config.json", root), "utf8"));

// ── palette & primitives ────────────────────────────────────────────────────
const W = 880, PAD = 28;
const C = {
  bg: "#0a0d10", card: "#11161b", line: "#1f2830", text: "#e6ecf1", dim: "#8a97a3", faint: "#4a5663",
  lv: ["#141b22", "#1f3a52", "#2d5a80", "#4682b4", "#93c4ea"], // empty → hottest, like a contribution graph
};
const FONT = `ui-monospace,SFMono-Regular,'SF Mono',Menlo,Consolas,'Liberation Mono',monospace`;
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const f1 = (n) => Math.round(n * 10) / 10;

function rng(seed) { // deterministic, so re-renders give identical files when data is unchanged
  return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const sq = (x, y, s, fill, d, rx = 2) => `<rect class="p" x="${f1(x)}" y="${f1(y)}" width="${s}" height="${s}" rx="${rx}" fill="${fill}" style="animation-delay:${Math.round(d)}ms"/>`;
const text = (x, y, s, { size = 13, fill = C.text, weight = 400, anchor = "start", d = 0, cls = "f" } = {}) =>
  `<text class="${cls}" x="${f1(x)}" y="${f1(y)}" font-size="${size}" font-weight="${weight}" fill="${fill}" text-anchor="${anchor}" style="animation-delay:${Math.round(d)}ms">${esc(s)}</text>`;

function svg(h, body, title) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${h}" viewBox="0 0 ${W} ${h}" role="img" aria-label="${esc(title)}" font-family="${FONT}">
<title>${esc(title)}</title>
<style>
.p{opacity:0;transform-box:fill-box;transform-origin:center;animation:pop .42s cubic-bezier(.2,.9,.3,1.3) forwards}
.f{opacity:0;animation:fade .5s ease-out forwards}
.bar{transform-box:fill-box;transform-origin:left;transform:scaleX(0);animation:grow 1.6s steps(40) .3s forwards}
@keyframes pop{from{opacity:0;transform:scale(.2)}to{opacity:1;transform:none}}
@keyframes fade{from{opacity:0;transform:translateY(4px)}to{opacity:1;transform:none}}
@keyframes grow{to{transform:scaleX(1)}}
.blink{animation:blink 1s steps(1) infinite}@keyframes blink{50%{opacity:0}}
@media (prefers-reduced-motion:reduce){.p,.f{animation:none;opacity:1}.bar{animation:none;transform:none}}
</style>
<rect width="${W}" height="${h}" rx="14" fill="${C.bg}"/>
<rect x=".5" y=".5" width="${W - 1}" height="${h - 1}" rx="14" fill="none" stroke="${C.line}"/>
${body}
</svg>
`;
}

// Section title: ■ name   $ command
const heading = (y, name, cmd, d = 0) =>
  sq(PAD, y - 11, 11, C.lv[4], d) + text(PAD + 20, y, name, { size: 15, weight: 700, d }) +
  text(PAD + 20 + name.length * 9.4 + 14, y, `$ ${cmd}`, { size: 12, fill: C.dim, d: d + 120 });

// ── 5×7 pixel font ─────────────────────────────────────────────────────────
const GLYPHS = {
  A: "01110100011000111111100011000110001", B: "11110100011000111110100011000111110", C: "01110100011000010000100001000101110",
  D: "11110100011000110001100011000111110", E: "11111100001000011110100001000011111", F: "11111100001000011110100001000010000",
  G: "01110100011000010111100011000101111", H: "10001100011000111111100011000110001", I: "01110001000010000100001000010001110",
  J: "00111000100001000010000101001001100", K: "10001100101010011000101001001010001", L: "10000100001000010000100001000011111",
  M: "10001110111010110101100011000110001", N: "10001100011100110101100111000110001", O: "01110100011000110001100011000101110",
  P: "11110100011000111110100001000010000", Q: "01110100011000110001101011001001101", R: "11110100011000111110101001001010001",
  S: "01111100001000001110000010000111110", T: "11111001000010000100001000010000100", U: "10001100011000110001100011000101110",
  V: "10001100011000110001100010101000100", W: "10001100011000110101101011010101010", X: "10001100010101000100010101000110001",
  Y: "10001100010101000100001000010000100", Z: "11111000010001000100010001000011111", 0: "01110100011001110101110011000101110",
  1: "00100011000010000100001000010001110", 2: "01110100010000100010001000100011111", 3: "11111000100010000010000011000101110",
  4: "00010001100101010010111110001000010", 5: "11111100001111000001000011000101110", 6: "00110010001000011110100011000101110",
  7: "11111000010001000100010000100001000", 8: "01110100011000101110100011000101110", 9: "01110100011000101111000010001001100",
  "-": "00000000000000011111000000000000000", ".": "00000000000000000000000000110001100", " ": "0".repeat(35),
};

// ── header: pixel portrait + pixel name ────────────────────────────────────
function header() {
  const r = rng(7);
  let body = "";
  const { size, pixels } = data.avatar;
  const step = 7, cell = 6, py = PAD;
  let nameX = PAD;
  if (pixels) {
    // Equalise into 5 levels by quantile so any photo reads as a contribution graph.
    const sorted = [...pixels].sort((a, b) => a - b);
    const q = [0.18, 0.4, 0.62, 0.82].map((p) => sorted[Math.floor(p * (sorted.length - 1))]);
    for (let i = 0; i < pixels.length; i++) {
      const lv = q.filter((t) => pixels[i] > t).length;
      const x = PAD + (i % size) * step, y = py + Math.floor(i / size) * step;
      body += sq(x, y, cell, C.lv[lv], 80 + r() * 1100 + lv * 90, 1.2);
    }
    nameX = PAD + size * step + 34;
  }
  const name = config.displayName.toUpperCase();
  const cols = name.length * 6 - 1;
  const ns = Math.min(14, Math.floor((W - PAD - nameX) / cols)), nc = ns - 2;
  [...name].forEach((ch, ci) => {
    const g = GLYPHS[ch] || GLYPHS[" "];
    for (let k = 0; k < 35; k++) {
      if (g[k] !== "1") continue;
      const x = nameX + (ci * 6 + (k % 5)) * ns, y = py + 6 + Math.floor(k / 5) * ns;
      body += sq(x, y, nc, r() < 0.78 ? C.lv[4] : C.lv[3], 300 + ci * 110 + (k % 5) * 25 + r() * 90, 2);
    }
  });
  const ty = py + 6 + 7 * ns + 38;
  body += text(nameX, ty, config.tagline, { size: 14, d: 1300 });
  body += text(nameX, ty + 30, `▸ now  ${config.now}`, { size: 13, fill: C.dim, d: 1450 });
  body += text(nameX, ty + 54, `▸ ${data.repos} repos · ${data.privateRepos} private · building since ${data.sinceYear}`, { size: 13, fill: C.dim, d: 1550 });
  body += `<rect class="blink" x="${nameX}" y="${ty + 70}" width="9" height="15" fill="${C.lv[4]}"/>`;
  const h = Math.max(pixels ? PAD * 2 + size * step : 0, ty + 100);
  return svg(h, body, `${config.displayName} — ${config.tagline}`);
}

// ── stack: one tile per technology, squares = projects that use it ─────────
function lum(hex) {
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function icon(tech, cx, cy, s) {
  const si = tech.icon && icons["si" + tech.icon[0].toUpperCase() + tech.icon.slice(1)];
  if (si) {
    const fill = lum(si.hex) < 0.22 ? C.text : "#" + si.hex;
    return `<path transform="translate(${f1(cx - s / 2)} ${f1(cy - s / 2)}) scale(${s / 24})" fill="${fill}" d="${si.path}"/>`;
  }
  const mono = tech.mono || tech.label.replace(/[^A-Za-z0-9]/g, "").slice(0, 2);
  return `<rect x="${cx - s / 2}" y="${cy - s / 2}" width="${s}" height="${s}" rx="5" fill="${C.lv[2]}"/>` +
    `<text x="${cx}" y="${cy + 4.5}" font-size="13" font-weight="700" fill="${C.text}" text-anchor="middle">${esc(mono)}</text>`;
}

// five-point star centred on (cx, cy)
function star(cx, cy, r, fill) {
  const pts = [];
  for (let k = 0; k < 10; k++) {
    const a = -Math.PI / 2 + (k * Math.PI) / 5, rr = k % 2 ? r * 0.45 : r;
    pts.push(`${f1(cx + rr * Math.cos(a))},${f1(cy + rr * Math.sin(a))}`);
  }
  return `<polygon points="${pts.join(" ")}" fill="${fill}"/>`;
}

function stack() {
  const labelW = 104, tw = 82, th = 92, gx = 7, gy = 8;
  const perRow = Math.floor((W - PAD * 2 - labelW + gx) / (tw + gx));
  let y = 74, i = 0, body = heading(40, "stack", "ls ~/stack --sort=projects", 0);
  body += text(W - PAD, 40, "■ = 1 project · ★ = skill level", { size: 11, fill: C.faint, anchor: "end", d: 200 });
  for (const [gid, gname] of Object.entries(GROUPS)) {
    const core = config.core || {}; // tech id -> stars (1-5)
    const skills = config.skills || {}, keep = config.keep || [], min = config.minProjects || 1;
    // Repo-counted tech: hide one-offs unless they are core or explicitly kept.
    // Skills (AI tools) are not counted from repos; they show a star level instead.
    const items = gid === "ai"
      ? Object.keys(skills).filter((id) => TECH[id]).map((id) => [id, 0])
      : Object.entries(data.tech).filter(([id]) => TECH[id].group === gid && (data.tech[id] >= min || core[id] || keep.includes(id)))
          .sort((a, b) => (core[b[0]] || 0) - (core[a[0]] || 0));
    if (!items.length) continue;
    body += text(PAD, y + 22, `~/${gname}`, { size: 12, fill: C.dim, d: 150 + i * 28 });
    items.forEach(([id, n], k) => {
      const tech = TECH[id], col = k % perRow;
      if (k && !col) y += th + gy;
      const x = PAD + labelW + col * (tw + gx), d = 150 + i++ * 28;
      const stars = core[id] || 0, isCore = stars > 0;
      body += `<g class="f" style="animation-delay:${d}ms"><rect x="${x}" y="${y}" width="${tw}" height="${th}" rx="8" fill="${isCore ? "#152434" : C.card}" stroke="${isCore ? C.lv[4] : C.line}"/>` +
        (isCore ? [0, 1, 2, 3, 4].map((k) => star(x + 10 + k * 10, y + 9, 4.2, k < stars ? C.lv[4] : C.faint)).join("") : "") +
        icon(tech, x + tw / 2, y + (isCore ? 30 : 26), isCore ? 24 : 26) +
        (gid === "ai" ? "" : `<text x="${x + tw - 7}" y="${y + 14}" font-size="10" fill="${C.faint}" text-anchor="end">${n}</text>`) +
        `<text x="${x + tw / 2}" y="${y + 55}" font-size="${tech.label.length > 10 ? 9.5 : 11}" fill="${C.text}" text-anchor="middle">${esc(tech.label)}</text></g>`;
      if (gid === "ai") {
        const lvl = skills[id] || 0;
        for (let s = 0; s < 5; s++) body += `<g class="p" style="animation-delay:${d + 200 + s * 70}ms">${star(x + tw / 2 - 24 + s * 12, y + 74, 5, s < lvl ? C.lv[4] : C.faint)}</g>`;
        return;
      }
      for (let s = 0; s < 20; s++) {
        const sx = x + 6 + (s % 10) * 7.2, sy = y + 66 + Math.floor(s / 10) * 8;
        body += sq(sx, sy, 5.6, s < n ? C.lv[s < 10 ? 4 : 3] : C.lv[0], d + 200 + s * 35, 1);
      }
    });
    y += th + gy + 10;
  }
  return svg(y + PAD - 12, body, `Tech stack across ${data.repos} projects`);
}

// ── stats: bars of squares, language waffle, weekly activity ───────────────
function stats() {
  const r = rng(11);
  let body = heading(40, "stats", "git shortlog -sn --all-projects");
  const langs = Object.entries(data.languages).sort((a, b) => b[1] - a[1]);
  const total = langs.reduce((s, [, v]) => s + v, 0);
  const major = langs.filter(([, v]) => v / total >= 0.01);
  const metrics = [
    ["projects", data.repos], ["commits", data.commits], ["this year", data.commitsYear],
    ["technologies", Object.keys(data.tech).length], ["languages", major.length],
  ];
  const max = Math.max(...metrics.map((m) => m[1]));
  const base = 262, cw = 9, cs = 11;
  metrics.forEach(([label, v], k) => {
    const x = PAD + 8 + k * 84, rows = Math.max(2, Math.round((Math.log10(v + 1) / Math.log10(max + 1)) * 14));
    for (let row = 0; row < rows; row++)
      for (let c = 0; c < 5; c++) body += sq(x + c * cs, base - (row + 1) * cs, cw, C.lv[row > rows - 3 ? 4 : row > rows / 2 ? 3 : 2], 150 + k * 90 + row * 45 + c * 8, 1.5);
    body += text(x, base - rows * cs - 12, v.toLocaleString("en-US"), { size: 17, weight: 700, d: 300 + k * 90 + rows * 45 });
    body += text(x, base + 20, label, { size: 11, fill: C.dim, d: 200 + k * 90 });
  });

  // waffle: 10×10 squares split by language share
  const shades = ["#93c4ea", "#4682b4", "#c9dff0", "#2d5a80", "#6fa6d2", "#9fb0bf", "#1f3a52"];
  const shown = major.slice(0, 6), other = total - shown.reduce((s, [, v]) => s + v, 0);
  const parts = [...shown.map(([k, v], i) => [k, v, shades[i]]), ...(other > 0 ? [["other", other, "#2a343e"]] : [])];
  let cells = [], acc = 0;
  parts.forEach(([, v, col]) => { const end = Math.round(((acc += v) / total) * 100); while (cells.length < end) cells.push(col); });
  const wx = 470, wy = 70;
  cells.forEach((col, k) => body += sq(wx + (k % 10) * 15, wy + Math.floor(k / 10) * 15, 12, col, 250 + k * 14 + r() * 80, 1.5));
  parts.forEach(([name, v, col], k) => {
    const ly = wy + 8 + k * 23;
    body += sq(wx + 172, ly - 9, 10, col, 900 + k * 70) + text(wx + 190, ly, name, { size: 12, d: 900 + k * 70 }) +
      text(W - PAD, ly, `${((v / total) * 100).toFixed(1)}%`, { size: 12, fill: C.dim, anchor: "end", d: 900 + k * 70 });
  });

  return svg(base + 50, body, `${data.repos} projects, ${data.commits} commits`);
}

// ── write everything ───────────────────────────────────────────────────────
const out = { header: header(), stack: stack(), stats: stats() };
for (const [name, s] of Object.entries(out)) {
  writeFileSync(new URL(`assets/${name}.svg`, root), s);
  console.log(`assets/${name}.svg  ${(s.length / 1024).toFixed(0)} KB`);
}

const img = (name, alt) => `<img src="./assets/${name}.svg" width="100%" alt="${esc(alt)}">`;
const readme = `<div align="center">

${img("header", `${config.displayName}: ${config.tagline}`)}

${img("stack", "Tech stack, counted across all my projects")}

${img("stats", "Projects, commits and languages")}

${config.links.map((l) => `[${l.label}](${l.url})`).join(" · ")}

<sub>Most of my work lives in private repos, so these cards are generated from all of them: only totals are shown, never code or repo names.</sub>

</div>
`;
writeFileSync(new URL("README.md", root), readme);
console.log("README.md");
