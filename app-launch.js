// Launch a coin on Pump.fun from the vault, and collect its creator fees (80% to the vault, 20% to Brainblox).
import * as BV from './vendor/bloxvault3.js'
import { coinImage } from './hidden-coins.js'

const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))
const short = a => a.slice(0, 4) + '…' + a.slice(-4)
const sol = l => (Number(l) / 1e9).toLocaleString('en-US', { maximumFractionDigits: 6 })
const LINKS = [['twitter', 'X link', 'https://x.com/…'], ['telegram', 'Telegram link', 'https://t.me/…'], ['website', 'Website', 'https://…']]
const empty = () => ({ name: '', symbol: '', description: '', twitter: '', telegram: '', website: '', image: '' })

/** Square, at most 512 px: what wallets and Pump show, and small enough to send. */
async function squareImage(file) {
  if (!/^image\/(png|jpeg|webp)$/.test(file.type)) throw new Error('Use a PNG, JPG or WebP picture.')
  const img = await createImageBitmap(file), side = Math.min(img.width, img.height), size = Math.min(512, side)
  const c = Object.assign(document.createElement('canvas'), { width: size, height: size })
  c.getContext('2d').drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, size, size)
  return c.toDataURL('image/webp', 0.9)
}

export function createLaunch({ app, kit }) {
  const $ = s => app.querySelector(s)
  let draft = empty(), view = 'explore', at = null, turn = 0   // at = { engine, keys, vault, held }

  const store = () => `brainblox-launch-${at.vault.authority}`
  const coins = () => { try { return JSON.parse(localStorage.getItem(store())) || [] } catch { return [] } }
  const keep = coin => { try { localStorage.setItem(store(), JSON.stringify([coin, ...coins()].slice(0, 100))) } catch {} }
  const net = () => kit.net()
  const page = body => kit.show(`<i data-page="launch"></i><h1>Launch</h1>${body}`)
  let key = null   // a coin address from the server, kept until a launch uses it
  async function coinKey() {
    const res = await fetch(net().files + '/mint').catch(() => null), out = await res?.json().catch(() => ({}))
    if (!res?.ok) throw new Error(out?.error || 'The server could not be reached.')
    return out
  }
  const tabs = () => `<div class="seg">${[['explore', 'Explore'], ['new', 'New coin'], ['coins', 'My coins']].map(([v, t]) => `<button data-view="${v}" class="${view === v ? 'on' : ''}">${t}</button>`).join('')}</div>`
  const bindTabs = () => app.querySelectorAll('[data-view]').forEach(b => b.onclick = () => { view = b.dataset.view; open() })

  // opened from a desk in the game: the list it asks for
  let asked4 = ''
  async function open() {
    const want = new URLSearchParams(location.hash.slice(1)).get('view')
    if (want && want !== asked4) { asked4 = want; view = want }
    if (!net().feeProgram) return void (location.hash = 'vault')
    turn++
    if (view === 'explore') return explore()
    const mine = turn
    page(`${tabs()}<p class="sub">Reading your vault…</p>`); bindTabs()
    try { const got = await kit.load(() => open()); if (mine !== turn) return; at = got }
    catch (e) { if (mine !== turn) return; page(`<div class="warn"><b>Cannot reach your vault</b>${esc(e.message)}</div><div class="btns"><button class="go" id="again">Try again</button></div>`); $('#again').onclick = open; return }
    if (at.vault.status !== 'open') {
      page(`${tabs()}<p class="sub">Launching needs a vault.</p><div class="btns"><button class="go" data-go="vault">Make my vault</button></div>`); bindTabs()
      return
    }
    paint()
  }
  const paint = () => view === 'coins' ? myCoins() : form()

  // ---- 1. The form ----------------------------------------------------------------------------------------------
  function form() {
    page(`${tabs()}
      <div class="lhead"><label class="logobox" for="lf">${draft.image ? `<img src="${draft.image}" alt="Your logo">` : '<span>Add logo</span>'}</label>
        <input id="lf" type="file" accept="image/png,image/jpeg,image/webp" hidden>
        <div><label for="ln">Name</label><input id="ln" maxlength="32" autocomplete="off" placeholder="My Coin" value="${esc(draft.name)}">
        <label for="ls">Ticker</label><input id="ls" maxlength="10" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="COIN" value="${esc(draft.symbol)}"></div></div>
      <label for="ld">Description <small>optional</small></label><textarea id="ld" maxlength="500" rows="2">${esc(draft.description)}</textarea>
      <details class="more" ${LINKS.some(([k]) => draft[k]) ? 'open' : ''}><summary>Add links <small>optional</small></summary>
        ${LINKS.map(([k, l, p]) => `<label for="l-${k}">${l}</label><input id="l-${k}" type="url" autocomplete="off" spellcheck="false" placeholder="${p}" value="${esc(draft[k])}">`).join('')}</details>
      <div class="err" id="err"></div><div class="btns"><button class="go" id="rv">Review</button></div>
      <div class="note">No dev buy at launch. You keep 80% of the creator fees.</div>`)
    bindTabs()
    $('#ln').oninput = e => draft.name = e.target.value
    $('#ls').oninput = e => { e.target.value = e.target.value.toUpperCase().replace(/\s/g, ''); draft.symbol = e.target.value }
    $('#ld').oninput = e => draft.description = e.target.value
    for (const [k] of LINKS) $('#l-' + k).oninput = e => draft[k] = e.target.value.trim()
    $('#lf').onchange = async e => {
      const file = e.target.files[0]; if (!file) return
      try { draft.image = await squareImage(file); form() } catch (x) { $('#err').textContent = x.message }
    }
    $('#rv').onclick = () => {
      const bad = !draft.image ? 'Add a logo.' : BV.launchProblem({ name: draft.name.trim(), symbol: draft.symbol })
        || (LINKS.some(([k]) => draft[k] && !/^https:\/\/\S+$/.test(draft[k])) ? 'Links start with https://' : '')
      if (bad) return void ($('#err').textContent = bad)
      review()
    }
  }

  // ---- 2. Check it, then sign once ------------------------------------------------------------------------------
  const head = c => `<div class="coin"><img src="${esc(coinImage(c))}" alt=""><span><b>${esc(c.name)}</b><small>${esc(c.symbol)}</small></span></div>`
  function review() {
    kit.show(`<h1>Check your coin</h1>${head({ ...draft, name: draft.name.trim() })}
      <div class="review"><div><span>Launches on</span><b>Pump.fun</b></div><div><span>Creator fees</span><b>80% your vault · 20% Brainblox</b></div>
      <div><span>Cost</span><b>about 0.003 SOL from your vault</b></div><div><span>Burn</span><b>69 BBLX</b></div></div>
      <div class="note">The name, ticker and logo cannot be changed after launch. Pump.fun shows the fee program as creator, not your vault address. The fee program is not audited and its deployer can upgrade it.</div>
      <div class="err" id="err"></div><div class="btns"><button class="go" id="go">Launch</button><button class="ghost" id="bk">Edit</button></div>`)
    $('#bk').onclick = () => form()
    $('#go').onclick = async () => {
      const button = $('#go'); button.disabled = true; button.textContent = 'Uploading logo…'
      let uri
      try { uri = await upload() }
      catch (e) { button.disabled = false; button.textContent = 'Launch'; $('#err').textContent = 'The logo could not be saved: ' + e.message + ' Nothing was signed.'; return }
      try { key ||= await coinKey() }
      catch (e) { button.disabled = false; button.textContent = 'Launch'; $('#err').textContent = e.message + ' Nothing was signed.'; return }
      const coin = { name: draft.name.trim(), symbol: draft.symbol, uri }, image = draft.image
      kit.run({
        what: `launch ${coin.symbol}`, spend: BV.LAUNCH_ROOM, back: () => review(),
        run: async () => {
          const r = await BV.launch({ engine: at.engine, keys: at.keys, vault: at.vault, feeProgram: net().feeProgram, guard: net().guard, solHeld: at.held.sol, coin, seed: Uint8Array.from(atob(key.seed), c => c.charCodeAt(0)) })
          key = null
          const made = { mint: r.mint, name: coin.name, symbol: coin.symbol, uri, image, tx: r.signature?.signature || r.signature, at: Date.now() }
          // With checkpoint mode on the launch waits as a pending order: list the coin now, so it is not lost.
          if (r.post) { keep(made); draft = empty(); return r }
          return { ...r, done: () => { keep(made); draft = empty(); publish(made, 5); launched(made) } }
        },
      })
    }
  }
  async function upload() {
    const { image, ...about } = draft
    const res = await fetch(net().files + '/coin', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ...about, name: about.name.trim(), image }) })
    const j = await res.json().catch(() => ({}))
    if (!res.ok || !j.uri) throw new Error(j.error || `server answered ${res.status}.`)
    return j.uri
  }

  // ---- 3. Done, and the lists -----------------------------------------------------------------------------------
  const listing = async params => {
    const res = await fetch(net().files + '/coins?' + new URLSearchParams(params))
    if (!res.ok) throw new Error(`server answered ${res.status}`)
    return res.json()
  }
  /** Put a launched coin on Explore. The server checks the chain first, so a fresh launch may need a few tries. */
  async function publish(c, tries = 1) {
    for (let i = 0; i < tries; i++) {
      if (i) await new Promise(r => setTimeout(r, 3000))
      const res = await fetch(net().files + '/launched', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ mint: c.mint, vault: at.vault.authority, uri: c.uri }) }).catch(() => null)
      if (res?.ok) return true
    }
    return false
  }
  const ago = t => { const s = Math.max(0, (Date.now() - t) / 1000); return s < 60 ? 'just now' : s < 3600 ? `${s / 60 | 0}m ago` : s < 86400 ? `${s / 3600 | 0}h ago` : `${s / 86400 | 0}d ago` }
  const foot = c => `<div class="links"><button class="linkb" data-copy="${esc(c.mint)}">${esc(short(c.mint))} · Copy</button>${links(c)}</div>`

  function explore() {
    page(`${tabs()}<input id="find" type="search" autocomplete="off" spellcheck="false" placeholder="Search name, ticker or address" aria-label="Search coins">
      <ul class="coins grid" id="list"></ul><p class="sub" id="state">Loading…</p><div class="btns"><button class="ghost" id="older" hidden>Load more</button></div>`)
    bindTabs()
    let next = 0, query = '', asked = 0, wait
    const here = turn
    const load = async fresh => {
      const mine = ++asked, current = () => mine === asked && here === turn && $('#list')
      if (!current()) return   // a search typed just before leaving the tab
      if (fresh) next = 0
      $('#older').disabled = true
      let got
      try { got = await listing({ page: next, q: query }) }
      catch { if (current()) { $('#state').hidden = false; $('#state').textContent = 'Could not load the coins.'; $('#older').hidden = false; $('#older').disabled = false; $('#older').textContent = 'Try again' } return }
      if (!current()) return
      const html = got.coins.map(c => `<li>${head(c)}<small class="when">${ago(c.at)}</small>${foot(c)}</li>`).join('')
      if (fresh) $('#list').innerHTML = html; else $('#list').insertAdjacentHTML('beforeend', html)
      next++
      $('#state').hidden = !!$('#list').children.length
      $('#state').textContent = query ? 'No coin matches that.' : 'No coins launched yet. Yours can be the first.'
      $('#older').hidden = !got.more; $('#older').disabled = false; $('#older').textContent = 'Load more'
      $('#list').querySelectorAll('[data-copy]').forEach(copy)
    }
    $('#find').oninput = e => { query = e.target.value.trim(); clearTimeout(wait); wait = setTimeout(() => load(true), 250) }
    $('#older').onclick = () => load(false)
    load(true)
  }

  const links = c => `<a href="https://pump.fun/coin/${c.mint}" target="_blank" rel="noopener">Pump.fun ↗</a>${c.tx ? `<a href="https://solscan.io/tx/${c.tx}" target="_blank" rel="noopener">Transaction ↗</a>` : ''}`
  const copy = button => button.onclick = () => navigator.clipboard?.writeText(button.dataset.copy).then(() => { button.textContent = 'Copied' })
  function launched(c) {
    kit.show(`<h1>Your coin is live</h1>${head(c)}
      <div class="addr">${c.mint}</div><div class="links">${links(c)}</div>
      <div class="btns"><button class="go" data-copy="${c.mint}" id="cp">Copy address</button><button class="ghost" id="mine">My coins</button></div>`)
    copy($('#cp'))
    $('#mine').onclick = () => { view = 'coins'; open() }
  }
  // inside the game each coin has a way to its building
  const inGame = document.documentElement.classList.contains('embed')
  const goTo = button => button.onclick = () => { button.textContent = 'Going…'; parent.postMessage({ brainblox: 'goto', mint: button.dataset.gocoin }, location.origin) }
  addEventListener('message', e => {
    if (e.origin !== location.origin || e.data?.brainblox !== 'nogoto') return
    const b = app.querySelector(`[data-gocoin="${e.data.mint}"]`); if (b) b.textContent = 'Not on the map yet'
  })
  async function myCoins() {
    const here = turn
    page(`${tabs()}<ul class="coins grid" id="list"></ul><p class="sub" id="state">Loading…</p><div class="btns"><button class="ghost" id="older" hidden>Load more</button></div><div class="note" id="about" hidden>Anyone can collect. It always pays 80% to your vault and 20% to Brainblox.</div>`)
    bindTabs()
    let listed = [], answered = true
    try { for (let n = 0, more = true; more && n < 20; n++) { const got = await listing({ page: n, vault: at.vault.authority }); listed.push(...got.coins); more = got.more } } catch { answered = false }
    if (here !== turn || !$('#list')) return
    const local = coins(), known = new Set(listed.map(c => c.mint))
    if (answered) for (const c of local.filter(c => c.uri && !known.has(c.mint)).slice(0, 5)) publish(c)
    const all = [...local.filter(c => !known.has(c.mint)), ...listed.map(c => ({ ...c, tx: local.find(l => l.mint === c.mint)?.tx }))].sort((a, b) => b.at - a.at)
    $('#state').hidden = all.length > 0; $('#state').textContent = answered ? 'No coins yet.' : 'Could not load your coins.'
    $('#about').hidden = !all.length
    let shown = 0
    const more = () => {
      const batch = all.slice(shown, shown + 10), from = shown
      shown += batch.length
      $('#list').insertAdjacentHTML('beforeend', batch.map((c, i) => `<li>${head(c)}${inGame ? `<button class="go" data-gocoin="${esc(c.mint)}">Go to my building</button>` : ''}
        <div class="fees"><span>Your fees waiting</span><b id="due${from + i}">…</b><button class="ghost" data-collect="${from + i}" disabled>Collect</button></div>${foot(c)}</li>`).join(''))
      $('#older').hidden = shown >= all.length
      $('#list').querySelectorAll('[data-copy]').forEach(copy)
      $('#list').querySelectorAll('[data-gocoin]').forEach(goTo)
      batch.forEach((c, i) => fees(c, from + i))
    }
    $('#older').onclick = more
    more()
  }
  async function fees(c, i) {
    const of = { feeProgram: net().feeProgram, vault: at.vault.authority, mint: c.mint }
    let due
    try { due = await BV.waitingFees({ chain: kit.chain(), ...of }) } catch { const el = $('#due' + i); if (el) el.textContent = 'could not read'; return }
    const el = $('#due' + i), button = $(`[data-collect="${i}"]`); if (!el) return
    el.textContent = `${sol(due.yours)} SOL`
    button.disabled = due.yours === 0n
    button.onclick = async () => {
      button.disabled = true; button.textContent = 'Collecting…'
      try { await BV.collect({ engine: at.engine, keys: at.keys, chain: kit.chain(), platform: net().platform, ...of }); button.textContent = 'Collected'; el.textContent = '0 SOL' }
      catch (e) { button.disabled = false; button.textContent = 'Collect'; el.textContent = e.need ? `Setup address needs ${sol(e.need)} SOL` : 'Did not go through' }
    }
  }

  return { open }
}
