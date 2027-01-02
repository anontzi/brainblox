// Builds changelog.xml (an RSS 2.0 feed, one item per changelog line) and changelog.html (the page at
// brainblox.world/changelog) from CHANGELOG.md of this repo and the CHANGELOG.md of every other Brainblox repo
// (brainblox-openrelay, brainblox-lean, brainblox-docs), cloned next to this one. Minecraft and bunker app changes
// are already written in this repo's CHANGELOG.md.
// Run it from the repo folder after editing any changelog:  node tools/changelog-feed.mjs
// Every line gets a kind for the filters on the page: ui (game and site), contract (program and SDK),
// tools (Lean checks, Minecraft) or docs.
// Item times come from the first linked commit (read with git, from this repo or ../brainblox-minecraft);
// a line without a commit yet (the newest one, pushed together with this file) gets the build time,
// any other gets noon on the day it is listed under.
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'

const SITE = 'https://brainblox.world'
const PAGE = 'https://github.com/anontzi/brainblox/blob/main/CHANGELOG.md'
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
const REPOS = { brainblox: '.', 'brainblox-minecraft': '../brainblox-minecraft' }
// Other repos with their own CHANGELOG.md: label on the page, filter kind, folder.
const OTHER = [
  { repo: 'brainblox-openrelay', label: 'Open relay: program and SDK', kind: 'contract', dir: '../brainblox-openrelay' },
  { repo: 'brainblox-lean', label: 'Lean checks', kind: 'tools', dir: '../brainblox-lean' },
  { repo: 'brainblox-docs', label: 'Docs', kind: 'docs', dir: '../brainblox-docs' },
]
const KINDS = [['all', 'All'], ['ui', 'Game and site'], ['contract', 'Contract and SDK'], ['tools', 'Tools'], ['docs', 'Docs']]
for (const o of OTHER) if (!existsSync(o.dir + '/CHANGELOG.md')) throw new Error(`clone ${o.repo} next to this repo first (${o.dir})`)

const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const plain = md => md.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/`([^`]+)`/g, '$1').replace(/\s*\(\s*(, )*\s*\)\s*$/, '').trim()
const html = md => esc(md)
  .replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_, t, u) => `<a href="${u}">${t}</a>`)
  .replace(/`([^`]+)`/g, '<code>$1</code>')

function commitTime(repo, hash) {
  const dir = REPOS[repo]
  if (!dir || !existsSync(dir)) return null
  try { return new Date(execFileSync('git', ['-C', dir, 'show', '-s', '--format=%cI', hash], { encoding: 'utf8' }).trim()) }
  catch { return null }
}

// Every changelog line as { day, group, repo, kind, md }, from all repos.
const entries = []
{
  let day = null, group = ''
  for (const line of readFileSync('CHANGELOG.md', 'utf8').split('\n')) {
    // "## 2 January 2027" or "## A title (2 January 2027)"
    const d = line.match(/^## (?:(.*?) \()?(\d+) (\w+) (\d{4})/)
    if (d) { day = new Date(Date.UTC(+d[4], MONTHS.indexOf(d[3]), +d[2], 11)); group = d[1] || ''; continue }
    const g = line.match(/^### (.+)/)
    if (g) { group = g[1]; continue }
    if (!day || !line.startsWith('- ')) continue
    entries.push({ day, group, repo: 'brainblox', kind: /minecraft/i.test(group) ? 'tools' : 'ui', md: line.slice(2).trim() })
  }
}
for (const o of OTHER) {
  let day = null
  for (const line of readFileSync(o.dir + '/CHANGELOG.md', 'utf8').split('\n')) {
    const d = line.match(/^## (\d{4})-(\d{2})-(\d{2})/)
    if (d) { day = new Date(Date.UTC(+d[1], +d[2] - 1, +d[3], 11)); continue }
    if (!day || !line.startsWith('- ')) continue
    entries.push({ day, group: o.label, repo: o.repo, kind: o.kind, md: line.slice(2).trim() })
  }
}

const items = []
for (const e of entries) {
  const { md, day } = e
  const text = plain(md.replace(/\s*\(\[[^\]]+\]\([^)]+\)(, \[[^\]]+\]\([^)]+\))*\)\s*$/, ''))
  const first = md.match(/github\.com\/anontzi\/(brainblox(?:-minecraft)?)\/commit\/([0-9a-f]{7,40})/)
  let title = (text.match(/^.+?[.!?](?=\s|$)/)?.[0] || text).replace(/\.$/, '')
  if (title.length > 120) title = title.slice(0, 120).replace(/[\s,;:]+\S*$/, '') + '…'
  const repoPage = `https://github.com/anontzi/${e.repo}/blob/main/CHANGELOG.md`
  items.push({
    title, group: e.group.replace(/\s*\(.*\)$/, ''),
    link: first ? `https://github.com/anontzi/${first[1]}/commit/${first[2]}` : (e.repo === 'brainblox' ? PAGE : repoPage),
    guid: first ? `${first[1]}@${first[2]}` : 'line@' + createHash('sha256').update(e.repo + md).digest('hex').slice(0, 16),
    date: (first && commitTime(first[1], first[2])) || (items.length === 0 ? new Date() : day),
    body: html(md),
  })
}

const newest = items.reduce((t, i) => (i.date > t ? i.date : t), new Date(0))
const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
<channel>
<title>Brainblox changelog</title>
<link>${PAGE}</link>
<atom:link href="${SITE}/changelog.xml" rel="self" type="application/rss+xml"/>
<description>Every change to Brainblox, with a link to its commit.</description>
<language>en</language>
<image><url>${SITE}/icon-192.png</url><title>Brainblox changelog</title><link>${PAGE}</link></image>
<lastBuildDate>${newest.toUTCString()}</lastBuildDate>
${items.map(i => `<item>
<title>${esc(i.title)}</title>${i.group ? `\n<category>${esc(i.group)}</category>` : ''}
<link>${esc(i.link)}</link>
<guid isPermaLink="false">${esc(i.guid)}</guid>
<pubDate>${i.date.toUTCString()}</pubDate>
<description>${esc(i.body)}</description>
</item>`).join('\n')}
</channel>
</rss>
`
writeFileSync('changelog.xml', xml)
console.log(`changelog.xml: ${items.length} items, newest ${newest.toISOString()}`)

// changelog.html: the same changelog as a page on the site, built from leaderboard.html's head, nav and footer.
const tpl = readFileSync('leaderboard.html', 'utf8')
const head = tpl.slice(0, tpl.indexOf('</style>'))
  .replace(/<title>[^<]*<\/title>/, '<title>Changelog · Brainblox</title>')
  .replaceAll('https://brainblox.world/leaderboard', 'https://brainblox.world/changelog')
  .replace(/(<meta name="description" content=")[^"]*/, '$1Every change to Brainblox, newest first, each with a link to its commit.')
const nav = tpl.slice(tpl.indexOf('<nav>'), tpl.indexOf('</nav>') + 6)
const foot = tpl.slice(tpl.indexOf('<footer>'), tpl.indexOf('</footer>') + 9)
  .replace('<a href="./">Home</a>', '<a href="./">Home</a><a href="leaderboard">Leaderboard</a><a href="roadmap">Roadmap</a><a class="rss" href="changelog.xml">RSS</a>')
const inline = s => html(s).replace(/\(\s*(<a [^)]*?)\)\s*$/, (_, links) =>
  ' ' + links.split(/,\s*(?=<a )/).map(a => a.replace('<a ', '<a class="chip" ')).join(' '))
const days = [...new Set(entries.map(e => +e.day))].sort((a, b) => b - a)
let body = ''
for (const t of days) {
  const dayEntries = entries.filter(e => +e.day === t)
  const groups = []
  for (const e of dayEntries) {
    let g = groups.find(x => x.group === e.group && x.repo === e.repo)
    if (!g) groups.push(g = { group: e.group, repo: e.repo, kind: e.kind, lines: [] })
    g.lines.push(e.md)
  }
  const d = new Date(t)
  body += `<div class="dayb"><h3 class="day">${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}</h3>`
  for (const g of groups) {
    const tag = g.repo === 'brainblox' ? '' : ` <a class="repo" href="https://github.com/anontzi/${g.repo}">${g.repo}</a>`
    body += `<div class="g" data-kind="${g.kind}">${g.group ? `<p class="grp">${esc(g.group)}${tag}</p>` : ''}<ul class="cl">`
    body += g.lines.map(l => `<li>${inline(l)}</li>`).join('') + '</ul></div>'
  }
  body += '</div>'
}
const filters = `<div class="flt" role="group" aria-label="Filter">${KINDS.map(([k, label], i) =>
  `<button type="button" data-k="${k}" aria-pressed="${i === 0}">${label}</button>`).join('')}</div>`
// On phones the filters are one dropdown in the row with RSS feed and On GitHub.
const fdrop = `<div class="fdrop"><button type="button" class="fcur" aria-haspopup="true" aria-expanded="false"><span>${KINDS[0][1]}</span> ▾</button><ul class="fmenu" hidden>${KINDS.map(([k, label]) =>
  `<li><button type="button" data-k="${k}">${label}</button></li>`).join('')}</ul></div>`
const page = `${head}
.clpage{padding:56px 0 48px}
.clpage .top{display:flex;justify-content:space-between;align-items:end;gap:18px;flex-wrap:wrap;margin-bottom:10px}
.clpage .acts{display:flex;gap:10px;flex-wrap:wrap}
.clpage .acts a{font:600 14px Inter,sans-serif;text-decoration:none;border:2px solid var(--ink);border-radius:999px;padding:8px 16px;background:#fff;box-shadow:3px 3px 0 var(--ink)}
.clpage .acts a.rssb{background:#fff4e8;color:#c25e00}
.day{font-size:34px;margin:34px 0 10px;padding-top:10px;border-top:2px dashed #1e165033}
.grp{font:600 13px Inter,sans-serif;text-transform:uppercase;letter-spacing:.06em;color:var(--vio);margin:16px 0 8px}
.cl{list-style:none;padding:0;display:grid;gap:12px}
.cl li{background:#fff;border:2px solid var(--ink);border-radius:16px;box-shadow:4px 4px 0 var(--ink);padding:14px 18px;font-size:16px;line-height:1.5}
.cl code{font:14px Mono,monospace;background:var(--soft);border-radius:5px;padding:0 4px}
.cl a{color:var(--vio)}
.cl a.chip{display:inline-block;font:13px Mono,monospace;text-decoration:none;background:var(--lav);border:1.5px solid var(--ink);border-radius:999px;padding:0 9px;margin:2px 2px 0 0;color:var(--ink)}
.cl a.chip:hover{background:var(--yel)}
.flt{display:flex;flex-wrap:wrap;gap:10px;margin:22px 0 4px}
.flt button{font:600 14px Inter,sans-serif;color:var(--ink);background:#fff;border:2px solid var(--ink);border-radius:999px;padding:8px 16px;box-shadow:3px 3px 0 var(--ink);cursor:pointer}
.flt button[aria-pressed="true"]{background:var(--ink);color:#fff}
.flt button:hover{background:var(--lav)}.flt button[aria-pressed="true"]:hover{background:var(--ink)}
.grp .repo{font:12px Mono,monospace;text-transform:none;letter-spacing:0;margin-left:8px;text-decoration:none;background:var(--soft);border:1.5px solid var(--ink);border-radius:999px;padding:1px 8px;color:var(--ink)}
.g[hidden],.dayb[hidden]{display:none}
.fdrop{position:relative;display:none}
.fdrop .fcur{font:600 14px Inter,sans-serif;color:#fff;background:var(--ink);border:2px solid var(--ink);border-radius:999px;padding:8px 14px;box-shadow:3px 3px 0 var(--ink);cursor:pointer;white-space:nowrap}
.fmenu{position:absolute;left:0;top:calc(100% + 8px);z-index:20;list-style:none;margin:0;padding:6px;min-width:190px;background:#fff;border:2px solid var(--ink);border-radius:14px;box-shadow:4px 4px 0 var(--ink)}
.fmenu button{display:block;width:100%;text-align:left;font:600 14px Inter,sans-serif;color:var(--ink);background:none;border:0;border-radius:9px;padding:9px 10px;cursor:pointer}
.fmenu button:hover{background:var(--lav)}
.fmenu button[aria-current="true"]{display:none}
@media(max-width:700px){.flt{display:none}.fdrop{display:block}.clpage .acts{flex-wrap:nowrap;gap:8px;width:100%}.clpage .acts a,.fdrop .fcur{font-size:13px;padding:7px 11px}}
footer a.rss{color:#e8710a}
@media(max-width:900px){footer .wrap{flex-direction:column;align-items:flex-start;gap:14px}footer .wrap>span{display:flex;flex-wrap:wrap;align-items:center;gap:10px 18px}footer .wrap>span a{margin-left:0}.day{font-size:28px}}
</style>
<link rel="alternate" type="application/rss+xml" title="Brainblox changelog" href="https://brainblox.world/changelog.xml">
</head><body>
${nav}
<section class="band clpage"><div class="wrap">
  <div class="top"><div><p class="hand">built in the open</p><h2>Changelog</h2>
  <p class="lead" style="margin-bottom:0">Every change to Brainblox in every repo, newest first: the game and site, the open relay program and SDK, Lean checks, Minecraft and the docs. Each line links to its commit where it has one.</p></div>
  <div class="acts">${fdrop}<a class="rssb" href="changelog.xml">RSS feed</a><a href="${PAGE}">On GitHub</a></div></div>
  ${filters}
  ${body}
</div></section>
<script>
const fcur = document.querySelector('.fcur'), fmenu = document.querySelector('.fmenu')
function pick(k) {
  document.querySelectorAll('.flt button').forEach(x => x.setAttribute('aria-pressed', String(x.dataset.k === k)))
  document.querySelectorAll('.fmenu button').forEach(x => x.setAttribute('aria-current', String(x.dataset.k === k)))
  fcur.querySelector('span').textContent = document.querySelector('.flt button[data-k="' + k + '"]').textContent
  document.querySelectorAll('.g').forEach(g => { g.hidden = k !== 'all' && g.dataset.kind !== k })
  document.querySelectorAll('.dayb').forEach(d => { d.hidden = !d.querySelector('.g:not([hidden])') })
  fmenu.hidden = true; fcur.setAttribute('aria-expanded', 'false')
}
document.querySelectorAll('.flt button, .fmenu button').forEach(b => b.addEventListener('click', () => pick(b.dataset.k)))
fcur.addEventListener('click', e => { e.stopPropagation(); fmenu.hidden = !fmenu.hidden; fcur.setAttribute('aria-expanded', String(!fmenu.hidden)) })
document.addEventListener('click', e => { if (!e.target.closest('.fdrop')) { fmenu.hidden = true; fcur.setAttribute('aria-expanded', 'false') } })
pick('all')
</script>
${foot}
</body></html>
`
writeFileSync('changelog.html', page)
console.log('changelog.html written')
