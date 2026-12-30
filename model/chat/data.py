# Training data for Q404 Chat: questions people ask about Brainblox, and the one right answer to each.
import random, re
T = {
'hello': ("hai|heya|howdy|good afternoon|hello there|hi|hello|hey|yo|gm|good morning|good evening|hi there|hello q404|hey bot|whats up|sup", "Hey! I am Q404 Chat. Ask me about Brainblox or the card hunt."),
'bye': ("bye|goodbye|see you|gn|good night|later|see ya", "See you. Happy hunting!"),
'thanks': ("thanks|thank you|thx|ty|nice thanks|cool thank you|appreciate it", "You are welcome."),
'who': ("your name|what is your name|are you chatgpt|are you qwen|who are you|what are you|what is q404|are you an ai|are you a bot|what model is this|tell me about yourself|who made you", "I am Q404 Chat, a small model made by Brainblox and trained from scratch. I only know about Brainblox."),
'can': ("i need help|what are you for|what can you do|how can you help|help|help me|what do you know|what can i ask you", "I can tell you how to play, how the card hunt works and how to start a swap."),
'game': ("brainblox|what do you do in this game|is this like minecraft|what kind of game is this|what is brainblox|what is this game|tell me about brainblox|explain brainblox|what is this place|what is this world", "Brainblox is a voxel game. The world you walk in is built from the bytes of an AI model."),
'block': ("what is a block|what are the blocks|what do the blocks mean|why are there so many blocks", "One block is one byte of the model."),
'move': ("walk|how to move|which buttons move me|i cannot move|how do i move|how to walk|what are the controls|controls|how do i play|how to play|which keys do i use|keyboard controls", "Move with W A S D, hold Shift to run and use the mouse to look around."),
'jump': ("how do i jump|how to jump|which key is jump", "Press Space to jump."),
'fly': ("flying|fly mode|how do i get in the air|how do i fly|can i fly|how to fly|which key to fly", "Press Space twice to fly. You cannot search for cards while flying."),
'run': ("how do i run|how to sprint|can i go faster|how to move faster", "Hold Shift to run."),
'view': ("how do i change the view|third person|first person|how to switch camera", "Press V to change the view."),
'char': ("how do i change character|can i change my skin|how to pick another character", "Press C to change your character."),
'hunt': ("card hunt|hunt|how to join the hunt|how do i join|nft hunt|pokemon hunt|what is the card hunt|how does the hunt work|tell me about the hunt|explain the card hunt|what is the nft hunt|how does card hunt work", "Real graded cards are hidden in the world as NFTs. Find one, claim it and it is sent to your wallet."),
'where': ("find card|where card|help me find a card|location of the card|tell me where it is|which direction|where is the card|where are the cards|give me a hint|any hint|hint please|which way is the card|show me the card|how far is the card|where can i find a card", "There are no hints. Walk around and look for the card with your own eyes."),
'claim': ("claim|claim card|how to get my prize|how do i take the card|how to receive the card|how do i claim|how to claim a card|how do i get the card|i found a card what now|what do i press to claim|claim button", "Stand next to the card until the light shows, press G and paste your wallet address."),
'connect': ("connect wallet|should i connect phantom|does it need phantom|do you take my wallet|do i need to connect my wallet|wallet connect|do i sign anything|do i have to connect|is wallet connect needed", "No. You never connect or sign anything. You only paste your wallet address."),
'hold': ("bblx requirement|minimum bblx|how much do i need to hold|token requirement|is 1 million enough|how much bblx do i need|do i need bblx|what is the minimum to claim|how many tokens do i need|minimum holding|can i claim without bblx", "For the first special event your wallet needs to hold 1.5 million BBLX to claim."),
'days': ("duration|how long|when is the end|how long is the hunt|how many days|how long does the event last|when does the hunt end", "The first special event runs for 3 days."),
'when': ("start date|when start|can i play the hunt now|has it started|when is the hunt|when does it start|is the hunt open|is it live|release date|when launch", "The card hunt is coming soon. Watch the Brainblox account on X for the date."),
'cards': ("prize|pokemon cards|are these real pokemon cards|what nft do i get|what cards are there|which cards can i win|are the cards real|what is the prize|what do i win", "The prizes are real graded Pokemon cards from Collector Crypt, held as NFTs."),
'safe': ("is this a scam|audit|is it audited|can i see the code|github|is it safe|is the contract verified|is the hunt safe|can i trust this|where is the contract", "The hunt contract is on Solana mainnet with a verified build and public code. It is not audited."),
'seed': ("private key|seed phrase|do you want my secret words|do you need my seed phrase|should i share my private key|someone asked for my seed phrase|can i send you my private key|here is my seed phrase", "Never share your seed phrase or private key with anyone. We never ask for it."),
'swap': ("swap|swap sol|i want usdc|exchange my sol|how do i swap|i want to swap|how to trade|can i swap here|how to buy usdc with sol", "Type an order like: swap 0.5 SOL to USDC."),
'price': ("price|price of bblx|to the moon|will it pump|what is the price|will bblx go up|should i buy|is bblx a good investment|price prediction|wen moon", "I do not give prices or financial advice."),
'other': ("what is the weather|who is the president|tell me a joke|write me a poem|what is two plus two|what is bitcoin|do you like pizza|what time is it|who won the game|translate this|how to cook rice|what is the capital of france", "I only know about Brainblox. Try asking about the game or the card hunt."),
}
PRE = ['', '', '', 'hey ', 'hi ', 'so ', 'pls ', 'q404 ', 'um ', 'ok ', 'bro ', 'yo ']
POST = ['', '', '', ' ?', ' please', ' pls', ' bro', ' here', ' in this game', ' ??', ' !']
def clean(s): return re.sub(r'\s+', ' ', re.sub(r"[^a-z0-9.?!,: ]", '', s.lower())).strip()
def pairs():
    for key, (qs, a) in T.items():
        for q in qs.split('|'):
            yield key, q, a
def sample(rng):
    qs, a = T[rng.choice(list(T))]
    q = rng.choice(PRE) + rng.choice(qs.split('|')) + rng.choice(POST)
    if rng.random() < .15:   # a dropped word now and then
        w = q.split()
        if len(w) > 3: w.pop(rng.randrange(len(w))); q = ' '.join(w)
    return clean(q), a

def typo(w, rng):
    if len(w) < 3: return w
    i = rng.randrange(len(w) - 1); k = rng.randrange(5)
    if k == 0: return w[:i] + w[i+1:]
    if k == 1: return w[:i] + w[i+1] + w[i] + w[i+2:]
    if k == 2: return w[:i] + w[i] + w[i:]
    if k == 3: return w[:i] + rng.choice('abcdefghijklmnopqrstuvwxyz') + w[i+1:]
    return w[0] + re.sub('[aeiou]', '', w[1:], count=1)
