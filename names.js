// Player names shown to others in Online City. The game checks a name before saving it, and the relay checks again.
export const cleanNick = s => String(s || '').normalize('NFKC').replace(/\s+/g, ' ').trim()

const INSIDE = ['admin', 'brainblox', 'official', 'support', 'moderator', 'fuck', 'shit', 'nigg', 'bitch', 'cunt', 'anjing', 'kontol', 'memek', 'ngentot', 'bangsat', 'pepek']
const EXACT = ['mod', 'team', 'dev', 'staff', 'system']

/** Why a name is refused, or '' when it is fine. */
export function nickProblem(text) {
  const nick = cleanNick(text)
  if (!/^[A-Za-z0-9 _-]{3,16}$/.test(nick)) return '3 to 16 letters or numbers'
  // look-alike digits count as the letters they imitate
  const plain = nick.toLowerCase().replace(/[ _-]/g, '').replace(/[01345]/g, d => ({ 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's' })[d])
  if (INSIDE.some(w => plain.includes(w)) || EXACT.includes(plain) || plain.length < 2) return 'That name is not allowed'
  return ''
}
