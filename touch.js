// Phone and tablet controls, landscape only: a joystick on the left and a fan of round buttons on the right,
// like mobile action games. They press the same keys the keyboard does.
import { ICONS, svg } from './pixel-icons.js'
export function addTouchControls(look, toggleFly) {
  if (!matchMedia('(pointer: coarse)').matches) return
  const st = document.createElement('style')
  st.textContent = `
  #tc{position:fixed;inset:0;z-index:30;pointer-events:none;font-family:Pixel,monospace;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none}
  #tc .look{position:absolute;left:35%;right:0;top:0;bottom:0;pointer-events:auto;touch-action:none}
  #tc .stick{position:absolute;left:28px;bottom:28px;width:150px;height:150px;border-radius:50%;background:rgba(244,241,255,.35);border:3px solid rgba(30,22,80,.55);pointer-events:auto;touch-action:none}
  #tc .knob{position:absolute;left:47px;top:47px;width:56px;height:56px;border-radius:50%;background:#3B2FC9;border:3px solid #1E1650;box-shadow:0 3px 0 #1E1650}
  #tc .rb{position:absolute;pointer-events:auto;touch-action:none;border-radius:50%;border:3px solid #1E1650;background:rgba(255,255,255,.88);color:#1E1650;
    font:400 17px 'Jersey 10',sans-serif;display:flex;align-items:center;justify-content:center;box-shadow:0 4px 0 #1E1650;text-align:center;line-height:1}
  #tc .rb.big{width:92px;height:92px;font-size:24px;background:#3B2FC9;color:#fff}
  #tc .rb.mid{width:66px;height:66px}
  #tc .rb.sm{width:52px;height:52px;font-size:15px}
  #tc .rb.on{background:#FFE98A}
  #tc .rb:active,#tc .rb.down{transform:translateY(3px);box-shadow:0 1px 0 #1E1650}
  #tc .fly{display:none}#tc.flying .fly{display:flex}#tc.flying .walk{display:none}
  #tc .extra{display:none}#tc.more .extra,#tc.flying .rb[data-k=FLY]{display:flex}
  #tc .rb.handle{background:#FFE98A}#tc .handle svg{width:26px;height:26px;shape-rendering:crispEdges}
  #rot{position:fixed;inset:0;z-index:200;display:none;flex-direction:column;align-items:center;justify-content:center;gap:16px;background:#F4F1FF;color:#1E1650;font:600 18px Inter,sans-serif;text-align:center;padding:24px}
  #rot svg{animation:rot 1.6s ease-in-out infinite}@keyframes rot{0%,30%{transform:rotate(0)}60%,100%{transform:rotate(-90deg)}}
  @media (orientation:portrait){#rot{display:flex}}
  #keys,#cross{display:none !important}
  #chat{left:12px !important;right:12px !important;width:auto !important;top:8px !important;bottom:8px !important;font-size:17px !important}
  #fix{width:min(520px,92vw) !important;bottom:12px !important}
  body:has(#chat[style*=flex]) #tc{display:none}
  #info{bottom:auto !important;left:auto !important;right:8px !important;top:8px !important;width:220px !important;font-size:15px !important;padding:6px 10px !important}
  #status{font-size:15px !important;padding:6px 10px !important}
  #xp{top:8px !important;bottom:auto;left:8px;width:230px !important;font-size:14px !important;padding:6px 10px !important}
  #xp:not(.min){max-height:calc(100vh - 195px);overflow:auto}#xp>.d{display:none}
  #xp small{font-size:12px !important}#xp button{padding:5px 10px !important;font-size:12px !important}
  #status{display:none !important}
  #repair{left:254px !important;right:auto !important;top:8px !important;bottom:auto;width:min(230px,calc(100vw - 488px)) !important;font-size:14px !important;padding:6px 10px !important}
  body:has(#repair[style*=block]) #map{display:none !important}
  #tc .fan{position:absolute;right:0;bottom:0;width:0;height:0;transform:scale(var(--fit,1))}
  #info.min,#repair.min,#map.min{height:36px;max-height:36px;line-height:20px !important;padding-top:12px !important;padding-bottom:0 !important}#map.min{width:200px}
  #map.min svg,#map.min canvas{display:none}
  #bagbtn{font-size:18px !important}#hunthud{top:52px !important;font-size:17px !important;padding:4px 12px !important;white-space:nowrap}
  #info:not(.min){max-height:max(90px,calc(100vh - 290px));overflow:auto}
  #chat{z-index:50 !important}
  body:has(#chat[style*=flex]) #xp,body:has(#chat[style*=flex]) #info,body:has(#chat[style*=flex]) #repair,body:has(#chat[style*=flex]) #hunthud,body:has(#chat[style*=flex]) #bagbtn{display:none !important}
  /* one row across the top: mission, NFT box, card counter, map, block. Opened cards drop down over the game. */
  body{--u:calc(100vw - 40px)}
  #xp,#bagbtn,#hunthud,#map,#info{top:8px !important;bottom:auto !important;box-sizing:border-box !important;margin:0 !important}
  #xp.min,#map.min,#info.min,#bagbtn,#hunthud{height:36px !important;min-height:0 !important;max-height:36px !important;padding:0 8px !important;border-width:2px !important;border-radius:12px !important;
    font:400 13px/32px 'Jersey 10',Pixel,monospace !important;white-space:nowrap;box-shadow:2px 2px 0 #1E1650 !important}
  #xp.min,#map.min,#info.min{overflow:hidden !important;text-overflow:ellipsis;padding-right:30px !important}
  #xp.min *,#map.min *,#info.min *{font-size:13px !important;line-height:32px !important;margin:0 !important}
  #xp.min>*,#map.min>*,#info.min>*{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  #xp.min::before,#map.min::before,#info.min::before{width:22px !important;height:22px !important;font-size:16px !important;line-height:18px !important;top:5px !important;right:5px !important}
  #xp{left:8px !important;width:calc(var(--u)*.33) !important}
  #map{left:auto !important;right:calc(16px + var(--u)*.33) !important;transform:none !important;width:calc(var(--u)*.33) !important}
  #info{left:auto !important;right:8px !important;width:calc(var(--u)*.33) !important}
  body:has(#hunthud) #xp{width:calc(var(--u)*.19) !important}
  body:has(#hunthud) #map{width:calc(var(--u)*.18) !important;right:calc(14px + var(--u)*.26) !important}
  body:has(#hunthud) #info{width:calc(var(--u)*.26) !important}
  #bagbtn{left:calc(14px + var(--u)*.19) !important;transform:none !important;width:calc(var(--u)*.12) !important;line-height:30px !important}
  #hunthud{left:calc(20px + var(--u)*.31) !important;transform:none !important;width:calc(var(--u)*.25) !important;text-align:center}
  #hunthud small{font-size:12px !important;line-height:16px !important;background:#fff;border-radius:8px;white-space:normal;margin-top:4px}
  #hunthud small:empty{display:none}
  #info.min *{font-size:12px !important}
  /* the opened map fits the screen height */
  html body #map:not(.min):not(#_) canvas{display:block;margin:0 auto !important;width:min(100%,calc(82vh - 80px)) !important;height:auto !important}
  /* opened: a window in the middle of the screen, so it never sits on the row or the buttons */
  html body :is(#status,#xp,#map,#info):not(.min):not(#_):not(#_){left:50% !important;right:auto !important;top:50% !important;transform:translate(-50%,-50%) !important;width:min(330px,92vw) !important;max-height:82vh !important;overflow:auto !important;z-index:45 !important;box-shadow:0 0 0 100vmax rgba(30,22,80,.45) !important}
  #repair{top:52px !important;left:8px !important;width:min(170px,30vw) !important;max-height:max(36px,calc(100vh - 236px)) !important;overflow:auto !important}`
  // A phone runs one thing at a time, as picked in the menu: the hunt is only the hunt, the offline game is only XP,
  // and the AI has its own page. (A computer keeps everything, it has the room.)
  let hunting = false; try { hunting = localStorage.getItem('brainblox-hunt-mode') === 'nft' } catch {}
  st.textContent += hunting ? `
  body.p-hunt :is(#xp,#info,#map,#repair,#fix,#spot),body.p-hunt #tc .rb:is([data-k=KeyT],[data-k=KeyE],[data-k=KeyF],[data-k=KeyR],[data-k=KeyJ]){display:none !important}
  html body.p-hunt #bagbtn{left:auto !important;right:calc(50% + 4px) !important;width:130px !important}
  html body.p-hunt #hunthud{left:calc(50% + 4px) !important;right:auto !important;width:220px !important}` : `
  body.p-off #tc .rb[data-k=KeyT],body.p-off #xpTeach{display:none !important}`
  document.body.classList.add(hunting ? 'p-hunt' : 'p-off')
  const intro = document.querySelector('#start h1 + p')
  if (intro) intro.textContent = hunting ? 'Find the letters and claim an NFT card.' : 'Explore the world and earn XP. No internet needed.'
  const cards = document.getElementById('hunt'); if (cards) cards.style.display = 'none'   // the menu picks this on a phone
  document.head.append(st)
  const rot = document.createElement('div'); rot.id = 'rot'
  rot.innerHTML = `<svg width="90" height="90" viewBox="0 0 24 24"><rect x="7" y="2" width="10" height="20" rx="2" fill="#fff" stroke="#1E1650" stroke-width="1.6"/><rect x="10" y="18" width="4" height="1.4" fill="#1E1650"/></svg>
    <div style="font:400 34px 'Jersey 10',sans-serif">Turn your phone sideways</div><div>Brainblox plays in landscape.</div>`
  document.body.append(rot)
  // Where the browser allows it (Android, installed app), go full screen and lock landscape on the first tap.
  const lock = () => { const el = document.documentElement; (el.requestFullscreen?.() || Promise.resolve()).then(() => screen.orientation?.lock?.('landscape')).catch(() => {}); removeEventListener('touchend', lock) }
  addEventListener('touchend', lock)

  const tc = document.createElement('div'); tc.id = 'tc'
  // right-hand fan: big action button in the corner, the rest on an arc around it
  const R = (cls, key, label, right, bottom, extra = '') => `<div class="rb ${cls}" data-k="${key}" ${extra} style="right:${right}px;bottom:${bottom}px">${label}</div>`
  tc.innerHTML = `<div class="look"></div><div class="stick"><div class="knob"></div></div><div class="fan">` +
    R('big walk', 'Space', 'JUMP', 30, 30) +
    R('big fly', 'Space', '▲<br>UP', 30, 30, 'data-hold') +
    R('mid fly', 'ShiftLeft', '▼<br>DOWN', 140, 22, 'data-hold') +
    R('mid walk', 'ShiftLeft', 'RUN', 140, 22, 'data-toggle') +
    R('mid extra', 'FLY', 'FLY', 128, 112) +
    R('mid extra', 'KeyE', 'FIX', 212, 104) +
    R('mid', 'KeyF', 'SHOOT', 236, 26) +
    R('sm extra', 'KeyT', 'CHAT', 318, 30) +
    R('sm extra', 'KeyR', 'REPAIR', 290, 104) +
    R('sm extra', 'KeyJ', 'TASKS', 150, 190) +
    R('sm extra', 'KeyV', 'VIEW', 70, 222) +
    R('sm extra', 'KeyC', 'CHAR', 236, 176) +
    // only JUMP, RUN and SHOOT stay out; this handle brings the rest: tap it, or swipe it up (down puts them away)
    R('sm handle', 'MORE', svg(ICONS.more), 44, 136, 'aria-label="More buttons"') + `</div>`
  document.body.append(tc)
  // the top button sits 274px above the bottom edge: shrink the fan on short screens so the cards above stay clear
  const fit = () => tc.style.setProperty('--fit', Math.min(1, Math.max(.8, (innerHeight - 104) / 274)).toFixed(3))
  fit(); addEventListener('resize', fit)
  const key = (code, down) => dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { code, key: code === 'Space' ? ' ' : code }))
  const held = {}
  const set = (code, on) => { if (!!held[code] === on) return; held[code] = on; key(code, on) }
  let flying = false
  const setFly = on => { flying = on; tc.classList.toggle('flying', on) }

  // joystick
  const stick = tc.querySelector('.stick'), knob = tc.querySelector('.knob')
  let sid = null
  const moveStick = t => {
    const r = stick.getBoundingClientRect(), x = t.clientX - r.left - 75, y = t.clientY - r.top - 75, d = Math.min(1, Math.hypot(x, y) / 60), a = Math.atan2(y, x)
    knob.style.transform = `translate(${Math.cos(a) * d * 46}px,${Math.sin(a) * d * 46}px)`
    const dx = Math.cos(a) * d, dy = Math.sin(a) * d
    set('KeyW', dy < -.35); set('KeyS', dy > .35); set('KeyA', dx < -.35); set('KeyD', dx > .35)
  }
  stick.addEventListener('touchstart', e => { sid = e.changedTouches[0].identifier; moveStick(e.changedTouches[0]); e.preventDefault() })
  stick.addEventListener('touchmove', e => { for (const t of e.changedTouches) if (t.identifier === sid) moveStick(t); e.preventDefault() })
  const endStick = () => { sid = null; knob.style.transform = ''; for (const k of ['KeyW', 'KeyS', 'KeyA', 'KeyD']) set(k, false) }
  stick.addEventListener('touchend', endStick); stick.addEventListener('touchcancel', endStick)

  const handle = tc.querySelector('.handle')
  const more = on => { tc.classList.toggle('more', on); handle.innerHTML = svg(on ? ICONS.less : ICONS.more) }
  let from = 0
  handle.addEventListener('touchstart', e => { e.preventDefault(); from = e.changedTouches[0].clientY; handle.classList.add('down') })
  handle.addEventListener('touchend', e => { e.preventDefault(); handle.classList.remove('down'); const moved = e.changedTouches[0].clientY - from
    more(Math.abs(moved) < 18 ? !tc.classList.contains('more') : moved < 0) })
  handle.addEventListener('touchcancel', () => handle.classList.remove('down'))
  for (const b of tc.querySelectorAll('.rb:not(.handle)')) {
    const code = b.dataset.k
    b.addEventListener('touchstart', e => {
      e.preventDefault(); b.classList.add('down')
      if (code === 'FLY') { set('ShiftLeft', false); tc.querySelectorAll('[data-toggle]').forEach(x => x.classList.remove('on')); setFly(toggleFly()); return }
      if ('toggle' in b.dataset) { set(code, !held[code]); b.classList.toggle('on', !!held[code]); return }
      if ('hold' in b.dataset) { set(code, true); return }
      key(code, true); if (code !== 'Space') key(code, false)
    })
    const up = e => { e.preventDefault(); b.classList.remove('down'); if ('hold' in b.dataset) set(code, false); else if (code === 'Space') key('Space', false) }
    b.addEventListener('touchend', up); b.addEventListener('touchcancel', up)
  }
  // drag anywhere on the right to look around
  const area = tc.querySelector('.look'); let last = null
  area.addEventListener('touchstart', e => { last = e.changedTouches[0]; e.preventDefault() })
  area.addEventListener('touchmove', e => { const t = [...e.changedTouches].find(x => x.identifier === last?.identifier) || e.changedTouches[0]; if (last) look((t.clientX - last.clientX) * 2.4, (t.clientY - last.clientY) * 2.4); last = t; e.preventDefault() })
  area.addEventListener('touchend', () => last = null)
}
