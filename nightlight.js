// Day and night in Online City follow UTC, so every player sees the same sky at the same moment.
// Night runs from 18:00 to 06:00 UTC, with an hour of dusk and dawn around each end.
export const night = { v: 0 }          // 0 day … 1 night
export const glows = new Set()         // materials that light up after dark: userData.glow = [by day, at night]

const ease = t => { const k = Math.min(1, Math.max(0, t)); return k * k * (3 - 2 * k) }
/** How dark it is at UTC hour `h` (0–24). */
export const nightAt = h => h < 12 ? 1 - ease(h - 5.5) : ease(h - 17.5)
const forced = typeof location === 'object' ? new URLSearchParams(location.search).get('utc') : null   // ?utc=23 to look at any hour
export function utcHour(d = new Date()) { return forced !== null ? Number(forced) : d.getUTCHours() + d.getUTCMinutes() / 60 }

export function addGlow(material, day, dark) { material.userData.glow = [day, dark]; material.emissiveIntensity = day + (dark - day) * night.v; glows.add(material) }
export function setNight(v) {
  night.v = v
  for (const m of glows) m.emissiveIntensity = m.userData.glow[0] + (m.userData.glow[1] - m.userData.glow[0]) * v
}
