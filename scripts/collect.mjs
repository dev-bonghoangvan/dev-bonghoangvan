// Collects profile data from ALL of your repos (private included) using your
// local `gh` login, and writes only aggregated numbers to data/profile.json.
// No private repo name, file or code ever leaves this machine.
import { execSync, spawnSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { TECH, detectFromDeps } from "./tech.mjs";

const config = JSON.parse(readFileSync(new URL("../config.json", import.meta.url), "utf8"));
const token = process.env.GH_TOKEN || execSync("gh auth token", { encoding: "utf8" }).trim();
const API = "https://api.github.com";
const H = { Authorization: `Bearer ${token}`, Accept: "application/vnd.github+json", "User-Agent": "profile-readme-builder" };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function gh(path, { raw = false, allow202 = false } = {}) {
  for (let i = 0; i < 8; i++) {
    const res = await fetch(path.startsWith("http") ? path : API + path, { headers: H });
    if (res.status === 202 && allow202) { await sleep(2500); continue; }
    if (res.status === 404 || res.status === 409) return null; // missing / empty repo
    if (!res.ok) throw new Error(`${res.status} ${path}`);
    if (raw) return Buffer.from(await res.arrayBuffer());
    const text = await res.text();
    return text ? JSON.parse(text) : null;
  }
  return null;
}

const DEP_FILE = /(^|\/)(package\.json|requirements[^/]*\.txt|pyproject\.toml|Cargo\.toml|go\.mod|Dockerfile|docker-compose[^/]*\.ya?ml|vercel\.json|wrangler\.(toml|jsonc?)|angular\.json|supabase\/config\.toml|serverless\.ya?ml|\.github\/workflows\/[^/]+\.ya?ml|CLAUDE\.md)$/;

async function depsOf(owner, repo) {
  const tree = await gh(`/repos/${owner}/${repo}/git/trees/HEAD?recursive=1`);
  if (!tree) return { names: new Set(), files: [] };
  const files = tree.tree.map((t) => t.path).filter((p) => DEP_FILE.test(p) && !p.includes("node_modules"));
  const names = new Set();
  for (const f of files.filter((p) => /package\.json$|requirements|pyproject|Cargo\.toml|go\.mod/.test(p)).slice(0, 8)) {
    const blob = await gh(`/repos/${owner}/${repo}/contents/${encodeURI(f)}`);
    if (!blob?.content) continue;
    const text = Buffer.from(blob.content, "base64").toString("utf8");
    if (f.endsWith("package.json")) {
      try {
        const j = JSON.parse(text);
        for (const k of Object.keys({ ...j.dependencies, ...j.devDependencies })) names.add(k.toLowerCase());
      } catch {}
    } else if (f.endsWith("go.mod")) {
      for (const m of text.matchAll(/^\s*(?:require\s+)?([\w.\-]+\/[\w.\-\/]+)\s+v/gm)) names.add(m[1].toLowerCase());
    } else {
      for (const m of text.matchAll(/^\s*["']?([A-Za-z][\w\-.]*)/gm)) names.add(m[1].toLowerCase());
    }
  }
  return { names, files };
}

// Turn the GitHub avatar into a small grayscale grid with ffmpeg (no npm image libs).
async function avatarGrid(url, size) {
  const img = await gh(`${url}${url.includes("?") ? "&" : "?"}s=256`, { raw: true });
  const out = spawnSync("ffmpeg", ["-v", "error", "-i", "pipe:0", "-vf", `crop=iw*0.66:ih*0.66:iw*0.17:ih*0.02,scale=${size}:${size}:flags=area`, "-pix_fmt", "rgb24", "-f", "rawvideo", "pipe:1"], { input: img });
  if (out.status !== 0) { console.warn("ffmpeg failed, portrait skipped"); return null; }
  // "warm" mode: how orange/red a pixel is (subject pops off green or grey backgrounds);
  // "luma" mode: plain brightness, for photos where the subject is lighter than the background.
  const px = [];
  for (let i = 0; i < out.stdout.length; i += 3) {
    const [r, g, b] = out.stdout.subarray(i, i + 3);
    const luma = 0.3 * r + 0.59 * g + 0.11 * b;
    px.push(Math.round(config.portraitMode === "luma" ? luma : Math.max(0, r - (g + b) / 2) * 0.75 + luma * 0.25));
  }
  return px;
}

const me = await gh("/user");
const owner = me.login;
console.log(`collecting for ${owner}…`);

let repos = [];
for (let page = 1; ; page++) {
  const batch = await gh(`/user/repos?affiliation=owner&per_page=100&page=${page}`);
  repos.push(...batch);
  if (batch.length < 100) break;
}
repos = repos.filter((r) => !r.fork && !config.excludeRepos.includes(r.name));

const techRepos = {}; // tech id -> number of repos
const languages = {};
const weekly = new Map(); // unix week -> commits
let commits = 0, firstYear = 9999;

for (const r of repos) {
  process.stdout.write(`  · ${r.private ? "private" : "public "} repo ${String(repos.indexOf(r) + 1).padStart(2)}/${repos.length}\r`);
  firstYear = Math.min(firstYear, new Date(r.created_at).getFullYear());
  const langs = (await gh(`/repos/${owner}/${r.name}/languages`)) || {};
  for (const [k, v] of Object.entries(langs)) languages[k] = (languages[k] || 0) + v;

  const { names, files } = await depsOf(owner, r.name);
  const found = detectFromDeps(names, files, Object.keys(langs));
  for (const id of found) techRepos[id] = (techRepos[id] || 0) + 1;

  const contrib = await gh(`/repos/${owner}/${r.name}/stats/contributors`, { allow202: true });
  const mine = Array.isArray(contrib) ? contrib.find((c) => c.author?.login === owner) : null;
  if (mine) {
    commits += mine.total;
    for (const w of mine.weeks) if (w.c) weekly.set(w.w, (weekly.get(w.w) || 0) + w.c);
  }
}
console.log();

// Projects that live outside GitHub (Shopify themes, Blender scenes…), from config.
for (const [id, n] of Object.entries(config.extraTech || {})) techRepos[id] = (techRepos[id] || 0) + n;

// Last 52 weeks, Sunday-aligned like GitHub's stats.
const DAY = 86400, nowWeek = Math.floor(Date.now() / 1000 / (7 * DAY)) * 7 * DAY - 4 * DAY;
const weeks = [];
for (let i = 51; i >= 0; i--) {
  const w = nowWeek - i * 7 * DAY;
  let c = 0;
  for (const [k, v] of weekly) if (Math.abs(k - w) < 3.5 * DAY) c += v;
  weeks.push({ w, c });
}

const data = {
  login: owner,
  generatedAt: new Date().toISOString(),
  repos: repos.length,
  privateRepos: repos.filter((r) => r.private).length,
  commits,
  commitsYear: weeks.reduce((s, w) => s + w.c, 0),
  sinceYear: firstYear,
  languages,
  tech: Object.fromEntries(Object.entries(techRepos).filter(([id]) => TECH[id]).sort((a, b) => b[1] - a[1])),
  weeks,
  avatar: { size: config.portraitSize, pixels: await avatarGrid(me.avatar_url, config.portraitSize) },
};
writeFileSync(new URL("../data/profile.json", import.meta.url), JSON.stringify(data));
console.log(`done: ${data.repos} repos (${data.privateRepos} private), ${data.commits} commits, ${Object.keys(data.tech).length} techs`);
