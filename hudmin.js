// Every on-screen card can be folded down to its first line with the small button in its corner.
// Every card starts folded each time the game loads; the player opens what they want. Works with mouse and touch.
import { ICONS, url, svg } from './pixel-icons.js'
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
// The same retro blocks for every card in the game: square, a hard shadow, and a pixel picture on a coloured tile.
const CARDS = { status: ['walk', '#8FD3FF'], xp: ['mission', '#FF9EC0'], map: ['map', '#9DFFBE'], info: ['block', '#FFC46B'], hunthud: ['card', '#C9B6FF'], bagbtn: ['card', '#C9B6FF'] }
const closed = id => id === 'hunthud' || id === 'bagbtn' ? '#' + id : `#${id}.min`
st.textContent += `
html body :is(#status,#xp,#map,#info,#hunthud,#bagbtn,#keys,#repair,#enter,#live,#live button):not(#_):not(#_){border-radius:0 !important}
html body :is(#status,#xp,#map,#info,#hunthud,#bagbtn):not(#_):not(#_){border:3px solid #1E1650 !important;box-shadow:inset 0 -4px 0 rgba(30,22,80,.16),3px 3px 0 #1E1650 !important}
.box.fold::before{border-radius:0;background:#FFE98A;box-shadow:inset 0 -3px 0 rgba(30,22,80,.2)}
html body #tc :is(.stick,.knob,.rb):not(#_){border-radius:0 !important}
html body #tc .rb:not(#_){box-shadow:inset 0 -5px 0 rgba(30,22,80,.2),3px 3px 0 #1E1650}
html body :is(#chat,#chat *):not(#_):not(#_){border-radius:0 !important}
html body :is(#live,#enter):not(#_){border:3px solid #1E1650 !important;box-shadow:3px 3px 0 #1E1650 !important}
html body #live button:not(#_):not(#_){box-shadow:inset 0 -3px 0 rgba(30,22,80,.2) !important}
${Object.entries(CARDS).map(([id, [icon, tile]]) => `html body ${closed(id)}:not(#_):not(#_){background:${url(ICONS[icon])} 8px 50%/24px 24px no-repeat,linear-gradient(90deg,${tile} 0 37px,#1E1650 37px 40px,#fff 40px) !important;padding-left:49px !important}`).join('\n')}
@media (pointer:fine){html body :is(#status.min,#xp.min,#map.min,#info.min) *:not(#_):not(#_){font-size:19px !important}}
@media (pointer:coarse){${Object.entries(CARDS).map(([id, [icon]]) => `html body ${closed(id)}:not(#_):not(#_):not(#_){background-size:18px 18px,auto !important;background-position:6px 50%,0 0 !important;background-image:${url(ICONS[icon])},linear-gradient(90deg,${CARDS[id][1]} 0 28px,#1E1650 28px 30px,#fff 30px) !important;padding-left:36px !important}`).join('\n')}
html body :is(#status,#xp,#map,#info,#hunthud,#bagbtn):not(#_):not(#_){border-width:2px !important;box-shadow:inset 0 -3px 0 rgba(30,22,80,.16),2px 2px 0 #1E1650 !important}}`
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
// On a phone the screen starts clean. One small button in the top left corner brings the header (cards, vault safe,
// emote bar) and puts it away again: tap it, or swipe it down to show and up to hide.
function phoneHeader() {
  const css = document.createElement('style')
  css.textContent = `@media (pointer:coarse){
#hudt{position:fixed;z-index:31;left:8px;top:8px;width:36px;height:36px;box-sizing:border-box;display:grid;place-items:center;padding:0;background:#FFE98A;border:2px solid #1E1650;border-radius:0;box-shadow:inset 0 -3px 0 rgba(30,22,80,.16),2px 2px 0 #1E1650;touch-action:none}
#hudt svg{width:22px;height:22px;shape-rendering:crispEdges}
html body:not(.hudopen) :is(#xp.min,#map.min,#info.min,#bagbtn,#hunthud,#vbtn,#live):not(#_):not(#_){display:none !important}
html body .box.fold.min.tile:not(#_):not(#_):not(#_):not(#_){width:34px !important;padding:0 !important;color:transparent !important}
html body .box.fold.min.tile:not(#_):not(#_):not(#_):not(#_) *{visibility:hidden}
html body .box.fold.min.tile::before{display:none}
html body #vbtn{z-index:31}}
@media (pointer:fine){#hudt{display:none}}`
  const t = document.createElement('button'); t.id = 'hudt'; t.setAttribute('aria-label', 'Show or hide the header')
  // Everything sits in one row: the button, the emote bar, then the cards share what is left before the safe.
  // A card with too little room shows only its picture.
  const CARDS = ['xp', 'bagbtn', 'hunthud', 'map', 'info']
  const clear = el => { for (const p of ['left', 'right', 'width', 'transform']) el.style.removeProperty(p) }
  const row = () => {
    const els = CARDS.map(id => document.getElementById(id)).filter(Boolean)
    for (const el of els) if (el.classList.contains('fold') && !el.classList.contains('min')) clear(el)   // an opened card is centred by the style sheet
    const shut = els.filter(el => (el.classList.contains('min') || !el.classList.contains('fold')) && getComputedStyle(el).display !== 'none')
    if (!shut.length) return
    const bar = document.getElementById('live')?.getBoundingClientRect(), safe = document.getElementById('vbtn')
    let x = bar?.width ? bar.right + 8 : 52
    const end = innerWidth - (safe ? 52 : 8), w = Math.floor((end - x - 8 * (shut.length - 1)) / shut.length), small = w < 112
    for (const el of shut) {
      const width = small && el.classList.contains('fold') ? 34 : Math.max(34, w)
      el.classList.toggle('tile', small && el.classList.contains('fold'))
      for (const [p, v] of [['left', x + 'px'], ['right', 'auto'], ['width', width + 'px'], ['transform', 'none']]) el.style.setProperty(p, v, 'important')
      x += width + 8
    }
  }
  // Shown, it goes away again after five seconds without a touch on it. An opened card keeps it until it is closed.
  let hide = 0, lay = 0
  const inUse = () => document.querySelector('#xp.fold:not(.min),#map.fold:not(.min),#info.fold:not(.min)')
  const wait = () => { clearTimeout(hide); hide = setTimeout(() => inUse() ? wait() : set(false), 5000) }
  const set = on => {
    document.body.classList.toggle('hudopen', on); t.innerHTML = svg(on ? ICONS.less : ICONS.menu)
    clearTimeout(hide); clearInterval(lay)
    if (on) { wait(); requestAnimationFrame(row); lay = setInterval(row, 250) }
  }
  addEventListener('touchstart', e => { if (document.body.classList.contains('hudopen') && e.target.closest?.('#xp,#map,#info,#bagbtn,#hunthud,#vbtn,#live')) wait() }, { capture: true, passive: true })
  let from = 0
  t.addEventListener('touchstart', e => { e.preventDefault(); e.stopPropagation(); from = e.changedTouches[0].clientY }, { passive: false })
  t.addEventListener('touchend', e => { e.preventDefault(); e.stopPropagation(); const moved = e.changedTouches[0].clientY - from
    set(Math.abs(moved) < 14 ? !document.body.classList.contains('hudopen') : moved > 0) })
  set(false); document.head.append(css); document.body.append(t)
  // the TASKS button opens its card even while the header is away
  addEventListener('keydown', e => {
    const xp = document.getElementById('xp')
    if (e.code !== 'KeyJ' || !xp || /INPUT|TEXTAREA/.test(document.activeElement.tagName)) return
    e.stopImmediatePropagation(); xp.style.display = ''; xp.classList.toggle('min')
  }, true)
}
export function foldCards() {
  if (matchMedia('(pointer: coarse)').matches) phoneHeader()
  const scan = () => IDS.forEach(id => hook(document.getElementById(id)))
  scan(); setInterval(scan, 1000)
  // on a phone a tap outside the opened window closes it, and does nothing else
  if (matchMedia('(pointer: coarse)').matches) addEventListener('touchstart', e => {
    const open = TOP.map(id => document.getElementById(id)).find(el => el?.classList.contains('fold') && !el.classList.contains('min'))
    if (!open || open.contains(e.target)) return
    e.preventDefault(); e.stopPropagation(); open.classList.add('min')
  }, { capture: true, passive: false })
}
