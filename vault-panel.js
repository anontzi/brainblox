// "My Vault", the safe in the top right corner of Online City: what the vault holds, with real token logos and NFT art.
// Reading needs only the vault's public address. Claiming opens the app's rewards page, which asks for the approval.
import { ICONS, svg } from './pixel-icons.js'
const RELAY = 'https://vault-relay.brainblox.world'
const PROGRAMS = ['TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA', 'TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb']
const KNOWN = {
  So11111111111111111111111111111111111111112: { symbol: 'SOL', name: 'Solana', icon: './tokens/sol.png' },
  EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v: { symbol: 'USDC', name: 'USD Coin', icon: './tokens/usdc.png' },
  FTm1bfhjFwbecFL5EeFXb5hU6Rj6jnV72szmAMWFpump: { symbol: 'BBLX', name: 'Brainblox', icon: './tokens/bblx.png' },
}
const SOL = 'So11111111111111111111111111111111111111112'
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))
const https = u => typeof u === 'string' && /^(https:\/\/|\.\/)[^\s"'<>]+$/.test(u) ? u : ''
const address = a => /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(a || '') ? a : ''
const short = a => a.slice(0, 4) + '…' + a.slice(-4)
const amount = n => n.toLocaleString('en-US', { maximumFractionDigits: n >= 1000 ? 0 : 4 })
const link = (url, text) => `<a class="go" href="${esc(url)}" target="_blank" rel="noopener noreferrer">${text} ↗</a>`
/** Coins made on pump.fun have addresses ending in "pump"; anything else has no page there. */
const coinLink = mint => mint.endsWith('pump') ? link('https://pump.fun/coin/' + mint, 'pump.fun') : link('https://solscan.io/token/' + mint, 'Solscan')
const art = (url, letter) => `<i class="art">${esc(letter)}${https(url) ? `<img src="${esc(url)}" alt="" referrerpolicy="no-referrer" loading="lazy">` : ''}</i>`

const SAFE = svg(ICONS.safe)

const CSS = `
/* one safe in the top right corner; the row of cards makes room for it */
#vbtn{position:fixed;z-index:21;top:8px;right:8px;width:42px;height:42px;box-sizing:border-box;display:grid;place-items:center;padding:0;background:#FFE98A;border:3px solid #1E1650;border-radius:0;box-shadow:inset 0 -4px 0 rgba(30,22,80,.16),3px 3px 0 #1E1650;cursor:pointer}
#vbtn svg{width:30px;height:30px}
#vbtn:active{transform:translate(2px,2px);box-shadow:1px 1px 0 #1E1650}
@media (pointer:fine){html body:has(#vbtn){--u:calc(100vw - 106px)}
html body:has(#vbtn) #info{right:58px !important}
html body:has(#vbtn) #map{right:calc(66px + var(--u)*.26) !important}
html body:has(#vbtn):has(#hunthud) #map{right:calc(66px + var(--u)*.18) !important}}
@media (pointer:coarse){#vbtn{width:36px;height:36px;border-width:2px;box-shadow:inset 0 -3px 0 rgba(30,22,80,.16),2px 2px 0 #1E1650}#vbtn svg{width:26px;height:26px}
html body:has(#vbtn){--u:calc(100vw - 84px)}
html body:has(#vbtn) #info{right:52px !important}
html body:has(#vbtn) #map{right:calc(60px + var(--u)*.33) !important}
html body:has(#vbtn):has(#hunthud) #map{right:calc(58px + var(--u)*.26) !important}}
#vp{position:fixed;inset:0;z-index:70;display:none;align-items:center;justify-content:center;background:rgba(20,16,56,.55);padding:12px;box-sizing:border-box}
#vp .card{width:min(720px,100%);max-height:100%;display:flex;flex-direction:column;background:#F4F1FF;color:#1E1650;border:3px solid #1E1650;border-radius:20px;box-shadow:0 6px 0 #1E1650;overflow:hidden;font:500 14px/1.35 Inter,sans-serif}
#vp header{display:flex;align-items:center;gap:10px;padding:12px 14px;border-bottom:3px solid #1E1650;background:#fff;flex-wrap:wrap}
#vp h2{margin:0;font:400 28px/1 'Jersey 10',Pixel,monospace;flex:1;white-space:nowrap}
#vp button{font:600 13px Inter,sans-serif;color:#1E1650;background:#fff;border:2px solid #1E1650;border-radius:999px;padding:6px 14px;cursor:pointer}
#vp button.on{background:#1E1650;color:#fff}
#vp .body{overflow:auto;padding:12px 14px 16px;overscroll-behavior:contain}
#vp .row{display:flex;align-items:center;gap:12px;padding:10px 12px;background:#fff;border:2px solid #1E1650;border-radius:14px;margin-bottom:8px}
#vp .row .n{flex:1;min-width:0}#vp .row b{display:block;font-size:15px}#vp .row small{color:#6b5fa0;display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#vp .row .a{text-align:right;font-weight:700;white-space:nowrap}
#vp .art{position:relative;display:grid;place-items:center;flex:none;width:40px;height:40px;border-radius:50%;background:#ECE9FF;font:700 16px Inter,sans-serif;font-style:normal;overflow:hidden}
#vp .art img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
#vp .grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:10px}
#vp .nft{display:flex;flex-direction:column;gap:6px;padding:8px;background:#fff;border:2px solid #1E1650;border-radius:14px;min-width:0}
#vp .nft .art{width:100%;height:auto;aspect-ratio:1;border-radius:10px;font-size:40px}
#vp .nft .art img{object-fit:contain}
#vp .nft b{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#vp .go{display:inline-block;flex:none;text-align:center;text-decoration:none;font:600 13px Inter,sans-serif;color:#fff;background:#3B2FC9;border:2px solid #1E1650;border-radius:999px;padding:6px 12px}
#vp button.go{color:#fff;background:#3B2FC9}
#vp iframe{display:block;width:100%;height:min(560px,70vh);border:0}
#vp .note{color:#6b5fa0;text-align:center;padding:24px 8px}
@media (max-height:500px){#vp{padding:6px}#vp header{padding:8px 10px}#vp h2{font-size:22px}#vp .body{padding:8px 10px}#vp .nft .art{aspect-ratio:16/10}}
@media (max-width:480px){#vp h2{flex-basis:100%}#vp .row .go{padding:6px 9px}}`

async function rpc(method, params) {
  const r = await fetch(RELAY + '/rpc', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }) })
  const j = await r.json(); if (j.error) throw new Error(j.error.message || j.error)
  return j.result
}
async function tokenInfo(mint) {
  if (KNOWN[mint]) return KNOWN[mint]
  try {
    const list = await (await fetch('https://api.jup.ag/tokens/v2/search?query=' + mint)).json()
    const f = list.find(x => x.id === mint)
    if (f) return { symbol: String(f.symbol).slice(0, 12), name: String(f.name).slice(0, 28), icon: f.icon }
  } catch {}
  return { symbol: short(mint), name: 'Token' }
}
async function tokens(owner) {
  const [sol, ...lists] = await Promise.all([rpc('getBalance', [owner]),
    ...PROGRAMS.map(programId => rpc('getTokenAccountsByOwner', [owner, { programId }, { encoding: 'jsonParsed' }]))])
  const held = new Map()
  for (const a of lists.flatMap(l => l.value)) {
    const i = a.account.data.parsed.info, n = Number(i.tokenAmount.uiAmountString)
    if (n > 0 && i.tokenAmount.decimals > 0) held.set(i.mint, (held.get(i.mint) || 0) + n)
  }
  const all = [[SOL, sol.value / 1e9], ...[...held].sort((a, b) => !!KNOWN[b[0]] - !!KNOWN[a[0]])]
  return Promise.all(all.map(async ([mint, n]) => ({ mint, n, ...await tokenInfo(mint) })))
}
const nfts = async owner => {
  const j = await (await fetch(RELAY + '/nfts?owner=' + owner)).json()
  if (j.error) throw new Error(j.error)
  // each NFT's picture is named in its metadata file
  return Promise.all(j.nfts.map(async n => {
    let image = ''
    try { if (https(n.uri)) image = (await (await fetch(n.uri, { referrerPolicy: 'no-referrer' })).json()).image } catch {}
    return { ...n, image }
  }))
}

const rewards = async owner => {
  const res = await fetch(RELAY + '/billboard/rewards?owner=' + owner)
  if (res.status === 404) return null   // billboards are not open on the server yet
  const j = await res.json()
  if (!res.ok || j.error) throw new Error(j.error)
  return j.rewards.filter(r => Number.isInteger(r.slot) && /^\d+$/.test(r.due))
}
const BBLX = 'FTm1bfhjFwbecFL5EeFXb5hU6Rj6jnV72szmAMWFpump'
const rewardList = list => !list ? '<p class="note">Billboard rewards start when billboards open.</p>'
  : !list.length ? '<p class="note">Nothing to claim yet.<br>When a billboard you once held is taken over again, your share shows here.</p>'
  : list.map(r => `<div class="row">${art(KNOWN[BBLX].icon, 'B')}<div class="n"><b>Billboard #${r.slot + 1}</b><small>Your share as a former owner</small></div><span class="a">${amount(Number(r.due) / 1e6)} BBLX</span><button class="go" data-claim>Claim</button></div>`).join('') + '<p class="note">Each claim needs your approval and burns 69 BBLX.</p>'

export function startVaultPanel({ blocked = () => false, keys = {} } = {}) {
  const style = document.createElement('style'); style.textContent = CSS; document.head.append(style)
  const btn = document.createElement('button'); btn.id = 'vbtn'; btn.title = 'My Vault'; btn.setAttribute('aria-label', 'My Vault'); btn.innerHTML = SAFE
  const root = document.createElement('div'); root.id = 'vp'
  root.innerHTML = `<div class="card" role="dialog" aria-modal="true" aria-label="My Vault"><header><h2>My Vault</h2><button data-tab="tokens">Tokens</button><button data-tab="nfts">NFTs</button><button data-tab="rewards">Rewards</button><button data-close>Close</button></header><div class="body"></div></div>`
  document.body.append(btn, root)
  const body = root.querySelector('.body')
  let tab = 'tokens', turn = 0
  const note = text => `<p class="note">${text}</p>`
  async function draw() {
    const mine = ++turn
    for (const b of root.querySelectorAll('[data-tab]')) b.classList.toggle('on', b.dataset.tab === tab)
    if (globalThis.__SOON) return void (body.innerHTML = note('<b>Coming soon.</b><br>Your self-custody vault opens with the DeFi tools.'))
    let owner = ''; try { owner = address(localStorage.getItem('brainblox-vault-authority')) } catch {}
    if (!owner) return void (body.innerHTML = note('No vault on this device yet.<br>Walk into the Vault building to make one or open yours.'))
    body.innerHTML = note('Reading your vault…')
    try {
      const list = tab === 'tokens' ? await tokens(owner) : tab === 'nfts' ? await nfts(owner) : await rewards(owner)
      if (mine !== turn) return
      if (tab === 'rewards') return void (body.innerHTML = rewardList(list))
      body.innerHTML = tab === 'tokens'
        ? list.map(t => `<div class="row">${art(t.icon, t.symbol[0])}<div class="n"><b>${esc(t.symbol)}</b><small>${esc(t.name)}</small></div><span class="a">${amount(t.n)}</span>${coinLink(t.mint)}</div>`).join('')
        : list.length ? `<div class="grid">${list.filter(n => address(n.asset)).map(n => `<div class="nft">${art(n.image, String(n.name || '?')[0])}<b>${esc(n.name)}</b>${link('https://opensea.io/item/solana/' + n.asset, 'OpenSea')}</div>`).join('')}</div>` : note('No NFTs in your vault yet.')
    } catch { if (mine === turn) body.innerHTML = note('Could not read your vault. Check your connection and try again.') }
  }
  const open = () => { if (blocked()) return; for (const k in keys) keys[k] = false; document.exitPointerLock?.(); root.style.display = 'flex'; draw() }
  const close = () => { root.style.display = 'none'; turn++ }
  btn.onclick = e => { e.stopPropagation(); open() }
  root.onclick = e => { e.stopPropagation(); if (e.target === root || e.target.closest('[data-close]')) return close(); if (e.target.closest('[data-claim]')) { turn++; body.innerHTML = '<iframe title="Claim" src="app.html?embed=1#billboard&rewards"></iframe>'; return }
    const t = e.target.closest('[data-tab]'); if (t) { tab = t.dataset.tab; draw() } }
  for (const type of ['mousedown', 'touchstart']) root.addEventListener(type, e => e.stopPropagation(), { passive: true })
  addEventListener('keydown', e => { if (root.style.display === 'flex') { e.stopImmediatePropagation(); if (e.key === 'Escape') close() } }, true)
  root.addEventListener('error', e => { if (e.target.tagName === 'IMG') e.target.remove() }, true)
  return { open, close, get isOpen() { return root.style.display === 'flex' } }
}
