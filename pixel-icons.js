// Small pixel pictures for the game's own buttons, drawn from letter grids: one letter is one pixel.
const INK = { k: '#1E1650', w: '#ffffff', y: '#FFD23F', o: '#E8871E', v: '#6C5CE7', l: '#B7AEF7', g: '#2FAE66', r: '#E8336F', s: '#F2B880', b: '#3B82F6', d: '#8B93A7', m: '#C9CEDA' }
export const svg = rows => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${rows[0].length} ${rows.length}" shape-rendering="crispEdges">${rows.map((row, y) => [...row].map((c, x) => INK[c] ? `<rect x="${x}" y="${y}" width="1.02" height="1.02" fill="${INK[c]}"/>` : '').join('')).join('')}</svg>`
export const url = rows => `url("data:image/svg+xml,${encodeURIComponent(svg(rows))}")`
export const ICONS = {
  walk: ['....kkkk....', '....kssk....', '....kssk....', '...kkkkkk...', '..krrrrrrk..', '..kskrrksk..', '..kk.rrk.kk.', '....kbbk....', '...kbbbbk...', '...kbk.kbk..', '..kbk...kbk.', '..kkk...kkk.'],
  mission: ['.....kk.....', '....kyyk....', '....kyyk....', 'kkkkkyykkkkk', 'kyyyyyyyyyyk', '.kyyyyyyyyk.', '..kyyyyyyk..', '..kyyyyyyk..', '.kyyykkyyyk.', '.kyyk..kyyk.', 'kyyk....kyyk', 'kkk......kkk'],
  map: ['............', 'kkk.....kkk.', 'kggkkkkkggk.', 'kgggkwwkggk.', 'kggbkwwkbgk.', 'kgbbkwrkbgk.', 'kbbgkrrkggk.', 'kbggkwrkggk.', 'kgggkwwkgbk.', 'kggkkkkkbbk.', 'kkk.....kkk.', '............'],
  block: ['.....kk.....', '...kkllkk...', '.kkllllllkk.', 'kllllllllllk', 'kvkkllllkkmk', 'kvvvkkkkmmmk', 'kvvvvkkmmmmk', 'kvvvvkkmmmmk', 'kvvvvkkmmmmk', '.kkvvkkmmkk.', '...kkkkkk...', '.....kk.....'],
  card: ['.kkkkkkkkk..', '.kwwwwwwwk..', '.kwwwywwwk..', '.kwwyyywwk..', '.kwyyyyywk..', '.kwwyyywwk..', '.kwyywyywk..', '.kwwwwwwwk..', '.kwvvvvvwk..', '.kwwwwwwwk..', '.kkkkkkkkk..', '............'],
  more: ['............', '.kkkk..kkkk.', '.kvvk..kvvk.', '.kvvk..kvvk.', '.kkkk..kkkk.', '............', '............', '.kkkk..kkkk.', '.kvvk..kvvk.', '.kvvk..kvvk.', '.kkkk..kkkk.', '............'],
  less: ['............', '.kk......kk.', '.kkk....kkk.', '..kkk..kkk..', '...kkkkkk...', '....kkkk....', '....kkkk....', '...kkkkkk...', '..kkk..kkk..', '.kkk....kkk.', '.kk......kk.', '............'],
  menu: ['............', 'kkkkkkkkkkkk', 'kkkkkkkkkkkk', '............', '............', 'kkkkkkkkkkkk', 'kkkkkkkkkkkk', '............', '............', 'kkkkkkkkkkkk', 'kkkkkkkkkkkk', '............'],
  safe: ['.kkkkkkkkkkkkkkkkkk.', 'kmmmmmmmmmmmmmmmmmmk', 'kmddddddddddddddddmk', 'kmdkkkkkkkkkkkkkkdmk', 'kmdkvvvvvvvvvvvvkdmk', 'kmdkvllllllllllvkdmk', 'kkkkvvvvvvvvvvvvkdmk', 'kmmkvvvkkkkvvvvvkdmk', 'kkkkvvkyyyykvvwvkdmk', 'kmdkvkyykkyykvwvkdmk', 'kmdkvkyykkyykvwvkdmk', 'kkkkvvkyyyykvvwvkdmk', 'kmmkvvvkkkkvvvvvkdmk', 'kkkkvvvvvvvvvvvvkdmk', 'kmdkvvvvvvvvvvvvkdmk', 'kmdkkkkkkkkkkkkkkdmk', 'kmddddddddddddddddmk', 'kmmmmmmmmmmmmmmmmmmk', '.kkkkkkkkkkkkkkkkkk.', '..kddk........kddk..'],
  gear: ['......kkkk......', '..kk..kyyk..kk..', '.kyykkkyykkkyyk.', '.kyyyyyyyyyyyyk.', '..kyyyyyyyyyyk..', '..kyyykkkkyyyk..', 'kkkyyk....kyykkk', 'kyyyyk....kyyyyk', 'kyyyyk....kyyyyk', 'kkkyyk....kyykkk', '..kyyykkkkyyyk..', '..kyyyyyyyyyyk..', '.kyyyyyyyyyyyyk.', '.kyykkkyykkkyyk.', '..kk..kyyk..kk..', '......kkkk......'],
}
