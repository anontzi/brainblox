// Tasks and XP. Every finished task becomes a record signed with the player's ML-DSA key and kept in this
// browser, so XP keeps counting offline. Sync sends a summary to Solana Edgenet when the internet is back.
import { signText, sendMemo, explorer, hex, balance, airdrop, rpc } from './edgenet.js'
import { sha256 } from './vendor/pq.js'
import { recheckBind } from './rewards.js'

const enc = new TextEncoder()
// Missions follow each other in a loop; each one points at a real place or byte in the model.
// no AI mission on a phone: the AI is on its own page there
const KINDS = ['find', 'bug', 'fix', 'hunt', 'train', 'fly'].filter(k => k !== 'train' || !matchMedia('(pointer: coarse)').matches)
export function startXP(key, world) {
  const LOG = `brainblox-xp-${key.address}`, SYNCED = LOG + '-synced'
  let log = []; try { log = JSON.parse(localStorage.getItem(LOG) || '[]') } catch {}
  let synced = 0; try { synced = Number(localStorage.getItem(SYNCED) || 0) } catch {}
  const total = () => log.reduce((a, r) => a + r.xp, 0)
  const head = () => log.length ? log[log.length - 1].hash : '0'.repeat(64)
  let lastTx = ''; try { lastTx = localStorage.getItem(LOG + '-tx') || '' } catch {}
  const save = () => { try { localStorage.setItem(LOG, JSON.stringify(log)); localStorage.setItem(SYNCED, String(synced)); localStorage.setItem(LOG + '-tx', lastTx) } catch {} }
  // Solana resets Edgenet now and then, which wipes every sync. When online, check that this player's last sync is
  // still on chain; if it is gone, every record counts as not synced again, so Sync puts the XP back on the leaderboard.
  let checked = false
  async function recheck() {
    if (checked || !synced || !navigator.onLine) return
    try {
      let there
      if (lastTx) there = !!(await rpc('getSignatureStatuses', [[lastTx], { searchTransactionHistory: true }])).value[0]
      else there = (await rpc('getSignaturesForAddress', [key.address, { limit: 100 }])).some(s => /brainblox xp \| total/.test(s.memo || ''))
      checked = true
      if (!there) { synced = 0; lastTx = ''; save(); note = 'Edgenet was reset, so your synced XP is gone from the chain. It is still signed here: press Sync to put it back.'; draw() }
    } catch {}
  }
  let step = 0; try { step = Number(localStorage.getItem(LOG + '-step') || 0) } catch {}
  let mission = null, count = 0
  const rand = n => Math.floor(Math.random() * n)
  async function nextMission() {
    // Online City has no byte world and no bunker work: its missions are the ones that fit a city
    let city = false; try { city = localStorage.getItem('brainblox-hunt-mode') === 'city' } catch {}
    const kinds = city ? ['bug', 'fly'] : KINDS, kind = kinds[step % kinds.length]; count = 0
    if (kind === 'find') {
      const area = rand(world.chunks), sha = await world.savedHash(area)
      mission = { kind, area, xp: 25, name: `Find chunk ${area + 1}`, detail: `sha256 starts ${sha.slice(0, 8)}…` }
    } else if (kind === 'fix') mission = { kind, goal: 5, xp: 40, name: 'Fix the brain', detail: matchMedia('(pointer: coarse)').matches ? 'Tap REPAIR here and fix 5 red blocks' : 'Press REPAIR (R) here and fix 5 red blocks' }
    else if (kind === 'hunt') {
      const here = Math.max(0, world.areaHere()), v = world.data[here * world.CHUNK + rand(world.CHUNK)] || 0x42
      mission = { kind, value: v, xp: 15, name: `Byte hunt: 0x${v.toString(16).padStart(2, '0')}`, detail: 'Point at a block with this value' }
    } else if (kind === 'bug') mission = { kind, goal: 8, xp: 20, name: 'Bug hunt', detail: 'Shoot 8 pink glitches (F, click, or SHOOT)' }
    else if (kind === 'train') mission = { kind, xp: 15, name: 'Train the AI', detail: (matchMedia('(pointer: coarse)').matches ? 'Tap CHAT to ask the guide' : 'Ask the guide (T)') + ', then rate the answer 👍/👎 or write a better one' }
    else mission = { kind, goal: 500, xp: 20, name: 'Fly 500 blocks', detail: matchMedia('(pointer: coarse)').matches ? 'Tap FLY and go' : 'Press Space twice (or FLY) and go' }
    draw()
  }
  function where() {
    if (mission?.kind !== 'find') return ''
    const [ox, oz] = world.origin(mission.area), p = world.pos(), dx = ox + world.W / 2 - p.x, dz = oz + world.H / 2 - p.z
    const dist = Math.round(Math.hypot(dx, dz)), ang = Math.atan2(dx, -dz) - world.yaw()
    const arrows = ['↑', '↗', '→', '↘', '↓', '↙', '←', '↖'], i = ((Math.round(-ang / (Math.PI / 4)) % 8) + 8) % 8
    return `<br><b>${arrows[i]}</b> ${dist.toLocaleString('en-US')} blocks away`
  }
  const st = document.createElement('style')
  st.textContent = `#xp{position:fixed;left:16px;top:96px;width:300px;font-size:18px;line-height:1.25}
  #xp b.t{font:400 24px 'Jersey 10',sans-serif}#xp .task{display:flex;justify-content:space-between;gap:8px}#xp .task.done{color:#14803c}
  #xp .bar{height:6px;background:#ECE9FF;margin:2px 0 6px}#xp .bar i{display:block;height:100%;background:#3B2FC9}
  #xp button{font:600 14px Inter,sans-serif;padding:7px 14px;border-radius:999px;border:2px solid #1E1650;background:#3B2FC9;color:#fff;cursor:pointer;margin-top:6px}
  #xp button:disabled{opacity:.5}#xp button.alt{background:#fff;color:#1E1650}#xp small{display:block;color:#6b5fa0;font-size:15px;margin-top:4px}#xp a{color:#3B2FC9}`
  document.head.append(st)
  const box = document.createElement('div'); box.id = 'xp'; box.className = 'box'; document.body.append(box)
  let note = 'XP is self-reported and signed with your ML-DSA key. Rewards may come later; nothing is promised.'
  // built once; later draws only change text and widths, so the buttons stay clickable
  box.innerHTML = `<b class="t" id="xpT"></b> <span class="d">(J hides)</span><div class="task"><span id="xpM"></span><span id="xpX"></span></div>
    <small id="xpD"></small><div class="bar"><i id="xpB"></i></div><small id="xpL"></small><button id="xpSync"></button> <button id="xpTeach" class="alt">Teach Q404${matchMedia('(pointer: coarse)').matches ? '' : ' (Y)'}</button><small id="xpNote"></small>`
  box.querySelector('#xpSync').onclick = sync
  box.querySelector('#xpTeach').onclick = () => dispatchEvent(new Event('brainblox-teach'))
  function draw() {
    const unsynced = log.length - synced, q = s => box.querySelector(s)
    q('#xpT').textContent = `Mission ${step + 1} · ${total()} XP`
    if (mission) {
      q('#xpM').textContent = mission.name; q('#xpX').textContent = '+' + mission.xp
      q('#xpD').innerHTML = mission.detail + where()
      q('#xpB').style.width = (mission.goal ? Math.min(1, count / mission.goal) : 0) * 100 + '%'
    }
    q('#xpL').textContent = `${log.length} signed record${log.length === 1 ? '' : 's'} · ${unsynced} not synced`
    const btn = q('#xpSync'); btn.textContent = `Sync ${unsynced} record${unsynced === 1 ? '' : 's'} to Edgenet`
    if (!btn.dataset.busy) btn.disabled = !unsynced
    const off = unsynced && !navigator.onLine && !btn.dataset.busy
    q('#xpNote').innerHTML = (note && off ? note + '<br>' : off ? '' : note) + (off ? '<b>' + 'Turn your internet on to sync. Your XP stays signed and saved here until then.' + '</b>' : '')
  }
  // Every XP gain is a record signed with the player's ML-DSA key and chained to the one before.
  function record(task, name, xp) {
    const rec = { task, name, xp, t: Date.now(), prev: head() }
    const body = JSON.stringify(rec)
    rec.hash = hex(sha256(enc.encode(body)))
    rec.sig = hex(signText(key, body)).slice(0, 64)    // the full 2,420-byte signature is checked here; a prefix is kept
    log.push(rec); save()
  }
  function complete() {
    const m = mission
    record(m.kind, m.name, m.xp); step++; try { localStorage.setItem(LOG + '-step', String(step)) } catch {}
    note = `+${m.xp} XP for "${m.name}", signed with ML-DSA-44.`
    mission = null; nextMission()
  }
  async function sync() {
    if (!navigator.onLine) { draw(); box.querySelector('#xpNote b')?.animate([{ opacity: .2 }, { opacity: 1 }], { duration: 300, iterations: 3 }); return }
    const btn = box.querySelector('#xpSync'); btn.disabled = true; btn.dataset.busy = 1; note = 'Signing and sending with ML-DSA-44…'; draw()
    try {
      // no gas yet (the player was offline at sign-in): ask the faucet first, since sync is the only time we are online
      if (await balance(key).catch(() => 0) < 1e7) {
        note = 'Claiming free test SOL for gas…'; draw()
        await airdrop(key)
        for (let n = 0; n < 20 && await balance(key).catch(() => 0) < 1e7; n++) await new Promise(r => setTimeout(r, 1000))
        note = 'Signing and sending with ML-DSA-44…'; draw()
      }
      const memo = `brainblox xp | total ${total()} | records ${log.length} | log ${head().slice(0, 16)} | ML-DSA-44`
      const id = await sendMemo(key, memo); synced = log.length; lastTx = id; checked = true; save()
      note = `Synced. <a href="${explorer('tx', id)}" target="_blank" rel="noopener">View on explorer ↗</a>`
    } catch (e) { note = `Sync failed (${e.message}). Your XP is still saved here; try again in a moment.` }
    delete btn.dataset.busy; draw()
  }
  addEventListener('online', () => { draw(); recheck(); recheckBind(key) }); addEventListener('offline', draw)
  recheck(); recheckBind(key)
  addEventListener('keydown', e => { if (e.code === 'KeyJ' && !['INPUT', 'TEXTAREA'].includes(document.activeElement.tagName)) box.style.display = box.style.display === 'none' ? '' : 'none' })
  let tick = 0
  nextMission(); setInterval(() => { if (mission?.kind === 'find') { if (world.areaHere() === mission.area) complete(); else draw() } }, 500)
  return {
    get mission() { return mission },
    moved(dist, flying) { if (mission?.kind === 'fly' && flying) { count += dist; if (count >= mission.goal) complete() } if (++tick % 30 === 0) draw() },
    repaired() { if (mission?.kind === 'fix') { count++; if (count >= mission.goal) complete(); else draw() } },
    // every glitch shot down is worth 1 XP, on top of the Bug hunt mission
    cleared() { record('glitch', 'Glitch cleared', 1); note = '+1 XP for a glitch, signed with ML-DSA-44.'; if (mission?.kind === 'bug') { count++; if (count >= mission.goal) complete(); else draw() } else draw() },
    chatted() {},
    // an example for Teach Q404 (teach.js): signed and chained like every other record
    taught() { record('teach', 'Taught Q404', 5); note = '+5 XP for teaching Q404, signed with ML-DSA-44.'; draw() },
    trained() { if (mission?.kind === 'train') complete(); else draw() },
    training() { return mission?.kind === 'train' },   // rating buttons show only during the Train the AI mission
    looked(k) { if (mission?.kind === 'hunt' && world.data[k] === mission.value) complete() },
    _finish() { if (mission) complete() },   // used by the automated tests only
  }
}
