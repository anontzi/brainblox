// Required before playing: every player has an ML-DSA-44 key (post-quantum) and signs in with it.
// The key lives in this browser only. The player writes down 24 words on paper; nothing is saved to a file or a server.
import { keyFromSeed, keyFromHex, seedHex, signText, verifyText, balance, airdrop, explorer, hex } from './edgenet.js'
import { seedToWords, wordsToSeed, WORDS } from './phrase.js'

const STORE = 'brainblox-mldsa-seed'
const css = `
#au{position:fixed;inset:0;z-index:90;display:flex;align-items:flex-start;justify-content:center;padding:18px;background:rgba(30,22,80,.35);overflow-y:auto}
#au .card{margin:auto;width:min(620px,100%);background:#fff;border:2px solid #1E1650;border-radius:18px;box-shadow:6px 6px 0 #1E1650;padding:24px 26px;font:15px Inter,sans-serif;color:#1E1650}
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
#au .note{font-size:13px;color:#565A66}
#au .words{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin:12px 0;user-select:none}
#au .words span{background:#F4F1FF;border:2px solid #d9ceff;border-radius:10px;padding:6px 8px;font:14px 'JetBrains Mono',monospace;white-space:nowrap}
#au .words i{font-style:normal;color:#9b8cff;margin-right:6px;font-size:12px}
#au .warn{background:#FFE98A;border:2px solid #1E1650;border-radius:12px;padding:10px 14px;font-size:14px;margin:10px 0}
#au .quiz{display:flex;flex-direction:column;gap:14px;margin:12px 0}
#au .quiz b{display:block;margin-bottom:6px}
#au .opts{display:grid;grid-template-columns:repeat(4,1fr);gap:8px}
#au .opts button{padding:9px 6px;font:14px 'JetBrains Mono',monospace;box-shadow:2px 2px 0 #1E1650}
#au .opts button.on{background:#3B2FC9;color:#fff}
#au textarea{width:100%;min-height:96px;border:2px solid #1E1650;border-radius:12px;padding:10px 12px;font:14px 'JetBrains Mono',monospace;resize:vertical}
#au label.chk{display:flex;gap:8px;align-items:center;font-size:14px;margin:6px 0}
@media(max-height:500px){#au .words{grid-template-columns:repeat(6,1fr);gap:6px}#au .words span{padding:4px 6px;font-size:13px}#au h2{font-size:32px}}
@media(max-width:560px){#au .words{grid-template-columns:repeat(3,1fr)}#au .opts{grid-template-columns:repeat(2,1fr)}#au .card{padding:18px}}`

export function ensureKey() {
  return new Promise(resolve => {
    const st = document.createElement('style'); st.textContent = css; document.head.append(st)
    const root = document.createElement('div'); root.id = 'au'; document.body.append(root)
    let key = null
    try { const s = localStorage.getItem(STORE); if (s) key = keyFromHex(s) } catch {}
    const save = () => { try { localStorage.setItem(STORE, seedHex(key)) } catch {} }
    const finish = () => { root.remove(); st.remove(); resolve(key) }

    const NOT_WALLET = 'These 24 words are your Brainblox post-quantum key. They are not a Solana wallet phrase: do not put them into Phantom or any other wallet.'
    function welcome() {
      root.innerHTML = `<div class="card"><span class="hand">post-quantum login</span><h2>Your ML-DSA key</h2>
        <p>Brainblox players sign in with an ML-DSA-44 key, a post-quantum signature. It is made here, in your browser, and never leaves it. You get 24 words to write down so you can bring it back on any device.</p>
        <div class="row"><button class="go" id="mk">Create my key</button><button id="imw">I have 24 words</button></div>
        <p class="note">No email, no password, no server of ours.</p></div>`
      root.querySelector('#mk').onclick = () => showWords(crypto.getRandomValues(new Uint8Array(32)))
      root.querySelector('#imw').onclick = importWords
    }
    // step 1 of a new key: write the words down
    function showWords(seed, again = false) {
      const words = seedToWords(seed)
      root.innerHTML = `<div class="card"><span class="hand">step 1 of 2</span><h2>Write down your 24 words</h2>
        <p>Write them on paper, in this order. Anyone who has them can sign as you, and without them a lost browser means a lost key.</p>
        <div class="words">${words.map((w, i) => `<span><i>${i + 1}</i>${w}</span>`).join('')}</div>
        <div class="warn">${NOT_WALLET}</div>
        <label class="chk"><input type="checkbox" id="wrote"> I wrote all 24 words down</label>
        <div class="row"><button class="go" id="next" disabled>Next: check my words</button>${again ? '' : '<button id="back">Back</button>'}</div></div>`
      const $ = q => root.querySelector(q)
      $('#wrote').onchange = e => $('#next').disabled = !e.target.checked
      $('#next').onclick = () => checkWords(seed, words)
      if ($('#back')) $('#back').onclick = welcome
    }
    // step 2: pick the right word at three random places, four choices each
    function checkWords(seed, words) {
      const places = [], pick = n => crypto.getRandomValues(new Uint32Array(1))[0] % n
      while (places.length < 3) { const p = pick(24); if (!places.includes(p)) places.push(p) }
      places.sort((a, b) => a - b)
      const choices = places.map(p => {
        const set = new Set([words[p]])
        while (set.size < 4) set.add(pick(2) ? words[pick(24)] : WORDS[pick(2048)])
        return [...set].sort(() => pick(3) - 1)
      })
      const chosen = [null, null, null]
      root.innerHTML = `<div class="card"><span class="hand">step 2 of 2</span><h2>Check your words</h2>
        <p>Pick the right word for each number, from what you wrote down.</p>
        <div class="quiz">${places.map((p, k) => `<div><b>Word #${p + 1}</b><div class="opts" data-k="${k}">${choices[k].map(w => `<button data-w="${w}">${w}</button>`).join('')}</div></div>`).join('')}</div>
        <p class="note" id="qmsg"></p>
        <div class="row"><button class="go" id="done" disabled>Confirm</button><button id="show">Show my words again</button></div></div>`
      const $ = q => root.querySelector(q)
      root.querySelectorAll('.opts').forEach(box => box.onclick = e => {
        const b = e.target.closest('button'); if (!b) return
        box.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b))
        chosen[+box.dataset.k] = b.dataset.w; $('#done').disabled = chosen.includes(null); $('#qmsg').textContent = ''
      })
      $('#show').onclick = () => showWords(seed, true)
      $('#done').onclick = () => {
        if (places.every((p, k) => chosen[k] === words[p])) { key = keyFromSeed(seed); save(); signIn() }
        else $('#qmsg').innerHTML = '<span class="bad">Not quite. Check your paper, or show the words again.</span>'
      }
    }
    function importWords() {
      root.innerHTML = `<div class="card"><span class="hand">bring your key back</span><h2>Enter your 24 words</h2>
        <p>Type them in order, separated by spaces.</p>
        <textarea id="ws" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="word1 word2 word3 …"></textarea>
        <p class="note" id="imsg">${NOT_WALLET}</p>
        <div class="row"><button class="go" id="go">Sign in</button><button id="back">Back</button></div></div>`
      const $ = q => root.querySelector(q)
      $('#back').onclick = welcome
      $('#go').onclick = () => {
        try { key = keyFromSeed(wordsToSeed($('#ws').value)); save(); signIn() }
        catch (e) { $('#imsg').innerHTML = `<span class="bad">${e.message}</span>` }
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
        <div class="row"><button id="claim">Claim test SOL</button><button id="sw">Show my 24 words</button><button class="go" id="play">Continue</button></div>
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
      $('#sw').onclick = () => {
        const words = seedToWords(key.seed)
        msg(`<span class="words">${words.map((w, i) => `<span><i>${i + 1}</i>${w}</span>`).join('')}</span>${NOT_WALLET}`)
      }
      $('#play').onclick = finish
    }
    key ? signIn() : welcome()
  })
}
