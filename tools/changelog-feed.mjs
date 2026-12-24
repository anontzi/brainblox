// Builds changelog.xml (an RSS 2.0 feed) from CHANGELOG.md, one item per changelog line.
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
