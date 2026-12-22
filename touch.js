// On-screen controls for phones and tablets. They press the same keys the keyboard does.
export function addTouchControls(look) {
  if (!matchMedia('(pointer: coarse)').matches) return
  const st = document.createElement('style')
  st.textContent = `
  #tc{position:fixed;inset:0;z-index:30;pointer-events:none;font-family:Pixel,monospace;user-select:none;-webkit-user-select:none}
  #tc .stick{position:absolute;left:22px;bottom:26px;width:130px;height:130px;border-radius:50%;background:rgba(255,255,255,.25);border:3px solid rgba(30,22,80,.6);pointer-events:auto;touch-action:none}
  #tc .knob{position:absolute;left:40px;top:40px;width:50px;height:50px;border-radius:50%;background:rgba(59,47,201,.85)}
  #tc .btns{position:absolute;right:18px;bottom:26px;display:grid;grid-template-columns:repeat(2,70px);gap:10px;pointer-events:auto}
  #tc button{height:60px;font:inherit;font-size:20px;color:#fff;background:rgba(30,22,80,.75);border:3px solid #fff;touch-action:none}
  #tc .look{position:absolute;left:40%;right:0;top:0;bottom:40%;pointer-events:auto;touch-action:none}`
  document.head.append(st)
  const tc = document.createElement('div'); tc.id = 'tc'
  tc.innerHTML = `<div class="look"></div><div class="stick"><div class="knob"></div></div>
    <div class="btns"><button data-k="Space">JUMP</button><button data-k="ShiftLeft">RUN</button><button data-k="KeyT">CHAT</button><button data-k="KeyV">VIEW</button></div>`
  document.body.append(tc)
  const key = (code, down) => dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { code, key: code === 'Space' ? ' ' : code }))
  const held = {}
  const set = (code, on) => { if (!!held[code] === on) return; held[code] = on; key(code, on) }
  // joystick
  const stick = tc.querySelector('.stick'), knob = tc.querySelector('.knob')
  let sid = null
  const moveStick = t => {
    const r = stick.getBoundingClientRect(), x = t.clientX - r.left - 65, y = t.clientY - r.top - 65, d = Math.min(1, Math.hypot(x, y) / 55), a = Math.atan2(y, x)
    knob.style.transform = `translate(${Math.cos(a) * d * 40}px,${Math.sin(a) * d * 40}px)`
    const dx = Math.cos(a) * d, dy = Math.sin(a) * d
    set('KeyW', dy < -.35); set('KeyS', dy > .35); set('KeyA', dx < -.35); set('KeyD', dx > .35)
  }
  stick.addEventListener('touchstart', e => { sid = e.changedTouches[0].identifier; moveStick(e.changedTouches[0]); e.preventDefault() })
  stick.addEventListener('touchmove', e => { for (const t of e.changedTouches) if (t.identifier === sid) moveStick(t); e.preventDefault() })
  const endStick = () => { sid = null; knob.style.transform = ''; for (const k of ['KeyW', 'KeyS', 'KeyA', 'KeyD']) set(k, false) }
  stick.addEventListener('touchend', endStick); stick.addEventListener('touchcancel', endStick)
  // buttons: RUN toggles, the others are presses
  for (const b of tc.querySelectorAll('button')) {
    const code = b.dataset.k
    b.addEventListener('touchstart', e => {
      e.preventDefault()
      if (code === 'ShiftLeft') { set(code, !held[code]); b.style.background = held[code] ? 'rgba(59,47,201,.95)' : '' }
      else { key(code, true); if (code !== 'Space') key(code, false) }
    })
    b.addEventListener('touchend', e => { e.preventDefault(); if (code === 'Space') key(code, false) })
  }
  // drag to look
  const area = tc.querySelector('.look'); let last = null
  area.addEventListener('touchstart', e => { last = e.changedTouches[0]; e.preventDefault() })
  area.addEventListener('touchmove', e => { const t = e.changedTouches[0]; if (last) look((t.clientX - last.clientX) * 2.2, (t.clientY - last.clientY) * 2.2); last = t; e.preventDefault() })
  area.addEventListener('touchend', () => last = null)
}
