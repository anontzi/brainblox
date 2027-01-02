// The first screen on every device: Online City (the NFT hunt is a building in it) or the offline game. Phones and tablets also get the AI on its own page.
// Spark is inside both games (press T), so a computer does not need the third choice.
;(() => {
  const phone = matchMedia('(pointer: coarse)').matches
  const get = (s, k) => { try { return s.getItem(k) } catch { return null } }, set = (s, k, v) => { try { s.setItem(k, v) } catch {} }
  const gate = document.createElement('div')
  gate.id = 'gate'
  gate.innerHTML = '<div class="gtop"><span class="mark"><img src="logo.svg" width="30" height="33" alt=""><b>Brainblox</b></span>' + (globalThis.__SOON ? '<a href="https://brainblox.world">Home</a>' : '<a href="app.html">Home</a>') + '</div>' +
    '<h2>Pick your <span>world</span></h2>' +
    '<div class="gopts">' +
    '<button data-g="city"><b>Online City</b><span>' + (globalThis.__SOON ? (globalThis.__NOLIVE ? 'Explore the city. DeFi tools coming soon' : 'Meet other players. DeFi tools coming soon') : 'Token towers, billboards, DeFi tools and the NFT hunt') + '</span><em>Enter</em></button>' +
    '<button data-g="play"><b>Offline Game + XP</b><span>' + (globalThis.__SOON ? 'Play on your own and earn XP' : 'DeFi tools city and XP, no internet needed') + '</span><em>Play</em></button>' +
    (phone && !globalThis.__SOON ? '<button data-g="ai"><b>AI Spark</b><span>Chat and swap with Q404 Spark, you check and sign</span><em>Open</em></button>' : '') + '</div>'
  // while the player is in the game, a small button on the start screen brings the menu back
  const back = Object.assign(document.createElement('button'), { id: 'gateback', textContent: '‹ Menu' })
  back.onclick = e => { e.stopPropagation(); set(sessionStorage, 'brainblox-gate', ''); gate.hidden = false }
  gate.onclick = e => {
    e.stopPropagation()
    const g = e.target.closest('button')?.dataset.g
    if (g === 'ai') location.href = 'app.html#assistant'
    if (g !== 'play' && g !== 'city') return
    // the two games have their own worlds, so changing between the two loads the page again
    const want = g === 'city' ? 'city' : 'off', now = get(localStorage, 'brainblox-hunt-mode') || 'off'
    set(sessionStorage, 'brainblox-gate', 'play')
    if (want === now) gate.hidden = true
    else { set(localStorage, 'brainblox-hunt-mode', want); location.reload() }
  }
  gate.hidden = get(sessionStorage, 'brainblox-gate') === 'play'
  document.body.append(gate)
  document.getElementById('start').append(back)
})()
