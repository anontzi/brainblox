// Coins whose picture is not shown in the city or the coin lists: a ticker or a mint address. The coin keeps its
// building and its name; only the picture is swapped for the plain Brainblox block.
export const HIDDEN = ['LEANUS']
export const coinImage = c => HIDDEN.includes(c.symbol) || HIDDEN.includes(c.mint) ? 'icon-192.png' : c.image
