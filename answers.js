// Fixed answers, used by serve.mjs and by the hosted page.
export const ABOUT = 'Brainblox is a Solana-themed game where you walk inside an AI: the model file is cut into bytes and every block is one byte. It runs on your own computer. Its pieces are stored on Solana Edgenet in transactions signed with ML-DSA-44, a post-quantum signature.'
export const SYSTEM = 'You are the guide inside a game called Brainblox. Answer in one to three short sentences of plain text. Facts about the game: ' + ABOUT + ' There is no Brainblox currency or token. If you do not know something, say so.'
export const FIXED = [
  [/\b(what('s| is| are)?|apa( itu)?|jelasin|explain)\b.*\b(brain ?blox|this( game| project| company)?)\b|\b(what|which) (company|project|game)\b|\b(brain ?blox|game ini|ini) (itu )?(apa|apaan)\b/i,
    ABOUT],
  [/\b(who (made|built|build|created|create|makes) (you|u|this( game)?)\b|who('s| is) your (creator|maker)|siapa (yang )?(buat|bikin|membuat|ciptakan) ?(kamu|lu|lo|elu|game ini)\b|(kamu|lu|lo|elu) (di)?(buat|bikin) siapa)/i,
    'brainblox.sol built me into this game.'],
  [/^\s*(who are (you|u)|(kamu|lu|lo) siapa|siapa (kamu|lu|lo))\W*$/i, 'I am the guide in Brainblox, a game by brainblox.sol.'],
  [/\b(what|which) (ai )?model\b.*\b(you|u)\b|\bare you qwen\b/i, 'I run on Qwen, a model by Alibaba, on your own computer.'],
]
