// Builds changelog.xml (an RSS 2.0 feed, one item per changelog line) and changelog.html (the page at
// brainblox.world/changelog) from CHANGELOG.md.
// Run it from the repo folder after editing CHANGELOG.md:  node tools/changelog-feed.mjs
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

const items = []
let day = null, group = ''
for (const line of readFileSync('CHANGELOG.md', 'utf8').split('\n')) {
  const d = line.match(/^## (\d+) (\w+) (\d{4})/)
  if (d) { day = new Date(Date.UTC(+d[3], MONTHS.indexOf(d[2]), +d[1], 11)); group = ''; continue }
  const g = line.match(/^### (.+)/)
  if (g) { group = g[1].replace(/\s*\(.*\)$/, ''); continue }
  if (!day || !line.startsWith('- ')) continue
  const md = line.slice(2).trim()
  const text = plain(md.replace(/\s*\(\[[^\]]+\]\([^)]+\)(, \[[^\]]+\]\([^)]+\))*\)\s*$/, ''))
  const first = md.match(/github\.com\/anontzi\/(brainblox(?:-minecraft)?)\/commit\/([0-9a-f]{7,40})/)
  let title = (text.match(/^.+?[.!?](?=\s|$)/)?.[0] || text).replace(/\.$/, '')
  if (title.length > 120) title = title.slice(0, 120).replace(/[\s,;:]+\S*$/, '') + '…'
  items.push({
    title, group,
    link: first ? `https://github.com/anontzi/${first[1]}/commit/${first[2]}` : PAGE,
    guid: first ? `${first[1]}@${first[2]}` : 'line@' + createHash('sha256').update(md).digest('hex').slice(0, 16),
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
const md = readFileSync('CHANGELOG.md', 'utf8')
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
let body = '', open = false
for (const line of md.split('\n')) {
  let m
  if ((m = line.match(/^## (.+)/))) { if (open) body += '</ul>'; open = false; body += `<h3 class="day">${esc(m[1])}</h3>`; continue }
  if ((m = line.match(/^### (.+)/))) { if (open) body += '</ul>'; open = false; body += `<p class="grp">${esc(m[1])}</p>`; continue }
  if (line.startsWith('- ')) { if (!open) body += '<ul class="cl">'; open = true; body += `<li>${inline(line.slice(2).trim())}</li>`; continue }
}
if (open) body += '</ul>'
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
footer a.rss{color:#e8710a}
@media(max-width:900px){footer .wrap{flex-direction:column;align-items:flex-start;gap:14px}footer .wrap>span{display:flex;flex-wrap:wrap;align-items:center;gap:10px 18px}footer .wrap>span a{margin-left:0}.day{font-size:28px}}
</style>
<link rel="alternate" type="application/rss+xml" title="Brainblox changelog" href="https://brainblox.world/changelog.xml">
</head><body>
${nav}
<section class="band clpage"><div class="wrap">
  <div class="top"><div><p class="hand">built in the open</p><h2>Changelog</h2>
  <p class="lead" style="margin-bottom:0">Every change to Brainblox, newest first. Each line links to its commit, so you can see the exact code.</p></div>
  <div class="acts"><a class="rssb" href="changelog.xml">RSS feed</a><a href="${PAGE}">On GitHub</a></div></div>
  ${body}
</div></section>
${foot}
</body></html>
`
writeFileSync('changelog.html', page)
console.log('changelog.html written')
