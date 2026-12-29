// Phones and tablets get a menu first: Card Hunt, Play, or the AI on its own page. Desktop goes straight to the game.
;(() => {
  if (!matchMedia('(pointer: coarse)').matches) return
  const get = (s, k) => { try { return s.getItem(k) } catch { return null } }, set = (s, k, v) => { try { s.setItem(k, v) } catch {} }
  const gate = document.createElement('div')
  gate.id = 'gate'
  gate.innerHTML = '<div class="gtop"><img src="logo.svg" width="34" height="37" alt=""><b>Brainblox</b></div>' +
    '<div class="gopts"><button data-g="hunt" disabled><b>Card Hunt</b><span>Find letters, claim an NFT card</span><em>Coming soon</em></button>' +
    '<button data-g="play"><b>Play</b><span>Explore the world and earn XP, offline</span><em>Play</em></button>' +
    '<button data-g="ai"><b>AI</b><span>Tell Q404-0.1 your swap, you check and sign it</span><em>Open</em></button></div>'
  // while the player is in the game, a small button on the start screen brings the menu back
  const back = Object.assign(document.createElement('button'), { id: 'gateback', textContent: '‹ Menu' })
  back.onclick = e => { e.stopPropagation(); set(sessionStorage, 'brainblox-gate', ''); gate.hidden = false }
  gate.onclick = e => {
    e.stopPropagation()
    const g = e.target.closest('button')?.dataset.g
    if (g === 'ai') location.href = 'bunker.html#assistant'
    if (g !== 'play' && g !== 'hunt') return
    // the hunt has its own world, so changing between the two loads the page again
    const want = g === 'hunt' ? 'nft' : 'off', now = get(localStorage, 'brainblox-hunt-mode') || 'off'
    set(sessionStorage, 'brainblox-gate', 'play')
    if (want === now) gate.hidden = true
    else { set(localStorage, 'brainblox-hunt-mode', want); location.reload() }
  }
  gate.hidden = get(sessionStorage, 'brainblox-gate') === 'play'
  document.body.append(gate)
  document.getElementById('start').append(back)
  // Card Hunt opens by itself once a hunt server answers at this address
  // (the server takes only POST, so it says 405 to this; a plain web host says 404)
  fetch('api/session').then(r => {
      if (r.status !== 405) return
      const b = gate.querySelector('[data-g=hunt]'); b.disabled = false; b.querySelector('em').textContent = 'Join'
    }).catch(() => {})
})()
