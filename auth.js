// Required before playing: every player has an ML-DSA-44 key (post-quantum) and signs in with it.
// The key lives in this browser only; a backup file moves it to another device or to the terminal.
import { keyFromSeed, keyFromHex, seedHex, signText, verifyText, balance, airdrop, explorer, hex } from './edgenet.js'

const STORE = 'brainblox-mldsa-seed'
const css = `
#au{position:fixed;inset:0;z-index:90;display:flex;align-items:center;justify-content:center;padding:18px;background:rgba(30,22,80,.35)}
#au .card{width:min(620px,100%);background:#fff;border:2px solid #1E1650;border-radius:18px;box-shadow:6px 6px 0 #1E1650;padding:24px 26px;font:15px Inter,sans-serif;color:#1E1650}
#au h2{font:400 40px/1 'Jersey 10',sans-serif;margin:0 0 4px}
#au .hand{font:700 24px Caveat,cursive;color:#3B2FC9;transform:rotate(-2deg);display:inline-block}
#au p{margin:6px 0 12px;color:#3f3a5e;line-height:1.45}
#au .row{display:flex;gap:10px;flex-wrap:wrap;margin:12px 0}
#au button,#au label.b{font:600 15px Inter,sans-serif;padding:11px 20px;border-radius:999px;border:2px solid #1E1650;background:#fff;color:#1E1650;box-shadow:3px 3px 0 #1E1650;cursor:pointer}
#au button.go{background:#3B2FC9;color:#fff}
#au button:disabled{opacity:.5;cursor:default}
#au .kv{display:grid;grid-template-columns:150px 1fr;gap:6px 12px;background:#F4F1FF;border:2px solid #d9ceff;border-radius:12px;padding:12px 14px;font-size:14px}
#au .kv b{font-weight:600}#au code{font:13px 'JetBrains Mono',monospace;word-break:break-all}
#au a{color:#3B2FC9}
#au .ok{color:#14803c;font-weight:600}#au .bad{color:#c0262d;font-weight:600}
#au .note{font-size:13px;color:#565A66}`

export function ensureKey() {
  return new Promise(resolve => {
    const st = document.createElement('style'); st.textContent = css; document.head.append(st)
    const root = document.createElement('div'); root.id = 'au'; document.body.append(root)
    let key = null
    try { const s = localStorage.getItem(STORE); if (s) key = keyFromHex(s) } catch {}
    const save = () => { try { localStorage.setItem(STORE, seedHex(key)) } catch {} }
    const finish = () => { root.remove(); st.remove(); resolve(key) }

    function welcome() {
      root.innerHTML = `<div class="card"><span class="hand">post-quantum login</span><h2>Your ML-DSA key</h2>
        <p>Brainblox players sign in with an ML-DSA-44 key, the post-quantum signature Solana Edgenet uses. It is made here, in your browser, and never leaves it unless you save a backup.</p>
        <div class="row"><button class="go" id="mk">Create my key</button><label class="b">Import backup<input type="file" accept=".json" hidden id="imp"></label></div>
        <p class="note">No email, no password, no server of ours.</p></div>`
      root.querySelector('#mk').onclick = () => { key = keyFromSeed(crypto.getRandomValues(new Uint8Array(32))); save(); signIn() }
      root.querySelector('#imp').onchange = async e => {
        try { const j = JSON.parse(await e.target.files[0].text()); key = keyFromHex(j.mldsa44_seed); save(); signIn() }
        catch { root.querySelector('.note').innerHTML = '<span class="bad">That file is not a Brainblox key backup.</span>' }
      }
    }
    function signIn() {
      const text = `Sign in to Brainblox as ${key.address} at ${new Date().toISOString()}`
      const t0 = performance.now(), sig = signText(key, text), ok = verifyText(key, text, sig), ms = (performance.now() - t0).toFixed(0)
      root.innerHTML = `<div class="card"><span class="hand">signed with ML-DSA-44</span><h2>Welcome, player</h2>
        <div class="kv"><b>Address</b><code><a href="${explorer('address', key.address)}" target="_blank" rel="noopener">${key.address}</a></code>
          <b>Public key</b><span>${key.keys.publicKey.length.toLocaleString('en-US')} bytes</span>
          <b>Login signature</b><span>${sig.length.toLocaleString('en-US')} bytes · <span class="${ok ? 'ok' : 'bad'}">${ok ? 'verified ✓' : 'failed'}</span> · ${ms} ms</span>
          <b>Signature start</b><code>${hex(sig.slice(0, 24))}…</code>
          <b>Gas (test SOL)</b><span id="bal">checking…</span></div>
        <div class="row"><button id="claim">Claim test SOL</button><button id="bk">Save key backup</button><button class="go" id="play">Continue</button></div>
        <p class="note" id="msg">Test SOL pays the gas when you sync XP to Edgenet. It has no value. Offline? You can claim later.</p></div>`
      const $ = s => root.querySelector(s), msg = t => $('#msg').innerHTML = t
      const refresh = async () => { try { $('#bal').textContent = (await balance(key) / 1e9).toFixed(3) + ' SOL' } catch { $('#bal').textContent = navigator.onLine ? 'Edgenet not reachable' : 'offline' } }
      refresh()
      $('#claim').onclick = async () => {
        $('#claim').disabled = true; msg('Asking the Edgenet faucet…')
        try { const id = await airdrop(key); msg(`Claimed 1 test SOL. <a href="${explorer('tx', id)}" target="_blank" rel="noopener">View ↗</a>`); setTimeout(refresh, 2500) }
        catch (e) { msg(`<span class="bad">The faucet did not answer (${e.message}).</span> You can still play and claim later.`) }
        $('#claim').disabled = false
      }
      $('#bk').onclick = () => {
        const blob = new Blob([JSON.stringify({ app: 'brainblox', scheme: 'ML-DSA-44', address: key.address, mldsa44_seed: seedHex(key) }, null, 2)], { type: 'application/json' })
        const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `brainblox-key-${key.address.slice(0, 6)}.json`; a.click()
        msg('Backup saved. Keep it private: anyone with this file can sign as you.')
      }
      $('#play').onclick = finish
    }
    key ? signIn() : welcome()
  })
}
