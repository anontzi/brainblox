// Every on-screen card can be folded down to its first line with the small button in its corner.
// Every card starts folded each time the game loads; the player opens what they want. Works with mouse and touch.
const IDS = ['status', 'info', 'keys', 'xp', 'repair', 'map']
const TOP = ['status', 'xp', 'map', 'info']
const st = document.createElement('style')
st.textContent = `
.box.fold{position:fixed}
.box.fold::before{content:"–";position:absolute;right:6px;top:4px;width:22px;height:22px;border:2px solid #1E1650;border-radius:7px;background:#ECE9FF;
  font:600 16px/18px Inter,sans-serif;text-align:center;color:#1E1650;cursor:pointer;z-index:2}
.box.fold{padding-right:38px !important}
.box.fold.min{max-height:40px;overflow:hidden}
.box.fold.min::before{content:"+"}
@media (pointer:coarse){.box.fold::before{width:28px;height:28px;font-size:20px;line-height:24px}}
/* on a computer the cards sit in one row across the top; an opened card drops down over the game */
@media (pointer:fine){
body{--u:calc(100vw - 56px)}
#status,#xp,#bagbtn,#hunthud,#map,#info{top:8px !important;bottom:auto !important;margin:0 !important;box-sizing:border-box !important}
#status.min,#xp.min,#map.min,#info.min,#bagbtn,#hunthud{height:42px !important;max-height:42px !important;min-height:0 !important;padding:0 10px !important;border:3px solid #1E1650 !important;border-radius:14px !important;
  font:400 17px/36px 'Jersey 10',Pixel,monospace !important;white-space:nowrap;box-shadow:3px 3px 0 #1E1650 !important}
#status.min,#xp.min,#map.min,#info.min{overflow:hidden !important;text-overflow:ellipsis;padding-right:34px !important}
#status.min *,#xp.min *,#map.min *,#info.min *{font-size:17px !important;line-height:36px !important;margin:0 !important}
#status.min>*,#xp.min>*,#map.min>*,#info.min>*{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#status.min>br,#status.min>br~*,#xp.min .d,#xp.min small{display:none !important}
#status{left:8px !important;right:auto !important;width:calc(var(--u)*.22) !important}
#xp{left:calc(16px + var(--u)*.22) !important;right:auto !important;width:calc(var(--u)*.26) !important}
#map{left:auto !important;right:calc(16px + var(--u)*.26) !important;transform:none !important;width:calc(var(--u)*.26) !important}
#info{left:auto !important;right:8px !important;width:calc(var(--u)*.26) !important}
body:has(#hunthud) #status{width:calc(var(--u)*.16) !important}
body:has(#hunthud) #xp{left:calc(16px + var(--u)*.16) !important;width:calc(var(--u)*.15) !important}
body:has(#hunthud) #map{width:calc(var(--u)*.18) !important;right:calc(16px + var(--u)*.18) !important}
body:has(#hunthud) #info{width:calc(var(--u)*.18) !important}
#bagbtn{left:calc(24px + var(--u)*.31) !important;transform:none !important;width:calc(var(--u)*.11) !important;line-height:36px !important}
#hunthud{left:calc(32px + var(--u)*.42) !important;transform:none !important;width:calc(var(--u)*.22) !important;text-align:center}
#hunthud small{background:#fff;border-radius:8px;white-space:normal;line-height:20px;margin-top:8px}
#hunthud small:empty{display:none}
/* opened: it drops below the row, so it never covers its neighbours */
html body :is(#status,#xp,#map,#info):not(.min):not(#_):not(#_){top:58px !important;z-index:45 !important;min-width:290px;max-height:calc(100vh - 170px);overflow:auto}
#repair{top:auto !important;bottom:130px !important}
}`
document.head.append(st)
function hook(el) {
  if (!el || el.dataset.fold) return
  el.dataset.fold = 1; el.classList.add('fold'); el.classList.add('min')
  const hit = (x, y) => { const r = el.getBoundingClientRect(); return x > r.right - 36 && y < r.top + 34 }
  const toggle = e => {
    const p = e.touches ? e.touches[0] : e
    if (!hit(p.clientX, p.clientY)) return
    e.preventDefault(); e.stopPropagation()
    el.classList.toggle('min')
    // one opened card from the top row at a time
    if (!el.classList.contains('min') && TOP.includes(el.id)) for (const id of TOP) if (id !== el.id) document.getElementById(id)?.classList.add('min')
  }
  el.addEventListener('mousedown', toggle); el.addEventListener('touchstart', toggle, { passive: false })
}
export function foldCards() {
  const scan = () => IDS.forEach(id => hook(document.getElementById(id)))
  scan(); setInterval(scan, 1000)
  // on a phone a tap outside the opened window closes it, and does nothing else
  if (matchMedia('(pointer: coarse)').matches) addEventListener('touchstart', e => {
    const open = TOP.map(id => document.getElementById(id)).find(el => el?.classList.contains('fold') && !el.classList.contains('min'))
    if (!open || open.contains(e.target)) return
    e.preventDefault(); e.stopPropagation(); open.classList.add('min')
  }, { capture: true, passive: false })
}
