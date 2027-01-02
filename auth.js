// Required before playing: every player has an ML-DSA-44 key (post-quantum) and signs in with it.
// The key lives in this browser only. The player writes down 24 words on paper; nothing is saved to a file or a server.
// In the browser the key is locked with a password the player types (15 characters or more): the seed is encrypted with
// AES-GCM under a key derived from it (PBKDF2-SHA256, 600,000 rounds, random salt). Where the device and browser
// support it, a passkey (fingerprint or face, WebAuthn PRF) opens a second encrypted copy. The 24 words are for a new
// device or a forgotten password. A key still locked with an old 6-digit PIN is moved to a password at the next sign-in.
import { keyFromSeed, keyFromHex, seedHex, signText, verifyText, balance, airdrop, explorer, hex } from './edgenet.js'
import { seedToWords, wordsToSeed } from './phrase.js'

const STORE = 'brainblox-mldsa-seed'          // older, unlocked copy: moved under a PIN on the next sign-in
const LOCKED = 'brainblox-mldsa-locked'
const TRIES = 'brainblox-pin-tries'
const PASSKEY = 'brainblox-mldsa-passkey'   // optional second copy of the seed, opened by the device's passkey
const ADDRESS = 'brainblox-mldsa-address'   // the key's public address, kept in the clear so a key can be recognised without the PIN
const PIN_LEN = 6   // only for opening a key locked before passwords
const MIN_LEN = 15
const te = new TextEncoder()
const b64 = u => btoa(String.fromCharCode(...u)), unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0))
const norm = text => text.normalize('NFKC')
async function textKey(text, salt, iterations) {
  const base = await crypto.subtle.importKey('raw', te.encode(text), 'PBKDF2', false, ['deriveKey'])
  return crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt'])
}
async function seal(aes, seed) {
  const iv = crypto.getRandomValues(new Uint8Array(12))
  return { iv: b64(iv), ct: b64(new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, aes, seed))) }
}
const open = async (aes, o) => new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(o.iv) }, aes, unb64(o.ct)))
// v1 = the old 6-digit PIN (310,000 rounds), v2 = a password (600,000 rounds).
async function lockSeed(seed, password) {
  const salt = crypto.getRandomValues(new Uint8Array(16))
  return JSON.stringify({ v: 2, salt: b64(salt), ...await seal(await textKey(norm(password), salt, 600000), seed) })
}
async function unlockSeed(stored, secret) {
  const o = JSON.parse(stored)
  return open(await textKey(o.v === 2 ? norm(secret) : secret, unb64(o.salt), o.v === 2 ? 600000 : 310000), o)
}
const version = stored => { try { return JSON.parse(stored).v } catch { return 0 } }

// Why a new password is refused, or '' when it is fine. Length is what counts; no rules about capitals or symbols.
export function passwordProblem(password) {
  const p = norm(password), n = [...p].length, low = p.toLowerCase().replace(/\s/g, '')
  if (n < MIN_LEN) return `${n} of ${MIN_LEN} characters`
  if (new Set(low).size < 5 || /^(.{1,8}?)\1+.{0,3}$/.test(low)) return 'Too repetitive. Try a short sentence only you know.'
  if (/(password|qwerty|letmein|iloveyou|brainblox){2}|0123456789|1234567890|abcdefghij|qwertyuiop|correcthorsebattery/.test(low)) return 'Too easy to guess. Try a short sentence only you know.'
  return ''
}

// ---- Passkey: the device keeps a secret behind fingerprint or face; WebAuthn PRF hands it to this page only then -----
async function passkeyPossible() {
  try { return !!window.PublicKeyCredential && await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable() } catch { return false }
}
async function prfKey(bytes) {
  const base = await crypto.subtle.importKey('raw', bytes, 'HKDF', false, ['deriveKey'])
  return crypto.subtle.deriveKey({ name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(32), info: te.encode('brainblox-passkey-v1') }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt'])
}
async function askPasskey(id, salt) {
  const cred = await navigator.credentials.get({ publicKey: {
    challenge: crypto.getRandomValues(new Uint8Array(32)), allowCredentials: [{ type: 'public-key', id }],
    userVerification: 'required', extensions: { prf: { eval: { first: salt } } } } })
  const out = cred.getClientExtensionResults().prf?.results?.first
  if (!out) throw new Error('unsupported')
  return out
}
async function addPasskey(seed, address) {
  const salt = crypto.getRandomValues(new Uint8Array(32))
  const cred = await navigator.credentials.create({ publicKey: {
    challenge: crypto.getRandomValues(new Uint8Array(32)), rp: { name: 'Brainblox' },
    user: { id: crypto.getRandomValues(new Uint8Array(16)), name: `${address.slice(0, 4)}…${address.slice(-4)}`, displayName: 'Brainblox key' },
    pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
    authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required', residentKey: 'preferred' },
    extensions: { prf: { eval: { first: salt } } } } })
  const prf = cred.getClientExtensionResults().prf
  if (!prf || (!prf.enabled && !prf.results)) throw new Error('unsupported')
  const id = new Uint8Array(cred.rawId)
  const out = prf.results?.first || await askPasskey(id, salt)
  localStorage.setItem(PASSKEY, JSON.stringify({ id: b64(id), salt: b64(salt), ...await seal(await prfKey(out), seed) }))
}
async function passkeySeed() {
  const o = JSON.parse(localStorage.getItem(PASSKEY))
  return open(await prfKey(await askPasskey(unb64(o.id), unb64(o.salt))), o)
}
const hasPasskey = () => { try { return !!window.PublicKeyCredential && !!localStorage.getItem(PASSKEY) } catch { return false } }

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
#au .newkey{margin-top:18px;font-size:12px}#au .newkey a{color:#8a879c}
#au .words{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin:12px 0;user-select:none}
#au .words span{background:#F4F1FF;border:2px solid #d9ceff;border-radius:10px;padding:6px 8px;font:14px 'JetBrains Mono',monospace;white-space:nowrap}
#au .words i{font-style:normal;color:#9b8cff;margin-right:6px;font-size:12px}
#au .same{background:#EEF0FF;border:2px dashed #3B2FC9;border-radius:12px;padding:10px 14px;font-size:14px;margin:10px 0}
#au .same b{font-weight:600}
#au .warn{background:#FFE98A;border:2px solid #1E1650;border-radius:12px;padding:10px 14px;font-size:14px;margin:10px 0}
#au .dots{display:flex;gap:12px;justify-content:center;margin:14px 0 10px}
#au .dots i{width:18px;height:18px;border-radius:50%;border:2px solid #1E1650;background:#fff}
#au .dots i.on{background:#3B2FC9}
#au .pad{display:grid;grid-template-columns:repeat(3,76px);gap:10px;justify-content:center;margin:8px 0 6px}
#au .pad button{-webkit-tap-highlight-color:transparent;padding:0;height:60px;font:400 30px 'Jersey 10',sans-serif;border-radius:16px}
#au .pad button.k0{grid-column:2}
#au .pad button.del{font:600 15px Inter,sans-serif}
  /* a phone held sideways: the whole keypad fits without scrolling */
  @media (max-height:500px){#au{padding:8px}#au .card{padding:10px 16px}#au h2{font-size:28px}#au .hand{display:none}#au p{margin:2px 0 6px}#au .dots{margin:6px 0}#au .pad{grid-template-columns:repeat(6,62px);gap:8px;margin:4px 0}#au .pad button{height:48px;font-size:26px}#au .pad button.k0{grid-column:auto}}
#au .pinmsg{text-align:center;min-height:1.4em}
#au .pw{position:relative;margin:10px 0 4px}
#au .pw input{width:100%;box-sizing:border-box;border:2px solid #1E1650;border-radius:12px;padding:13px 70px 13px 12px;font:16px 'JetBrains Mono',monospace;color:#1E1650;background:#fff}
#au .pw button{position:absolute;right:6px;top:50%;transform:translateY(-50%);padding:6px 10px;font-size:13px;box-shadow:none;border-width:1px}
#au .aumsg{min-height:1.4em;text-align:left;margin:4px 0;font-size:13px;color:#565A66}
#au input.u{display:none}
#au .center{text-align:center}
#au textarea{width:100%;min-height:96px;border:2px solid #1E1650;border-radius:12px;padding:10px 12px;font:14px 'JetBrains Mono',monospace;resize:vertical}
#au label.chk{display:flex;gap:10px;align-items:center;justify-content:flex-start;font-size:15px;margin:10px 0;cursor:pointer}
#au label.chk input{width:20px;height:20px;flex:none;margin:0;accent-color:#3B2FC9}
@media(max-height:500px){#au .words{grid-template-columns:repeat(6,1fr);gap:6px}#au .words span{padding:4px 6px;font-size:13px}#au h2{font-size:32px}}
@media(max-height:700px){#au{padding:8px}#au .card{padding:12px 16px}#au h2{font-size:30px}#au .hand{font-size:19px}#au p{margin:3px 0 6px;font-size:13.5px}#au .row{margin:8px 0}#au .same,#au .warn{margin:6px 0;padding:8px 10px;font-size:12.5px}#au .words{gap:4px;margin:6px 0}#au .words span{padding:2px 6px;font-size:12px}#au .pad button{height:50px}#au .dots{margin:6px 0}}
@media(max-width:560px){#au .words{grid-template-columns:repeat(3,1fr)}#au .card{padding:18px}}`

// A keypad of 1 2 3 / 4 5 6 / 7 8 9 / 0, plus the keyboard. Calls done(pin) once six digits are in.
function keypad(root, title, hand, text, done, extra = '') {
  let pin = ''
  root.innerHTML = `<div class="card"><span class="hand">${hand}</span><h2>${title}</h2><p>${text}</p>
    <div class="dots">${Array.from({ length: PIN_LEN }, () => '<i></i>').join('')}</div>
    <p class="pinmsg note" id="pm"></p>
    <div class="pad">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => `<button data-n="${n}">${n}</button>`).join('')}<button class="k0" data-n="0">0</button><button class="del" data-n="del">Delete</button></div>
    ${extra}</div>`
  const $ = q => root.querySelector(q)
  const draw = () => root.querySelectorAll('.dots i').forEach((d, i) => d.classList.toggle('on', i < pin.length))
  const press = n => {
    if (n === 'del') pin = pin.slice(0, -1)
    else if (pin.length < PIN_LEN) pin += n
    draw()
    if (pin.length === PIN_LEN) { const p = pin; pin = ''; setTimeout(() => { draw(); done(p, t => $('#pm').innerHTML = t) }, 120) }
  }
  root.querySelector('.pad').onclick = e => { const b = e.target.closest('button'); if (b) press(b.dataset.n) }
  const onKey = e => { if (!root.isConnected || !root.querySelector('.pad')) return removeEventListener('keydown', onKey); if (/^\d$/.test(e.key)) press(e.key); else if (e.key === 'Backspace') press('del') }
  addEventListener('keydown', onKey)
  return $
}
// A password box with Show / Hide. The hidden user name lets a password manager file it under this key's address.
const field = (id, auto, placeholder, user = '') => `<input class="u" autocomplete="username" value="${user}" readonly>
  <div class="pw"><input id="${id}" type="password" autocomplete="${auto}" placeholder="${placeholder}" autocapitalize="off" autocorrect="off" spellcheck="false"><button type="button" data-show="${id}">Show</button></div>`
function wireShow(root) {
  root.querySelectorAll('[data-show]').forEach(b => b.onclick = () => {
    const i = root.querySelector('#' + b.dataset.show), hide = i.type === 'password'
    i.type = hide ? 'text' : 'password'; b.textContent = hide ? 'Hide' : 'Show'
  })
}
// Checks a password (or an old PIN) against the locked seed on this device. Wrong tries share one wait.
async function trySecret(secret, msg, word = 'password') {
  const t = JSON.parse(localStorage.getItem(TRIES) || '{"n":0,"until":0}')
  if (Date.now() < t.until) { msg(`<span class="bad">Too many tries. Wait ${Math.ceil((t.until - Date.now()) / 1000)} s.</span>`); return null }
  msg('Checking…')
  try { const seed = await unlockSeed(localStorage.getItem(LOCKED), secret); localStorage.removeItem(TRIES); return seed }
  catch {
    t.n++; if (t.n >= 5) { t.until = Date.now() + 30000 * 2 ** (t.n - 5) }
    localStorage.setItem(TRIES, JSON.stringify(t))
    msg(`<span class="bad">Wrong ${word}.${t.n >= 5 ? ` Wait ${Math.round((t.until - Date.now()) / 1000)} s before the next try.` : ` ${5 - t.n} tries before a wait.`}</span>`)
    return null
  }
}

// Asked again before every DeFi signature (a swap order today; trades and transfers later). XP syncs do not ask.
// Resolves true when the password or passkey opens this device's locked key and it is the key that is signed in.
export function confirmPin(key, what = 'Sign this order') {
  let locked = null
  try { locked = localStorage.getItem(LOCKED) } catch {}
  if (!locked) return Promise.resolve(true)   // nothing stored on this device (storage blocked): nothing to check against
  return new Promise(resolve => {
    const st = document.createElement('style'); st.textContent = css; document.head.append(st)
    const root = document.createElement('div'); root.id = 'au'; root.style.zIndex = 200; document.body.append(root)
    const end = ok => { root.remove(); st.remove(); resolve(ok) }
    const check = (seed, msg) => {
      if (!seed) return
      if (hex(seed) !== hex(key.seed)) return msg('<span class="bad">This opens a different key than the one signed in. Sign in again.</span>')
      end(true)
    }
    if (version(locked) === 1) {
      const $ = keypad(root, 'Enter your PIN', what, 'Every DeFi transaction needs your PIN, even while you are signed in.',
        async (pin, msg) => check(await trySecret(pin, msg, 'PIN'), msg), '<div class="row"><button id="pc">Cancel</button></div>')
      $('#pc').onclick = () => end(false)
      return
    }
    const finger = hasPasskey()
    root.innerHTML = `<div class="card"><span class="hand">${what}</span><h2>Confirm it is you</h2>
      <p>Every DeFi transaction is confirmed, even while you are signed in.</p>
      ${finger ? '<div class="row"><button class="go" id="fp">Use fingerprint or face</button></div>' : ''}
      <form>${field('pw', 'current-password', 'Your password', key.address)}<p class="aumsg" id="pm"></p>
      <div class="row"><button class="${finger ? '' : 'go'}" id="ok">Confirm</button><button type="button" id="pc">Cancel</button></div></form></div>`
    const $ = q => root.querySelector(q), msg = t => $('#pm').innerHTML = t
    wireShow(root)
    $('#pc').onclick = () => end(false)
    $('form').onsubmit = async e => { e.preventDefault(); const v = $('#pw').value; if (v) check(await trySecret(v, msg), msg) }
    if (finger) $('#fp').onclick = async () => {
      try { check(await passkeySeed(), msg) } catch { msg('<span class="bad">That did not work. Type your password instead.</span>') }
    }
  })
}

// quick: skip the signature details after the PIN. onBack: a way back from the first screen. restore: go straight to
// the 24 words (resolves null when cancelled; the key on this device only changes once a new password is set).
// careful (the app, where a key holds money): the unlock screen also offers a new key behind two warnings, and a new
// key's 24 words are confirmed twice before it is used.
export function ensureKey({ quick = false, onBack = null, restore = false, careful = false } = {}) {
  return new Promise(resolve => {
    const st = document.createElement('style'); st.textContent = css; document.head.append(st)
    const root = document.createElement('div'); root.id = 'au'; document.body.append(root)
    let key = null, locked = null, fresh = false
    try { locked = localStorage.getItem(LOCKED); const s = localStorage.getItem(STORE); if (s) key = keyFromHex(s) } catch {}
    // After a new key, 24 words, an old PIN or an older unlocked key: set a password, then the seed is kept only under it.
    const save = (why) => setPassword(why)
    const finish = () => { root.remove(); st.remove(); try { localStorage.setItem(ADDRESS, key.address) } catch {} resolve(key) }

    const NOT_WALLET = 'These 24 words are your Brainblox post-quantum key. They are not a Solana wallet phrase: do not put them into Phantom or any other wallet.'
    // The browser and the terminal version (localhost) keep separate storage, so each one starts with no key.
    // A new key there is a different player; the same 24 words bring back the same key.
    const local = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname)
    const SAME_WORDS = local
      ? '<b>Already played in the browser?</b> Press <b>I have 24 words</b> and type the same words, so you keep the same key, XP and rewards. A new key here is a new player.'
      : '<b>Played before on another device or in the terminal version?</b> Press <b>I have 24 words</b> and type the same words, so you keep the same key, XP and rewards.'
    function welcome() {
      root.innerHTML = `<div class="card"><span class="hand fluff">post-quantum login</span><h2>Your ML-DSA key</h2>
        <p class="fluff">Brainblox players sign in with an ML-DSA-44 key, a post-quantum signature. It is made here, in your browser, and never leaves it. You get 24 words to write down so you can bring it back on any device.</p>
        <div class="row"><button class="go" id="mk">Create my key</button><button id="imw">I have 24 words</button></div>
        <div class="same fluff">${SAME_WORDS}</div>
        <p class="note fluff">No email, no password, no server of ours.</p>${onBack ? '<div class="row"><button id="out">‹ Back</button></div>' : ''}</div>`
      const out = root.querySelector('#out'); if (out) out.onclick = () => { root.remove(); st.remove(); onBack() }
      root.querySelector('#mk').onclick = () => showWords(crypto.getRandomValues(new Uint8Array(32)))
      root.querySelector('#imw').onclick = importWords
    }
    // step 1 of a new key: write the words down; step 2 is the password
    function showWords(seed) {
      const words = seedToWords(seed)
      root.innerHTML = `<div class="card"><span class="hand">step 1 of 2</span><h2>Write down your 24 words</h2>
        <p>Write them on paper, in this order. Anyone who has them can sign as you, and without them a lost browser means a lost key.</p>
        <div class="words">${words.map((w, i) => `<span><i>${i + 1}</i>${w}</span>`).join('')}</div>
        <div class="warn">${NOT_WALLET}</div>
        <label class="chk"><input type="checkbox" id="wrote"> I wrote all 24 words down</label>
        <div class="row"><button class="go" id="next" disabled>Next: set a password</button><button id="back">Back</button></div></div>`
      const $ = q => root.querySelector(q)
      $('#wrote').onchange = e => $('#next').disabled = !e.target.checked
      $('#next').onclick = () => { const use = () => { key = keyFromSeed(seed); fresh = true; save() }; careful ? checkPaper(use, () => showWords(seed)) : use() }
      $('#back').onclick = locked ? (version(locked) === 1 ? enterPin : enterPassword) : welcome
    }
    // A warning that has to be ticked before the button works.
    function agree(hand, title, body, tick, yes, no, onYes, onNo) {
      root.innerHTML = `<div class="card"><span class="hand">${hand}</span><h2>${title}</h2>${body}
        <label class="chk"><input type="checkbox" id="ag"> ${tick}</label>
        <div class="row"><button class="go" id="yes" disabled>${yes}</button><button id="no">${no}</button></div></div>`
      const $ = q => root.querySelector(q)
      $('#ag').onchange = e => $('#yes').disabled = !e.target.checked
      $('#yes').onclick = onYes; $('#no').onclick = onNo
    }
    const checkPaper = (use, again) => agree('one last check', 'Are they on paper?',
      '<div class="warn"><b>There is no other recovery.</b> Without these 24 words nobody, including us, can get your vault or anything in it back.</div><p>Read your paper once more and check all 24 words, in order.</p>',
      'I checked my paper: all 24 words are written down, and I know they cannot be recovered', 'Yes, use this key', 'Show the words again', use, again)
    // Replacing the key that is on this device. Nothing changes until the new key's password is set.
    function newKey(back) {
      agree('warning 1 of 2', 'Create a new key?',
        '<div class="warn"><b>A new key has a new, empty vault.</b> This device stops opening your old one. Whatever is in it can only be reached with the old 24 words.</div>',
        'I understand my old vault and its assets will not open with the new key', 'Continue', 'Cancel',
        () => agree('warning 2 of 2', 'Do you have your old words?',
          '<div class="warn"><b>If you did not save the old 24 words, everything in the old vault is lost for good.</b> Still have money in it? Cancel, unlock, and move it out or back up the words first.</div>',
          'I saved my old 24 words, or I accept losing what is in the old vault', 'Create a new key', 'Cancel',
          () => showWords(crypto.getRandomValues(new Uint8Array(32))), back), back)
    }
    function importWords() {
      root.innerHTML = `<div class="card"><span class="hand fluff">bring your key back</span><h2>Enter your 24 words</h2>
        <p>Type them in order, separated by spaces.</p>
        <textarea id="ws" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="word1 word2 word3 …"></textarea>
        <p class="note" id="imsg">${NOT_WALLET}</p>
        <div class="row"><button class="go" id="go">Sign in</button><button id="back">Back</button></div></div>`
      const $ = q => root.querySelector(q)
      $('#back').onclick = restore ? () => { root.remove(); st.remove(); resolve(null) } : welcome
      $('#go').onclick = () => {
        try { key = keyFromSeed(wordsToSeed($('#ws').value)); save() }
        catch (e) { $('#imsg').innerHTML = `<span class="bad">${e.message}</span>` }
      }
    }

    function setPassword(why = '') {
      try { localStorage.removeItem(TRIES) } catch {}
      root.innerHTML = `<div class="card"><span class="hand">${fresh ? 'step 2 of 2' : 'lock it on this device'}</span><h2>Set a password</h2>
        <p>${why || 'You type it to sign in here.'} At least ${MIN_LEN} characters. A short sentence only you know works well.</p>
        <form>${field('pw', 'new-password', 'New password', key.address)}${field('pw2', 'new-password', 'Type it again', key.address)}
        <p class="aumsg" id="pm">0 of ${MIN_LEN} characters</p>
        <div class="row"><button class="go" id="set" disabled>Lock my key</button></div></form>
        <p class="note">Your password never leaves this device. We cannot see it or reset it. If you forget it, use your 24 words.</p></div>`
      const $ = q => root.querySelector(q)
      wireShow(root)
      const check = () => {
        const problem = passwordProblem($('#pw').value), same = $('#pw').value === $('#pw2').value
        $('#set').disabled = !!problem || !same
        $('#pm').textContent = problem || (same ? 'Ready.' : 'Now type it again.')
      }
      $('#pw').oninput = $('#pw2').oninput = check
      $('form').onsubmit = async e => {
        e.preventDefault()
        const password = $('#pw').value
        if (passwordProblem(password) || password !== $('#pw2').value) return
        $('#set').disabled = true; $('#pm').textContent = 'Locking your key…'
        try {
          localStorage.setItem(LOCKED, await lockSeed(key.seed, password))
          localStorage.removeItem(STORE); localStorage.removeItem(TRIES); localStorage.removeItem(PASSKEY)
        } catch {}
        await passkeyPossible() ? offerPasskey() : signIn()
      }
    }
    function offerPasskey() {
      root.innerHTML = `<div class="card"><span class="hand">optional</span><h2>Use fingerprint or face?</h2>
        <p>Open your key on this device without typing. It uses the passkey built into your phone or computer. Your password keeps working.</p>
        <p class="aumsg" id="pm"></p>
        <div class="row"><button class="go" id="add">Turn it on</button><button id="skip">Not now</button></div></div>`
      const $ = q => root.querySelector(q)
      $('#skip').onclick = signIn
      $('#add').onclick = async () => {
        $('#add').disabled = true
        try { await addPasskey(key.seed, key.address); signIn() }
        catch (e) {
          $('#pm').textContent = e.message === 'unsupported' ? 'This device or browser cannot do it yet. Keep using your password.' : 'It was not turned on. Try again, or skip.'
          $('#add').disabled = e.message === 'unsupported'; $('#skip').textContent = 'Continue'
        }
      }
    }
    // An old 6-digit PIN opens the key once more, then a password replaces it.
    function enterPin() {
      const $ = keypad(root, 'Enter your PIN', 'one last time', 'PINs are replaced by passwords. Enter your PIN once, then set a password.', async (pin, msg) => {
        const seed = await trySecret(pin, msg, 'PIN')
        if (seed) { key = keyFromSeed(seed); save('This replaces your PIN.') }
      }, `<p class="note center"><a href="#" id="forgot">Forgot your PIN? Sign in with your 24 words</a>${careful ? '</p><p class="note center newkey"><a href="#" id="new">Lost your PIN and 24 words? Start a new vault</a>' : ''}</p>`)
      $('#forgot').onclick = e => { e.preventDefault(); importWords() }
      if (careful) $('#new').onclick = e => { e.preventDefault(); newKey(enterPin) }
    }
    function enterPassword() {
      const finger = hasPasskey()
      let address = ''
      try { address = localStorage.getItem(ADDRESS) || '' } catch {}
      root.innerHTML = `<div class="card"><span class="hand fluff">welcome back</span><h2>Unlock your key</h2>
        <p class="fluff">Your ML-DSA key is locked on this device.</p>
        ${finger ? '<div class="row"><button class="go" id="fp">Use fingerprint or face</button></div>' : ''}
        <form>${field('pw', 'current-password', 'Your password', address)}<p class="aumsg" id="pm"></p>
        <div class="row"><button class="${finger ? '' : 'go'}" id="ok">Unlock</button></div></form>
        <p class="note"><a href="#" id="forgot">Forgot your password? Sign in with your 24 words</a></p>
        ${careful ? '<p class="note newkey"><a href="#" id="new">Lost your password and 24 words? Start a new vault</a></p>' : ''}</div>`
      const $ = q => root.querySelector(q), msg = t => $('#pm').innerHTML = t
      wireShow(root)
      $('#forgot').onclick = e => { e.preventDefault(); importWords() }
      if (careful) $('#new').onclick = e => { e.preventDefault(); newKey(enterPassword) }
      $('form').onsubmit = async e => {
        e.preventDefault()
        if (!$('#pw').value) return
        const seed = await trySecret($('#pw').value, msg)
        if (seed) { key = keyFromSeed(seed); signIn() }
      }
      if (finger) $('#fp').onclick = async () => {
        try { key = keyFromSeed(await passkeySeed()); signIn() } catch { msg('<span class="bad">That did not work. Type your password instead.</span>') }
      }
    }
    function signIn() {
      if (quick) return finish()
      const text = `Sign in to Brainblox as ${key.address} at ${new Date().toISOString()}`
      const t0 = performance.now(), sig = signText(key, text), ok = verifyText(key, text, sig), ms = (performance.now() - t0).toFixed(0)
      root.innerHTML = `<div class="card"><span class="hand">signed with ML-DSA-44</span><h2>Welcome, player</h2>
        <div class="kv"><b>Address</b><code><a href="${explorer('address', key.address)}" target="_blank" rel="noopener">${key.address}</a></code>
          <b>Public key</b><span>${key.keys.publicKey.length.toLocaleString('en-US')} bytes</span>
          <b>Login signature</b><span>${sig.length.toLocaleString('en-US')} bytes · <span class="${ok ? 'ok' : 'bad'}">${ok ? 'verified ✓' : 'failed'}</span> · ${ms} ms</span>
          <b>Signature start</b><code>${hex(sig.slice(0, 24))}…</code></div>
        <div class="row"><button id="sw">Show my 24 words</button><button class="go" id="play">Continue</button></div>
        <p class="note" id="msg">Gas for Edgenet is claimed for you when something needs it.</p></div>`
      const $ = s => root.querySelector(s), msg = t => $('#msg').innerHTML = t
      $('#sw').onclick = () => {
        const words = seedToWords(key.seed)
        msg(`<span class="words">${words.map((w, i) => `<span><i>${i + 1}</i>${w}</span>`).join('')}</span>${NOT_WALLET}`)
      }
      $('#play').onclick = finish
    }
    restore ? importWords() : key ? setPassword() : locked ? (version(locked) === 1 ? enterPin() : enterPassword()) : welcome()
  })
}
