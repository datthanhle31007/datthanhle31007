import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";
import * as si from "simple-icons";

const cfg = JSON.parse(fs.readFileSync("profile/config.json", "utf8"));
const dataPath = "profile/data/github.json";
const hasReal = fs.existsSync(dataPath);
const gh = hasReal ? JSON.parse(fs.readFileSync(dataPath, "utf8")) : makeSampleData();

const FONT = "'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace";

// Tech Violet-Magenta palette (light & dark)
const THEMES = {
  light: {
    card: "#FAF6FD",
    border: "#E5D4F3",
    text: "#1B1026",
    sub: "#645075",
    tile: "#F2E9FA",
    // 5 contribution levels (empty -> full: lavender -> violet -> magenta)
    sq: ["#EFE5F8", "#D8B4FE", "#C084FC", "#A21CAF", "#701A75"],
    // 7 shades for 40x40 portrait mosaic (empty bg -> darkest feature)
    face: ["#EFE5F8", "#E9D5FF", "#D8B4FE", "#C084FC", "#A855F7", "#86198F", "#4A044E"],
    accent: "#9333EA",
    accentSoft: "#F3E8FF",
    highlight: "#EC4899"
  },
  dark: {
    card: "#0F0A16",
    border: "#2B1B3F",
    text: "#F8F2FF",
    sub: "#A794BD",
    tile: "#170F23",
    // 5 contribution levels (empty -> full: deep plum -> purple -> tech magenta-pink)
    sq: ["#1D142B", "#4C1D75", "#7E22CE", "#D946EF", "#F472B6"],
    // 7 shades for 40x40 portrait mosaic (flipped: empty dark bg -> brightest tech pink-lavender)
    face: ["#1D142B", "#341752", "#581C87", "#86198F", "#C026D3", "#EC4899", "#FBCFE8"],
    accent: "#E879F9",
    accentSoft: "#2A153F",
    highlight: "#F472B6"
  }
};

// 5x7 bitmap pixel font for header name
const PIXEL_FONT = {
  A: ["01110", "10001", "10001", "11111", "10001", "10001", "10001"],
  B: ["11110", "10001", "10001", "11110", "10001", "10001", "11110"],
  C: ["01110", "10001", "10000", "10000", "10000", "10001", "01110"],
  D: ["11100", "10010", "10001", "10001", "10001", "10010", "11100"],
  E: ["11111", "10000", "10000", "11110", "10000", "10000", "11111"],
  F: ["11111", "10000", "10000", "11110", "10000", "10000", "10000"],
  G: ["01110", "10001", "10000", "10111", "10001", "10001", "01110"],
  H: ["10001", "10001", "10001", "11111", "10001", "10001", "10001"],
  I: ["01110", "00100", "00100", "00100", "00100", "00100", "01110"],
  J: ["00111", "00010", "00010", "00010", "10010", "10010", "01100"],
  K: ["10001", "10010", "10100", "11000", "10100", "10010", "10001"],
  L: ["10000", "10000", "10000", "10000", "10000", "10000", "11111"],
  M: ["10001", "11011", "10101", "10101", "10001", "10001", "10001"],
  N: ["10001", "11001", "10101", "10011", "10001", "10001", "10001"],
  O: ["01110", "10001", "10001", "10001", "10001", "10001", "01110"],
  P: ["11110", "10001", "10001", "11110", "10000", "10000", "10000"],
  Q: ["01110", "10001", "10001", "10001", "10101", "10010", "01101"],
  R: ["11110", "10001", "10001", "11110", "10100", "10010", "10001"],
  S: ["01111", "10000", "10000", "01110", "00001", "00001", "11110"],
  T: ["11111", "00100", "00100", "00100", "00100", "00100", "00100"],
  U: ["10001", "10001", "10001", "10001", "10001", "10001", "01110"],
  V: ["10001", "10001", "10001", "10001", "10001", "01010", "00100"],
  W: ["10001", "10001", "10001", "10101", "10101", "11011", "10001"],
  X: ["10001", "10001", "01010", "00100", "01010", "10001", "10001"],
  Y: ["10001", "10001", "01010", "00100", "00100", "00100", "00100"],
  Z: ["11111", "00001", "00010", "00100", "01000", "10000", "11111"],
  "-": ["00000", "00000", "00000", "11111", "00000", "00000", "00000"],
  " ": ["000", "000", "000", "000", "000", "000", "000"]
};

const CUSTOM_ICONS = {
  "custom:mujoco": `<path d="M4 18V6l4.5 5.5L12 7l3.5 4.5L20 6v12h-2.4v-7.2l-2.8 3.6L12 10.8l-2.8 3.6-2.8-3.6V18H4z"/>`,
  "custom:uav": `<path d="M5 5a2 2 0 1 0 0 4 2 2 0 0 0 0-4zm14 0a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM5 15a2 2 0 1 0 0 4 2 2 0 0 0 0-4zm14 0a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM7 7l10 10m0-10L7 17" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round"/><rect x="9.5" y="9.5" width="5" height="5" rx="1"/>`
};

function esc(s) {
  return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function shortHash(text) {
  return crypto.createHash("sha1").update(text).digest("hex").slice(0, 7);
}

function seededRand(seed) {
  let x = seed >>> 0;
  return () => {
    x = (1664525 * x + 1013904223) >>> 0;
    return x / 4294967296;
  };
}

function iconPath(iconKey) {
  if (CUSTOM_ICONS[iconKey]) return CUSTOM_ICONS[iconKey];
  const item = si[iconKey];
  if (item?.path) return `<path d="${item.path}"/>`;
  return `<rect x="4" y="4" width="16" height="16" rx="3"/>`;
}

function makeSampleData() {
  const rng = seededRand(31007);
  const weeks = [];
  const now = new Date("2026-12-28T00:00:00Z");
  const start = new Date(now.getTime() - 364 * 86400000);
  let cur = new Date(start);
  let total = 0;
  for (let w = 0; w < 52; w++) {
    const contributionDays = [];
    for (let d = 0; d < 7; d++) {
      const iso = cur.toISOString().slice(0, 10);
      let c = rng() > 0.45 ? Math.floor(rng() * 8) : 0;
      if (w >= 34 && w <= 37) c = Math.max(c, 3 + Math.floor(rng() * 5));
      total += c;
      contributionDays.push({ date: iso, contributionCount: c });
      cur = new Date(cur.getTime() + 86400000);
    }
    weeks.push({ contributionDays });
  }
  return {
    isSample: true,
    stats: { commits: 312, prs: 14, issues: 9, stars: 18, repos: 8, followers: 12 },
    languages: [
      { name: "Python", color: "#3572A5", size: 74 },
      { name: "C++", color: "#f34b7d", size: 12 },
      { name: "Shell", color: "#89e051", size: 7 },
      { name: "HTML", color: "#e34c26", size: 4 },
      { name: "TeX", color: "#3D6117", size: 3 }
    ],
    calendar: {
      total,
      weeks,
      longest: { count: 28, start: "2026-08-24", end: "2026-09-20" },
      current: { count: 6, start: "2026-12-23", end: "2026-12-28" }
    }
  };
}

function wrapSvg(w, h, t, style, body) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img">
<style>
  text { font-family: ${FONT}; }
  @media (prefers-reduced-motion: reduce) {
    * { animation: none !important; opacity: 1 !important; transform: none !important; }
  }
${style}
</style>
<rect x="0.5" y="0.5" width="${w - 1}" height="${h - 1}" rx="14" fill="${t.card}" stroke="${t.border}"/>
${body}
</svg>`;
}

// Read avatar into 40x40 luminance grid (tightly cropped face)
async function loadFaceGrid() {
  const meta = await sharp(cfg.avatar).metadata();
  const size = Math.min(meta.width, meta.height);
  const cropSize = Math.round(size * 0.78);
  const left = Math.round((meta.width - cropSize) / 2);
  const top = Math.round((meta.height - cropSize) * 0.28);
  const { data: rgb } = await sharp(cfg.avatar)
    .extract({ left, top, width: cropSize, height: cropSize })
    .resize(40, 40, { kernel: "lanczos3" })
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const lum = new Uint8Array(40 * 40);
  for (let i = 0; i < 40 * 40; i++) {
    lum[i] = Math.round(0.299 * rgb[i * 3] + 0.587 * rgb[i * 3 + 1] + 0.114 * rgb[i * 3 + 2]);
  }
  const isBgPixel = (p) => {
    const r = rgb[p * 3], g = rgb[p * 3 + 1], b = rgb[p * 3 + 2];
    return lum[p] > 205 && (b - r >= -4);
  };
  const isBg = new Uint8Array(40 * 40);
  const q = [];
  for (let i = 0; i < 40; i++) {
    for (const p of [i, i * 40, i * 40 + 39]) {
      if (!isBg[p] && isBgPixel(p)) { isBg[p] = 1; q.push(p); }
    }
  }
  while (q.length) {
    const p = q.pop();
    const x = p % 40, y = (p - x) / 40;
    for (const [nx, ny] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]]) {
      if (nx >= 0 && nx < 40 && ny >= 0 && ny < 40) {
        const np = ny * 40 + nx;
        if (!isBg[np] && isBgPixel(np)) { isBg[np] = 1; q.push(np); }
      }
    }
  }
  const grid = [];
  for (let y = 0; y < 40; y++) {
    const row = [];
    for (let x = 0; x < 40; x++) {
      const idx = y * 40 + x;
      if (isBg[idx]) {
        row.push(0);
      } else {
        const shade = Math.min(6, Math.max(1, Math.round(((245 - lum[idx]) / 225) * 6)));
        row.push(shade);
      }
    }
    grid.push(row);
  }
  return grid;
}

function renderHeader(t, mode, faceGrid) {
  const rng = seededRand(42);
  // Left: 40x40 face mosaic (each square 7px + 2px gap = 9px -> 360x360 at x=36, y=30)
  const faceRects = [];
  for (let y = 0; y < 40; y++) {
    for (let x = 0; x < 40; x++) {
      const shade = faceGrid[y][x];
      // Flip shades in dark mode so highlights read brightly while bg stays empty (0)
      const idx = shade === 0 ? 0 : mode === "dark" ? 7 - shade : shade;
      const delay = ((x + y) * 0.018).toFixed(2);
      const cls = shade === 0 ? "bgq" : "fq";
      faceRects.push(
        `<rect class="${cls}" x="${36 + x * 9}" y="${30 + y * 9}" width="7" height="7" rx="1.6" fill="${t.face[idx]}" style="animation-delay:${delay}s"/>`
      );
    }
  }

  // Right: 5x7 pixel font name on 39x11 contribution grid
  const name = cfg.headerName.toUpperCase();
  const cols = [];
  for (let i = 0; i < name.length; i++) {
    const glyph = PIXEL_FONT[name[i]] || PIXEL_FONT[" "];
    const gw = glyph[0].length;
    for (let c = 0; c < gw; c++) {
      const col = [];
      for (let r = 0; r < 7; r++) col.push(glyph[r][c] === "1");
      cols.push(col);
    }
    if (i < name.length - 1) cols.push([false, false, false, false, false, false, false]);
  }

  const gridCols = Math.max(38, cols.length + 4);
  const gridRows = 11;
  const startCol = Math.floor((gridCols - cols.length) / 2);
  const startRow = 2;
  const cell = 18;
  const gx0 = 440;
  const gy0 = 48;

  const nameRects = [];
  for (let c = 0; c < gridCols; c++) {
    for (let r = 0; r < gridRows; r++) {
      const nc = c - startCol;
      const nr = r - startRow;
      const isLetter = nc >= 0 && nc < cols.length && nr >= 0 && nr < 7 && cols[nc][nr];
      const bgLevel = rng() > 0.62 ? 1 + Math.floor(rng() * 2) : 0;
      const x = gx0 + c * cell;
      const y = gy0 + r * cell;
      const delay = (c * 0.045 + r * 0.02).toFixed(2);
      if (isLetter) {
        nameRects.push(
          `<rect class="lq" x="${x}" y="${y}" width="14" height="14" rx="3" fill="${t.sq[4]}" style="animation-delay:${delay}s"/>`
        );
      } else {
        nameRects.push(
          `<rect class="nq" x="${x}" y="${y}" width="14" height="14" rx="3" fill="${t.sq[bgLevel]}" style="animation-delay:${delay}s"/>`
        );
      }
    }
  }

  const style = `
  @keyframes facePop { 0%,8%{opacity:.12;transform:scale(.5)} 18%,86%{opacity:1;transform:scale(1)} 96%,100%{opacity:.12;transform:scale(.5)} }
  @keyframes nameLit { 0%,6%{opacity:.18;fill:${t.sq[1]}} 18%,84%{opacity:1;fill:${t.sq[4]}} 95%,100%{opacity:.18;fill:${t.sq[1]}} }
  @keyframes bgPulse { 0%,10%{opacity:.55} 22%,85%{opacity:.3} 95%,100%{opacity:.55} }
  @keyframes sweep { 0%,24%{transform:translateX(-120px);opacity:0} 36%{opacity:.35} 52%{transform:translateX(820px);opacity:0} 100%{transform:translateX(820px);opacity:0} }
  .fq { transform-box:fill-box; transform-origin:center; animation:facePop 12s ease-in-out infinite; }
  .bgq { opacity:.42; }
  .lq { animation:nameLit 12s ease-in-out infinite; }
  .nq { animation:bgPulse 12s ease-in-out infinite; }
  .sweep { animation:sweep 12s ease-in-out infinite; }
  `;

  const body = `
  <defs>
    <clipPath id="nameClip"><rect x="${gx0}" y="${gy0}" width="${gridCols * cell}" height="${gridRows * cell}" rx="6"/></clipPath>
    <linearGradient id="shine" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="${t.highlight}" stop-opacity="0"/>
      <stop offset="50%" stop-color="#ffffff" stop-opacity="0.7"/>
      <stop offset="100%" stop-color="${t.highlight}" stop-opacity="0"/>
    </linearGradient>
  </defs>
  <rect x="28" y="22" width="376" height="376" rx="10" fill="${t.tile}" stroke="${t.border}"/>
  ${faceRects.join("")}
  <g>${nameRects.join("")}</g>
  <g clip-path="url(#nameClip)">
    <rect class="sweep" x="${gx0}" y="${gy0}" width="110" height="${gridRows * cell}" fill="url(#shine)" opacity="0"/>
  </g>
  <text x="${gx0}" y="294" fill="${t.text}" font-size="23" font-weight="700">${esc(cfg.fullName)}</text>
  <text x="${gx0}" y="328" fill="${t.accent}" font-size="16" font-weight="600">${esc(cfg.role)}</text>
  <text x="${gx0}" y="360" fill="${t.sub}" font-size="14">📍 ${esc(cfg.location)}  ·  @${esc(cfg.username)}</text>
  <rect x="${gx0}" y="378" width="120" height="5" rx="2.5" fill="${t.sq[3]}"/>
  <rect x="${gx0 + 128}" y="378" width="46" height="5" rx="2.5" fill="${t.sq[2]}"/>
  <rect x="${gx0 + 182}" y="378" width="18" height="5" rx="2.5" fill="${t.sq[1]}"/>
  `;
  return wrapSvg(1280, 420, t, style, body);
}

function renderAbout(t) {
  const rows = cfg.about.map((item, i) => {
    const y = 84 + i * 44;
    const hash = shortHash(item.msg);
    const delay = (0.3 + i * 0.45).toFixed(2);
    const head = i === 0 ? `<tspan fill="${t.accent}" font-weight="700"> (HEAD -&gt; main)</tspan>` : "";
    return `
    <g class="row" style="animation-delay:${delay}s">
      <rect x="44" y="${y - 12}" width="12" height="12" rx="2.5" fill="${i === 0 ? t.sq[4] : t.sq[3]}"/>
      <text x="76" y="${y}" fill="${t.accent}" font-size="15" font-weight="700">${hash}</text>
      <text x="158" y="${y}" fill="${t.text}" font-size="15">${esc(item.msg)}${head}</text>
      <text x="1236" y="${y}" text-anchor="end" fill="${t.sub}" font-size="14">${esc(item.date)}</text>
    </g>`;
  }).join("");

  const style = `
  @keyframes drawLine { 0%,6%{stroke-dashoffset:160} 26%,86%{stroke-dashoffset:0} 96%,100%{stroke-dashoffset:160} }
  @keyframes rowIn { 0%,6%{opacity:0;transform:translateX(-10px)} 18%,86%{opacity:1;transform:translateX(0)} 96%,100%{opacity:0;transform:translateX(-10px)} }
  .branch { stroke-dasharray:160; animation:drawLine 12s ease-in-out infinite; }
  .row { animation:rowIn 12s ease-in-out infinite; }
  `;

  const body = `
  <text x="36" y="42" fill="${t.sub}" font-size="14" font-weight="700">$ git log --graph --oneline --decorate</text>
  <line class="branch" x1="50" y1="82" x2="50" y2="218" stroke="${t.sq[2]}" stroke-width="2.5" stroke-linecap="round"/>
  ${rows}
  `;
  return wrapSvg(1280, 250, t, style, body);
}

function renderStack(t) {
  const tiles = cfg.stack.slice(0, 16).map((item, i) => {
    const col = i % 8;
    const row = Math.floor(i / 8);
    const x = 36 + col * 152;
    const y = 62 + row * 94;
    const delay = (i * 0.14).toFixed(2);
    return `
    <g class="tile" style="animation-delay:${delay}s">
      <rect x="${x}" y="${y}" width="138" height="80" rx="10" fill="${t.tile}" stroke="${t.border}"/>
      <g transform="translate(${x + 55}, ${y + 14}) scale(1.15)" fill="${t.accent}" color="${t.accent}">
        ${iconPath(item.icon)}
      </g>
      <text x="${x + 69}" y="${y + 64}" text-anchor="middle" fill="${t.text}" font-size="13" font-weight="600">${esc(item.name)}</text>
    </g>`;
  }).join("");

  const style = `
  @keyframes flipIn { 0%,5%{opacity:0;transform:scaleY(.1)} 16%,86%{opacity:1;transform:scaleY(1)} 95%,100%{opacity:0;transform:scaleY(.1)} }
  .tile { transform-box:fill-box; transform-origin:center; animation:flipIn 12s ease-in-out infinite; }
  `;

  const body = `
  <text x="36" y="40" fill="${t.sub}" font-size="14" font-weight="700">STACK · MARL · ROBOTICS · SIM-TO-REAL</text>
  ${tiles}
  `;
  return wrapSvg(1280, 260, t, style, body);
}

function renderStats(t) {
  const items = [
    { label: "Commits", val: gh.stats.commits },
    { label: "PRs", val: gh.stats.prs },
    { label: "Issues", val: gh.stats.issues },
    { label: "Stars", val: gh.stats.stars },
    { label: "Repos", val: gh.stats.repos }
  ];
  const maxLog = Math.max(1, ...items.map((x) => Math.log10(x.val + 1)));
  const maxBlocks = 9;
  const blocks = [];

  items.forEach((item, col) => {
    const cx = 74 + col * 114;
    const count = item.val === 0 ? 1 : Math.max(1, Math.round((Math.log10(item.val + 1) / maxLog) * maxBlocks));
    for (let b = 0; b < count; b++) {
      const y = 212 - b * 17;
      const shade = Math.min(4, 1 + Math.floor((b / maxBlocks) * 4));
      const delay = (col * 0.22 + b * 0.09).toFixed(2);
      blocks.push(
        `<rect class="blk" x="${cx - 24}" y="${y}" width="48" height="13" rx="3" fill="${t.sq[shade]}" style="animation-delay:${delay}s"/>`
      );
    }
    const topY = 212 - count * 17 + 2;
    blocks.push(`<text class="num" x="${cx}" y="${topY}" text-anchor="middle" fill="${t.text}" font-size="15" font-weight="700" style="animation-delay:${(col * 0.22 + count * 0.09).toFixed(2)}s">${item.val}</text>`);
    blocks.push(`<text x="${cx}" y="250" text-anchor="middle" fill="${t.sub}" font-size="13">${item.label}</text>`);
  });

  const sample = gh.isSample ? `<text x="602" y="38" text-anchor="end" fill="${t.sub}" font-size="11">Sample data</text>` : "";
  const style = `
  @keyframes drop { 0%,6%{opacity:0;transform:translateY(-24px)} 16%,86%{opacity:1;transform:translateY(0)} 96%,100%{opacity:0;transform:translateY(-24px)} }
  .blk, .num { animation:drop 11s ease-out infinite; }
  `;
  const body = `
  <text x="28" y="38" fill="${t.sub}" font-size="14" font-weight="700">STATS (LOG SCALE)</text>
  ${sample}
  ${blocks.join("")}
  `;
  return wrapSvg(630, 280, t, style, body);
}

function renderLanguages(t) {
  const langs = gh.languages.length ? gh.languages : [{ name: "Python", color: "#3572A5", size: 100 }];
  const total = langs.reduce((s, l) => s + l.size, 0) || 1;
  const pcts = langs.map((l) => ({ ...l, pct: Math.max(1, Math.round((l.size / total) * 100)) }));
  // Normalize sum to 100
  let sum = pcts.reduce((s, l) => s + l.pct, 0);
  pcts[0].pct += 100 - sum;

  const cells = [];
  let idx = 0;
  for (const l of pcts) {
    for (let k = 0; k < l.pct && idx < 100; k++, idx++) {
      const r = Math.floor(idx / 10);
      const c = idx % 10;
      const delay = (idx * 0.025).toFixed(2);
      cells.push(
        `<rect class="cell" x="${32 + c * 20}" y="${60 + r * 20}" width="16" height="16" rx="3" fill="${l.color}" style="animation-delay:${delay}s"/>`
      );
    }
  }

  const legend = pcts.slice(0, 6).map((l, i) => {
    const y = 78 + i * 32;
    return `
    <rect x="274" y="${y - 12}" width="14" height="14" rx="3" fill="${l.color}"/>
    <text x="298" y="${y}" fill="${t.text}" font-size="15" font-weight="600">${esc(l.name)}</text>
    <text x="598" y="${y}" text-anchor="end" fill="${t.sub}" font-size="14">${l.pct}%</text>
    `;
  }).join("");

  const sample = gh.isSample ? `<text x="602" y="38" text-anchor="end" fill="${t.sub}" font-size="11">Sample data</text>` : "";
  const style = `
  @keyframes pop { 0%,4%{opacity:.12;transform:scale(.4)} 14%,86%{opacity:1;transform:scale(1)} 95%,100%{opacity:.12;transform:scale(.4)} }
  .cell { transform-box:fill-box; transform-origin:center; animation:pop 12s ease-in-out infinite; }
  `;
  const body = `
  <text x="28" y="38" fill="${t.sub}" font-size="14" font-weight="700">LANGUAGES · 1 SQUARE = 1%</text>
  ${sample}
  ${cells.join("")}
  ${legend}
  `;
  return wrapSvg(630, 280, t, style, body);
}

function renderStreak(t) {
  const weeks = gh.calendar.weeks.slice(-52);
  const longestStart = gh.calendar.longest.start;
  const longestEnd = gh.calendar.longest.end;
  const rects = [];
  let streakStep = 0;

  weeks.forEach((w, wi) => {
    w.contributionDays.forEach((d, di) => {
      const x = 32 + wi * 16;
      const y = 66 + di * 16;
      const lvl = d.contributionCount === 0 ? 0 : d.contributionCount <= 2 ? 1 : d.contributionCount <= 5 ? 2 : d.contributionCount <= 9 ? 3 : 4;
      const inStreak = longestStart && d.date >= longestStart && d.date <= longestEnd && d.contributionCount > 0;
      if (inStreak) {
        const delay = (1.0 + streakStep * 0.08).toFixed(2);
        streakStep++;
        rects.push(`<rect class="st" x="${x}" y="${y}" width="13" height="13" rx="2.5" fill="${t.sq[4]}" style="animation-delay:${delay}s"/>`);
      } else {
        rects.push(`<rect x="${x}" y="${y}" width="13" height="13" rx="2.5" fill="${t.sq[lvl]}"/>`);
      }
    });
  });

  const sample = gh.isSample ? `<text x="1244" y="38" text-anchor="end" fill="${t.sub}" font-size="11">Sample data</text>` : "";
  const style = `
  @keyframes glow { 0%,12%{fill:${t.sq[1]}} 24%,86%{fill:${t.highlight}} 95%,100%{fill:${t.sq[1]}} }
  .st { animation:glow 13s ease-in-out infinite; }
  `;

  const body = `
  <text x="32" y="38" fill="${t.sub}" font-size="14" font-weight="700">CONTRIBUTIONS &amp; STREAK (PAST 52 WEEKS)</text>
  ${sample}
  ${rects.join("")}
  <line x1="890" y1="54" x2="890" y2="196" stroke="${t.border}"/>
  <text x="920" y="84" fill="${t.sub}" font-size="13">TOTAL CONTRIBUTIONS</text>
  <text x="920" y="114" fill="${t.text}" font-size="28" font-weight="700">${gh.calendar.total}</text>
  <text x="920" y="152" fill="${t.sub}" font-size="13">LONGEST STREAK</text>
  <text x="920" y="178" fill="${t.accent}" font-size="20" font-weight="700">${gh.calendar.longest.count} days</text>
  <text x="1095" y="152" fill="${t.sub}" font-size="13">CURRENT STREAK</text>
  <text x="1095" y="178" fill="${t.text}" font-size="20" font-weight="700">${gh.calendar.current.count} days</text>
  <text x="920" y="200" fill="${t.sub}" font-size="11">${esc(longestStart || "-")} → ${esc(longestEnd || "-")}</text>
  `;
  return wrapSvg(1280, 224, t, style, body);
}

function renderProjectsHeading(t) {
  const body = `
  <rect x="32" y="26" width="16" height="16" rx="3" fill="${t.sq[4]}"/>
  <rect x="52" y="26" width="16" height="16" rx="3" fill="${t.sq[2]}"/>
  <text x="82" y="40" fill="${t.text}" font-size="16" font-weight="700">FEATURED RESEARCH &amp; REPOSITORIES</text>
  <text x="1248" y="40" text-anchor="end" fill="${t.sub}" font-size="13">click any card to open</text>
  `;
  return wrapSvg(1280, 68, t, "", body);
}

function renderProjectCard(t, p, idx) {
  // Wrap description into max 2 lines
  const words = p.description.split(" ");
  let l1 = "", l2 = "";
  for (const w of words) {
    if ((l1 + " " + w).trim().length <= 58) l1 = (l1 + " " + w).trim();
    else l2 = (l2 + " " + w).trim();
  }
  const tags = p.tags.map((tg, i) => {
    const x = 140 + i * 94;
    return `<rect x="${x}" y="120" width="84" height="24" rx="5" fill="${t.accentSoft}"/>
    <text x="${x + 42}" y="136" text-anchor="middle" fill="${t.accent}" font-size="12" font-weight="600">${esc(tg)}</text>`;
  }).join("");

  const delay = (idx * 0.35).toFixed(2);
  const style = `
  @keyframes bar { 0%,8%{width:0} 22%,86%{width:44px} 96%,100%{width:0} }
  .bar { animation:bar 12s ease-in-out infinite; }
  `;
  const body = `
  <rect class="bar" x="28" y="24" width="44" height="5" rx="2.5" fill="${t.sq[4]}" style="animation-delay:${delay}s"/>
  <text x="28" y="56" fill="${t.text}" font-size="20" font-weight="700">${esc(p.name)}</text>
  <text x="28" y="84" fill="${t.sub}" font-size="13.5">${esc(l1)}</text>
  <text x="28" y="104" fill="${t.sub}" font-size="13.5">${esc(l2)}</text>
  <circle cx="35" cy="132" r="6" fill="${p.langColor || "#3572A5"}"/>
  <text x="48" y="137" fill="${t.text}" font-size="13" font-weight="600">${esc(p.language)}</text>
  ${tags}
  `;
  return wrapSvg(630, 166, t, style, body);
}

function renderLinkCard(t, link, idx) {
  const delay = (idx * 0.25).toFixed(2);
  const style = `
  @keyframes pulse { 0%,10%{opacity:.55} 24%,86%{opacity:1} 96%,100%{opacity:.55} }
  .btn { animation:pulse 11s ease-in-out infinite; }
  `;
  const body = `
  <g class="btn" style="animation-delay:${delay}s">
    <rect x="16" y="16" width="38" height="38" rx="8" fill="${t.accentSoft}"/>
    <g transform="translate(23, 23) scale(1)" fill="${t.accent}" color="${t.accent}">
      ${iconPath(link.icon)}
    </g>
    <text x="68" y="41" fill="${t.text}" font-size="16" font-weight="700">${esc(link.label)}</text>
    <text x="276" y="41" text-anchor="end" fill="${t.sub}" font-size="16">↗</text>
  </g>
  `;
  return wrapSvg(300, 70, t, style, body);
}

function renderFooter(t) {
  const bars = [];
  for (let i = 0; i < 36; i++) {
    const delay = (0.4 + i * 0.06).toFixed(2);
    const shade = i > 30 ? 4 : i > 18 ? 3 : 2;
    bars.push(`<rect class="sq" x="${296 + i * 19}" y="38" width="14" height="14" rx="3" fill="${t.sq[shade]}" style="animation-delay:${delay}s"/>`);
  }
  const style = `
  @keyframes fillSq { 0%,8%{opacity:.12} 22%,86%{opacity:1} 96%,100%{opacity:.12} }
  @keyframes doneTxt { 0%,34%{opacity:0} 44%,86%{opacity:1} 96%,100%{opacity:0} }
  .sq { animation:fillSq 11s ease-in-out infinite; }
  .done { animation:doneTxt 11s ease-in-out infinite; }
  `;
  const body = `
  <text x="36" y="50" fill="${t.text}" font-size="15" font-weight="700">$ git push origin main</text>
  ${bars.join("")}
  <text class="done" x="1244" y="50" text-anchor="end" fill="${t.accent}" font-size="15" font-weight="700">Everything up-to-date</text>
  `;
  return wrapSvg(1280, 90, t, style, body);
}

const CACHE_BUST = "v=violet1";
function pictureTag(name, alt, width) {
  return `<picture>
  <source media="(prefers-color-scheme: dark)" srcset="profile/cards/${name}-dark.svg?${CACHE_BUST}">
  <source media="(prefers-color-scheme: light)" srcset="profile/cards/${name}-light.svg?${CACHE_BUST}">
  <img alt="${esc(alt)}" src="profile/cards/${name}-dark.svg?${CACHE_BUST}" width="${width}">
</picture>`;
}

async function main() {
  fs.mkdirSync("profile/cards", { recursive: true });
  const faceGrid = await loadFaceGrid();

  for (const mode of ["light", "dark"]) {
    const t = THEMES[mode];
    const write = (name, svg) => fs.writeFileSync(`profile/cards/${name}-${mode}.svg`, svg, "utf8");
    write("header", renderHeader(t, mode, faceGrid));
    write("about", renderAbout(t));
    write("stack", renderStack(t));
    write("stats", renderStats(t));
    write("languages", renderLanguages(t));
    write("streak", renderStreak(t));
    write("projects-heading", renderProjectsHeading(t));
    cfg.projects.slice(0, 4).forEach((p, i) => write(`project-${i + 1}`, renderProjectCard(t, p, i)));
    cfg.links.slice(0, 4).forEach((l, i) => write(`link-${i + 1}`, renderLinkCard(t, l, i)));
    write("footer", renderFooter(t));
  }

  const pLinks = cfg.projects.slice(0, 4).map((p, i) =>
    `<a href="${p.url}">${pictureTag(`project-${i + 1}`, p.name, "49%")}</a>`
  );
  const lLinks = cfg.links.slice(0, 4).map((l, i) =>
    `<a href="${l.url}">${pictureTag(`link-${i + 1}`, l.label, "23%")}</a>`
  );

  const readme = `<div align="center">

${pictureTag("header", `${cfg.fullName} — ${cfg.role}`, "100%")}

${pictureTag("about", "About — git log", "100%")}

${pictureTag("stack", "Technical Stack", "100%")}

${pictureTag("stats", "GitHub Statistics", "49%")}
${pictureTag("languages", "Top Languages", "49%")}

${pictureTag("streak", "Contribution Calendar & Streak", "100%")}

${pictureTag("projects-heading", "Featured Research & Repositories", "100%")}

${pLinks[0]}
${pLinks[1]}

${pLinks[2]}
${pLinks[3]}

${lLinks.join("\n")}

${pictureTag("footer", "git push origin main — Everything up-to-date", "100%")}

</div>
`;
  fs.writeFileSync("README.md", readme, "utf8");
  console.log("Rendered all SVG cards (light & dark) and README.md!");
}

main();
