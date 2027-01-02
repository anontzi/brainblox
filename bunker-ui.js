// The bunker's terminals in the game. Swap: your swaps run from your Vault (Jupiter prices them, your ML-DSA key signs
// them offline), on brainblox.world/bunker; this terminal opens that page, filled in with the order the chat built.
// Rewards: bind the Solana wallet that holds your $BBLX to your ML-DSA account.
import { rewardsScreen } from './rewards.js'

const BUNKER = 'https://brainblox.world/app'
const css = `
#bk{position:fixed;inset:0;z-index:120;background:rgba(30,22,80,.55);display:flex;align-items:center;justify-content:center;padding:14px;font-family:Inter,sans-serif;color:#1E1650}
#bk .card{width:min(640px,100%);max-height:94vh;overflow:auto;background:#fff;border:3px solid #1E1650;border-radius:18px;box-shadow:8px 8px 0 #1E1650;padding:16px 20px}
#bk .card.wide{width:min(880px,100%)}
#bk .two{display:grid;grid-template-columns:1fr 44px 1fr;align-items:stretch}
#bk .two .flip{margin:0;align-items:center}
#bk h2{font:400 34px/1 'Jersey 10',Pixel,monospace;margin:0 0 2px}
#bk .sub{font-size:13px;color:#4b3f75;margin:0 0 10px}
#bk .side{border:2px solid #1E1650;border-radius:14px;padding:10px 12px;background:#F4F1FF}
#bk .side b{font:400 22px 'Jersey 10',Pixel,monospace;letter-spacing:.5px}
#bk .row{display:grid;grid-template-columns:1.2fr 1fr;gap:8px}
#bk label{display:block;font-size:11.5px;font-weight:600;color:#4b3f75;margin:7px 0 3px}
#bk select,#bk input{width:100%;box-sizing:border-box;font:600 15px Inter,sans-serif;color:#1E1650;padding:8px 10px;border:2px solid #1E1650;border-radius:12px;background:#fff;outline:none}
#bk select{appearance:none;background:#fff url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='8'%3E%3Cpath d='M1 1l5 5 5-5' stroke='%231E1650' stroke-width='2' fill='none'/%3E%3C/svg%3E") no-repeat right 12px center;padding-right:32px}
#bk input:focus,#bk select:focus{box-shadow:0 0 0 3px #FFE98A}
#bk input.bad{border-color:#E8336F;box-shadow:0 0 0 3px #ffd0de}
#bk .est{font-size:12.5px;color:#4b3f75;margin-top:5px;min-height:1.2em}
#bk .flip{display:flex;justify-content:center;margin:-6px 0}
#bk .flip button{width:42px;height:42px;border-radius:50%;border:2px solid #1E1650;background:#FFE98A;font:700 18px Inter;cursor:pointer;z-index:1}
#bk .btns{display:flex;gap:10px;margin-top:12px;flex-wrap:wrap;align-items:center}
#bk button.go,#bk button.ghost{font:600 15px Inter,sans-serif;padding:10px 18px;border-radius:999px;border:2px solid #1E1650;cursor:pointer}
#bk button.go{background:#3B2FC9;color:#fff;box-shadow:0 3px 0 #1E1650;flex:1}
#bk button.go:disabled{opacity:.45;cursor:default}
#bk button.ghost{background:#fff;color:#1E1650}
#bk .note{font-size:12px;color:#4b3f75;margin-top:10px;line-height:1.45}
#bk .warn.ok{background:#d7ffe5}#bk .warn b{display:block;margin-bottom:2px}
#bk .warn{font-size:13px;background:#FFF4C7;border:2px solid #1E1650;border-radius:12px;padding:10px 12px;margin-top:12px;line-height:1.45}
#bk .err{color:#c4135a;font-size:13px;margin-top:8px;min-height:1em}
#bk .ord{border:2px solid #1E1650;border-radius:14px;padding:10px 12px;margin-top:10px;display:grid;grid-template-columns:1fr auto;gap:4px 10px;align-items:center}
#bk .ord .pair{font-weight:700}#bk .ord small{color:#4b3f75;font-size:12px;grid-column:1/-1;word-break:break-all}
#bk .pill{font-size:12px;font-weight:700;padding:3px 9px;border-radius:999px;border:2px solid #1E1650;background:#ECE9FF}
#bk .pill.ok{background:#9dffbe}#bk .pill.bad{background:#ffd0de}#bk .pill.wait{background:#FFE98A}
#bk .dep{display:grid;grid-template-columns:auto 1fr;gap:16px;align-items:center;margin-top:10px}
#bk .dep canvas{width:168px;height:168px;border:2px solid #1E1650;border-radius:12px;image-rendering:pixelated}
#bk .addr{font:600 14px 'JetBrains Mono',monospace;word-break:break-all;background:#F4F1FF;border:2px solid #1E1650;border-radius:10px;padding:8px 10px;margin:6px 0}
#bk .big{font:400 30px 'Jersey 10',Pixel,monospace}
@media (max-height:520px){#bk .card.wide>.sub{display:none}#bk .card{padding:10px 14px}#bk h2{font-size:26px}#bk .sub{margin-bottom:6px}#bk label{margin:4px 0 2px;font-size:10.5px}#bk select,#bk input{font-size:13px;padding:6px 8px}#bk .side{padding:7px 9px}#bk .btns{margin-top:8px}#bk button.go,#bk button.ghost{padding:8px 14px;font-size:13px}#bk .note{margin-top:6px;font-size:11px}}
@media (max-width:620px){#bk .two{grid-template-columns:1fr}#bk .two .flip{margin:-4px 0}}
@media (max-width:560px),(max-height:520px){#bk .dep{grid-template-columns:1fr}#bk .dep canvas{width:140px;height:140px;margin:auto}}`

// The link to the Vault's swap form. brainblox.world/bunker keeps the player's key in the browser, so the game opened from
// brainblox.world finds it there; from a local copy the Vault asks for the key once.
export function vaultSwapLink(swap = {}) {
  const q = new URLSearchParams({ ...(swap.from && { from: swap.from }), ...(swap.to && { to: swap.to }), ...(swap.mint && { mint: swap.mint }), ...(swap.amount && { amount: swap.amount }), ...(swap.dest && { dest: swap.dest }) })
  const rest = q.toString(); return (location.hostname === 'brainblox.world' ? '/app' : BUNKER) + '#swap' + (rest ? '&' + rest : '')
}

export function startBunkerUI({ getKey }) {
  const st = document.createElement('style'); st.textContent = css; document.head.append(st)
  let root = null
  function show(html, cls = '') {
    if (!root) { root = document.createElement('div'); root.id = 'bk'; document.body.append(root); root.addEventListener('mousedown', e => { if (e.target === root) close() }) }
    document.exitPointerLock?.(); root.innerHTML = `<div class="card ${cls}">${html}</div>`; return root
  }
  function close() { root?.remove(); root = null }
  addEventListener('keydown', e => { if (root && e.key === 'Escape') close() })
  const $ = s => root.querySelector(s)

  // ---- Swap terminal: the Vault's swap form is on brainblox.world/bunker ----------------------------------
  function swap(prefill = {}) {
    if (globalThis.__SOON) { show('<h2>Swap terminal</h2><p class="sub">Coming soon. Swaps are not open yet.</p><div class="btns"><button class="ghost" id="x">Close</button></div>'); $('#x').onclick = close; return }
    show(`<h2>Swap terminal</h2><p class="sub">Swaps run from your Vault, priced by Jupiter. You confirm each one with your password or passkey, and the result stays in your vault.</p>
      ${prefill.amount ? `<div class="warn ok"><b>Your order is ready to open</b>The swap form opens with it filled in. Check it, then sign.</div>` : ''}
      <div class="note">Needs a Vault with SOL or USDC in it. First time: make your vault on the Vault tab of the same page. One page, one key: the key you play with is the key of your Vault.</div>
      <div class="btns"><button class="ghost" id="x">Close</button><a class="go" id="open" href="${vaultSwapLink(prefill)}" target="_blank" rel="noopener" style="text-align:center;text-decoration:none;box-sizing:border-box;font:600 15px Inter,sans-serif;padding:10px 18px;border-radius:999px;border:2px solid #1E1650;background:#3B2FC9;color:#fff;box-shadow:0 3px 0 #1E1650;flex:1">Open the Vault swap</a></div>`)
    $('#x').onclick = close
  }

  // ---- Rewards terminal --------------------------------------------------------------------------
  function rewards() {
    if (!getKey()) return show('<h2>Rewards wallet</h2><p class="sub">Start the game first: your ML-DSA key is your account.</p><div class="btns"><button class="ghost" id="x">Close</button></div>', '') && ($('#x').onclick = close)
    rewardsScreen(show('').querySelector('.card'), getKey(), { back: () => close(), title: 'h2' })
  }

  return { swap, rewards, get open() { return !!root } }
}
