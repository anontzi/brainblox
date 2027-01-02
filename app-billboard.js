// The 20 billboards of BrainBlox World: rent an empty one, or take one over, with $BBLX from the vault.
import * as BV from './vendor/bloxvault3.js'
import { shapeOf, VIDEOTRONS } from './billboard-shapes.js'

const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))
const bblx = units => (Number(units) / 1e6).toLocaleString('en-US', { maximumFractionDigits: 0 })
const empty = () => ({ title: '', description: '', x: '', image: '', video: '', slot: -1 })
const back = paid => BV.billboardBack(paid)   // what the owner gets when someone takes the slot over
const kind = i => i === 0 ? 'Main videotron' : i < VIDEOTRONS ? 'Videotron' : 'Banner'
const FEE = '0.1 SOL'
const KEPT = 10_000_000n   // SOL the vault keeps for the order
const amount = (units, dec) => (Number(units) / 10 ** dec).toLocaleString('en-US', { maximumFractionDigits: dec })

/** Cropped from the middle to the shape of that board in the city. */
async function bannerImage(file, { px, py }) {
  if (!/^image\/(png|jpeg)$/.test(file.type)) throw new Error('Use a PNG or JPG banner.')
  const img = await createImageBitmap(file), scale = Math.max(px / img.width, py / img.height)
  const c = Object.assign(document.createElement('canvas'), { width: px, height: py })
  c.getContext('2d').drawImage(img, (px - img.width * scale) / 2, (py - img.height * scale) / 2, img.width * scale, img.height * scale)
  return c.toDataURL('image/jpeg', 0.9)
}
const dataUrl = file => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = () => no(new Error('Could not read that file.')); r.readAsDataURL(file) })
/** An MP4 of at most 10 seconds and 3 MB, and its first frame as the still picture. */
async function videoClip(file, shape) {
  if (file.type !== 'video/mp4') throw new Error('Use an MP4 video.')
  if (file.size > 3_000_000) throw new Error('The video is larger than 3 MB.')
  const url = URL.createObjectURL(file), v = Object.assign(document.createElement('video'), { muted: true, playsInline: true, preload: 'auto', src: url })
  try {
    await new Promise((ok, no) => { v.onloadeddata = ok; v.onerror = () => no(new Error('This video cannot be played here.')) })
    if (!(v.duration <= 10.5)) throw new Error('The video is longer than 10 seconds.')
    const { px, py } = shape, scale = Math.max(px / v.videoWidth, py / v.videoHeight), c = Object.assign(document.createElement('canvas'), { width: px, height: py })
    c.getContext('2d').drawImage(v, (px - v.videoWidth * scale) / 2, (py - v.videoHeight * scale) / 2, v.videoWidth * scale, v.videoHeight * scale)
    return { image: c.toDataURL('image/jpeg', 0.9), video: await dataUrl(file) }
  } finally { URL.revokeObjectURL(url) }
}
const bytes = dataUrl => Uint8Array.from(atob(dataUrl.split(',')[1]), c => c.charCodeAt(0))

export function createBillboard({ app, kit }) {
  const $ = s => app.querySelector(s)
  let draft = empty(), at = null, turn = 0, slots = []
  const net = () => kit.net()
  const page = body => kit.show(`<i data-page="billboard"></i><h1>Billboards</h1>${body}`)

  async function open() {
    if (!net().program) return void page('<div class="warn"><b>Billboards are not open yet</b>Renting starts when the billboard program is on mainnet.</div>')
    const mine = ++turn
    page('<p class="sub">Loading…</p>')
    try {
      const res = await fetch(net().url + '/billboards'), got = await res.json()
      if (!res.ok) throw new Error(got.error)
      if (mine !== turn) return
      slots = got.slots
    } catch { if (mine === turn) { page('<div class="warn"><b>Could not load the billboards</b>Try again in a moment.</div><div class="btns"><button class="go" id="again">Try again</button></div>'); $('#again').onclick = open } return }
    if (/rewards/.test(location.hash)) { history.replaceState(null, '', '#billboard'); return mine() }
    // pressing E at one board in the city comes straight to that board
    const at = location.hash.match(/slot=(\d+)/)
    if (at && slots[at[1]]) { history.replaceState(null, '', '#billboard'); return start(slots[at[1]]) }
    list()
  }

  // ---- 1. The 20 slots ------------------------------------------------------------------------------------------
  function list() {
    page(`<p class="sub">20 spots in BrainBlox World. An empty one costs 100,000 BBLX (the main videotron), 50,000 (videotrons) or 25,000 (banners), all burned. Take over a rented one for 1.25x: its owner gets 1.12x of what they paid, former owners share 0.05x, and the rest is burned. Videotrons can play a video for 0.1 SOL more.</p>
      <div class="btns"><button class="ghost" id="rw">My rewards</button></div>
      <ul class="coins grid">${slots.map(s => `<li><div class="coin">${s.image ? `<img src="${esc(s.image)}" alt="">` : '<span class="logobox"></span>'}<span><b>${s.title ? esc(s.title) : s.owner ? 'Rented' : 'Empty'}</b><small>${kind(s.slot)} #${s.slot + 1}${s.x ? ` · <a href="https://x.com/${esc(s.x)}" target="_blank" rel="noopener">@${esc(s.x)}</a>` : ''}</small></span></div>
        ${s.description ? `<p class="sub">${esc(s.description)}</p>` : ''}
        <div class="fees"><span>${s.owner ? 'Take over for' : 'Rent for'}</span><b>${bblx(s.price)} BBLX</b><button class="ghost" data-slot="${s.slot}">${s.owner ? 'Take over' : 'Rent'}</button></div></li>`).join('')}</ul>`)
    $('#rw').onclick = mine
    app.querySelectorAll('[data-slot]').forEach(b => b.onclick = () => start(slots[Number(b.dataset.slot)]))
  }

  async function start(slot) {
    const mine = ++turn
    page('<p class="sub">Reading your vault…</p>')
    try { const got = await kit.load(() => open()); if (mine !== turn) return; at = got }
    catch (e) { if (mine === turn) { page(`<div class="warn"><b>Cannot reach your vault</b>${esc(e.message)}</div><div class="btns"><button class="ghost" id="bk">Back</button></div>`); $('#bk').onclick = list } return }
    if (at.vault.status !== 'open') return void page('<p class="sub">Renting a billboard needs a vault.</p><div class="btns"><button class="go" data-go="vault">Make my vault</button></div>')
    if (slot.owner === at.vault.authority) { page(`<div class="warn ok"><b>Billboard #${slot.slot + 1} is yours</b>If someone takes it over you get ${bblx(back(BigInt(slot.paid)))} BBLX.</div><div class="btns"><button class="go" id="sh">Share on X</button><button class="ghost" id="bk">Back</button></div>`); $('#bk').onclick = list; $('#sh').onclick = () => share(slot, slot.paid); return }
    form(slot)
  }

  // ---- Former owners claim their share ---------------------------------------------------------------------------
  async function mine() {
    const now = ++turn
    page('<p class="sub">Reading your rewards…</p>')
    let found
    try {
      at = await kit.load(() => open())
      if (at.vault.status !== 'open') return void page('<p class="sub">Rewards need a vault.</p><div class="btns"><button class="go" data-go="vault">Make my vault</button></div>')
      found = await BV.billboardRewards(kit.chain(), net().program, at.vault.authority)
    } catch (e) { if (now === turn) { page(`<div class="warn"><b>Could not read your rewards</b>${esc(e.message)}</div><div class="btns"><button class="ghost" id="bk">Back</button></div>`); $('#bk').onclick = list } return }
    if (now !== turn) return
    page(`<p class="sub">When a billboard you once held is taken over again, you get a share. Each claim also burns 69 BBLX.</p>
      ${found.length ? `<ul class="coins">${found.map(r => `<li><div class="fees"><span>Billboard #${r.slot + 1}</span><b>${bblx(r.due)} BBLX</b><button class="ghost" data-claim="${r.slot}">Claim</button></div></li>`).join('')}</ul>` : '<p class="sub">Nothing to claim yet.</p>'}
      <div class="btns"><button class="ghost" id="bk">Back</button></div>`)
    $('#bk').onclick = list
    app.querySelectorAll('[data-claim]').forEach(b => b.onclick = () => claim(Number(b.dataset.claim)))
  }

  function claim(slot) {
    kit.run({
      what: `claim from billboard #${slot + 1}`, spend: 0n, back: mine,
      run: async () => {
        const r = await BV.claimBillboard({ engine: at.engine, keys: at.keys, vault: at.vault, chain: kit.chain(), program: net().program, guard: net().guard, slot, solHeld: at.held.sol })
        return r.post ? r : { ...r, done: mine }
      },
    })
  }

  // ---- The vault is short: say by how much, and how to top it up ------------------------------------------------
  /** What this board still needs from the vault, before the banner is even picked. */
  function missing(slot) {
    const bblxNeed = BigInt(slot.price) + BV.BILLBOARD_ORDER_BURN, solNeed = KEPT + (draft.video ? BV.BILLBOARD_VIDEO_FEE : 0n)
    return [['BBLX', at.held.bblx, bblxNeed, 6], ['SOL', at.held.sol, solNeed, 9]].filter(([, have, need]) => have < need)
  }
  function topUp(short) {
    const bblxShort = short.find(s => s[0] === 'BBLX')
    // a swap burns BBLX itself, so a vault with less than one order's worth cannot swap its way out
    const canSwap = bblxShort && at.held.bblx >= at.held.burnPerOrder
    return `<div class="warn" id="short"><b>Top up your vault first</b>
      ${short.map(([name, have, need, dec]) => `<div>${name}: you have ${amount(have, dec)}, you need ${amount(need, dec)}. <strong>Add at least ${amount(need - have, dec)} ${name}.</strong></div>`).join('')}</div>
      <div style="display:flex;flex-wrap:wrap;gap:14px;align-items:center;margin:10px 0">
        <div class="qrbox" style="margin:0 auto"><canvas id="bqr" aria-label="QR code of your vault address" style="width:150px;height:150px"></canvas></div>
        <div style="flex:1;min-width:220px"><ol style="margin:0;padding-left:20px;line-height:1.6">
          <li>Open a wallet such as Phantom.</li>
          <li>Send ${short.map(s => s[0]).join(' and ')} to your <b>vault address</b> below, or scan the code.</li>
          <li>Come back and press <b>Check again</b>.</li></ol>
          <div class="addr" id="baddr">${esc(at.vault.authority)}</div>
          <div class="btns"><button class="go" id="bcopy">Copy address</button><button class="ghost" id="bagain">Check again</button>${canSwap ? '<button class="ghost" id="bswap">Swap SOL to BBLX</button>' : ''}</div></div></div>
      ${canSwap ? '<p class="sub">A swap burns 69 BBLX, so buy at least 69 more than the amount missing.</p>' : ''}
      <div class="note">Some exchanges cannot send to this kind of address. Send from a wallet.</div>`
  }

  // ---- 2. The ad, then one approval ------------------------------------------------------------------------------
  function form(slot) {
    const T = BV.BILLBOARD_TEXT
    const clips = slot.slot < VIDEOTRONS   // banners take a picture only
    if (draft.slot !== slot.slot) draft = { ...draft, image: '', video: '', slot: slot.slot }   // a picture is cut for one board
    const short = missing(slot)
    page(`<p class="sub">Billboard #${slot.slot + 1} · ${bblx(slot.price)} BBLX</p>
      ${short.length ? topUp(short) : ''}
      <label class="bannerbox ${shapeOf(slot.slot).name}" for="bf">${draft.image ? `<img src="${draft.image}" alt="Your banner">` : `<span><b>+ Upload ${clips ? 'picture or video' : 'picture'}</b><small>Best size ${shapeOf(slot.slot).px} × ${shapeOf(slot.slot).py} px. Other sizes are cut to fit from the middle, never stretched.</small><small>PNG or JPG${clips ? ', or MP4 up to 10 s and 3 MB' : ''}</small></span>`}</label><input id="bf" type="file" accept="image/png,image/jpeg${clips ? ',video/mp4' : ''}" hidden>
      <p class="sub">${!clips ? 'This banner takes a picture.' : draft.video ? `Video added. It costs ${FEE} more, paid to the platform vault, and is not refunded if we hide it.` : `A video (MP4, up to 10 seconds and 3 MB, no sound) costs ${FEE} more. A picture does not.`}</p>
      <label for="bt">Title</label><input id="bt" maxlength="${T.title}" autocomplete="off" value="${esc(draft.title)}">
      <label for="bd">Description <small>optional</small></label><textarea id="bd" maxlength="${T.description}" rows="2">${esc(draft.description)}</textarea>
      <label for="bx">X username <small>optional</small></label><input id="bx" maxlength="${T.x}" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="yourname" value="${esc(draft.x)}">
      <div class="err" id="err"></div><div class="btns"><button class="go" id="rv" ${short.length ? 'disabled' : ''}>${short.length ? 'Top up to continue' : 'Review'}</button><button class="ghost" id="bk">Back</button></div>`)
    $('#bt').oninput = e => draft.title = e.target.value
    $('#bd').oninput = e => draft.description = e.target.value
    $('#bx').oninput = e => { e.target.value = e.target.value.replace(/^@/, '').trim(); draft.x = e.target.value }
    $('#bf').onchange = async e => {
      const file = e.target.files[0]; if (!file) return
      try {
        const shape = shapeOf(slot.slot)
        if (clips && file.type.startsWith('video/')) Object.assign(draft, await videoClip(file, shape))
        else Object.assign(draft, { image: await bannerImage(file, shape), video: '' })
        form(slot)
      } catch (x) { $('#err').textContent = x.message }
    }
    $('#bk').onclick = list
    if (short.length) {
      kit.qr($('#bqr'), at.vault.authority); kit.copyable($('#bcopy'), at.vault.authority)
      $('#bagain').onclick = () => start(slot)
      $('#bswap') && ($('#bswap').onclick = () => { location.hash = `swap&from=sol&to=other&mint=${kit.burnMint()}` })
    }
    $('#rv').onclick = () => {
      const bad = !draft.image ? 'Add a banner.' : BV.billboardProblem({ ...draft, title: draft.title.trim(), description: draft.description.trim() })
        || (missing(slot).length ? 'Top up your vault first.' : '')
      if (bad) return void ($('#err').textContent = bad)
      review(slot)
    }
  }

  function review(slot) {
    const price = BigInt(slot.price), paid = BigInt(slot.paid), ad = { title: draft.title.trim(), description: draft.description.trim(), x: draft.x }
    const shared = slot.takes > 1 ? paid / 20n : 0n
    kit.show(`<h1>Check your billboard</h1><div class="bannerbox ${shapeOf(slot.slot).name}"><img src="${draft.image}" alt=""></div><h2>${esc(ad.title)}</h2>
      <div class="review"><div><span>Billboard</span><b>#${slot.slot + 1}</b></div><div><span>You pay</span><b>${bblx(price)} BBLX</b></div>${draft.video ? `<div><span>Video fee</span><b>${FEE}</b></div>` : ''}
      <div><span>Previous owner gets</span><b>${bblx(paid ? back(paid) : 0n)} BBLX</b></div><div><span>Former owners share</span><b>${bblx(shared)} BBLX</b></div><div><span>Burned</span><b>${bblx(price - (paid ? back(paid) : 0n) - shared)} + 69 BBLX</b></div>
      <div><span>If someone takes it over</span><b>you get ${bblx(back(price))} BBLX</b></div></div>
      <div class="note">Nothing comes back if nobody takes it over. Rent it for the ad, not for profit. The ad cannot be edited after paying. The billboard program is not audited and its deployer can upgrade it.</div>
      <div class="err" id="err"></div><div class="btns"><button class="go" id="go">Pay ${bblx(price)} BBLX</button><button class="ghost" id="bk">Edit</button></div>`)
    $('#bk').onclick = () => form(slot)
    $('#go').onclick = async () => {
      const button = $('#go'); button.disabled = true; button.textContent = 'Uploading banner…'
      try {
        const res = await fetch(net().url + '/billboard', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ...ad, image: draft.image, ...(draft.video && { video: draft.video }) }) })
        const j = await res.json().catch(() => ({}))
        if (!res.ok || !j.content) throw new Error(j.error || `server answered ${res.status}.`)
      } catch (e) { button.disabled = false; button.textContent = `Pay ${bblx(price)} BBLX`; $('#err').textContent = 'The banner could not be saved: ' + e.message + ' Nothing was signed.'; return }
      // The payment writes this hash into the slot, so the slot can only show what was uploaded here.
      const video = !!draft.video, content = BV.billboardContent({ image: bytes(draft.image), video: video ? bytes(draft.video) : undefined, ...ad })
      kit.run({
        what: `rent billboard #${slot.slot + 1}`, spend: video ? BV.BILLBOARD_VIDEO_FEE + KEPT : KEPT, back: () => review(slot),
        run: async () => {
          const r = await BV.takeBillboard({ engine: at.engine, keys: at.keys, vault: at.vault, chain: kit.chain(), program: net().program, guard: net().guard, slot: slot.slot, content, solHeld: at.held.sol, platform: net().platform, video })
          if (r.post) { draft = empty(); return r }   // checkpoint mode: waits as a pending order
          return { ...r, done: () => { draft = empty(); done({ ...slot, ...ad }, price) } }
        },
      })
    }
  }

  // ---- 3. Done ---------------------------------------------------------------------------------------------------
  const share = (slot, paid) => window.open('https://x.com/intent/post?' + new URLSearchParams({
    text: `Billboard #${slot.slot + 1} in BrainBlox World is ours. Paid ${bblx(paid)} $BBLX for it. Want the spot? Take it over.`, url: 'https://brainblox.world' }), '_blank', 'noopener')

  function done(slot, price) {
    kit.show(`<h1>Your billboard is up</h1><p class="sub">Billboard #${slot.slot + 1} · ${esc(slot.title)}</p>
      <div class="btns"><button class="go" id="sh">Share on X</button><button class="ghost" id="all">All billboards</button></div>`)
    $('#sh').onclick = () => share(slot, price)
    $('#all').onclick = open
  }

  return { open }
}
