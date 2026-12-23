// Fixed answers, used by serve.mjs and by the hosted page.
export const ABOUT = 'Brainblox is a Solana-themed game where you walk inside an AI: the model file is cut into bytes and every block is one byte. It runs on your own computer. Its pieces are stored on Solana Edgenet in transactions signed with ML-DSA-44, a post-quantum signature.'
export const SYSTEM = 'You are the guide inside a game called Brainblox. Answer in one to three short sentences of plain text. Facts about the game: ' + ABOUT + ' There is no Brainblox currency or token. You are a small offline model: for facts about people, dates or history outside the game, say you are not sure unless you really know. Never guess names.'
export const FIXED = [
  [/\b(what('s| is| are)?|apa( itu)?|jelasin|explain)\b.*\b(brain ?blox|this( game| project| company)?)\b|\b(what|which) (company|project|game)\b|\b(brain ?blox|game ini|ini) (itu )?(apa|apaan)\b/i,
    ABOUT],
  [/\b(who (made|built|build|created|create|makes) (you|u|this( game)?)\b|who('s| is) your (creator|maker)|siapa (yang )?(buat|bikin|membuat|ciptakan) ?(kamu|lu|lo|elu|game ini)\b|(kamu|lu|lo|elu) (di)?(buat|bikin) siapa)/i,
    'Brainblox built me into this game.'],
  [/^\s*(who are (you|u)|(kamu|lu|lo) siapa|siapa (kamu|lu|lo))\W*$/i, 'I am the guide in Brainblox, a game by Brainblox.'],
  // A 0.8B model makes up who founded what, so the common crypto facts are answered here.
  [/\b(who|siapa)\b.*\bsolana\b|\bsolana\b.*\b(founder|creator|pendiri|pencipta|dibuat|dibikin)\b/i,
    'Solana was founded by Anatoly Yakovenko, who wrote its whitepaper in 2017; Raj Gokal co-founded Solana Labs with him. The network launched in 2020.'],
  [/\b(who|siapa)\b.*\bbitcoin\b|\bbitcoin\b.*\b(founder|creator|pendiri|pencipta|dibuat|dibikin)\b/i,
    'Bitcoin was created by Satoshi Nakamoto, a pseudonym: the whitepaper came out in 2008 and the network started in January 2009. Nobody knows for sure who Satoshi is.'],
  [/\b(who|siapa)\b.*\b(ethereum|eth)\b|\b(ethereum)\b.*\b(founder|creator|pendiri|pencipta|dibuat|dibikin)\b/i,
    'Ethereum was proposed by Vitalik Buterin in 2013 and launched in 2015, with co-founders including Gavin Wood.'],
  [/\b(who|siapa)\b.*\b(dogecoin|doge)\b|\b(dogecoin)\b.*\b(founder|creator|pendiri|pencipta|dibuat|dibikin)\b/i,
    'Dogecoin was created in December 2013 by Billy Markus and Jackson Palmer, as a joke based on the Doge meme.'],
  [/\b(what('s| is)|apa( itu)?|jelasin|explain)\b.*\bsolana\b|\bsolana\b.*\b(itu apa|apaan|apa itu)\b/i,
    'Solana is a fast, low-fee blockchain. It uses proof of stake together with proof of history, a running clock that orders transactions, and SOL is its token.'],
  [/\b(what|which) (ai )?model\b.*\b(you|u)\b|\bare you qwen\b/i, 'I run on Qwen, a model by Alibaba, on your own computer.'],
]

// When a player says the guide got it wrong, answer with a joke instead of arguing.
export const COMPLAINT = /\b(wrong|incorrect|not true|nonsense|stupid|dumb|liar|you lie|makes no sense|that's not|salah|ngaco|ngawur|bodoh|tolol|bego|goblok|asu|bohong)\b/i
export const JOKES = [
  "Fair. I am 0.8 billion parameters living inside a block game. Some of my neurons are still made of dirt.",
  "You caught me. I was reading the map upside down. In my defence, every block looks like a byte to me.",
  "Oops. That answer came from a block I forgot to repair. Press R and help me fix my brain?",
  "Small model, big confidence. Let me try again, and you can double-check me with the sha256 panel.",
  "I'm a tiny AI stored on a test network. Honestly, I'm amazed I can talk at all.",
]
