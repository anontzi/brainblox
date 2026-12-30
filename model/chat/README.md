# Q404 Chat (first version)

A small chat model for questions about Brainblox and the card hunt, in English. It is trained from random weights,
with no other model underneath: 1,167,232 parameters, 2.3 MB as 16-bit weights (`q404chat.npz`).

**It is not in the game yet.** It does not replace Q404-0.1, which still reads swap orders.

## What it does
It reads each word as groups of letters, so a typo still looks almost like the right word, and writes one of the
answers it learned. It knows only the topics in `data.py`. It has no general knowledge and no internet access.

## How well it does
30 of 34 questions it never saw in training (new wording and typos, `unseen.py`). The misses include
`who r u` and `how do i mvoe around`, so it can still give a wrong answer with confidence.

## Run and train
```
pip install "jax[cpu]" numpy
python3 model/chat/chat.py    # talk to it
python3 model/chat/train.py   # train again, about five minutes on two CPU cores
```
