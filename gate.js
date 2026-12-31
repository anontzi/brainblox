// The first screen on every device: NFT Card Hunt or the offline game. Phones and tablets also get the AI on its own page.
// Spark is inside both games (press T), so a computer does not need the third choice.
;(() => {
  const phone = matchMedia('(pointer: coarse)').matches
  const get = (s, k) => { try { return s.getItem(k) } catch { return null } }, set = (s, k, v) => { try { s.setItem(k, v) } catch {} }
  const gate = document.createElement('div')
  gate.id = 'gate'
  gate.innerHTML = '<div class="gtop"><a href="app.html" aria-label="Back to Home" style="text-decoration:none;color:inherit;margin-right:6px">‹</a><img src="logo.svg" width="34" height="37" alt=""><b>Brainblox</b></div>' +
    '<div class="gopts"><button data-g="hunt" disabled><b>NFT Card Hunt</b><span>Online. Find letters, claim an NFT card</span><small>A small server keeps the letter positions hidden and checks your finds</small><em>Coming soon</em></button>' +
    '<button data-g="play"><b>Offline Game + XP</b><span>Explore the world and earn XP, no internet needed</span><em>Play</em></button>' +
    (phone ? '<button data-g="ai"><b>AI Spark</b><span>Chat and swap with Q404 Spark, you check and sign</span><em>Open</em></button>' : '') + '</div>'
  // while the player is in the game, a small button on the start screen brings the menu back
  const back = Object.assign(document.createElement('button'), { id: 'gateback', textContent: '‹ Menu' })
  back.onclick = e => { e.stopPropagation(); set(sessionStorage, 'brainblox-gate', ''); gate.hidden = false }
  let away = ''
  gate.onclick = e => {
    e.stopPropagation()
    const g = e.target.closest('button')?.dataset.g
    if (g === 'ai') location.href = 'app.html#assistant'
    if (g !== 'play' && g !== 'hunt') return
    if (g === 'hunt' && away) return void (location.href = away)
    // the hunt has its own world, so changing between the two loads the page again
    const want = g === 'hunt' ? 'nft' : 'off', now = get(localStorage, 'brainblox-hunt-mode') || 'off'
    set(sessionStorage, 'brainblox-gate', 'play')
    if (want === now) gate.hidden = true
    else { set(localStorage, 'brainblox-hunt-mode', want); location.reload() }
  }
  gate.hidden = get(sessionStorage, 'brainblox-gate') === 'play'
  document.body.append(gate)
  document.getElementById('start').append(back)
  // Card Hunt opens by itself once a hunt server answers: at this address, or at hunt.brainblox.world.
  // (the server takes only POST, so it says 405 to this; a plain web host says 404)
  const answers = url => fetch(url).then(r => r.status === 405, () => false)
  const open = () => { const b = gate.querySelector('[data-g=hunt]'); b.disabled = false; b.querySelector('em').textContent = 'Join' }
  answers('api/session').then(here => {
    if (here) return open()
    answers('https://hunt.brainblox.world/api/session').then(there => {
      if (!there) return
      // the hunt is played on brainblox.world, so keys and items stay in one place: the terminal version sends you there
      if (!/^(www\.)?brainblox\.world$/.test(location.hostname)) away = 'https://brainblox.world/play.html'
      open()
    })
  })
})()
