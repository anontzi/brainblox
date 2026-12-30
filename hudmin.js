// Every on-screen card can be folded down to its first line with the small button in its corner.
// Cards start folded, except the map. The choice is remembered per card. Works with mouse and touch.
const IDS = ['status', 'info', 'keys', 'xp', 'repair', 'map']
const KEY = 'brainblox-folded'
let folded = {}; try { folded = JSON.parse(localStorage.getItem(KEY) || '{}') } catch {}
const st = document.createElement('style')
st.textContent = `
.box.fold{position:fixed}
.box.fold::before{content:"–";position:absolute;right:6px;top:4px;width:22px;height:22px;border:2px solid #1E1650;border-radius:7px;background:#ECE9FF;
  font:600 16px/18px Inter,sans-serif;text-align:center;color:#1E1650;cursor:pointer;z-index:2}
.box.fold{padding-right:38px !important}
.box.fold.min{max-height:40px;overflow:hidden}
.box.fold.min::before{content:"+"}
@media (pointer:coarse){.box.fold::before{width:28px;height:28px;font-size:20px;line-height:24px}}`
document.head.append(st)
function hook(el) {
  if (!el || el.dataset.fold) return
  el.dataset.fold = 1; el.classList.add('fold'); el.classList.toggle('min', folded[el.id] ?? (el.id !== 'map' || matchMedia('(pointer: coarse)').matches))
  const hit = (x, y) => { const r = el.getBoundingClientRect(); return x > r.right - 36 && y < r.top + 34 }
  const toggle = e => {
    const p = e.touches ? e.touches[0] : e
    if (!hit(p.clientX, p.clientY)) return
    e.preventDefault(); e.stopPropagation()
    el.classList.toggle('min'); folded[el.id] = el.classList.contains('min')
    try { localStorage.setItem(KEY, JSON.stringify(folded)) } catch {}
  }
  el.addEventListener('mousedown', toggle); el.addEventListener('touchstart', toggle, { passive: false })
}
export function foldCards() {
  const scan = () => IDS.forEach(id => hook(document.getElementById(id)))
  scan(); setInterval(scan, 1000)
}
