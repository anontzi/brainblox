// Graphics for Online City. Auto (the default) starts a computer in High, watches the frame rate for a few seconds and
// drops to Lite when it stutters. The gear under the vault safe lets the player pick Auto, High or Lite. Phones start
// in Lite and get no gear. Only the picture changes: nothing here touches keys, vaults or progress.
import { ICONS, svg } from './pixel-icons.js'

const CHOICE = 'brainblox-quality', DROPPED = 'brainblox-quality-auto'
const WARM = 5000, WATCH = 4000, SLOW = 1000 / 45   // settle first, then watch; slower than 45 frames a second is stutter
const read = k => { try { return localStorage.getItem(k) } catch { return null } }
const write = (k, v) => { try { v ? localStorage.setItem(k, v) : localStorage.removeItem(k) } catch {} }

export function startQuality({ v2, playing }) {
  let forced = new URLSearchParams(location.search).has('look') || !!(read(CHOICE) || read('brainblox-look'))
  let last = 0, warm = 0, watched = 0, frames = [], done = false
  const auto = () => !forced

  const st = document.createElement('style')
  st.textContent = `#gfx,#gfxm,#gfxt{position:fixed;z-index:21;font:400 19px/1 'Jersey 10',Pixel,monospace;color:#1E1650;border:3px solid #1E1650;box-shadow:3px 3px 0 #1E1650;box-sizing:border-box}
#gfx{bottom:16px;right:16px;width:42px;height:42px;display:none;place-items:center;padding:0;background:#FFE98A;cursor:pointer}
#gfx svg{width:28px;height:28px}
#gfxm{bottom:66px;right:16px;display:none;flex-direction:column;gap:6px;padding:8px;background:#fff;width:230px}
#gfxm button{font:inherit;color:inherit;background:#fff;border:2px solid #1E1650;padding:7px 10px;text-align:left;cursor:pointer}
#gfxm button.on{background:#3B2FC9;color:#fff}
#gfxm small{display:block;font:500 12px Inter,sans-serif;opacity:.75;margin-top:2px}
#gfxt{left:50%;top:64px;transform:translateX(-50%);display:none;padding:8px 16px;background:#FFE98A;white-space:nowrap}
@media (pointer:coarse){#gfx,#gfxm{display:none !important}}`
  const gear = Object.assign(document.createElement('button'), { id: 'gfx', title: 'Graphics', innerHTML: svg(ICONS.gear) })
  gear.setAttribute('aria-label', 'Graphics')
  const menu = document.createElement('div'); menu.id = 'gfxm'
  const toast = document.createElement('div'); toast.id = 'gfxt'; toast.setAttribute('role', 'status')
  document.head.append(st); document.body.append(gear, menu, toast)

  const restart = () => { warm = watched = 0; frames = []; done = false }
  function choose(v) {
    write(DROPPED, ''); write('brainblox-look', ''); write(CHOICE, v === 'auto' ? '' : v)
    forced = v !== 'auto'
    v2.setHigh(v !== 'lite'); restart(); menu.style.display = 'none'
  }
  function draw() {
    const picked = auto() ? 'auto' : v2.high() ? 'high' : 'lite'
    menu.innerHTML = [['auto', 'Auto', 'Picks what runs smoothly'], ['high', 'High', 'Shadows and sharp picture'], ['lite', 'Lite', 'Smoother on any computer']]
      .map(([v, name, what]) => `<button data-q="${v}" class="${v === picked ? 'on' : ''}">${name}<small>${what}</small></button>`).join('')
    menu.querySelectorAll('button').forEach(b => b.onclick = e => { e.stopPropagation(); b.blur(); choose(b.dataset.q) })
  }
  gear.onclick = e => { e.stopPropagation(); gear.blur(); const open = menu.style.display !== 'flex'; if (open) draw(); menu.style.display = open ? 'flex' : 'none' }

  return now => {
    const ms = now - last; last = now
    const on = playing()
    gear.style.display = on ? 'grid' : 'none'; if (!on) menu.style.display = 'none'
    // only a visible, playing tab is measured; a long gap is a tab switch or a load, not the graphics
    if (done || !auto() || !v2.high() || !on || document.visibilityState !== 'visible' || !(ms > 0 && ms < 500)) return
    if (warm < WARM) { warm += ms; return }
    frames.push(ms); watched += ms
    if (watched < WATCH) return
    done = true
    if (frames.sort((a, b) => a - b)[frames.length >> 1] <= SLOW) return
    v2.setHigh(false); write(DROPPED, '1')
    toast.textContent = 'Graphics set to Lite for smoother play'; toast.style.display = 'block'
    setTimeout(() => toast.style.display = 'none', 3000)
  }
}
