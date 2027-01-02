// Builds the public preview into a folder: node tools/build-try.mjs OUT
// Only files the game itself loads go in. The tool pages (app*.html/js) are left out on purpose.
import { readFileSync, writeFileSync, mkdirSync, copyFileSync, existsSync, rmSync } from 'node:fs'
import { join, dirname, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
// With --pages the output is a static folder for a sub path such as brainblox.world/try: no server, so no other players.
const PAGES = process.argv.includes('--pages')
const out = resolve(process.argv[2] || join(root, 'dist-try')), site = PAGES ? out : join(out, 'site')
const want = new Set(), seen = []
function add(file) {
  file = file.split('?')[0].replace(/^\.?\//, '')
  if (want.has(file)) return
  if (!existsSync(join(root, file))) return
  want.add(file)
  if (!/\.(js|html)$/.test(file) || file.startsWith('vendor/three')) return
  const src = readFileSync(join(root, file), 'utf8')
  // static and dynamic imports, then plain names of files the code fetches or shows
  for (const m of src.matchAll(/(?:from\s*|import\s*\(?\s*)['"](\.{1,2}\/[^'"]+)['"]/g)) add(relative(root, join(root, dirname(file), m[1].split('?')[0])))
  for (const m of src.matchAll(/['"(]((?:\.\/|\/)?[\w./-]+\.(?:js|json|bin|gguf|svg|png|webp|woff2|webmanifest|html))(?:\?[^'")]*)?['")]/g)) seen.push([file, m[1]])
}
const TOOLS = /^(app[\w-]*\.(html|js|css|webmanifest)|evm\.js|vault\.js|hunt\.js)$/
add('play.html'); add('vendor/three.core.js'); add('q404-spark.gguf')
for (let i = 0; i < seen.length; i++) {
  const [from, ref] = seen[i], name = ref.replace(/^\.?\//, '')
  if (!TOOLS.test(name) && !/^(index|bounty|roadmap|changelog)\.html$/.test(name)) add(name)
}
const blocked = [...want].filter(f => TOOLS.test(f) && f !== 'hunt.js' || /key|server\.json|cards\.json|\.env/i.test(f))
if (blocked.length) throw new Error('These must not be published: ' + blocked.join(', '))

rmSync(out, { recursive: true, force: true })
const put = (from, to) => { mkdirSync(dirname(to), { recursive: true }); copyFileSync(from, to) }
for (const f of want) put(join(root, f), join(site, f))
writeFileSync(join(site, 'mode.js'), '// The public preview: DeFi tools show "Coming soon".\nwindow.__SOON = true\n' + (PAGES ? 'window.__NOLIVE = true\n' : ''))
const play = readFileSync(join(site, 'play.html'), 'utf8')
writeFileSync(join(site, 'play.html'), play.replace('<script src="gate.js"></script>', '<script src="mode.js"></script>\n<script src="gate.js"></script>')
  .replaceAll('https://brainblox.world/play.html', 'https://try.brainblox.world/'))
if (PAGES) {
  // same origin as the main site, so login and keys are shared; the game's own switches are not, to leave the hunt alone
  want.delete('hunt.js'); rmSync(join(site, 'hunt.js'), { force: true })
  for (const f of want) if (/\.(js|html)$/.test(f) && !f.startsWith('vendor/') && existsSync(join(site, f))) {
    const s = readFileSync(join(site, f), 'utf8')
    writeFileSync(join(site, f), s.replaceAll('brainblox-hunt-mode', 'brainblox-try-mode').replaceAll('brainblox-gate', 'brainblox-try-gate')
      .replaceAll('https://try.brainblox.world/', 'https://brainblox.world/try/').replaceAll('<a href="https://brainblox.world">Home</a>', '<a href="/">Home</a>'))
  }
  copyFileSync(join(site, 'play.html'), join(site, 'index.html'))
  console.log(`${want.size} files -> ${out}`); process.exit(0)
}
put(join(root, 'public-server/server.mjs'), join(out, 'server.mjs'))
put(join(root, 'presence.mjs'), join(out, 'presence.mjs'))
put(join(root, 'LICENSE'), join(out, 'LICENSE'))
writeFileSync(join(out, 'package.json'), JSON.stringify({ name: 'brainblox-try', private: true, type: 'module', license: 'Apache-2.0', engines: { node: '>=20.12' }, scripts: { start: 'node server.mjs' } }, null, 2) + '\n')
writeFileSync(join(out, 'README.md'), `# Brainblox, public preview

The game at https://try.brainblox.world: walk a block city, meet other players and send emotes.

- **Online City** shows other players. **Offline Game + XP** is single player.
- DeFi tools are **coming soon**. This preview does not ship their pages.
- The relay on \`/live\` passes on character, position and emote. It stores nothing. There is no chat between players.

Run it locally (Node 20.12 or newer, no dependencies): \`npm start\`, then open http://localhost:8000
`)
writeFileSync(join(out, 'CHANGELOG.md'), `# Changelog

## 1 January 2027
- First public preview: Online City with other players and emotes, Offline Game, DeFi tools marked "Coming soon".
`)
console.log(`${want.size} files -> ${out}`)
console.log([...want].sort().join(' '))
