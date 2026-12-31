# Everything BRC understands. Change the words here, then run:  python3 words.py
# It writes model/wake.txt, model/commands.txt and model/answers.txt in the spelling the voice model expects.
# Tip: longer phrases are understood better, and two phrases that sound alike get mixed up: "fuel break" is often heard as "food break",
# so the app teaches "low on fuel". "@tyre" and so on are the names of the signs.
import struct, os
WAKE = {'hey': [('HEY BUDDY', .02, 5), ('LISTEN BUDDY', .02, 5)]}  # how sure it must be, and how much help the phrase gets
COMMANDS = {
    'fuel': ['LOW ON FUEL', 'I NEED FUEL', 'FUEL BREAK', 'FUEL STOP', 'PETROL PUMP', 'PETROL BREAK', 'FUEL IS LOW', 'PETROL IS LOW'], 'five': ['FIVE MINUTE BREAK', 'SHORT BREAK'], 'wash': ['TOILET BREAK', 'WASHROOM BREAK'],
    'food': ['FOOD BREAK', 'LUNCH BREAK', 'FOOD STOP'], 'chai': ['TEA BREAK', 'CHAI STOP', 'CHAI BREAK', 'TEA STOP'], 'water': ['WATER BREAK', 'DRINK WATER'],
    'photo': ['PHOTO STOP', 'TAKE A PHOTO', 'PHOTO BREAK'], 'tyre': ['TIRE CHECK', 'CHECK THE TIRES'], 'slow': ['SLOW DOWN', 'GO SLOW'], 'hole': ['BAD ROAD', 'POTHOLES'],
    'cow': ['ANIMAL ON THE ROAD', 'ANIMALS AHEAD'], 'jam': ['TRAFFIC AHEAD', 'TRAFFIC JAM'], 'rain': ['RAIN AHEAD', 'IT IS RAINING'], 'slip': ['SLIPPERY ROAD', 'ROAD IS SLIPPERY'],
    'cam': ['SPEED CAMERA', 'CAMERA AHEAD'], 'cop': ['POLICE AHEAD', 'COPS AHEAD'], 'roll': ['ROLL CALL', 'IS EVERYONE OKAY'], 'ready': ['READY TO GO', 'I AM READY', 'EVERYONE READY'], 'way': ['WHICH WAY', 'WHICH WAY DID THEY GO', 'WHERE DID THEY GO', 'WHERE IS THE GROUP'], 'wait': ['WAIT FOR ME', 'PLEASE WAIT'],
    'regroup': ['REGROUP', 'COME TOGETHER'], 'left': ['TURN LEFT'], 'right': ['TURN RIGHT'], 'uturn': ['WRONG WAY', 'TURN BACK'], 'flat': ['PUNCTURE', 'FLAT TIRE'],
    'bike': ['BIKE PROBLEM', 'BREAKDOWN'], 'ill': ['FEELING UNWELL', 'FEELING SICK'], 'mute': ['MUTE ME'], 'unmute': ['UNMUTE ME'],
    'help': ['I NEED HELP', 'MAYDAY MAYDAY', 'MAYDAY', 'HELP ME', 'GET HELP'], 'cancel': ['CANCEL THAT', 'CANCEL MESSAGE'],
    'again': ['SAY AGAIN', 'SAY THAT AGAIN', 'REPEAT THAT', 'WHAT DID THEY SAY', 'PLAY THAT AGAIN', 'HEAR AGAIN', 'HEAR THAT AGAIN']}
# only while BRC asks "Are you OK?" after a fall. "Fine" stops a mayday, so it must be much clearer (#) than "help"
ANSWERS = {'help': ['I NEED HELP', 'MAYDAY MAYDAY', 'MAYDAY', 'HELP ME', 'GET HELP'], 'fine': [('I AM FINE', .25, 0), ('I AM OKAY', .25, 0)]}

here = os.path.dirname(os.path.abspath(__file__))
def pieces(b):  # reads the list of word pieces and their scores from bpe.model
    i = 0; out = {}
    def var(i):
        n = s = 0
        while True:
            c = b[i]; i += 1; n |= (c & 127) << s; s += 7
            if c < 128: return n, i
    while i < len(b):
        k, i = var(i)
        if k & 7 == 2:
            n, i = var(i); e = i + n
            if k >> 3 == 1:
                j = i; p = ''; sc = 0.0
                while j < e:
                    t, j = var(j)
                    if t >> 3 == 1: l, j = var(j); p = b[j:j + l].decode(); j += l
                    elif t & 7 == 5: sc = struct.unpack('<f', b[j:j + 4])[0]; j += 4
                    else: _, j = var(j)
                out[p] = sc
            i = e
        elif k & 7 == 0: _, i = var(i)
        else: i += 4 if k & 7 == 5 else 8
    return out
P = pieces(open(here + '/bpe.model', 'rb').read())
def split(text):  # the likeliest way to cut each word into pieces
    r = []
    for w in text.upper().split():
        t = '▁' + w; best = [(0, None)] + [(-1e9, None)] * len(t)
        for b in range(1, len(t) + 1):
            for a in range(max(0, b - 16), b):
                q = t[a:b]
                if q in P and best[a][0] + P[q] > best[b][0]: best[b] = (best[a][0] + P[q], a)
        o = []; b = len(t)
        while b: a = best[b][1]; o.append(t[a:b]); b = a
        r += o[::-1]
    return ' '.join(r)
def save(name, d):
    with open(f'{here}/model/{name}', 'w') as f:
        for k, l in d.items():
            for i, p in enumerate(l): t, need, more = p if isinstance(p, tuple) else (p, 0, 0); f.write(split(t) + (f' :{more}' if more else '') + (f' #{need}' if need else '') + f' @{k}.{i}\n')
def whole(d):  # after "Hey buddy", BRC listens for the whole sentence: "hey buddy fuel break"
    both = lambda p: [(f'{w[0]} {p[0]}', *p[1:]) if isinstance(p, tuple) else f'{w[0]} {p}' for w in WAKE['hey']]
    return {k: [x for p in l for x in both(p)] for k, l in d.items()}
if __name__ == '__main__': save('wake.txt', WAKE); save('commands.txt', whole(COMMANDS)); save('answers.txt', whole(ANSWERS)); print('Saved', sum(map(len, COMMANDS.values())), 'phrases')
