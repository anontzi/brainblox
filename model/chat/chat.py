# Talk to Q404 Chat in the terminal: python3 model/chat/chat.py
from train import load, reply
p = load()
print('Q404 Chat. Ask about Brainblox. Empty line to quit.')
while (q := input('you: ').strip()):
    print('q404:', reply(p, q))
