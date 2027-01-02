// Gives every game script in play.html an address that changes with its content, so no browser keeps an old copy after
// an update. Run after changing any script: node tools/stamp-versions.mjs
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { posix } from 'node:path'

const hash = f => createHash('sha1').update(readFileSync(f)).digest('hex').slice(0, 8)
const seen = new Set(), todo = ['game.js', 'menu3d.js', 'names.js']
while (todo.length) {
  const file = todo.pop()
  if (seen.has(file) || !existsSync(file)) continue
  seen.add(file)
  for (const [, spec] of readFileSync(file, 'utf8').matchAll(/(?:\bfrom\s*|\bimport\s*\(\s*|^\s*import\s+)['"](\.\.?\/[^'"?]+\.m?js)['"]/gm))
    todo.push(posix.join(posix.dirname(file), spec))
}
const imports = { three: './vendor/three.module.js' }
for (const f of [...seen].sort()) imports['./' + f] = `./${f}?v=${hash(f)}`

let html = readFileSync('play.html', 'utf8')
html = html.replace(/<script type="importmap">.*?<\/script>/s, () => `<script type="importmap">${JSON.stringify({ imports })}</script>`)
for (const f of ['gate.js', 'game.js', 'menu3d.js'])
  html = html.replace(new RegExp(`src="${f.replace('.', '\\.')}(\\?v=[^"]*)?"`), `src="${f}?v=${hash(f)}"`)
writeFileSync('play.html', html)
console.log(`${seen.size} scripts stamped`)
