// Brainblox code check: give it a GitHub link, it clones the repo and checks every Lean and Rust project in it
// on your own computer. Lean projects are built with `lake build` (every proof is checked by Lean), Rust projects
// with `cargo check`. Only the clone needs the internet. No dependencies: Node 20+, git, and Lean (elan) or Rust.
//
//   node check.mjs https://github.com/owner/repo
//
// Copy of check.mjs from github.com/anontzi/brainblox-lean: serve.mjs uses it for the CHECK terminal in the bunker.
// Change it there first, then copy it here.

import { spawn } from 'node:child_process'
import { existsSync, readdirSync, readFileSync, statSync, mkdirSync, rmSync } from 'node:fs'
import { join, relative } from 'node:path'
import { tmpdir, homedir } from 'node:os'
import { fileURLToPath } from 'node:url'

const HOME = homedir()
const ENV = { ...process.env, PATH: [join(HOME, '.elan', 'bin'), join(HOME, '.cargo', 'bin'), process.env.PATH].join(':'), GIT_TERMINAL_PROMPT: '0' }
const SKIP = new Set(['.git', '.lake', 'target', 'node_modules', 'build', '.github'])
const MAX_PROJECTS = 6, CLONE_MS = 3 * 60e3, BUILD_MS = (Number(process.env.CHECK_TIMEOUT_MIN) || 90) * 60e3   // big repos take a while on a laptop; CHECK_TIMEOUT_MIN changes it

/** Accepts github.com links only: https://github.com/owner/repo, with or without .git, a trailing slash or /tree/<branch>. */
export function parseGithub(input) {
  const m = String(input || '').trim().match(/^(?:https?:\/\/)?(?:www\.)?github\.com\/([A-Za-z0-9-]{1,39})\/([A-Za-z0-9._-]{1,100}?)(?:\.git)?(?:\/tree\/([A-Za-z0-9._\/-]{1,200}))?\/?$/)
  if (!m || m[2] === '.' || m[2] === '..') return null
  return { owner: m[1], repo: m[2], branch: m[3] || null, url: `https://github.com/${m[1]}/${m[2]}.git` }
}

/** Runs a program with no shell; every output line goes to onLine. Resolves with the exit code (or 'timeout'/'missing'). */
function run(cmd, args, cwd, onLine, ms) {
  return new Promise(done => {
    let p; try { p = spawn(cmd, args, { cwd, env: ENV, stdio: ['ignore', 'pipe', 'pipe'] }) } catch { return done('missing') }
    const lines = []; let buf = { out: '', err: '' }
    // download bars redraw one line with \r: treat that as a line too, so progress shows up as it happens
    const feed = (k, d) => { buf[k] += d; const parts = buf[k].split(/\r\n|\n|\r/); buf[k] = parts.pop(); for (const l of parts) { if (!l.trim()) continue; lines.push(l); onLine?.(l) } }
    p.stdout.on('data', d => feed('out', d)); p.stderr.on('data', d => feed('err', d))
    const t = setTimeout(() => { p.kill('SIGKILL'); done({ code: 'timeout', lines }) }, ms)
    p.on('error', () => { clearTimeout(t); done({ code: 'missing', lines }) })
    p.on('close', code => { clearTimeout(t); for (const k of ['out', 'err']) if (buf[k]) { lines.push(buf[k]); onLine?.(buf[k]) } done({ code, lines }) })
  })
}

// Lean comes through elan, Rust through rustup: both install into the home folder, with no password.
const INSTALL = {
  lean: { name: 'Lean (elan)', bin: 'elan', url: 'https://raw.githubusercontent.com/leanprover/elan/master/elan-init.sh', args: ['-y', '--default-toolchain', 'none'] },
  rust: { name: 'Rust (rustup)', bin: 'cargo', url: 'https://sh.rustup.rs', args: ['-y', '--profile', 'minimal'] },
}
/** Which of the tools these projects need is missing on this computer. */
export async function missingTools(kinds) {
  const out = []
  for (const k of new Set(kinds)) { const r = await run(INSTALL[k].bin, ['--version'], HOME, null, 30e3); if (r.code !== 0) out.push(k) }
  return out
}
/** Installs Lean (elan) or Rust (rustup) with their official installers. Needs the internet. Resolves true when it worked. */
export async function installTool(kind, onEvent = () => {}) {
  const t = INSTALL[kind]; if (!t) return false
  onEvent({ t: 'step', text: `Installing ${t.name} into your home folder (needs the internet, about a minute)` })
  const r = await run('sh', ['-c', `curl -sSfL ${t.url} | sh -s -- ${t.args.join(' ')}`], HOME, l => onEvent({ t: 'out', line: l }), 10 * 60e3)
  const ok = r.code === 0 && !(await missingTools([kind])).length
  onEvent({ t: 'step', text: ok ? `${t.name} is installed.` : `Could not install ${t.name}. Install it by hand: ${kind === 'lean' ? 'https://lean-lang.org/install' : 'https://rustup.rs'}` })
  return ok
}

/** Finds Lean (lakefile.lean / lakefile.toml) and Rust (Cargo.toml) projects, at the top or up to 3 folders down. */
export function findProjects(dir) {
  const out = []
  const walk = (d, depth) => {
    if (out.length >= MAX_PROJECTS) return
    let names; try { names = readdirSync(d) } catch { return }
    if (names.includes('lakefile.lean') || names.includes('lakefile.toml')) out.push({ kind: 'lean', dir: d })
    else if (names.includes('Cargo.toml') && !isWorkspaceMember(d, dir)) out.push({ kind: 'rust', dir: d })
    if (depth >= 3) return
    for (const n of names) if (!SKIP.has(n) && !n.startsWith('.')) { const p = join(d, n); try { if (statSync(p).isDirectory()) walk(p, depth + 1) } catch {} }
  }
  walk(dir, 0)
  return out
}
// A crate inside a Cargo workspace is checked with the workspace, not on its own.
function isWorkspaceMember(d, top) {
  for (let p = join(d, '..'); p.startsWith(top) && p !== d; p = join(p, '..')) {
    const f = join(p, 'Cargo.toml'); if (existsSync(f) && /^\s*\[workspace\]/m.test(readFileSync(f, 'utf8'))) return true
    if (p === top) break
  }
  return false
}

function leanFiles(dir) {
  const out = []
  const walk = d => { for (const n of readdirSync(d)) { if (SKIP.has(n) || n.startsWith('.')) continue; const p = join(d, n); const s = statSync(p); if (s.isDirectory()) walk(p); else if (n.endsWith('.lean') && !/^lakefile/.test(n)) out.push(p) } }
  walk(dir); return out
}

/** Theorems and lemmas written in the project, and how many proofs still say `sorry`. */
export function leanStats(dir) {
  let theorems = 0, sorry = 0
  for (const f of leanFiles(dir)) {
    const src = readFileSync(f, 'utf8').replace(/\/-[\s\S]*?-\//g, '').replace(/--.*$/gm, '')
    theorems += (src.match(/^\s*(?:@\[[^\]]*\]\s*)?(?:private\s+|protected\s+)?(?:theorem|lemma)\s/gm) || []).length
    sorry += (src.match(/\bsorry\b/g) || []).length
  }
  return { theorems, sorry }
}

/** Errors from Lean (`file:line:col: error: …`) and from cargo (`error[E0308]: …` with ` --> file:line:col`). */
export function parseErrors(kind, lines) {
  const errs = []
  const clean = f => f.replace(/^(\.\/)+/, '')
  if (kind === 'lean') {
    // Lean 4.x prints `error: file.lean:1:2: msg`; older versions `file.lean:1:2: error: msg`. The message goes on
    // over the next lines until the next error, warning or build line.
    for (let i = 0; i < lines.length; i++) {
      const m = lines[i].match(/^error: (.+?\.lean):(\d+):(\d+): (.*)$/) || lines[i].match(/^(.+?\.lean):(\d+):(\d+): error: (.*)$/)
      if (!m) continue
      let msg = m[4]
      for (let j = i + 1; j < lines.length && j < i + 12 && !/^(error|warning|info|trace):|^[✖✔⚠]|^\S+\.lean:\d+:\d+:|^Some required/.test(lines[j]); j++) msg += '\n' + lines[j]
      errs.push({ file: clean(m[1]), line: +m[2], msg: msg.trim() })
    }
  } else {
    for (let i = 0; i < lines.length; i++) {
      const m = lines[i].match(/^error(\[E\d+\])?: (.*)$/)
      if (!m || /^could not compile|^aborting due/.test(m[2])) continue
      const at = lines.slice(i + 1, i + 4).map(l => l.match(/-->\s+(.+?):(\d+):\d+/)).find(Boolean)
      errs.push({ file: at ? clean(at[1]) : '', line: at ? +at[2] : 0, msg: (m[1] ? m[1] + ' ' : '') + m[2] })
    }
  }
  // cargo check --all-targets reports the same error once per target (bin, test): keep one
  const seen = new Set()
  return errs.filter(e => { const k = `${e.file}:${e.line}:${e.msg}`; if (seen.has(k)) return false; seen.add(k); return true })
}
export const sorryWarnings = lines => lines.filter(l => /declaration uses 'sorry'/.test(l)).length

/**
 * Clones a GitHub repo and checks it. onEvent gets { t: 'step' | 'out' | 'project', … } as it goes.
 * Resolves with { ok, repo, projects: [{ kind, path, ok, errors, theorems, sorry, reason }] }.
 */
export async function checkRepo(link, onEvent = () => {}, { skipMissing = false } = {}) {
  const gh = parseGithub(link)
  if (!gh) return { ok: false, reason: 'Give a GitHub link, like https://github.com/owner/repo' }
  const base = join(tmpdir(), 'brainblox-check'); mkdirSync(base, { recursive: true })
  const dir = join(base, `${gh.owner}-${gh.repo}-${Date.now()}`)
  try {
    onEvent({ t: 'step', text: `Cloning ${gh.owner}/${gh.repo} (needs the internet for a moment)` })
    const args = ['clone', '--depth', '1', '--quiet', ...(gh.branch ? ['--branch', gh.branch] : []), gh.url, dir]
    const c = await run('git', args, base, l => onEvent({ t: 'out', line: l }), CLONE_MS)
    if (c.code === 'missing') return { ok: false, reason: 'git is not installed. On a Mac: xcode-select --install' }
    if (c.code !== 0) return { ok: false, reason: c.lines.some(l => /resolve host|unable to access|Could not resolve|timed out/i.test(l)) ? 'Could not reach GitHub. Turn the internet on for the clone, then run check again.' : 'Could not clone it. Is the repo public and the link right?' }
    onEvent({ t: 'step', text: 'Cloned. You can turn the internet off now.' })
    const found = findProjects(dir)
    if (!found.length) return { ok: false, reason: 'No Lean (lakefile) or Rust (Cargo.toml) project in this repo.' }
    const missing = await missingTools(found.map(p => p.kind))
    if (missing.length && !skipMissing) return { ok: false, missing, repo: `${gh.owner}/${gh.repo}`, reason: `This repo needs ${missing.map(k => INSTALL[k].name).join(' and ')}, which ${missing.length > 1 ? 'are' : 'is'} not on this computer yet.` }
    for (const p of found) if (p.kind === 'lean') { const v = existsSync(join(p.dir, 'lean-toolchain')) ? readFileSync(join(p.dir, 'lean-toolchain'), 'utf8').trim() : ''; if (v) onEvent({ t: 'step', text: `It asks for ${v}; elan downloads that version the first time (internet)` }) }
    const projects = []
    for (const p of found) {
      const path = relative(dir, p.dir) || gh.repo
      onEvent({ t: 'project', kind: p.kind, path })
      if (missing.includes(p.kind)) { projects.push({ kind: p.kind, path, ok: false, skipped: true, errors: [], reason: `skipped, ${INSTALL[p.kind].name} is not installed`, ...(p.kind === 'lean' ? leanStats(p.dir) : {}) }); continue }
      projects.push(p.kind === 'lean' ? await checkLean(p.dir, path, onEvent) : await checkRust(p.dir, path, onEvent))
    }
    return { ok: projects.every(p => p.ok), repo: `${gh.owner}/${gh.repo}`, projects }
  } finally { try { rmSync(dir, { recursive: true, force: true }) } catch {} }
}

async function checkLean(dir, path, onEvent) {
  const stats = leanStats(dir), out = l => onEvent({ t: 'out', line: l })
  const manifest = existsSync(join(dir, 'lake-manifest.json')) ? readFileSync(join(dir, 'lake-manifest.json'), 'utf8') : ''
  if (/"name":\s*"mathlib"/.test(manifest)) {
    onEvent({ t: 'step', text: 'Uses Mathlib: getting its build cache (about 5 GB the first time, needs the internet)' })
    const g = await run('lake', ['exe', 'cache', 'get'], dir, out, BUILD_MS)
    if (g.code === 'missing') return { kind: 'lean', path, ok: false, reason: 'Lean is not installed. Install elan: https://lean-lang.org/install', errors: [], ...stats }
  }
  onEvent({ t: 'step', text: `lake build in ${path}` })
  const r = await run('lake', ['build'], dir, out, BUILD_MS)
  if (r.code === 'missing') return { kind: 'lean', path, ok: false, reason: 'Lean is not installed. Install elan: https://lean-lang.org/install', errors: [], ...stats }
  if (r.code === 'timeout') return { kind: 'lean', path, ok: false, reason: `The build took longer than ${BUILD_MS / 60e3} minutes and was stopped.`, errors: [], ...stats }
  const errors = parseErrors('lean', r.lines)
  stats.sorry = sorryWarnings(r.lines) || stats.sorry
  const ok = r.code === 0 && !errors.length
  if (!ok && !errors.length && r.lines.some(l => /error during download/.test(l))) return { kind: 'lean', path, ok: false, errors, ...stats, reason: 'Could not download the Lean version this repo asks for. That needs the internet the first time.' }
  return { kind: 'lean', path, ok, errors, ...stats, reason: ok ? null : errors.length ? null : (r.lines.filter(l => /error/i.test(l)).slice(-3).join('\n') || `lake build stopped (code ${r.code})`) }
}

async function checkRust(dir, path, onEvent) {
  onEvent({ t: 'step', text: `cargo check in ${path}` })
  const r = await run('cargo', ['check', '--all-targets', '--color', 'never'], dir, l => onEvent({ t: 'out', line: l }), BUILD_MS)
  if (r.code === 'missing') return { kind: 'rust', path, ok: false, reason: 'Rust is not installed. Install it: https://rustup.rs', errors: [] }
  if (r.code === 'timeout') return { kind: 'rust', path, ok: false, reason: `The check took longer than ${BUILD_MS / 60e3} minutes and was stopped.`, errors: [] }
  const errors = parseErrors('rust', r.lines), ok = r.code === 0
  return { kind: 'rust', path, ok, errors, reason: ok || errors.length ? null : (r.lines.slice(-3).join('\n') || `cargo check stopped (code ${r.code})`) }
}

/** One line per project, for the terminal. */
export function summary(res) {
  if (!res.projects) return `✗ ${res.reason}`
  return res.projects.map(p => {
    const what = p.kind === 'lean' ? `${p.theorems} theorem${p.theorems === 1 ? '' : 's'}${p.sorry ? `, ${p.sorry} sorry` : ''}` : 'Rust'
    if (p.skipped) return `– ${p.path}: ${p.reason}`
    if (p.ok) return p.kind === 'lean' && p.sorry ? `⚠ ${p.path}: builds, but ${p.sorry} proof${p.sorry === 1 ? ' is' : 's are'} left as sorry (${what})` : `✓ ${p.path}: ${p.kind === 'lean' ? 'every proof checked by Lean' : 'compiles'} (${what})`
    return `✗ ${p.path}: ${p.errors.length ? `${p.errors.length} error${p.errors.length === 1 ? '' : 's'}` : p.reason} (${what})`
  }).join('\n')
}

/** The question for the local AI: explain the first errors in plain words. Null when there is nothing to explain. */
export function explainPrompt(res) {
  const errs = (res.projects || []).flatMap(p => p.errors.map(e => ({ ...e, kind: p.kind }))).slice(0, 3)
  if (!errs.length) return null
  const lang = errs[0].kind === 'lean' ? 'Lean 4' : 'Rust'
  return `These are ${lang} compiler errors. For each one, say in one or two plain sentences what is wrong and how to fix it.\n\n` +
    errs.map(e => `${e.file}:${e.line}\n${e.msg.slice(0, 600)}`).join('\n\n')
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const link = process.argv.slice(2).find(a => !a.startsWith('--')), install = process.argv.includes('--install')
  if (!link) { console.log('Usage: node check.mjs https://github.com/owner/repo [--install]'); process.exit(1) }
  const show = e => {
    if (e.t === 'step') console.log(`> ${e.text}`)
    else if (e.t === 'project') console.log(`\n# ${e.kind === 'lean' ? 'Lean' : 'Rust'} project: ${e.path}`)
    else if (e.t === 'out' && process.env.VERBOSE) console.log(`  ${e.line}`)
  }
  let res = await checkRepo(link, show)
  if (res.missing) {
    if (!install) { console.log(`\n${res.reason}\nRun again with --install to install it, or install it yourself.`); process.exit(1) }
    for (const k of res.missing) await installTool(k, show)
    res = await checkRepo(link, show, { skipMissing: true })
  }
  console.log('\n' + summary(res))
  for (const p of res.projects || []) for (const e of p.errors.slice(0, 5)) console.log(`\n  ${p.path}/${e.file}:${e.line}\n  ${e.msg.split('\n').join('\n  ')}`)
  process.exit(res.ok ? 0 : 1)
}
