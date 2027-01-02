// The shape of each billboard, shared by the city and the upload form. #1 to #5 are videotrons; the other 15 are banners.
const WIDE = { name: 'wide', w: 10, h: 5, px: 1024, py: 512 }
const SQUARE = { name: 'square', w: 7, h: 7, px: 768, py: 768 }
const TALL = { name: 'tall', w: 5.4, h: 8.1, px: 640, py: 960 }
// #1 is the big videotron in front of the start point
const HERO = { name: 'wide', w: 18, h: 9, px: 1024, py: 512, lift: 2.5 }
const BIG = { name: 'wide', w: 14, h: 7, px: 1024, py: 512, lift: 1 }
export const VIDEOTRONS = 5
export const shapeOf = slot => slot === 0 ? HERO : slot < VIDEOTRONS ? BIG : [WIDE, SQUARE, WIDE, TALL, WIDE][slot % 5]
/** The price of an empty slot in BBLX. */
export const entryOf = slot => slot === 0 ? 100_000 : slot < VIDEOTRONS ? 50_000 : 25_000
