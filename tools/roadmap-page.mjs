// Builds roadmap.html (the page at brainblox.world/roadmap) from ROADMAP.md, with leaderboard.html's head, nav and footer.
// Run: node tools/roadmap-page.mjs
import { readFileSync, writeFileSync } from 'node:fs'

const PAGE = 'https://github.com/anontzi/brainblox/blob/main/ROADMAP.md'
const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const html = md => esc(md)
  .replace(/`([^`]+)`/g, '<code>$1</code>')
  .replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_, t, u) => `<a href="${u === 'CHANGELOG.md' ? 'changelog' : u}">${t}</a>`)

const md = readFileSync('ROADMAP.md', 'utf8')
const tpl = readFileSync('leaderboard.html', 'utf8')
const head = tpl.slice(0, tpl.indexOf('</style>'))
  .replace(/<title>[^<]*<\/title>/, '<title>Roadmap · Brainblox</title>')
  .replaceAll('https://brainblox.world/leaderboard', 'https://brainblox.world/roadmap')
  .replace(/(<meta name="description" content=")[^"]*/, '$1What is live in Brainblox, what is in progress, and what is planned next.')
const nav = tpl.slice(tpl.indexOf('<nav>'), tpl.indexOf('</nav>') + 6)
const foot = tpl.slice(tpl.indexOf('<footer>'), tpl.indexOf('</footer>') + 9)
  .replace('<a href="./">Home</a>', '<a href="./">Home</a><a href="leaderboard">Leaderboard</a><a href="changelog">Changelog</a>')

const KIND = { 'Live': 'live', 'In progress': 'wip', 'Planned': 'plan' }
let intro = '', cols = '', cur = null
for (const line of md.split('\n')) {
  let m
  if ((m = line.match(/^## (.+)/))) { if (cur) cols += '</ul></div>'; cur = m[1]; cols += `<div class="col ${KIND[cur] || 'plan'}"><h3><span class="dot"></span>${esc(cur)}</h3><ul>`; continue }
  if (line.startsWith('- ') && cur) { cols += `<li>${html(line.slice(2).trim())}</li>`; continue }
  if (!cur && line.trim() && !line.startsWith('#')) intro += html(line.trim()) + ' '
}
if (cur) cols += '</ul></div>'

const page = `${head}
.rmpage{padding:56px 0 48px}
.rmpage .top{display:flex;justify-content:space-between;align-items:end;gap:18px;flex-wrap:wrap;margin-bottom:24px}
.rmpage .acts{display:flex;flex-direction:column;align-items:flex-end;gap:10px}
#alon{width:420px;height:170px;max-width:100%}
.rmpage .acts a{font:600 14px Inter,sans-serif;text-decoration:none;border:2px solid var(--ink);border-radius:999px;padding:8px 16px;background:#fff;box-shadow:3px 3px 0 var(--ink);color:var(--ink)}
.rm{display:grid;grid-template-columns:1fr 1fr 1fr;gap:18px;align-items:start}
.rm .col{background:#fff;border:2px solid var(--ink);border-radius:20px;box-shadow:5px 5px 0 var(--ink);padding:18px 20px}
@media(min-width:901px){.rm{align-items:stretch}.rm .col{height:clamp(380px,calc(100vh - 360px),600px);display:flex;flex-direction:column}.rm .col ul{flex:1;min-height:0;align-content:start;overflow-y:auto;padding-right:8px;scrollbar-width:thin;scrollbar-color:var(--ink) transparent}}
.rm h3{display:flex;align-items:center;gap:10px;font-size:28px;margin:0 0 12px}
.rm .dot{width:14px;height:14px;border-radius:50%;border:2px solid var(--ink);flex:none}
.rm .live .dot{background:#5fcb6f}.rm .wip .dot{background:var(--yel)}.rm .plan .dot{background:var(--lav)}
.rm .live{background:#f2fbf3}.rm .wip{background:#fffbe9}
.rm ul{list-style:none;padding:0;margin:0;display:grid;gap:10px}
.rm li{font-size:15.5px;line-height:1.5;padding-left:22px;position:relative}
.rm li::before{position:absolute;left:0;top:0;font-weight:700}
.rm .live li::before{content:"✓";color:#2f9a3f}.rm .wip li::before{content:"…";color:#b08900}.rm .plan li::before{content:"○";color:var(--vio)}
.rm code{font:14px Mono,monospace;background:var(--soft);border-radius:5px;padding:0 4px}
.rm a{color:var(--vio)}
@media(max-width:900px){.rmpage .acts{align-items:flex-start;width:100%}#alon{width:100%;height:auto}.rm{grid-template-columns:1fr}footer .wrap{flex-direction:column;align-items:flex-start;gap:14px}footer .wrap>span{display:flex;flex-wrap:wrap;align-items:center;gap:10px 18px}footer .wrap>span a{margin-left:0}}
</style>
</head><body>
${nav}
<section class="band rmpage"><div class="wrap">
  <div class="top"><div><p class="hand">where it is going</p><h2>Roadmap</h2>
  <p class="lead" style="margin-bottom:0">${intro.trim()}</p></div>
  <div class="acts"><canvas id="alon" width="420" height="170" aria-label="Alon from the game, building"></canvas><a href="${PAGE}">On GitHub</a></div></div>
  <div class="rm">${cols}</div>
</div></section>
${foot}
<script>
// Alon from the game (row 2 of crew.png: 8 walking frames, then a standing one, 120x160 each, feet at y=144)
// walks slowly along a row of blocks, stops, and sets a new block down before moving on.
(() => {
  const cv = document.getElementById('alon'); if (!cv) return
  const g = cv.getContext('2d'), img = new Image(); img.src = 'crew.png'
  const W = cv.width, H = cv.height, S = 34, Y = 128, COLS = ['#7b6cf6', '#5fcb6f', '#ffd84d', '#ff7aa8', '#4cc3ff', '#ff9f43']
  const blocks = Array.from({ length: 11 }, (_, i) => ({ c: COLS[(i * 5) % COLS.length], h: 1 + (i % 3 === 0), up: 1 }))
  let x = 60, dir = 1, mode = 'walk', timer = 0, frame = 0, last = performance.now(), target = 3
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
  function cube(px, py, c) {
    g.fillStyle = c; g.fillRect(px, py, S - 2, S - 2)
    g.fillStyle = 'rgba(255,255,255,.28)'; g.fillRect(px, py, S - 2, 6)
    g.fillStyle = 'rgba(30,22,80,.18)'; g.fillRect(px, py + S - 8, S - 2, 6)
    g.strokeStyle = '#1e1650'; g.lineWidth = 2; g.strokeRect(px + 1, py + 1, S - 4, S - 4)
  }
  function draw(now) {
    const dt = Math.min(.05, (now - last) / 1000); last = now
    if (!reduce) {
      if (mode === 'walk') {
        x += dir * 26 * dt; frame += dt * 7
        const tx = 22 + target * (S + 2) + S / 2 - dir * 30
        if ((dir > 0 && x >= tx) || (dir < 0 && x <= tx)) { x = tx; mode = 'build'; timer = 0; blocks[target].up = 0 }
      } else {
        timer += dt
        const b = blocks[target]; b.up = Math.min(1, timer / 1.2)
        if (timer > 2.4) {
          b.h = b.h >= 3 ? 1 : b.h + 1; b.up = 1; b.c = COLS[(COLS.indexOf(b.c) + 1) % COLS.length]
          let n = target + dir * (2 + Math.floor(Math.random() * 3))
          if (n < 0 || n >= blocks.length) { dir = -dir; n = target + dir * 2 }
          target = Math.max(0, Math.min(blocks.length - 1, n)); mode = 'walk'
        }
      }
    }
    g.clearRect(0, 0, W, H)
    blocks.forEach((b, i) => {
      const px = 22 + i * (S + 2)
      for (let k = 0; k < b.h; k++) {
        const top = k === b.h - 1 && i === target && mode === 'build'
        const lift = top ? (1 - b.up) * -26 : 0
        g.globalAlpha = top ? .35 + .65 * b.up : 1
        cube(px, Y - k * S + lift, top ? b.c : b.c)
        g.globalAlpha = 1
      }
    })
    if (img.complete && img.naturalWidth) {
      const f = mode === 'walk' && !reduce ? Math.floor(frame) % 8 : 8, k = .78
      const top = Y - (blocks[target] ? 0 : 0)
      g.save(); g.translate(x, Y + S - 2); if (dir < 0) g.scale(-1, 1)
      g.fillStyle = 'rgba(30,22,80,.18)'; g.beginPath(); g.ellipse(0, 0, 22, 5, 0, 0, 7); g.fill()
      g.drawImage(img, f * 120, 2 * 160, 120, 160, -60 * k, -144 * k, 120 * k, 160 * k)
      g.restore()
    }
    requestAnimationFrame(draw)
  }
  requestAnimationFrame(draw)
})()
</script>
</body></html>
`
writeFileSync('roadmap.html', page)
console.log('roadmap.html written')
