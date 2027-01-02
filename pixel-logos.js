// Token and coin logos in the retro look: the real picture, drawn on a very small canvas and shown with hard pixels.
// Only what is on screen changes; the logo file itself is never altered.
export function pixel(img, size = 20) {
  const c = document.createElement('canvas'); c.width = c.height = size
  const w = img.naturalWidth || size, h = img.naturalHeight || size, s = Math.min(w, h)
  c.getContext('2d').drawImage(img, (w - s) / 2, (h - s) / 2, s, s, 0, 0, size, size)
  return c
}

/** Every logo <img> the pages put on screen is swapped for its pixel version once it has loaded. */
export function pixelLogos() {
  document.addEventListener('load', e => {
    const img = e.target; if (!img.matches?.('.tk img, .coin img, .logobox img')) return
    const c = pixel(img); c.className = img.className
    if (img.alt) { c.setAttribute('role', 'img'); c.setAttribute('aria-label', img.alt) }
    img.replaceWith(c)
  }, true)
}
