// Brainblox is played offline: before the game starts, the player turns off the internet.
// The internet is needed again only to sync XP.
const css = `
#off{position:fixed;inset:0;z-index:100;background:#F4F1FF;color:#1E1650;font-family:Pixel,monospace;display:flex;align-items:center;justify-content:center;padding:18px}
#off .box{width:min(680px,100%);background:#fff;border:3px solid #1E1650;box-shadow:8px 8px 0 #1E1650;padding:22px 24px;text-align:center}
#off h2{font-size:clamp(28px,5vw,42px);line-height:1;margin:6px 0}
#off .s{font-size:20px;color:#4b3f75;margin:0 0 6px}
#off .net{display:inline-block;padding:4px 14px;border:3px solid #1E1650;font-size:24px;margin:8px 0}
#off .net.on{background:#FFE98A}#off .net.off{background:#9dffbe}
#off button{font:inherit;font-size:26px;padding:8px 26px;margin:10px 6px 0;border:3px solid #1E1650;background:#3B2FC9;color:#fff;box-shadow:4px 4px 0 #1E1650;cursor:pointer}
#off button:disabled{opacity:.45;cursor:default}`

export function askOffline(first) {
  return new Promise(resolve => {
    const st = document.createElement('style'); st.textContent = css; document.head.append(st)
    const root = document.createElement('div'); root.id = 'off'; document.body.append(root)
    root.innerHTML = `<div class="box">
      <p class="s">${first}</p>
      <h2>Now turn off your internet.</h2>
      <p class="s">Wi-Fi off, or airplane mode. Then play: nothing here needs the network. You only turn it back on to sync your XP.</p>
      <div class="net on" id="offNet">You are online</div><br>
      <button id="offPlay" disabled>Play offline</button></div>`
    const net = root.querySelector('#offNet'), play = root.querySelector('#offPlay')
    const check = () => { const off = !navigator.onLine; net.className = 'net ' + (off ? 'off' : 'on'); net.textContent = off ? 'Offline. Nice.' : 'You are online'; play.disabled = !off }
    addEventListener('online', check); addEventListener('offline', check); check()
    play.onclick = () => { removeEventListener('online', check); removeEventListener('offline', check); root.remove(); st.remove(); resolve() }
  })
}
