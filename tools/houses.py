#!/usr/bin/env python3
"""Turns the street survey of the poblacion (free words and rough numbers) into data/houses.json, which js/houses.js reads.
python3 tools/houses.py <survey folder> [out.json] [long.json]     prints a report; the words it did not understand go to houses-unknown.txt in the system's temporary folder.
The survey is houses.json if it exists, else sv1.json to sv8.json; photos1.json, photos2.json and videoB.json add detail and newer states.
fixes*.json in the same folder correct it: {"<id>": {fields that replace those of the record, or "gone": true, or "rect": [x, z, half a, half d, turn] where the footprint lies wrong}, "trees": [[x, z, model, size]], "footprints": [notes that replace those of the survey for the same place]}; an id is a building number, or "x,z" of the middle of an added building."""
import collections, colorsys, glob, json, math, os, re, sys, tempfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
KX, KY, LO, LA = 108021.95, 110638.86, 121.5913, 14.0256
load = lambda *p: json.load(open(os.path.join(*p)))
clamp = lambda v, a, b: max(a, min(b, v))

# ---------- the map: footprints with their walls as js/city.js numbers them, and the streets
def side(a, b):
    L = math.hypot(b[0] - a[0], b[1] - a[1]) or 1e-3; tx, tz = (b[0] - a[0]) / L, (b[1] - a[1]) / L
    return dict(x=a[0], z=a[1], tx=tx, tz=tz, nx=-tz, nz=tx, L=L, mx=(a[0] + b[0]) / 2, mz=(a[1] + b[1]) / 2)
def rect_ring(r):
    x, z, a, d, t = r; c, s = math.cos(t), math.sin(t); return [(x + u * c - v * s, z + u * s + v * c) for u, v in ((-a, d), (a, d), (a, -d), (-a, -d))]
def ring_walls(q):
    n = len(q); s = sum(q[i - 1][0] * q[i][1] - q[i][0] * q[i - 1][1] for i in range(n))
    return [side(q[(n - 1 - i + 1) % n], q[n - 1 - i]) if s > 0 else side(q[i], q[(i + 1) % n]) for i in range(n)]
class Place:                                        # a footprint: its walls, corners and centre
    def __init__(s, rect=None, ring=None):
        s.rect, s.ring = rect, ring or rect_ring(rect); q = s.ring; s.walls = [side(q[i], q[(i + 1) % 4]) for i in range(4)] if rect else ring_walls(ring)
        s.x, s.z = (rect[0], rect[1]) if rect else (sum(p[0] for p in q) / len(q), sum(p[1] for p in q) / len(q))
    def letters(s, at):                             # the walls f r b l when wall `at` is the front
        if s.rect: return {k: s.walls[(at + i) % 4] for i, k in enumerate('frbl')}
        f = s.walls[at]; out = {'f': f}
        for k, (x, z) in dict(r=(f['tx'], f['tz']), b=(-f['nx'], -f['nz']), l=(-f['tx'], -f['tz'])).items():
            c = [w for w in s.walls if w is not f and w['nx'] * x + w['nz'] * z > .707]
            if c: out[k] = max(c, key=lambda w: w['L'])
        return out
def buildings():
    out = []
    for r in load(ROOT, 'data/buildings.json'):
        if len(r) == 8: out.append(Place(rect=[r[3] / 10, r[4] / 10, r[5] / 20, r[6] / 20, math.radians(r[7])]))
        else:
            q, x, z = [], 0, 0
            for i in range(3, len(r), 2): x += r[i]; z += r[i + 1]; q.append((x / 10, z / 10))
            out.append(Place(ring=q))
    return out
def roads():
    R = load(ROOT, 'data/roads.json'); out = []
    for k, r in enumerate(R[1:]):
        x = z = 0; q = []
        for i in range(6, len(r), 3): x += r[i]; z += r[i + 1]; q.append((x / 10, z / 10))
        X, Z = zip(*q); out.append(dict(way=k, cls=r[0], name=R[0][r[1]], hw=r[2] / 20, p=q, box=(min(X), min(Z), max(X), max(Z))))
    return out
def on_line(q, x, z):                               # nearest point of a line: distance, point, metres along it, direction
    best, m = None, 0
    for a, b in zip(q, q[1:]):
        dx, dz = b[0] - a[0], b[1] - a[1]; L = math.hypot(dx, dz) or 1e-6; t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (L * L), 0, 1); px, pz = a[0] + dx * t, a[1] + dz * t; d = math.hypot(x - px, z - pz)
        if best is None or d < best[0]: best = (d, px, pz, m + L * t, dx / L, dz / L)
        m += L
    return best
def at_metre(q, m):
    for a, b in zip(q, q[1:]):
        L = math.hypot(b[0] - a[0], b[1] - a[1]) or 1e-6
        if m <= L or b is q[-1]: return a[0] + (b[0] - a[0]) * m / L, a[1] + (b[1] - a[1]) * m / L, (b[0] - a[0]) / L, (b[1] - a[1]) / L
        m -= L
def overlap(p, q, slack=0):                         # do two convex outlines share more than `slack` metres in every direction
    for r in (p, q):
        for i in range(len(r)):
            a, b = r[i], r[(i + 1) % len(r)]; L = math.hypot(b[0] - a[0], b[1] - a[1]) or 1e-6; nx, nz = -(b[1] - a[1]) / L, (b[0] - a[0]) / L
            P, Q = [x * nx + z * nz for x, z in p], [x * nx + z * nz for x, z in q]
            if min(max(P), max(Q)) - max(min(P), min(Q)) <= slack: return False
    return True

COMPASS = {k: (math.sin(math.radians(45 * i)), -math.cos(math.radians(45 * i))) for i, k in enumerate('N NE E SE S SW W NW'.split())}
WORDS = {'north-east': 'NE', 'north-west': 'NW', 'south-east': 'SE', 'south-west': 'SW', 'north': 'N', 'south': 'S', 'east': 'E', 'west': 'W'}
def compass(text):
    m = re.search(r'\b(NE|NW|SE|SW|N|S|E|W)\b(?! \d)', text or '')
    if m: return COMPASS[m[1]]
    m = re.search(r'\b(north-east|north-west|south-east|south-west|north|south|east|west)\b', text or ''); return COMPASS[WORDS[m[1]]] if m else None
def world(best): return ((best[1] - LO) * KX, -(best[0] - LA) * KY) if best else None

# ---------- words: colours, things and how they look
BASE = dict(white='#e6e4dc', cream='#e4d9b8', ivory='#e8e0c8', grey='#8f9090', black='#2e2c2a', brown='#6b4a36', red='#a5382f', maroon='#6a2a2c', wine='#6a2430', green='#3f7350', blue='#3f6a9a', yellow='#d9b84a', orange='#cc7a3a',
            pink='#d99a9a', teal='#3a8080', turquoise='#4fb0a5', aqua='#7fc5c5', beige='#cdb994', tan='#b99a72', salmon='#d98f78', peach='#e3b894', purple='#6a4a7a', violet='#6a4a7a', lilac='#b5a0c5', gold='#b8963f', silver='#b8bcbe', rust='#8a5238', rusty='#8a5238', rusted='#8a5238',
            terracotta='#b5603f', mint='#a8d5bd', lime='#9fc04a', olive='#7a7a45', ochre='#c0903f', mustard='#c09a3a', charcoal='#3c3e40', coral='#e08070', wood='#7a5538', wooden='#7a5538', timber='#7a5538', varnished='#8a5a32', bamboo='#b59a62', slate='#5a6570', sand='#d2c09a', apricot='#e0a878', navy='#2a3a5a',
            copper='#a5643f', bronze='#5a4a3a', galvanised='#a9adae', aluminium='#c0c4c6', smoked='#4a4c4e', cement='#9a968c', straw='#b8a068', khaki='#a89a6a', plum='#5a2a40', magenta='#b03a70', chocolate='#4a3024', amber='#c98a3a', brick='#a05a42', stained='#8a8478', mossy='#7a7f62', mouldy='#7a7a6c', blackened='#5a564e', pinkish='#d8b0a4', yellowish='#d8c890', bluish='#9ab0c0', greenish='#9ab09a', brownish='#8a7260', reddish='#a85a4a', tinted='#4a5254', orangebrown='#a5623a')
DARKER, LIGHTER = {'dark', 'deep', 'dull', 'blackish'}, {'light', 'pale', 'soft', 'faded'}
rgb = lambda c: [int(c[i:i + 2], 16) for i in (1, 3, 5)]
hexed = lambda v: '#' + ''.join('%02x' % int(clamp(round(x), 0, 255)) for x in v)
mix = lambda a, b, t: hexed([x + (y - x) * t for x, y in zip(rgb(a), rgb(b))])
def colour(word, mod=0):
    if word[0] == '#': c = word if re.fullmatch('#[0-9a-f]{6}', word) else None
    elif word in BASE: c = BASE[word]
    elif '-' in word:
        p = [q for q in word.split('-') if q]; cs = [BASE[q] for q in p if q in BASE]
        if not cs or any(q not in BASE and q not in DARKER | LIGHTER for q in p): return None
        c = mix(cs[0], cs[-1], .5); mod += (len(DARKER & set(p)) - len(LIGHTER & set(p)))
    else: return None
    return mix(c, '#1c1a18', .42) if c and mod > 0 else mix(c, '#f4f1e8', .45) if c and mod < 0 else c

# what a word is about; the colour in front of it belongs to that thing
CLASS = {}
for k, ws in dict(
    frame='frame frames framed casement casements sliding sash sashes pane panes window windows transom transoms jalousie jalousies louvre louvres louvred glass glazed glazing muntins mullions small-pane',
    grille='grille grilles grill bars bar barred cage caged cages iron ironwork lattice mesh wire-mesh grid grids net netting scroll scrolls curls pickets picket basket steel screen honeycomb spears spikes trellis wire ironbars',
    rail='rail rails railing railings baluster balusters balustrade balustrades vase banister handrail',
    parapet='parapet front face wall fascia panels panel base band slab apron',
    door='door doors doorway leaf leaves wicket', shutter='shutter shutters', board='boards board boarded planks plank plywood sheet sheets sheeting corrugated',
    plant='plants plant pots pot potted flowers flower flowering shrubs shrub hedge bougainvillea orchids ferns greenery bushes planter planters planted climbers palms bush cactus vines vine creepers creeper',
    wash='laundry washing clothes', cloth='cloth cloths curtain curtains curtained tarp tarps tarpaulin tarpaulins blind blinds canvas banner banners fabric shade cloth-covered tent tents drapes', awning='awning awnings hood hoods canopy canopies pent lean-to flap eave eaves roof roofs roofed overhang',
    post='post posts pillar pillars column columns pier piers pilaster pilasters fins fin beam beams', tile='tile tiles tiled stone stones brick bricks pebble cladding clad mosaic marble granite', trim='surround surrounds trim moulding mouldings moulded edge edges edged ornament ornaments ornamental sill sills border strip strips portal',
    sign='sign signs signboard poster posters notice notices billboard', goods='goods fruit fruits vegetables food shelves racks counter counters table tables stall stalls fridges fridge freezer crates sacks baskets bottles').items():
    for w in ws.split(): CLASS[w] = k
CUT = {',', ';', ':', '(', ')', 'with', 'in', 'under', 'over', 'behind', 'and', 'above', 'below', 'on', 'between', 'before', 'beside', 'at', 'to', 'of', 'inside', 'around', 'round', 'from', 'towards', 'up'}
NUMBER = {'one': 1, 'two': 2, 'three': 3, 'four': 4, 'five': 5, 'six': 6, 'seven': 7, 'eight': 8, 'pair': 2, 'double': 2, 'triple': 3, 'twin': 2, 'both': 2}
TOKEN = re.compile(r"#[0-9a-f]{6}|[a-z][a-z'-]*[a-z]|[a-z]|\d*\.?\d+|[,;:()/]")
class Look:                                         # what a phrase says: words, colour of each thing, the prepositions
    def __init__(s, text):
        s.text = text = text.lower(); s.t = TOKEN.findall(text); s.w = set(s.t) | {p for t in s.t if '-' in t for p in t.split('-')}; s.c = {}; s.own = s.first = None; cur, mod, seen, free, open_ = None, 0, False, False, True    # free: no thing took the colour yet
        for i, w in enumerate(s.t):
            c = colour(w, mod)
            if w in DARKER: mod = 1
            elif w in LIGHTER: mod = -1
            elif c:
                if w[0] == '#' and i and s.t[i - 1] in CLASS: s.c[CLASS[s.t[i - 1]]] = c
                cur, mod, free = c, 0, True
                if w in ('bamboo', 'brick') and w in CLASS: s.c.setdefault(CLASS[w], cur)
            if w in CLASS:
                if w in ('frame', 'frames', 'framed') and cur: s.c['frame'] = cur
                if cur or mod > 0: s.c.setdefault(CLASS[w], cur or '#3a3633')
                seen, free = True, False
            elif w in CUT:
                if open_ and w != '(': s.first, open_ = cur, False
                if cur and (free or not seen) and not s.own: s.own = cur
                if not (w == 'and' and i + 1 < len(s.t) and colour(s.t[i + 1])): cur, seen = None, False
                mod = 0
        if open_: s.first = cur
        if cur and (free or not seen) and not s.own: s.own = cur
        s.dark = 'dark' in s.w
    def __call__(s, *words): return any(w in s.w for w in words)
    def has(s, rx): return re.search(rx, s.text)
    def col(s, *classes, d=None):                   # the colour of the first of these things that has one
        for k in classes:
            c = s.own if k == 'own' else s.c.get(k)
            if c: return c
        return d
    def num(s, rx, d=None):
        m = re.search(rx, s.text); return float(m[1]) if m else d

def bar_style(q, plain=''):                         # which pattern a grille has
    for style, words in (('mesh', 'mesh net netting wire wire-mesh chicken'), ('dia', 'lattice diamond diamonds honeycomb hexagon crossed diagonal zigzag trellis'), ('ring', 'scroll scrolls curls curled curly curved-iron ornate ornamental ornament ornaments flower flowers flowered fan sunburst wrought hearts circle circles rings ring patterned pattern geometric looped lace fancy looped star wavy medallions leaf-pattern fan-pattern'), ('level', 'level horizontal'), ('h', 'grid grids square squares small-pane chequered cross')):
        if q(*words.split()): return style
    return plain
def box_marks(q):
    if q('bulging', 'bulged', 'bulges', 'bellied', 'bowed', 'belly', 'bent', 'bow', 'pot-bellied'): return ' belly d25'
    if q('cage', 'caged', 'cages', 'box', 'boxed', 'basket'): return ' box d25'
    return ''
GRILLE = 'grille grilles grill bars bar barred cage caged cages iron lattice mesh wire-mesh grid screen honeycomb pickets picket basket ironwork spears scroll trellis'.split()
def rail_style(q, d='bars'):
    if q.has(r'(steel|iron|metal|tube|pipe|bar) rails?\b[\w -]* over '): return 'bars'       # "steel rail over a brick band": the band is the foot of it
    for style, words in (('glass', 'glass'), ('turned', 'baluster balusters balustrade turned vase'), ('scroll', 'scroll scrolls curls curled curly ornate wrought flower ornament ornamental wavy pattern looped'), ('block', 'pierced block blocks breeze-block pierced-block hollow'), ('lattice', 'lattice diamond crossed honeycomb hexagon'), ('mesh', 'mesh net wire'), ('slat', 'slats slat boards boarded board slatted planks wooden-rail'), ('level', 'level horizontal tube pipe'), ('solid', 'solid parapet plastered wall panels panel split-stone tile tiles tiled stone brick cement front fascia'), ('bars', 'bar bars rail rails steel iron cage grille')):
        if q(*words.split()): return style
    return d
def material(q):                                    # wall make-up in the engine's words
    for m, words in (('sheet', 'sheet sheets corrugated ribbed sheeting galvanised zinc tin'), ('planks', 'upright vertical plywood panelled panelling'), ('boards', 'boards board boarded planks plank lying siding timber wood wooden cladding-boards'), ('split', 'split split-stone field flagstone slate stone-clad stone-pattern'), ('brick', 'brick bricks brick-pattern'), ('chip', 'pebble pebbles washed stone-chip pebble-dash'), ('stone', 'stone stones rubble old-stone'), ('tiles', 'tile tiles tiled mosaic marble granite'), ('block', 'block blocks hollow'), ('woven', 'woven sawali matting mats bamboo'), ('concrete', 'concrete cement'), ('glass', 'glass mirror')):
        if q(*words.split()):
            if m == 'boards' and q('upright', 'vertical'): return 'planks'
            return m

# ---------- one item of the survey ("window 3.4 white grille mesh") to pieces: [kind, from, to, bottom, top, the rest]
# from and to are shares of the item's own width, or a middle (share) and a width in metres when `to` is a string
def pane(q, w, H, fl, d=''):
    """kind and tail of a glazed opening"""
    c = q.col('frame', d=q.own if not set(GRILLE) & q.w else None); n = clamp(round(w / .75), 1, 6)
    if q('capiz', 'shell', 'shells'): return 'shell', f' l{clamp(round(w / .6), 1, 8)}', c
    if q('jalousie', 'jalousies', 'jalousied'): return 'jal', f' l{clamp(round(w / .8), 1, 6)}', c
    if q('louvre', 'louvres', 'louvred', 'slats', 'slatted') and not q('grille', 'grid'): return 'louv', f' l{n}', c or q.col('board', 'shutter')
    if q('shutter', 'shutters', 'boarded', 'plywood', 'papered', 'flap', 'flaps') and not q('glass', 'sliding'): return 'leaf', f' l{n} r{3 if q("panelled", "shutter", "shutters") else 1}', q.c.get('shutter') or c or q.col('board', 'own')
    if q('empty', 'unfinished', 'unglazed', 'hole', 'holes') or q.has(r'^(opening|open)\b'): return 'open', ' d25', None
    rows = 3 if q('casement', 'casements', 'small', 'small-pane', 'french', 'square') and q('casement', 'casements', 'panes', 'small-pane') else 1 if q('sliding', 'mirror', 'fixed') else 2 if q('steel', 'awning', 'wood', 'wooden') else 0
    return 'pane', f' l{max(2, n) if q("sliding") else n}' + (f' r{rows}' if rows else ''), c
def tail(*t): return ''.join(' ' + str(x).strip() for x in t if x)
def grid_of(q, always=False, d=None):               # the grille before an opening, as a second item on the same rectangle
    if not always and not any(w in q.w for w in GRILLE): return ''
    c = q.col('grille', 'own', d=d); return ' + iron' + tail(bar_style(q), box_marks(q), c)
def add_ons(q, H, y0, y1, w):                       # what hangs at an opening: canopy, cloth, plants, washing, air conditioner
    out = []
    if q('awning', 'awnings', 'hood', 'hoods', 'canopy', 'canopies', 'pent', 'lean-to') and not q.has(r'window [\d.]+ (small |dark |brown |steel )*awning'):
        out.append(['awn' if q('fabric', 'scalloped', 'striped', 'cloth', 'barrel', 'bubble', 'rounded') else 'hood', -.02, 1.02, min(y1 + .02, H - .3), min(y1 + .3, H - .05), tail(q.col('awning', 'own'), 'd%d' % (90 if w > 2 else 55), 'stripe' if q('striped') else '')])
    if q('curtain', 'curtains', 'cloth', 'cloths', 'tarp', 'tarps', 'tarpaulin', 'tarpaulins', 'blind', 'blinds', 'net', 'netting', 'canvas', 'sheeted') and not q('awning') and CLASS and (q.c.get('cloth') or q('tarp', 'tarpaulin', 'blind', 'blinds', 'net', 'canvas', 'cloth')):
        out.append(['cloth', .03, .97, y0 + (y1 - y0) * (.05 if q('net', 'netting') else .35), y1, tail(q.col('cloth', 'grille' if q('net', 'netting') else 'cloth'), 'net' if q('net', 'netting') else '', 'stripe' if q('striped') else '')])
    if q('plants', 'plant', 'pots', 'pot', 'potted', 'flowers', 'flowering', 'planter', 'planters', 'planted', 'orchids', 'ferns', 'bushes', 'shrubs') and 'flower grille' not in q.text and not q.has('flower(ed)? (pattern|grille|iron|bars|ornament|shaped)|pot-'):
        out.append(['hang' if q('hanging', 'orchids') else 'pots', .06, .94, y1 - .1 if q('hanging', 'orchids') else max(y0, .02), None, f' n{clamp(round(w * (2 if q("many", "full", "rows") else 1.2)), 1, 9)}' + (' d18' if not q('hanging', 'orchids') else '')])
    if q('laundry', 'washing', 'clothes'): out.append(['wash', .08, .92, y1 - .1, None, f' n{clamp(round(w * 1.3), 2, 9)}'])
    if q('conditioner', 'conditioners', 'ac'):
        out.append(['ac', .5, '.8', *((y1 + .06, y1 + .5) if y1 + .5 < H else (max(.05, y0 - .5), max(.4, y0 - .06)) if y0 > .5 else (y1 - .45, y1)), ''])
    if q('counter', 'counters', 'table', 'tables') and q.has(r'counter|table') and not q('shop'): out.append(['stall', .1, .9, 0, .85, tail(q.col('goods'), 'd50')])
    if q('steps', 'step'): out.append(['steps', .1, .9, 0, .3, ''])
    return out
INNER = re.compile(r'(?:\b(one|two|three|four|five|six) )?((?:[a-z][a-z-]* ){0,3}?)(?<!behind )\b(double door|glass door|door|window|roller shutter|gate|shutter|opening)(s?)(?: (\d*\.?\d+))?(?![\w-]*(?: ?-| band| head| frame| surround))((?: (?!and\b|with\b|behind\b|door|window)[a-z-]+){0,4})')
def inner(text, w, H, fl, back=0, default=False):   # doors and windows named inside a longer item, side by side in it
    found = []
    for m in INNER.finditer(text):
        n = NUMBER.get(m[1] or '', 2 if m[4] else 1); one = f'{m[3]} {m[5] or ""} {m[2]} {m[6]}'
        for _ in range(min(n, 5)): found.append((float(m[5]) if m[5] else {'door': .9, 'window': 1.3, 'double door': 1.4, 'glass door': 1.6}.get(m[3], 1.6), one))
    if not found and default: found = [(.85, 'door')] if w < 2.3 else [(.85, 'door'), (min(1.6, w * .35), 'window')]
    total = sum(f[0] for f in found); room = max(.4, w - .2); k = min(1, room / (total + .15 * len(found))) if found else 1; gap = (w - total * k) / (len(found) + 1) if found else 0; out, u = [], gap
    for fw, one in found:
        fw *= k; it = one_item(one, H, fl, sub=True)
        for p in it['p']:
            t = p[5]
            if back: t = ' + '.join(s + f' o-{back}' for s in t.split(' + ')) if p[0] in HOLES or p[0] == 'iron' else t
            if isinstance(p[2], str): out.append([p[0], (u + fw * p[1]) / w, str(round(float(p[2]) * k, 2)), p[3], p[4], t])
            else: out.append([p[0], (u + fw * p[1]) / w, (u + fw * p[2]) / w, p[3], p[4], t])
        u += fw + gap
    return out
HOLES = {'pane', 'shell', 'jal', 'louv', 'leaf', 'open', 'shop', 'roll', 'grid', 'prop', 'vent', 'fan', 'show', 'fold', 'bal'}
def tall(q, d=None):                                # a height said in metres
    m = re.search(r'(\d*\.?\d+) (?:m )?high|high (\d*\.?\d+)|\d x (\d*\.?\d+)|(?:wall|base|fence|parapet)s? (\d*\.?\d+)(?! ?m? wide)', q.text); return float(next(g for g in m.groups() if g)) if m else d
ACCENT = r'\b(stacks?|stacked|piles?|buckets?|baskets?|inside|beside|in front|edged?|edges|eaves?|awning|canopy|fascia|piers?|posts?|pillars?|columns?|tower|yard|balcony|row of|like|panels? of|diamond of|fields|frames|between|torn|platform)\b'      # words that name a detail
def fence_piece(q, kind=''):                        # a garden wall or fence that hides the house: goes to the yard lines
    h = clamp(tall(q, 1.8 if q('high') else 1.0 if q('low') else 1.5), .4, 3.5); mat = material(q); c = q.col('parapet', 'board', 'tile', 'own', 'grille')
    if q('hedge', 'shrubs', 'bushes') and not q('wall', 'block'): return [['plant', 0, 1, 0, None, ' n6 big']]
    if q(*GRILLE) or q('rail', 'rails', 'pale', 'slats', 'fence') and mat not in ('sheet', 'block', 'concrete', 'planks'):
        foot = q.num(r'(?:wall|base|block)s? (\d*\.?\d+)', .5 if q('wall', 'base', 'low') else .15); foot = min(foot, 1.8); top = max(foot + .5, h if h > foot + .3 else foot + .9)
        return [['wall', 0, 1, 0, foot, tail(q.col('parapet', 'tile', 'post', d='#a9a598'), mat if mat in ('block', 'stone', 'brick') else '')], ['iron', 0, 1, foot, top, tail(bar_style(q), q.col('grille', 'rail', 'own', d='#4a4744'))]]
    if q('bamboo') and not q('wall'): return [['bam', 0, 1, 0, h, tail(q.col('own'))]]
    return [['wall', 0, 1, 0, h, tail(c or '#a9a598', mat if mat not in ('glass', 'tiles', None) else '')]]

FENCE = ('wall', 'iron', 'bam', 'gate')
HEAD = re.compile(r"^(?:(behind it|above it|below it|below|under it)[: ]+)?(.*?)\s*(?<![\w#.])(\d*\.?\d+)(?! ?m? high)(?:\s*m\b)?\s*(.*)$")
def one_item(text, H, fl, sub=False):
    """-> dict(rel, w (metres or None), p pieces, y yard pieces, kind, gap: nothing to see)"""
    raw = text.strip().lower().replace('air-conditioner', 'air conditioner'); m = HEAD.match(raw); rel = None
    if m and not m[2] and re.match(r'\d ', raw): m = None
    if m and len(m[2].split()) <= 7: rel, head, w, rest = m[1], m[2].strip(' :,'), float(m[3]), m[4]
    else:
        m = re.match(r'(behind it|above it|below it|below|under it)[: ]+(.*)', raw); rel, head, w, rest = (m[1], m[2], None, '') if m else (None, raw, None, '')
    if w is not None and w > 60: w = None
    q = Look(f'{head} {rest}' if w is not None else head); hq = Look(head); P, Y = [], []; r = dict(rel=rel, w=w, p=P, y=Y, kind='', gap=False, text=text, look=q); full = H - .3; top = lambda v: min(v, H - .25); low = fl == 0
    W = w or 2.0; heads = hq.w; k = None
    order = ['balcony', 'blank', 'fence', 'folding gate', 'folding door', 'roller shutter', 'garage', 'show', 'shop', 'door', 'window', 'gate', 'arch', 'opening', 'ac', 'post', 'stair', 'stall', 'plants', 'wash', 'cloth', 'canopy', 'vent', 'panel', 'gap']
    rules = dict(balcony=r'balcon|roof deck|^deck|open deck|terrace|gallery|loggia|loft rail', blank=r'^(blank|wall|low wall|hoarding)|^(?!.*(garden|planter|low))[\w -]*wall$', fence=r'fence|garden wall|planter wall|low .*wall|solid .* wall',
                 **{'folding gate': r'fold(ing|ed) (steel |mesh |bar |sheet )?(gate|grille|mesh|shutter|steel|panel)|accordion', 'folding door': r'folding (glass |wood |wooden )?doors?', 'roller shutter': r'roller|roll-up|^shutter$|dark shutter'},
                 garage=r'garage|carport|car port|car-port|workshop', show=r'glass shop|shopfront|shop window|glass front|show', shop=r'shop|counter|store|open stall|eatery|kiosk|open front|workshop', door=r'door', window=r'window|jalousie|louvre|casement|capiz|glass|bulging grille|window cage|\bpanes?\b|shutter|lunette',
                 gate=r'gate', arch=r'arch', opening=r'open|passage|driv|porch|frame|lean-to|shed|cage|grille|bars?\b|alley|entrance|undercroft|recess|hole|pavilion|bay', ac=r'conditioner', post=r'post|pillar|\bpiers?\b|column|pilaster|\bfin', stair=r'stair|steps|ladder|ramp', stall=r'stall|table|cart|booth|stand',
                 plants=r'plant|pots|hedge|shrub|flower|tree|garden', wash=r'laundry|clothes|washing', cloth=r'cloth|tarp|curtain|net|canvas|blind', canopy=r'canopy|awning|hood|roof', vent=r'pierced|vent|block panel|lattice panel|small openings', panel=r'.', gap=r'yard|gap|house|repeats|front')
    for name in order:
        if re.search(rules[name], head): k = name; break
    if k == 'window' and re.search(r'glass (double )?doors?|door', head): k = 'door'
    if k == 'balcony' and re.match(r'(window|door|opening|arch)', head): k = head.split()[0]
    if k == 'arch' and q('window', 'windows', 'jalousie'): k = 'window'
    if k == 'arch' and q('roller'): k = 'roller shutter'
    if k == 'arch' and q('door', 'doors') and W < 2.2 and not q('porch'): k = 'door'
    if k == 'arch' and q('gate', 'gateway'): k = 'gate'
    if k is None: k = 'gap' if not head else 'panel'
    if k == 'panel' and re.search(r'yard|\bgap|\bhouse\b|repeat|swings', head): k = 'gap'
    r['kind'] = k; arched = ' point' if q('pointed') else ' round' if q('arched', 'arch', 'arches', 'half-round', 'round-topped') else ''; hang = lambda y0, y1: P.extend(add_ons(q, H, y0, y1, W))
    if k == 'window':
        r['w'] = w = w or 1.4; W = w; y1 = top(2.15); y0 = .9 if low else .85
        if q('small', 'slit', 'slot', 'vent') and W < 1.3 or W < .55: y0 = 1.35 if q('slit', 'slot') is False else 1.2
        if q('tall', 'high-narrow', 'french') or q.has('full.height|floor to|to the floor|ceiling'): y0, y1 = .3, top(2.45)
        if q('low') and not q('wall'): y0 = .5
        if q.has(r'small high|high (small|strip|band|dark)|^high|under the (eave|roof|ceiling)|strip window|high up') or q('ventilation'): y0, y1 = top(1.75), top(2.3)
        if q('row', 'rows') and q.has(r'(two|three) (rows|high)') or q.has('stacked three|panes high'): y0 = .5
        h = tall(q)
        if h and h < 2.8 and not q('wall', 'base'): y0 = max(.1, y1 - h)
        if q('wall', 'base', 'band') and h: y0 = clamp(h, .4, 1.5)
        kind, t, c = pane(q, W, H, fl); g = grid_of(q)
        if kind == 'open' and g: kind, t, g = 'grid', tail(q.col('grille', 'own'), bar_style(q), box_marks(q)), ''; c = None
        P.append([kind, 0, 1, y0, y1, t + arched + tail(c) + (' cur' if q('curtain', 'curtains', 'curtained') else '') + g])
        if q.has('transom|fan light|half-round window above|lunette') and y1 + .4 < H: P.append(['pane', 0, 1, y1 + .05, min(H - .1, y1 + .4), tail(f'l{clamp(round(W / .5), 1, 8)}', 'round' if q('half-round', 'fan', 'lunette') else '', c)])
        if q.has(r'(balusters?|ventanilla|vent|panels?|glass blocks|lattice|stone|tile[sd]?|brick) (strip |band |panels? |field )?(below|under)|over (a |the )?(\w+ )?(\w+ )?(balusters|panel|tile|stone|brick)') and y0 > .5: P.append(['bal' if q('balusters', 'ventanilla') else 'vent' if q('lattice', 'vent') else 'band', 0, 1, .12, y0 - .08, tail(q.col('rail', 'tile', 'parapet', d='#b8b2a4'), 'flat o4' if q('balusters', 'ventanilla', 'lattice', 'vent') else 'p3')])
        if q('surround', 'surrounds', 'moulded', 'moulding', 'mouldings', 'portal') or q.has('stone frame'): P.append(['trim', -.05, 1.05, y0 - .1, y1 + .1, tail(q.col('trim', d='#ddd8cc'), 'p5')])
        if h_door := re.search(r'\band (?:a )?((?:double )?door) (\d*\.?\d+)', raw):
            if not sub: P[0][2] = W / (W + float(h_door[2]) + .1); P.append(['leaf', P[0][2] + .1 / (W + float(h_door[2])), 1, 0, 2.1, '']); r['w'] = W + float(h_door[2]) + .1
        hang(y0, y1)
    elif k == 'door':
        r['w'] = w = w or (1.4 if q('double') else .9); W = w; y1 = top(tall(q, 2.1) if tall(q, 2.1) > 1.6 else 2.1); l = 2 if q('double', 'doors') or W >= 1.35 else 1; l = max(l, round(W / 1.1)) if W > 2.4 else l
        leaf = q.col('door', 'frame', 'board', 'own', 'shutter')
        if W >= 1.35 and (m := re.search(r'\band window (\d*\.?\d+)', raw)) or (m := re.search(r'\band window (\d*\.?\d+)', raw)) and not sub:
            v = float(m[1]); r['w'] = W + v + .15; f = W / r['w']; P.append(['leaf', 0, f, 0, y1, tail(f'l{l} r3', leaf)]); P.append(['pane', f + .15 / r['w'], 1, .9, y1, tail(f'l{clamp(round(v / .75), 1, 5)}')])
        elif q('open', 'dark') and q('doorway', 'opening', 'passage', 'open') and not q('wood', 'boards'): P.append(['open', 0, 1, 0, y1, ' d60' + arched])
        elif q('glass', 'glazed') and not q('small'): P.append(['pane', 0, 1, 0, y1, tail(f'l{l}' if l > 1 else '', 'r1', arched, q.col('frame', 'own')) + grid_of(q)])
        elif q('sheet', 'steel', 'corrugated', 'boards', 'board', 'plywood', 'planks', 'plank', 'metal', 'iron') and not q('grille', 'bars', 'grid', 'panelled'): P.append(['leaf', 0, 1, 0, y1, tail(f'l{l}' if l > 1 else '', 'r1', arched, leaf)])
        elif q('grille', 'bars', 'bar', 'barred', 'mesh', 'grid', 'lattice', 'iron', 'grilled', 'cage'): P.append(['leaf', 0, 1, 0, y1, tail(f'l{l}' if l > 1 else '', 'r2', arched, q.col('door', 'board')) + grid_of(q, d=q.own)])
        elif q('louvre', 'louvres', 'louvred', 'slats', 'slatted', 'jalousie'): P.append(['louv', 0, 1, 0, y1, tail(f'l{l}', arched, q.col('frame', 'own', 'door'))])
        elif q('panes', 'french') or q.has('door with window|half glass'): P.append(['pane', 0, 1, 0, y1, tail(f'l{l} r5', arched, q.col('frame', 'door', 'own'))])
        else: P.append(['leaf', 0, 1, 0, y1, tail(f'l{l}' if l > 1 else '', 'r3', arched, leaf)])
        if q('transom', 'fan', 'lunette') and y1 + .4 < H: P.append(['pane', 0, 1, y1 + .04, y1 + .38, tail('l2', q.col('frame'))])
        if q('surround', 'portal', 'moulded', 'moulding') or q.has('stone frame|frame of stone'): P.append(['trim', -.08, 1.08, 0, y1 + .12, tail(q.col('trim', 'tile', d='#ddd8cc'), 'p5')])
        hang(.0, y1)
    elif k in ('gate', 'folding gate', 'folding door'):
        r['w'] = w = w or 2.4; W = w; h = tall(q); y1 = top(h if h and 1 < h < 3.2 and not q('base', 'wall') else 2.6 if k == 'folding gate' and low else 2.2); c = q.col('door', 'grille', 'own', 'board', 'post', 'parapet', 'frame'); l = clamp(round(W / 1.3), 1, 6)
        see = q(*(g for g in GRILLE if g != 'iron')) or q('slats', 'slat', 'spear', 'rails', 'rail') or q('iron', 'black', 'white') and not q('sheet', 'solid', 'board', 'boards', 'panel', 'panels', 'wood', 'plates', 'plywood')
        part = q.has(r'(sheet|solid|panels?|plates?|boards?)[\w ]* below|over [\w -]*(sheets?|panels?|plates?|boards?|balusters)|bars above|top half|half glass|(bars|grille|spears|scrolls) (above|on top|at the top)|above [\w ]*(sheet|panel)') or q('plates') and see
        if k == 'folding door': P.append(['pane' if q('glass', 'panes') else 'fold', 0, 1, 0, y1, tail('' if q('glass', 'panes') else 'wood', arched, f'l{round(W / .7)}' if q('glass', 'panes') else '', c)])
        elif k == 'folding gate': P.append(['fold', 0, 1, 0, y1, tail('see' if see and not part else 'wood' if q('wood', 'wooden', 'boards', 'board', 'plywood') else '', c)])
        elif part: P.append(['leaf', 0, 1, 0, round(y1 * .6, 2), tail(f'l{l}' if l > 1 else '', 'r1', q.col('board', 'parapet', 'own', 'door', d=c))]); P.append(['grid', 0, 1, round(y1 * .6, 2), y1, tail(q.col('grille', 'own', d=c), bar_style(q))])
        elif see: P.append(['grid', 0, 1, 0, y1, tail(c, bar_style(q), arched)])
        else: P.append(['leaf', 0, 1, 0, y1, tail(f'l{l}' if l > 1 else '', 'r1', arched, c)])
        if q('goods', 'shop', 'store') and k == 'folding gate' and see: P[0][0] = 'shop'; P[0][5] = tail('+ grid', c, bar_style(q))
        hang(0, y1)
    elif k == 'roller shutter':
        r['w'] = w = w or 2.8; W = w; y1 = top(2.6 if low else 2.3); c = q.col('own', 'shutter', 'door', 'parapet', 'board', 'frame', 'trim', d='#9a9d9f')
        if q.has('half (open|up)|partly (open|up)|half-open|part open'): P.append(['shop', 0, 1, 0, 1.3, '']); P.append(['roll', 0, 1, 1.3, y1, tail(c)])
        else: P.append(['roll', 0, 1, 0 if low else .1, y1, tail(c, arched)])
        P.extend(p for p in add_ons(q, H, 0, y1, W) if p[0] in ('hood', 'awn', 'ac', 'pots'))
    elif k == 'show':
        r['w'] = w = w or 3; W = w; y1 = top(tall(q, 2.5) if tall(q, 2.5) > 1.2 else 2.5); P.append(['show', 0, 1, .1 if low else .3, y1, tail(f'l{clamp(round(W / 1.1), 1, 9)}', arched, q.col('frame', 'own'), 'cur' if q('curtain', 'curtains') else '') + grid_of(q)]); hang(0, y1)
    elif k == 'shop':
        r['w'] = w = w or 2.8; W = w; y1 = top(2.6 if low else 2.2); counter = q('counter', 'counters') and not q('glass')
        if q('glass') and not q('counter', 'counters', 'case', 'cases', 'cabinet', 'cabinets', 'papers'): P.append(['show', 0, 1, .05, y1, tail(f'l{clamp(round(W / 1.1), 1, 9)}', q.col('frame', 'own'))])
        else: P.append(['shop', 0, 1, .9 if counter else 0, y1, (grid_of(q) if q(*GRILLE) else '')])
        if counter: P.append(['band', 0, 1, 0, .9, tail(q.col('goods', 'parapet', 'own'), 'p4')])
        if q('shutter', 'shutters') and q('roller') and not q('without'): P.append(['roll', 0, 1, y1 - .35, y1, ' #9a9d9f o3'])
        if q('posts', 'pillars', 'columns'): P.append(['posts', 0, 1, 0, y1, tail(q.col('post'), f'n{clamp(round(W / 1.8), 1, 8)}')])
        q.w -= {'counter', 'counters', 'table', 'tables'}
        if q('fruit', 'vegetables', 'stall', 'stalls', 'tables', 'crates', 'baskets') or q.has(r'\bglass (case|counter|cabinet)'): P.append(['stall', .1, .85, 0, .85, tail('d60', 'fruit' if q('fruit', 'vegetables') else 'glass' if q('glass') else '')])
        hang(0, y1)
    elif k in ('garage', 'opening', 'arch'):
        r['w'] = w = w or (1.4 if k == 'arch' else 3); W = w; h = tall(q); base = h if h and h < 2 and q('wall', 'base', 'block', 'parapet', 'over', 'low') else .8 if q.has('(low|over an?|above an?)[\w -]*(wall|base|parapet|blocks)') else 0; y1 = top(2.4 if low and k != 'opening' else max(2.3, H - .4) if low else H - .35); depth = 400 if k == 'garage' or q('garage', 'carport', 'passage', 'drive', 'driveway', 'alley', 'parking', 'car', 'cars', 'undercroft') else 200 if low else 150
        if q('small') and W < 1.6: y1 = top(2)
        back = tail(q.col('parapet')) if q('walls', 'inside') and q.c.get('parapet') else ''
        P.append(['open', 0, 1, base, y1, f' d{depth}' + (arched or (' round' if k == 'arch' else '')) + back])
        if base: P.append(['band', 0, 1, 0, base, tail(q.col('parapet', 'tile', 'rail', 'post', d='#b0aa9c'), material(Look(' '.join(re.findall(r'[\w-]+ (?:wall|base|parapet|blocks)', q.text)) or 'plaster')) or '', 'p3')])
        subs = inner(re.sub(r'^\S+ ?', '', q.text) if q.has('window|door') else '', W, H, fl, back=depth - 2 if depth < 250 else 150) if q.has(r'\b(door|window)') and not sub else []
        P.extend(subs)
        if q('gate', 'gates') and not subs and not q.has('before it'): P.append(['grid' if False else 'iron', 0, 1, base, min(y1, 2.1), tail(bar_style(q), q.col('door', 'grille', 'own'))])
        elif q(*GRILLE) or q('slats', 'black-louvres'): P.append(['iron', 0, 1, base, y1, tail(bar_style(q), box_marks(q), q.col('grille', 'own', 'door', 'rail'))])
        elif q('rail', 'rails', 'railing', 'balusters', 'balustrade', 'parapet', 'baluster') and not base: P.append(['balc', 0, 1, 0, .95, tail(q.col('rail', 'parapet', 'own'), rail_style(q))])
        if q('posts', 'post', 'pillars', 'columns', 'column', 'pillar', 'props'): P.append(['posts', 0, 1, base, y1, tail(q.col('post', 'own'), f'n{clamp(round(W / 2.4), 1, 8)}')])
        if q('stair', 'stairs', 'steps'): P.append(['steps', .1, .9, 0, 2.2, ' 2.2']); q.w -= {'steps', 'step'}
        if q('sheet', 'sheets', 'boards', 'plywood') and q.has('closed|behind'): P.append(['band', 0, 1, base, y1 - .3, tail(q.col('board', 'own'), 'sheet' if q('sheet', 'sheets') else 'planks')])
        hang(base, y1)
    elif k == 'balcony':
        r['w'] = w = w or None; W = w or 4; rail = q.col('rail', 'grille', 'parapet', 'own', 'tile', 'board', 'post'); style = rail_style(q); cage = q('cage', 'caged', 'closed', 'enclosed') or q.has('to the (ceiling|eaves?|roof)|full.height|above it|bars above|grille above|up to') and q(*GRILLE); mat = ''
        if style == 'solid': rail = q.col('parapet', 'tile', 'rail', 'own'); mat = {'split': 'split', 'stone': 'stone', 'tiles': 'tiles', 'brick': 'brick', 'chip': 'chip', 'boards': 'boards', 'planks': 'planks', 'sheet': 'sheet'}.get(material(q), '')
        recess = q('recessed', 'recess', 'loggia', 'porch', 'gallery', 'inside', 'inset', 'built-in', 'room') or low or q.has('^(open )?(gallery|terrace|deck)|open recess'); deck = q.has(r'^(roof deck|roof terrace)'); r['deck'] = bool(deck)
        d = clamp(q.num(r'sticks? out (?:about )?(\d?\.\d+|\d)', 1.1 if q('deep', 'wide') else .6 if q('small', 'narrow', 'shallow') else .9), .3, 1.6); y1 = top(max(2.3, H - .4)); high = clamp(tall(q, .95), .7, 1.3)
        marks = ('round' if q('curved', 'rounded', 'bowed', 'round', 'curving', 'wave') else '') + (' cage' if cage else '') + (' belly' if q('bulging', 'bulged', 'bellied', 'belly', 'pot-bellied', 'basket') else '')
        if recess and not deck: P.append(['open', 0, 1, 0, y1, ' d130' + arched]); P.append(['balc', 0, 1, 0, high, tail(rail, style, mat, marks)])
        else: P.append(['balc', 0, 1, 0, high, tail(rail, f'd{round(d * 100)}', style, mat, marks)])
        if cage and style in ('solid', 'turned', 'block') and q.c.get('grille') and q.c['grille'] != rail: P.append(['iron', 0, 1, high, y1, tail(bar_style(q), 'o%d' % (0 if recess else d * 100), q.c['grille'])]); P[-2][5] = P[-2][5].replace(' cage', '')
        if not deck: r['behind'] = lambda W: inner(re.sub(r'^(open )?balcony( with (a )?door)?', '', q.text), W, H, fl, back=128 if recess else 0, default=True)
        if q('posts', 'columns', 'pillars', 'column') and not deck: P.append(['posts', 0, 1, 0, y1, tail(q.col('post'), 'n%d' % clamp(round(W / 3), 1, 6)) + ('' if recess else f' o{round(d * 100)}')])
        q.w -= {'awning', 'curtained', 'net'} if not q.c.get('awning') else set(); a = add_ons(q, H, 0, y1, W)
        for p in a:
            if p[0] == 'pots': p[3] = high; p[5] = p[5].replace(' d18', '') + f' o{0 if recess else round(d * 100)}'
            elif p[0] in ('wash', 'cloth', 'hang') and not recess: p[5] += f' o{round(d * 100)}'
        P.extend(p for p in a if p[0] != 'stall')
    elif k == 'fence':
        r['w'] = w; Y.extend(fence_piece(q)); r['gap'] = True
    elif k in ('blank', 'panel'):
        r['w'] = w if w is not None else 1.5 if k == 'panel' else None; W = r['w'] or 1.5; h = tall(q); mat = material(q); c = q.first or q.col('own', 'board', 'parapet', 'tile', 'cloth', 'trim'); r['gap'] = not (w and w < 2 and q('pier', 'pillar', 'panel', 'pilaster'))
        if low and (q('fence', 'hedge') or q('wall') and (h and h < 3 or q('garden', 'behind')) and not q('house', 'side')): Y.extend(fence_piece(q))
        else:
            if q('pierced', 'vent', 'vents', 'breeze-block', 'openings', 'holes', 'lattice') and W > .3: P.append(['vent', .2, .8, 1.6, 2.2, tail(q.col('parapet', 'grille', 'own'))])
            elif q('sign', 'poster', 'posters', 'notice', 'signboard', 'billboard', 'advert', 'mural', 'painting', 'banner', 'picture', 'pictures', 'boards-notice') and not q('without'): P.append(['sign', .1, .9, 1, min(H - .4, 2.2), tail(q.col('sign', 'own', 'cloth'))])
            if c or mat in ('sheet', 'planks', 'boards', 'split', 'brick', 'chip', 'stone', 'tiles', 'block', 'woven', 'glass'):
                part = q.has('below|half up|lower|dado') and not h; P.insert(0, ['band', 0, 1, 0, min(h, H) if h and h < H else 1 if part else H - .02, tail(c, mat if mat != 'concrete' else '', 'p2')])
            if q('creepers', 'creeper', 'vines', 'ivy', 'climbing', 'climbers', 'overgrown') : P.append(['vine', 0, 1, 0, min(2.6, H), ''])
            if q('pillar', 'pilaster', 'post') and not c: P.append(['band', .3, .7, 0, H - .02, ' p8'])
            if q.has(r'\bwith [\w ,-]*\b(door|window|opening)') and not sub: P.extend(inner(q.text, W, H, fl))
            if q('meters', 'meter'): P.append(['meter', .5, '.8', 1.3, 1.7, ' n3'])
            if q('steps', 'step', 'stairs'): q.w -= {'steps', 'step'}
            q.w -= {'counter', 'table', 'cloth' if c else ''}; hang(.9, 2.1); r['gap'] |= not P
    elif k == 'ac': r['w'] = 0; P.append(['ac', 0, '.8', *((H - .75, H - .3) if not q('below', 'low') else (.3, .75)), '']); r['gap'] = True
    elif k == 'post': r['w'] = w = w or .35; W = w; P.append(['band', 0, 1, 0, H - .02, tail(q.col('post', 'own', 'tile'), mat if (mat := material(q)) in ('stone', 'split', 'brick', 'tiles', 'chip') else '', 'p10', 'round' if q('round', 'fluted') else '')])
    elif k == 'stair': r['w'] = w = w or 1.2; W = w; P.append(['open', 0, 1, 0, top(2.4), ' d200']); P.append(['steps', .05, .95, 0, 2.2, ' 2.2'])
    elif k == 'stall': r['w'] = w = w or 2; W = w; P.append(['shop' if low else 'open', 0, 1, 0, top(2.3), '']); P.append(['stall', .05, .95, 0, .85, tail(q.col('goods', 'own'), 'd70')]); q.w -= {'table', 'tables', 'counter'}; hang(0, top(2.3))
    elif k == 'plants': r['w'] = w; W = w or 2; (Y if low else P).append(['plant' if low else 'pots', .05, .95, 0 if low else .05, None, f' n{clamp(round(W * 1.2), 2, 9)}' + (' big' if q('hedge', 'shrubs', 'tree', 'big', 'bushes') and low else ' d25' if not low else '')]); r['gap'] = True
    elif k == 'wash': r['w'] = w; P.append(['wash', .05, .95, min(2.2, H - .4), None, f' n{clamp(round((w or 2) * 1.4), 2, 9)}']); r['gap'] = True
    elif k == 'cloth': r['w'] = w = w or 2; P.append(['cloth', 0, 1, .6, top(2.4), tail(q.col('cloth', 'own', 'grille'), 'net' if q('net') else '', 'stripe' if q('striped') else '')])
    elif k == 'canopy': r['w'] = w; P.append(['hood', 0, 1, H - .65, H - .3, tail(q.col('awning', 'own', 'board'), 'd90')]); r['gap'] = True
    elif k == 'vent': r['w'] = w = w or 1.2; P.append(['vent', 0, 1, 1.2 if q('small') else .9, 2.1, tail(q.col('parapet', 'own', 'grille'))])
    elif k == 'gap': r['gap'] = True
    if rel and re.match(r'(two|three|four|five|six|\d) |.*\b(windows|doors)\b', head): r['behind'] = lambda W, t=f'{head} {w or ""} {rest}'.strip(): inner(t, W, H, fl); r['p'] = P = []
    if sub: r['p'] = [p for p in P if p[0] in HOLES | {'trim', 'iron'}]
    return r

# ---------- items along a wall
def num(v): s = ('%.2f' % v).rstrip('0').rstrip('.'); s = s[1:] if s.startswith('0.') else '-' + s[2:] if s.startswith('-0.') else s; return s or '0'
FULLW = re.compile(r'full width|full length|whole (front|width|length|side)|over the whole|all along|entire')
def fit(items, L, H, log=None):
    """gives every item its place on a wall of L metres: in order, blanks take up the slack, corners stay free. -> pieces with metres [kind, u0, u1, y0, y1, tail], yard pieces"""
    main = [i for i in items if not i['rel'] and i['w'] != 0 and not (i['kind'] in ('wash', 'canopy') and i['w'] is None)]
    known = sum(i['w'] or 0 for i in main)
    for i in main:
        if i['w'] is None: i['w'] = max(.5, min(L - known, L)) / max(1, sum(j['w'] is None for j in main)) if i['kind'] in ('balcony', 'fence') else .7 if i['kind'] in ('blank', 'gap') else 1.5
    open_ = [i for i in main if not i['gap']]; O, G = sum(i['w'] for i in open_), sum(i['w'] for i in main if i['gap']); edge = lambda i: 0 if i['gap'] or i['kind'] == 'balcony' else .28 if i['kind'] in ('window', 'door', 'vent') else .1
    ml, mr = (edge(main[0]), edge(main[-1])) if main else (0, 0); joints = [.15 if not a['gap'] and not b['gap'] else 0 for a, b in zip(main, main[1:])]; room = max(.3, L - ml - mr - sum(joints)); ko = kg = 1
    if O + G > room: kg = clamp((room - O) / G, .35, 1) if G else 1; ko = min(1, (room - G * kg) / O) if O else 1; kg = kg if O else min(2.2, room / G)
    elif G: ko = min(1.12, room / (O + G)) if O else 1; kg = min(2.2, (room - O * ko) / G)
    elif O > .8 * room: ko = min(1.2, room / O)
    slack = max(0, room - O * ko - G * kg) if main else 0; share = slack / (len(main) + 1) if main else 0; u = ml + share; P, Y, prev = [], [], None
    for n, i in enumerate(main): i['u'] = (u, u + i['w'] * (kg if i['gap'] else ko)); u = i['u'][1] + share + (joints[n] if n < len(joints) else 0)
    for n, i in enumerate(items):
        if 'u' not in i:
            if i['rel'] and prev: a, b = prev['u']
            elif i['kind'] == 'ac': nxt = next((j for j in items[n:] if 'u' in j), None); m = prev['u'][1] if prev else nxt['u'][0] if nxt else L / 2; a, b = m, m
            else: a, b = prev['u'] if prev and i['kind'] == 'wash' else (0, L)
            if i['rel'] and i['w'] and i['rel'] in ('behind it', 'below it', 'below', 'under it') and i['w'] < b - a: m = (a + b) / 2; a, b = m - i['w'] / 2, m + i['w'] / 2
            i['u'] = (a, b)
        a, b = i['u']; W = b - a; ps = list(i['p']); up = 0
        if i['rel'] == 'above it' and prev: up = min(H - .6, max([p[4] or 0 for p in prev['p']] or [2.1]))
        nxt = items[n + 1] if n + 1 < len(items) else None
        if 'behind' in i and not (nxt and nxt['rel'] == 'behind it'): ps += i['behind'](max(W, .5))
        if i['rel'] == 'behind it' and prev and prev['p'] and prev['p'][0][0] == 'open': ps = [[*p[:5], ' + '.join(s + ' o-128' for s in p[5].split(' + '))] if p[0] in HOLES else p for p in ps]
        for p in ps:
            if isinstance(p[2], str): m, v = a + W * p[1], float(p[2]); u0, u1 = m - v / 2, m + v / 2; s = clamp(0, u0, u1); u0, u1 = (max(u0, .03), max(u0, .03) + v) if u0 < .03 else (min(u1, L - .03) - v, min(u1, L - .03)) if u1 > L - .03 else (u0, u1)
            else: u0, u1 = a + W * p[1], a + W * p[2]
            P.append([p[0], max(0, u0), min(L, u1), p[3] + up, (min(p[4] + up, H) if up else p[4]) if p[4] is not None else None, p[5]])
        for p in i['y']: Y.append([p[0], a + W * p[1], a + W * p[2], *p[3:]])
        if not i['rel'] and i['w'] != 0: prev = i
    return P, Y
def short_colours(t): return re.sub('#([0-9a-f]{6})', lambda m: '#' + ''.join('%x' % round(v / 17) * 2 for v in rgb(m[0])), t)
def say(p, L):                                      # a piece in the words of the format
    r = 1 if L <= 18 else 2; a, b = round(p[1] / L * 100 * r) / r, round(p[2] / L * 100 * r) / r; b = b if b > a else a + 1 / r; y = lambda v: num(round(v * 20) / 20)
    return short_colours(f'{p[0]} {num(a)} {num(b)} {y(p[3])}' + (f' {y(p[4])}' if p[4] is not None else '') + re.sub(r'\s+', ' ', p[5]).rstrip())
def hides(p, q): return p[1] < q[2] - .02 and q[1] < p[2] - .02 and p[3] < (q[4] or q[3]) - .02 and q[3] < (p[4] or p[3]) - .02
def clear(P):                                       # openings never lie across each other: the later one gives way, inside a recess it moves in
    out = []
    for p in P:
        if p[0] in HOLES and not re.search(r'\bo-?\d|\bflat\b', p[5]):
            for q in [q for q in out if q[0] in HOLES and not re.search(r'\bo-?\d|\bflat\b', q[5])]:
                if not hides(p, q): continue
                m = re.search(r'\bd(\d+)', q[5]) if q[0] == 'open' else None
                if m and q[1] <= p[1] + .05 and q[2] >= p[2] - .05: p = [*p[:5], p[5] + f' o-{int(m[1]) - 2}']; break
                if p[1] + p[2] < q[1] + q[2]: p = [p[0], p[1], min(p[2], q[1] - .03), *p[3:]]
                else: p = [p[0], max(p[1], q[2] + .03), *p[2:]]
        if p[2] - p[1] > .12 or p[0] in ('pipe', 'ac', 'plant', 'tree'): out.append(p)
    return out

# ---------- which wall is which face
ALIAS = {'regidor': 'regidor street', 'a. dela cruz': 'apolinario dela cruz street', 'p. paterno': 'pedro paterno street', 'p. orias': 'pedro orias street', 'g. cordero': '#1325', 'm. j. sumilang': 'm j sumilang street', 'sumilang': 'm j sumilang street', 'tayabas-pagbilao': 'tayabas-pagbilao road', 'luis palad': 'luis palad street', 'quezon ave': 'quezon avenue'}
class Map:
    def __init__(s, coloured, called=()):           # called: ways without a name in the map that the survey gives one
        s.roads = roads(); s.names = {}; s.cells = {}; s.coloured = coloured
        for r in s.roads:
            if r['name']: s.names.setdefault(r['name'].lower(), []).append(r)
        s.short = sorted([(re.sub(r' (street|st\.|road|rd|avenue)$', '', n), n) for n in s.names if len(n) > 5] + list(ALIAS.items()), key=lambda k: -len(k[0]))
        for way, name in called:
            if s.roads[way]['name'] or re.search(r'way ?\d|^unnamed|without name', name): continue
            to = next((n for short, n in s.short if short in name.lower() and n[0] != '#'), None)
            if to: s.names[to].append(s.roads[way])
            elif name.lower() not in s.names: s.names[name.lower()] = [s.roads[way]]; s.short.insert(0, (name.lower(), name.lower()))
    def lines(s, text):                             # the streets a face names
        t = (text or '').lower(); m = re.findall(r'\b(?:way|lane) ?(\d+)', t)
        if m: return [s.roads[int(k)] for k in m if int(k) < len(s.roads)]
        out = []
        for short, name in s.short:
            if short in t:
                out += [s.roads[int(name[1:])]] if name[0] == '#' else s.names.get(name, []); t = t.replace(short, ' ')
        for c, ways in s.coloured.items():
            if c + ' street' in t: out += [s.roads[w] for w in ways]
        return out
    def near(s, x, z, far=60):
        cell = (int(x // 40), int(z // 40)); pool = s.cells.get(cell)
        if pool is None: X, Z = cell[0] * 40 + 20, cell[1] * 40 + 20; pool = s.cells[cell] = [r for r in s.roads if r['box'][0] - 100 < X < r['box'][2] + 100 and r['box'][1] - 100 < Z < r['box'][3] + 100]
        out = []
        for r in pool:
            b = r['box']
            if b[0] - far < x < b[2] + far and b[1] - far < z < b[3] + far:
                d = on_line(r['p'], x, z)
                if d[0] < far: out.append((d[0], r, d))
        return sorted(out, key=lambda d: d[0])
def pick_wall(P, M, text, cam, taken, first):
    lines = [r for r in M.lines(text) if on_line(r['p'], P.x, P.z)[0] < 80]; c = compass(text); anywhere = not lines and first; best = None
    if anywhere: lines = [r for _, r, _ in M.near(P.x, P.z)[:1]]
    for i, w in enumerate(P.walls):
        if w['L'] < 1.2: continue
        v = min(w['L'], 12) / 40 - (2 if i in taken else 0)
        if lines:
            d, px, pz = min((on_line(r['p'], w['mx'], w['mz']) for r in lines), key=lambda d: d[0])[:3]; k = max(d, .1); v += (w['nx'] * (px - w['mx']) + w['nz'] * (pz - w['mz'])) / k - d / 60
        if c: a = w['nx'] * c[0] + w['nz'] * c[1]; v += (.3 * abs(a) if lines else a)
        if cam and (first or not lines and not c): k = math.hypot(cam[0] - w['mx'], cam[1] - w['mz']) or 1; v += (.25 if lines else .8) * (w['nx'] * (cam[0] - w['mx']) + w['nz'] * (cam[1] - w['mz'])) / k
        if re.search(r'back|rear', text or '') and not lines: v += 0
        if best is None or v > best[0]: best = (v, i)
    return best[1]
def faces(rec, P, M):                               # wall -> floor -> items, in the order the record names them
    out, seen = collections.OrderedDict(), {}
    for f in rec.get('front') or []:
        t = f.get('face') or ''
        if t not in seen: seen[t] = pick_wall(P, M, t, world(rec.get('best')), set(seen.values()), not seen)
        try: n = int(1 if f.get('floor') is None else f['floor'])
        except (TypeError, ValueError): n = 1
        out.setdefault(seen[t], {}).setdefault(n, []).extend(str(i) for i in f.get('items') or [])
    return out

# ---------- one house or one part of it
COUNT = collections.Counter(); UNKNOWN = collections.defaultdict(list)
TWICE = re.compile(r'^(two|three|four|five|six|2|3|4|5|6) (?:x |more |small |big |tall |narrow |identical |equal |such |same )*(?=[a-z -]*(?:windows|doors|shutters|gates|openings|bays|shops|balconies|arches|shopfronts)\b)')
AFTER = re.compile(r',? ?\(?\b(?:x ?(\d)|(twice|three times|four times|five times)|(two|three|four|five|six) of them|repeats? (\w+)(?: times)?)\)?$')
def expand(items):
    out = []
    for t in items:
        t = t.strip(); low = t.lower(); n = 1; m = TWICE.match(low)
        if m: n = int(m[1]) if m[1].isdigit() else NUMBER[m[1]]; low = re.sub(r'(window|door|shutter|gate|opening|bay|shop|arche|shopfront|balconie)s\b', lambda k: {'arche': 'arch', 'balconie': 'balcony'}.get(k[1], k[1]), low[m.end():], 1); share = re.search(r'total|together|in all|over ', low)
        else:
            m = AFTER.search(low)
            if m: n = int(m[1] or 0) or {'twice': 2, 'three times': 3, 'four times': 4, 'five times': 5}.get(m[2] or '', 0) or NUMBER.get(m[3] or m[4] or '', 1); low = low[:m.start()]
        out += [low] * clamp(n, 1, 8)
    return out
def understood(it):                                 # an item counts as understood when its kind was found and it drew something, or says there is nothing
    return it['kind'] != 'panel' and (it['p'] or it['y'] or it['gap'] or 'behind' in it) or it['kind'] == 'panel' and any(p[0] == 'band' for p in it['p'])
def wall_items(items, L, H, fl, tag, real=None):
    got = []; real = real or L
    for t in expand(items):
        it = one_item(t, H, fl); COUNT['items'] += 1
        if understood(it): COUNT['items ok'] += 1
        else: UNKNOWN['item'].append((tag, t))
        got.append(it)
    wide = next((i for i in got if i['kind'] == 'balcony' and not i['rel'] and (i['w'] or 0) >= .75 * real), None); rest = [i for i in got if i is not wide]
    if wide and any(p[0] in HOLES for i in rest for p in i['p']) and sum(i['w'] or 0 for i in got if not i['rel']) > 1.15 * real:      # a balcony over the whole front: what does not fit beside it stands behind it
        wide.pop('behind', None); wide['rel'] = None; (P, Y), (Q, Z) = fit(rest, L, H), fit([wide], L, H); deep = wide['p'][0][0] == 'open'
        return clear([[*p[:5], ' + '.join(t + ' o-128' for t in p[5].split(' + '))] if deep and p[0] in HOLES else p for p in P] + Q), Y + Z
    P, Y = fit(got, L, H); return clear(P), Y
def heights(rec, n):
    g, sheet = rec.get('ground'), 'sheet' in str((rec.get('lower') or {}).get('mat')); low = (rec.get('close') or {}).get('h') or {}; low = low if isinstance(low, dict) else {}
    h = [3.3 if g in ('shops', 'market', 'office', 'offices') else 3.2 if g in ('school', 'chapel') else 2.8 if n == 1 and (sheet or rec.get('state') == 'old') else 3.0] + [2.8] * (n - 1); half = rec.get('half') or ''
    for i, k in enumerate(('lower', 'upper')):
        if isinstance(low.get(k), (int, float)) and i < n: h[i] = clamp(low[k], 2.5, 3.6)
    m = re.search(r'(?:tall|high)[\w -]*,? (\d\.?\d*) m|(\d\.?\d*) m high', half)
    if m: h[0] = clamp(float(m[1] or m[2]), 2.7, 6.5)
    elif 'mezzanine' in half: h[0] = 4.2
    return h
def made(m, fallback):                              # "plaster #c" of a floor
    if not isinstance(m, dict): return fallback
    q = Look(str(m.get('mat') or 'plaster')); mat = {'glass': 'glass'}.get(q.text) or material(q) or 'plaster'
    if q('mesh', 'grille', 'gate', 'net'): mat = 'sheet'
    if q('posts', 'panels', 'mixed'): mat = 'boards' if q('timber') else 'plaster'
    c = colour(str(m.get('color') or '').lower()) if m.get('color') else None; return f'{mat} {c or (fallback or "x #b8b2a4").split()[1]}'
SIGNS = (('church', 'church|chapel|parish|worship'), ('funeral', 'funeral'), ('pawn', 'pawn'), ('bank', 'bank|lending|money|remit|atm|cooperative|credit|insurance'), ('bakery', 'bak(e|ing)|bread|cake|pastr|donut'), ('drugs', 'pharmac|drug|botica|medicine'), ('clinic', 'clinic|dental|dentist|doctor|hospital|laborator|optical|eye|health|medical|vet'), ('salon', 'salon|barber|beauty|hair|spa|nail|massage'), ('laundry', 'laundr'), ('water', 'water|refill'), ('phone', 'phone|gadget|mobile|cell'), ('photo', 'photo|studio|camera'), ('print', 'print|copy|internet|computer|sign maker|tarpaulin'), ('parts', 'motor|tyre|tire|vulcan|car |auto|parts|repair|machine|welding|battery|workshop|bike|bicycle|car$|glass|aluminium'), ('gas', 'petrol|gas|fuel'), ('hardware', 'hardware|paint|tile|build|construction|lumber|timber|electric|plumb|furniture|coffin|junk|scrap'), ('fish', 'fish'), ('meat', 'meat|butcher|chicken|poultry|lechon|roast'), ('fruit', 'fruit|vegetable|flower|garden|plant'), ('rice', 'rice|feed|agri|farm'), ('gym', 'gym|fitness|dance'), ('hotel', 'hotel|inn|lodg|room|hostel|resort|boarding'), ('school', 'school|college|learning|tutor|academy|book|library|office supplies|education'), ('clothes', 'cloth|dress|tailor|shoe|boutique|ukay|garment|fabric|textile|uniform|second-hand|bag|jewel|gift'), ('food', 'eat|food|restaurant|cafe|coffee|kitchen|grill|pizza|burger|noodle|lomi|snack|sweet|delicac|(?<!off)ice|milk|tea|canteen|bar$|bar |drink|cook|pancit|bbq|barbecue|carinderia'), ('office', 'office|hall|government|law|notar|agency|station|post|barangay|centre|center|union|club|party'), ('store', '.'))
def sign_kind(text): return next((k for k, rx in SIGNS if re.search(rx, text.lower())), 'store')
GROUNDS = 'home shop garage office school market chapel wall open'.split()
GROUND = {'closed shops': 'shop', 'closed shop': 'shop', 'shops': 'shop', 'offices': 'office', 'blank wall': 'wall'}
def roof_of(rec, n, W, out):
    r = rec.get('roof') if isinstance(rec.get('roof'), dict) else {}; f = str(r.get('form') or 'gable-side'); mat = str(r.get('mat') or ''); c = colour(str(r.get('color') or '').lower()) if r.get('color') else None; said = ' '.join(rec.get('extras') or []).lower(); q = Look(said); note = str(rec.get('note') or '').lower(); c = c or '#8a5a48'
    deck = f.startswith('flat') and (mat != 'sheet' or r.get('deck')); form, angle = ('gable side', 18) if f.startswith('gable-side') else ('gable front', 18) if f.startswith('gable-to') else ('hip', 20) if f == 'hip' else ('vault', 0) if f.startswith('vault') else ('deck', 0) if deck else ('parapet', 0) if f == 'parapet' else ('shed', 8)
    if angle: angle = angle + 10 if re.search(r'steep[\w -]*(roof|gable|hip)', said + note) else max(6, angle - 6) if re.search(r'(low|flat)(-pitched)? (roof|gable|hip|pitch)', said + note) else angle
    m = re.search(r'(?:eaves?|overhang|roof edge)[\w -]*? (\d?\.\d+|\d)(?! ?m? high)\b', said); over = float(m[1]) if m else 1 if re.search(r'(very )?(wide|deep|big|broad)[\w -]*(eave|overhang)', said) else .3 if n and re.search(r'(short|narrow|no|small)[\w -]*(eave|overhang)', said) else .6; over = clamp(over, .1, 1.6)
    s = [form, c]
    if re.search(r'\broofless|without a roof', said + note): s, angle = ['none', c], 0
    if angle: s += [str(angle), num(over)]
    if mat == 'tiles' or 'tile' in said and re.search(r'roof[\w -]* tile|tiled? roof', said): s.append('tile')
    if re.search(r'(two|twin|double|three)[\w -]* gables|gables? repeat', said): s.append('n2')
    half = str(rec.get('half') or '').lower()
    if form in ('deck', 'parapet'):
        if re.search(r'room|storey behind|level|set.back', half): h = Look(half); s += ['room', h.own or (rec.get('upper') or rec.get('lower') or {}).get('color') or '#c9c4b8']
        if re.search(r'(open|sheet|steel|green|red|blue|white|brown)[\w -]*roof (on posts )?(over|on|above) the (roof )?(deck|terrace)|deck (with a |under a )?[\w -]*roof|roof deck[\w ,-]*(canopy|covered|roof over)|shade roof|open roofed', said + half + note): s.append('shade')
        if re.search(r'rebar|starter bars|bare (steel )?rods|unfinished', said): s.append('raw')
    if form == 'shed' and re.search(r'slop\w+ (down )?(to|towards) the (street|front)|falls to the (street|front)|low edge to the street', said + note): s.append('slope f')
    out['roof'] = ' '.join(s); return angle

# ---------- extras: everything that hangs on, stands before or tops the house
THINGS = [(k, re.compile(rx)) for k, rx in (
    ('skirt', r'canop(y|ies)|awnings?|lean-to|pent[ -]?roof|hoods?\b|sun ?shades?|sheet strip|eyebrow|visor|(low|porch|side|small|front|lower|strip|sheet|second|pitched|corrugated|tiled?|rusty|terrace) roofs?\b|roof (strip|skirt|band)|skirt roof|tent|sheet flap|roof(ed)? (over|on posts)|slab (over|above|canopy)|porch\b|carport|shed\b|overhang(ing)? slab|parasols?|umbrellas?'),
    ('back', r'(upper|second|top) (floor|storey|level|part|block)s?\b[\w ,-]*\b(set|stands?|steps?|lies) back\b.*'),
    ('out', r'(upper|second|third|first|top) (floor|storey|part|level)s? [\w ,-]*(stick|jut|overhang|stand|project|reach|hang|cantilever|lean)\w*|overhanging (upper|second)|cantilever\w*|bay (stick|jut|project)\w*|jett\w+|(cage|galler(y|ies)|balcon(y|ies)|box|hangs?|front)[\w ]*(sticks?|stands?|slightly) (out|over)|box(ed)? bay|oriel'),
    ('gutter', r'gutters?'), ('pipe', r'(down|rain|drain|water|waste|vent|pvc|blue|orange|white|grey)[ -]?(water )?pipes?|\bpipes?\b|downspouts?'),
    ('ac', r'air[ -]?con\w*|\bac\b|split units?|cooling units?|outdoor units?'), ('tank', r'tanks?\b|water drum'), ('dish', r'dish(es)?\b|satellite'), ('mast', r'antennas?|aerials?|\bmast|cell tower|antenna'),
    ('solar', r'solar (panel|water|cell)\w*'), ('eave', r'eaves?\b|overhangs?\b|soffits?|bargeboards?|verge|roof edge|edge boards?|fascia|ceiling|barge'),
    ('gable', r'gables?\b|dormers?|attic|pediment|lantern roof|clerestory|monitor roof|roof window'), ('deckrail', r'roof (deck|terrace)|terrace|deck\b|roof rail\w*|rail(ing)? on (the )?roof|railings?|balustrade|balusters?|balcony|balconies|veranda\w*|loggia|penthouse|top floor|roof room|open (top|upper) floor'),
    ('parapet', r'parapets?'), ('face', r'(upper|lower|ground floor|end|outer|front|whole|corner) (walls?|part|half|storey|floor)|(left|right|upper|lower|ne|se|sw|nw) (half|third)|^(ne|se|sw|nw) \d|facades?|facing|walls? (of|in|clad|covered|painted|grooved)|(plaster|cement|stucco|tiles|cladding|slips|stones?|slats|boards|sheets|bricks?|planks|slate|pebbles?)( (above|below|upstairs|on|in|all|with|over|under|to|between).*)?$'),
    ('fence', r'fences?|gates?\b|gateway|gate ?posts?|(garden|boundary|low|front|yard|perimeter|block|retaining|concrete|side|plot|high|stone) walls?|pickets?|hoarding|wall (with|topped|along|before|in front|on the|of|\d)|walls?\b'),
    ('plants', r'plants?\b|trees?\b|hedges?|pots?\b|potted|planters?|shrubs?|bush(es)?|palms?|bananas?|garden|creepers?|vines?|flowers?\b|bougainvillea|ferns?|climbers?|greenery|orchids?|ivy|cact\w+|papaya|mango|bamboo|coconut|grass|weeds|planted|overgrown|lawn|dracaena|hibiscus|oleander|brambles?'),
    ('base', r'\bbase\b|\bdado|plinth|skirting|lower (part|third|half|band|strip)|foot of the wall|bottom (band|strip|edge)|foot band'),
    ('band', r'bands?\b|stripes?|moulding|cornice|string course|strips?\b|ledges?|lintels?|slab edges?|ribs?|lines?\b|edges?\b|trim|frames?\b|surrounds?|ornaments?|quoins?|panels?|beams?|floor slab|reliefs?|medallions?|crest|arch(es)?\b|rosettes?|emblem|coat of arms|patterns?|cladding|clad\b|boards?\b'),
    ('posts', r'pillars?|columns?|posts?\b|pilasters?|piers?\b|stilts|fins?\b|buttress\w*|props?\b|corner post'), ('steps', r'steps?\b|stairs?\w*|ramp\w*|ladder|threshold|stoop|raised'),
    ('age', r'stain\w*|crack\w*|peel\w*|mould\w*|moss\w*|algae|weather\w*|rust\w*|patch\w*|streak\w*|worn|faded|flaking|bare|broken|damp|dirt\w*|black\w*|soot|repainted|fresh(ly)?|new paint|unpainted|unplastered|old\b|damaged|exposed|spall\w*|hole\w*|crumbl\w*|missing'),
    ('raw', r'rebars?|starter bars?|reinforc\w*|unfinished|(steel|bare) rods'), ('meter', r'meters?\b|electric box|fuse box|service box|meter box\w*|cable box|junction box'), ('sign', r'signs?\b|signboards?|billboards?|posters?|banners?|murals?|letters|lettering|notice\w*|tarpaulins? (print|with)|advert\w*|painted (picture|sun)|logo|house number|number plate|plaque|menu|stickers?|barber pole|pictures?|clock|cross\b|statue\w*|image|figure\w*|shrine|niche|grotto'),
    ('wash', r'laundry|washing|clothes'), ('cloth', r'tarps?|tarpaulins?|cloths?|curtains?|blinds?|nets?\b|netting|canvas|shade cloth|sheets? hung|plastic sheet\w*|sails?\b'), ('lamp', r'lamps?\b|lights?\b|lanterns?|floodlights?|bulbs?|spotlights?|camera'),
    ('vent', r'vents?\b|louvre\w*|pierced|breeze|ventilat\w*|exhaust|chimney|flue|blocks?\b|jalousie\w*|lattice|grilles?|grid|bars\b|mesh|screens?'), ('stall', r'stalls?\b|tables?\b|counters?|racks?\b|crates|display|goods|fridges?|freezers?|cabinets?|shel(f|ves)|cart\b|kiosk|baskets?|sacks|gas (bottles|cylinders)|bottles|drums?|barrels?|vending|glass case|showcase|firewood|timber|lumber|pallets|gravel|sand\b|boxes|buckets?'),
    ('opening', r'windows?|doors?\b|openings?|shutters?|passage\w*|alley|driveway|drive\b|entrance|garage|hatch'), ('side', r'side|rear|back|behind|wing|extension|annex|neighbour\w*|next|party|end wall|corner|third|upper|second|level|storey|floor|roofs?|tower|room|part\b|front|gap|house'),
    ('paint', r'\w+ and \w+ (paint\w*|colours?)|paint\w*|plaster\w*|tiles?\b|tiled|stone\w*|brick\w*|sheets?\b|concrete|glass|sheeting|corrugated|colour\w*|wood\w*|steel|iron'))]
STREET = re.compile(r'\b((power|electric|utility|lamp|street|telephone|concrete|steel|traffic|timber|wooden|light|leaning|old|big|grey) )*(poles?)\b|lamp ?posts?|street ?(lamp|light)s?|wires?\b|cables?|\bcars?\b|jeep\w*|motor(bike|cycle)\w*|tricycle\w*|scooters?|bicycles?|bikes?\b|\bvans?\b|trucks?|\bbus|vehicles?|parked|kerbs?|drains?\b|gutter of the street|pavement|manhole|hydrant|people|person|woman|\bman\b|dogs?\b|\bcats?\b|\bhens?|chickens?|umbrella|flags?\b|bunting|buntings|streamers|flaglets|festoon\w*|ornament on string|chairs?|benches|bench|stools?|seats?|basketball|hoop|bins?\b|rubbish|trash|garbage|debris|rubble|sandbags|cones?|barrier|transformer|bell\b|toys?|broom|bollard\w*|traffic|zebra|crossing|apron|forecourt|parking|paved|paving|pavers|waiting shed|monument|tyres?\b|tires?\b|mirror|christmas|parol|star\b|stars\b|wreath|bridge|river|canal|stream|loudspeaker|speaker|pump\w*|dispenser|scaffold\w*|mail ?box|pennant|hopper|globe lamp')
def metres(q, d):                                   # a depth said in a phrase
    m = re.search(r'(?<![\w#.])(\d?\.\d+|\d)(?! ?(?:x|m? high|floors?|storeys?|windows?|small|posts|of))\b', re.sub('#[0-9a-f]{6}', '', q.text)); return float(m[1]) if m else d
class Part:
    def __init__(s, rec, n, L, gap, letters, tag):
        s.rec, s.n, s.L, s.gap, s.letters, s.tag = rec, n, L, gap, letters, tag; s.H = heights(rec, n); s.w = {}; s.y = {}; s.x = []; s.gates = []; s.o = {}; s.age = 0; s.k = GROUND.get(rec.get('ground'), rec.get('ground') or 'home'); s.k = s.k if s.k in GROUNDS else 'home'; s.trim = colour(str(rec.get('trim') or '').lower()) if rec.get('trim') else None
    def put(s, k, fl, *pieces):
        if k in s.L and 0 <= fl < s.n: s.w.setdefault(k, {}).setdefault(fl, []).extend(pieces)
    def where(s, text):                             # the walls a phrase means
        t = text.lower(); out = s.letters(t)
        if re.search(r'both (streets|fronts|sides|faces|street sides)|round the corner|around the corner|all (a?round|sides)|along both|two streets|wraps?', t): out = [k for k in 'frl' if k == 'f' or k in s.w or 'all' in t] or ['f']
        if not out and re.search(r'\b(right|left)[\w -]*(side|wall)|side wall|end wall|fire ?wall', t): out = ['r' if 'right' in t else 'l' if 'left' in t else next((k for k in 'rl' if k in s.L and k not in s.w), 'r')]
        if not out and re.search(r'\b(rear|back)\b', t): out = ['b']
        return [k for k in out if k in s.L] or ['f']
    def span(s, text, k, fl=0):                     # the part of a wall a phrase means, metres
        L = s.L[k]; t = text.lower(); it = s.w.get(k, {}).get(fl, [])
        for rx, kinds in ((r'(over|above|before|at|beside|round|in front of) (the |a |both |each |every )?[\w -]*(doors?|entrance)', ('leaf', 'louv')), (r'(over|above|before|in front of|under) (the |a |both |all |each |every )?[\w -]*(windows?)', ('pane', 'jal', 'louv', 'shell')), (r'(over|above|before|in front of|under) (the |a )?[\w -]*(shop|store|stall|counter|opening|shutters?)', ('shop', 'show', 'roll', 'open', 'fold')), (r'(over|above|before|in front of) (the |a )?[\w -]*(gate|garage)', ('grid', 'fold', 'open', 'leaf'))):
            if re.search(rx, t):
                p = [i for i in it if i[0] in kinds]
                if p: return max(0, min(i[1] for i in p) - .2), min(L, max(i[2] for i in p) + .2)
        if re.search(r'left (half|part|side|end|third)|on the left|at the left', t): return 0, L * (.35 if re.search('end|third', t) else .5)
        if re.search(r'right (half|part|side|end|third)|on the right|at the right', t): return L * (.65 if re.search('end|third', t) else .5), L
        if re.search(r'\bpart of|half (the )?(front|width)|middle|centre', t): return L * .25, L * .75
        return 0, L
    def key(s, text, d=None):
        ks = s.where(text); k = ''.join(ks)
        if len(ks) == 1:
            a, b = s.span(text, ks[0], 0); L = s.L[ks[0]]
            if b - a < L * .93: return f'{k}{round(a / L * 100)}-{max(round(a / L * 100) + 4, round(b / L * 100))}'
        return k
    def yard(s, k, pieces, d=None):
        g = s.gap.get(k, 1); m = clamp(s.away if d is None else d, .15, max(.15, g)); s.y.setdefault((k, round(m, 1)), []).extend(pieces)
    def extra(s, text):                             # -> 'ok', 'street' (not a thing of the house) or None
        t = text.lower().replace('air-conditioner', 'air conditioner'); done = None
        for phrase in re.split(r'; |, (?!\d)|(?<=\w) (?:and|with|plus) (?=[a-z#])', t) if len(t) > 24 else [t]:
            r = s.phrase(phrase, t); done = next((k for k in ('ok', 'note', 'street') if k in (r, done)), None)
        if done is None: done = s.phrase(t, t)
        return done
    def phrase(s, t, whole):
        found = [(m.start(), i, k) for i, (k, rx) in enumerate(THINGS) for m in [rx.search(t)] if m]; out = STREET.search(t); found = [f for f in found if f[2] not in ('side', 'paint', 'age', 'vent', 'band')] or [f for f in found if f[2] in ('band', 'vent')] or found
        if out and (not found or out.start() <= min(found)[0] or found[0][2] in ('posts', 'lamp', 'side', 'paint', 'age')): return 'street'
        if not found: return None
        k = min(found)[2]; return getattr(s, 'x_' + k)(Look(t), t, whole)
    def x_skirt(s, q, t, whole):
        ks = s.where(whole); d = metres(q, 1.0); d = clamp(d, .3, 3.5); c = q.col('awning', 'board', 'own', 'tile', 'cloth', 'parapet', 'frame', 'post') or s.trim or '#8a5a48'; H = s.H[0]
        if q('umbrella', 'umbrellas', 'parasol', 'parasols', 'tent', 'tents'): return 'street'
        if q.has('(two|2|both|each|every) (storey|floor)|both (floors|storeys)|each floor|over upper|over the upper|upper (floor|window)|above the upper|top floor'): level = s.n - 1
        else: level = 0
        slab = q('concrete', 'slab', 'cement', 'flat') and not q('sheet', 'corrugated'); y = sum(s.H[:level + 1]) - (.02 if level < s.n - 1 else .45); key = s.key(whole)
        marks = (' deck' if slab else '') + (' tile' if q('tile', 'tiles', 'tiled') else '') + (' post' if d > 1.7 or q('posts') or 'on posts' in whole else '') + (' scal' if q('scalloped') else '') + (' strut' if q('struts', 'brackets') or 'bracket' in whole else '') + (' g' if 'gutter' in whole else '')
        if q('fabric', 'cloth', 'barrel', 'bubble', 'striped'):
            a, b = s.span(whole, ks[0]); s.put(ks[0], level, ['awn', a, b, s.H[level] - .8, s.H[level] - .3, tail(c, f'd{round(d * 100)}', 'stripe' if q('striped') else '')]); return 'ok'
        line = f'skirt {key} {num(round(y, 1))} {num(round(d, 1))} {".15" if slab else num(round(clamp(d * .28, .15, .6), 2))} {c}' + (f' {q.c["trim"]}' if q.c.get('trim') else '') + marks
        if not any(l.split()[:3] == line.split()[:3] for l in s.x): s.x.append(line)
        return 'ok'
    def x_out(s, q, t, whole):
        d = clamp(metres(q, .7), .2, 1.5)
        if s.n > 1:
            v = s.o.setdefault('out', [0, 0, 0, 0])
            for k in s.where(whole): v['frbl'.index(k)] = d
        return 'ok'
    def x_back(s, q, t, whole):                     # a terrace on the ground floor, the storey above behind it
        if s.n != 2: return 'note'
        d = clamp(metres(q, 2), .6, min(4, s.L.get('r', 8) * .45)); s.o.setdefault('out', [0, 0, 0, 0])[0] = -d; up = s.w.setdefault('f', {}).setdefault(1, []); rail = [p for p in up if p[0] == 'balc']
        for p in rail: p[5] = re.sub(r' d\d+', '', p[5]) + f' d{round(d * 100)}'
        if not rail: up.append(['balc', 0, s.L['f'], 0, .95, tail(q.col('parapet', 'rail') or (made(s.rec.get('lower'), 'plaster #b8b2a4').split()[1]), f'd{round(d * 100)}', 'solid')])
        return 'ok'
    def x_gutter(s, q, t, whole):
        if not any(l.startswith('gutter') for l in s.x): s.x.append('gutter ' + (q.col('own', 'board') or '#c9cbc9'))
        if 'pipe' in t: s.x_pipe(q, t, whole)
        return 'ok'
    def x_pipe(s, q, t, whole):
        k = s.where(whole)[0]; L = s.L[k]; a = .12 if 'left' in whole else L - .22; c = q.col('own', 'awning') or '#b9b6ac'
        if not any(p[0] == 'pipe' for p in s.w.get(k, {}).get(0, [])):
            for i in range(s.n): s.put(k, i, ['pipe', a, a + .1, 0, s.H[i], tail(c)])
        return 'ok'
    def x_ac(s, q, t, whole):
        n = next((NUMBER[w] for w in q.t if w in NUMBER and NUMBER[w] > 1), None) or int(next((w for w in q.t if w.isdigit()), 0)) or (2 if re.search(r'conditioners|units|boxes', t) else 1); s.x.append(f'ac n{clamp(n, 1, 8)}'); return 'ok'
    def x_tank(s, q, t, whole):
        if re.search(r'gas tank|lpg', t): return 'street'
        s.x.append(f'tank n{2 if re.search(r"two|tanks", t) else 1} {q.col("own") or ("#4a6a8a" if "blue" in t else "#b9bcbd")}' + (' tower' if re.search('tower|stand|frame', whole) else '')); return 'ok'
    def x_dish(s, q, t, whole): s.x.append('dish'); return 'ok'
    def x_mast(s, q, t, whole): s.x.append('mast'); return 'ok'
    def x_solar(s, q, t, whole): return 'street' if 'lamp' in t or 'light' in t else 'ok'
    def x_eave(s, q, t, whole):
        c = q.col('awning', 'board', 'own', 'parapet', 'trim', 'frame')
        if re.search(r'soffit|ceiling|underside|under the', t): s.o.setdefault('so', c or '#d8d2c4')
        elif c and not s.o.get('t'): s.o['t'] = c
        return 'ok'
    def x_gable(s, q, t, whole):
        c = q.col('parapet', 'board', 'own', 'gr'); mat = material(q)
        if re.search(r'window|louvre|vent|opening|lattice|pierced|jalousie|round hole|small (dark )?hole', t):
            w = clamp(metres(q, .9), .5, 2.2); L = s.L['f']; y = s.H[-1] + .15; s.put('f', s.n - 1, ['vent' if re.search('louvre|vent|lattice|pierced', t) else 'pane', L / 2 - w / 2, L / 2 + w / 2, y, y + .7, ' flat' + (' l2' if not re.search('louvre|vent|lattice|pierced', t) else '') + tail(q.col('frame', 'grille'))])
        elif c or mat: s.gable = f'{mat or "plaster"} {c or "#8a7a68"}'
        return 'ok'
    def x_deckrail(s, q, t, whole):
        flat = (s.rec.get('roof') or {}).get('deck') or 'deck' in str((s.rec.get('roof') or {}).get('form'))
        if re.search(r'roof deck|roof terrace|on (the )?(roof|deck)|roof rail|penthouse|roof room' + ('|deck|terrace|top floor|open (top|upper)' if flat else ''), whole):
            q = Look(whole); c = q.col('rail', 'grille', 'parapet', 'own') or '#8f9090'; y = s.H[-1]
            if not getattr(s, 'deckrail', 0): s.deckrail = 1; [s.put(k, s.n - 1, ['balc', 0, s.L[k], y, y + .95, tail(c, rail_style(q))]) for k in s.where(whole)]
            return 'ok'
        if 'ventanilla' in t: return 'note'
        if s.n == 1: return s.x_fence(q, t, whole) if re.search(r'rail|balust', t) else 'note'
        if s.n > 1 and not any(p[0] == 'balc' for f in s.w.values() for v in f.values() for p in v):
            q = Look(whole); c = q.col('rail', 'grille', 'parapet', 'own') or '#8f9090'; k = s.where(whole)[0]; s.put(k, 1, ['balc', 0, s.L[k], 0, .95, tail(c, 'd80', rail_style(q))])
        return 'ok'
    def x_parapet(s, q, t, whole):
        h = clamp(tall(q, metres(q, .9)), .3, 1.6)
        if re.search(r'balcon', whole): return 'note'
        s.o.setdefault('par', round(h, 1)); return 'ok'
    def x_face(s, q, t, whole):                     # what a storey, or half of it, is made of
        if re.search(r'fence|garden wall|boundary|yard|planter', t) or re.search('front wall', t) and re.search(r'high|round|\d\.\d|low|rail|gate', t): return s.x_fence(q, t, whole)
        if 'gable' in t and not re.search('wall', t): return s.x_gable(q, t, whole)
        if re.match(r'([\w-]+ ){0,3}(bands?|strips?)\b', t): return s.x_band(q, t, whole)
        if re.search(ACCENT, whole):                    # a piece of the front, not its wall
            i = s.n - 1; g = [p for p in s.w.get('f', {}).get(i, []) if p[0] in ('pane', 'jal')]; c = q.col('own', 'tile', 'parapet')
            if not (re.search(r'under (the|each) window', whole) and g and c): return 'note'
            for p in g if 'each' in whole else g[:1]: u = (p[1] + p[2]) / 2; s.put('f', i, ['band', u - .5, u + .5, .1, .75, tail(c, material(q), 'p3')])
            return 'ok'
        if s.where(whole) != ['f'] or re.search(r'\bend wall|side wall|party wall', whole): return s.x_side(q, t, whole)
        c = q.col('own', 'parapet', 'tile', 'board', 'trim'); mat = material(q); mat = 'chip' if q('stucco') else mat; fl = s.n - 1 if re.search(r'upper|above|upstairs|top', whole) else 0 if re.search(r'lower|below|ground|foot', whole) else None; m = re.search(r'(left|right|se|sw|ne|nw) (half|third|part|bay|end|\d)', whole)
        if not c and mat in (None, 'concrete') or re.search(r'\b(on|round|of|at) (the |both |a )?(\w+ )?(balcon|column|pillar|post|gate|door|window|parapet|stair|porch)|next (house|door)|neighbour|house behind|building behind', whole): return 'note'
        if m or re.search(r'bay|corner|patch', whole):
            a, b = s.span(t if re.search(r'\b(left|right)\b', t) else whole, 'f')
            if b - a > s.L['f'] * .95: return 'note'
            for i in range(s.n) if fl is None else [fl]: s.w.setdefault('f', {}).setdefault(i, []).insert(0, ['band', a, b, 0, s.H[i], tail(c, mat if mat != 'concrete' else '', 'p1')])
        else:
            done = 'note'
            for i in range(s.n) if fl is None else [fl]:        # the record's own colour of a storey is measured, a colour word is not
                own = s.rec.get('upper' if i else 'lower') or (s.rec.get('lower') if fl is None else None); own = own if isinstance(own, dict) else {}; has = made(own, None).split()[0] if own.get('mat') else 'plaster'
                m_ = mat if mat and mat != has and (fl is not None or not any(str((s.rec.get(w) or {}).get('mat')) in (mat, 'boards' if mat == 'planks' else mat) for w in ('lower', 'upper') if isinstance(s.rec.get(w), dict))) and (has in ('plaster', 'concrete') or re.search(r'clad|upper|upstairs|lower|below|ground', whole)) else None; c_ = None if own.get('color') else c
                if m_ or c_: s.faced[i] = (m_, c_); done = 'ok'
            return done
        return 'ok'
    def x_fence(s, q, t, whole):
        ks = s.where(whole)
        if re.search(r'side wall|party wall|end wall|gable wall|(upper|lower|rear|back|house|outer|bare|north|south|east|west|left|right) wall|walls? (of|in|with|up)|firewall|(blank|bare|plain|tall|stained|unpainted|raw)[\w -]* wall', t) and not re.search(r'fence|gate|garden|yard|boundary', t): return s.x_side(q, t, whole)
        if (tall(q) or 0) >= 5: return 'note'          # the house itself
        if re.search(r'gate ?-?house', t): return 'note'
        if s.y if not re.search(r'fence|picket|\bgates?\b|(low|front|garden|yard|boundary) wall', t) else any(p[0] in FENCE for v in s.y.values() for p in v): return 'ok'
        for k in ks:
            L = s.L[k]; a, b = s.span(whole, k)
            if re.search(r'\bgates?\b|gateway', t) and 'fence' not in t and 'wall' not in t:
                if re.search(r'gate ?-?(posts?|piers?|lamps?)', t): return 'note'
                m = b - a if re.search('full width|whole|along', whole) else metres(q, 2.4); c = q.col('door', 'own', 'grille', 'board'); u = (b + a) / 2; p = [['gate', max(0, u - m / 2), min(L, u + m / 2), 0, 1.8, tail(c or '#4a4744', bar_style(q, 'bars') if q(*GRILLE) else 'solid')]]; s.gates.append((k, p[0])); continue
            else: p = [[i[0], a, b, *i[3:]] for i in fence_piece(Look(whole))]
            s.yard(k, p)
        return 'ok'
    def x_plants(s, q, t, whole):
        k = s.where(whole)[0]; a, b = s.span(whole, k); big = re.search(r'\btree|banana|palm|mango|coconut|papaya|tall|big|bamboo', t)
        if re.search(r'balcon|upper|deck|roof|hanging|window', whole) and s.n > 1: s.put(k, 1, ['pots', a + .3, b - .3, .95 if re.search('balcon|deck|roof', whole) else .85, None, f' n{clamp(round((b - a) * .9), 2, 8)}']); return 'ok'
        if re.search(r'creeper|vine|ivy|climb|overgrown (wall|front|house)|bougainvillea|covered (in|with)', whole): s.put(k, 0, ['vine', a, a + (b - a) * .4, 0, s.H[0], '']); return 'ok'
        s.yard(k, [['tree', b * .8, None, 0, None, '']] if big and s.gap.get(k, 0) > 1.2 else [['plant', a, b, 0, None, f' n{clamp(round(b - a), 2, 8)}' + (' big' if re.search('hedge|shrub|bush|big|tree|palm|banana', t) else '')]], .4 if not big else max(.9, min(s.away, s.gap.get(k, 1)) - .6)); return 'ok'
    def x_base(s, q, t, whole):
        c = q.col('parapet', 'own', 'tile', 'trim'); h = clamp(tall(q, metres(q, .6)), .2, 1.6); mat = material(q)
        if mat in ('tiles', 'split', 'stone', 'brick', 'chip') or h > .75:
            for k in s.where(whole): s.put(k, 0, ['band', 0, s.L[k], 0, h, tail(c or '#9a948a', mat if mat != 'concrete' else '', 'p3')])
        elif c: s.o['base'] = c
        return 'ok' if c or mat else None
    def x_band(s, q, t, whole):
        c = q.col('trim', 'own', 'parapet', 'board', 'post', 'tile', 'frame', 'sign') or s.trim or '#d8d2c4'; k = s.where(whole)[0]; h = clamp(tall(q, .3), .1, .8); L = s.L[k]
        if re.search(r'\bbase\b|foot', t): return s.x_base(q, t, whole)
        if re.search(r'between|floor|storey|slab|first|middle|over the (ground|shop)|string', whole) and s.n > 1: s.put(k, 0, ['band', 0, L, s.H[0] - h * .6, s.H[0], tail(c, 'p4')])
        elif re.search(r'top|roof|parapet|cornice|upper|eave', whole): s.put(k, s.n - 1, ['band', 0, L, s.H[-1] - h, s.H[-1], tail(c, 'p5')])
        elif re.search(r'upright|vertical|corner', whole):
            for i in range(s.n): s.put(k, i, ['band', L - .35, L, 0, s.H[i], tail(c, 'p4')])
        elif re.search(r'frame|surround|window|door|trim|edge', t):
            if not s.o.get('t') and (q.col('trim', 'own', 'frame')): s.o['t'] = c
        elif s.n > 1: s.put(k, 0, ['band', 0, L, s.H[0] - h * .6, s.H[0], tail(c, 'p4')])
        else: s.put(k, 0, ['band', 0, L, s.H[0] - h, s.H[0], tail(c, 'p4')])
        return 'ok'
    def x_posts(s, q, t, whole):
        c = q.col('post', 'own', 'tile', 'parapet') or '#d8d2c4'; k = s.where(whole)[0]; L = s.L[k]; n = next((NUMBER[w] for w in q.t if w in NUMBER), None) or (1 if re.search(r'corner (post|pillar)|\b(post|pillar|column|pier)\b', t) else clamp(round(L / 3) + 1, 2, 6)); mat = material(q); mat = mat if mat in ('split', 'brick', 'stone', 'tiles', 'chip') else ''
        at = [L - .2] if n == 1 else [.2 + (L - .4) * i / (n - 1) for i in range(n)]; free = lambda i, u: not any(p[0] in HOLES | {'balc'} and p[1] < u + .12 and p[2] > u - .12 for p in s.w.get(k, {}).get(i, []))
        for u in at:
            for i in range(s.n if not re.search('porch|ground|shop|canop', whole) else 1):
                if free(i, u): s.put(k, i, ['band', u - .15, u + .15, 0, s.H[i], tail(c, mat, 'p8', 'round' if q('round', 'fluted') else '')])
        return 'ok'
    def x_steps(s, q, t, whole):
        k = s.where(whole)[0]; a, b = s.span(whole + ' at the door', k)
        if re.search(r'stairs?\w*|ladder', t) and not re.search('steps', t): L = s.L[k]; s.yard(k, [['steps', L * .02, min(L, L * .02 + 1), 0, None, ' 2.6']], .2); return 'ok'
        s.put(k, 0, ['steps', a, max(b, a + .8), 0, .3, '']); return 'ok'
    def x_age(s, q, t, whole): s.age += .06 if not q('fresh', 'freshly', 'repainted', 'new') else -.15; return 'ok'
    def x_raw(s, q, t, whole):
        s.raw = 1; return 'ok'
    def x_meter(s, q, t, whole): s.put('f', 0, ['meter', .3, .3 + (n := clamp(next((NUMBER[w] for w in q.t if w in NUMBER), 2), 1, 6)) * .28, 1.5, 1.9, f' n{n}']); return 'ok'
    def x_sign(s, q, t, whole):
        k = s.where(whole)[0]; a, b = s.span(whole, k)
        if re.search(r'sign|board|banner|tarp|poster|mural|letter|picture|advert', t) and 'number' not in t: w = clamp(metres(q, min(1.4, b - a)), .4, b - a); s.signs.append((w, .7, q.col('sign', 'own') or '#d8d4c8', whole))
        elif re.search(r'cross\b', t): s.x.append('cross')
        return 'ok'
    def x_wash(s, q, t, whole):
        k = s.where(whole)[0]; a, b = s.span(whole, k)
        if re.search('roof|deck', whole): s.x.append('wash')
        else: s.put(k, min(1, s.n - 1), ['wash', a + .3, min(b, a + 3.3), 2.1, None, ' n5'])
        return 'ok'
    def x_cloth(s, q, t, whole):
        k = s.where(whole)[0]; a, b = s.span(whole, k); w = clamp(metres(q, min(2.4, b - a)), .6, b - a); m = (a + b) / 2; s.put(k, 1 if re.search('balcon|upper|deck', whole) and s.n > 1 else 0, ['cloth', m - w / 2, m + w / 2, 1.1, 2.5, tail(q.col('cloth', 'grille', 'own') or '#5a7a9a', 'net' if 'net' in t else '', 'stripe' if q('striped') else '')]); return 'ok'
    def x_lamp(s, q, t, whole): s.x.append(f'lamp n{2 if re.search("lamps|lights|two", t) else 1}'); return 'ok'
    def x_vent(s, q, t, whole):
        k = s.where(whole)[0]; a, b = s.span(whole, k)
        if re.search(r'chimney|flue|exhaust|ventilator', t): s.x.append('mast'); return 'ok'
        if re.search(r'grille|bars|grid|lattice|mesh|screen', t): return 'note'   # colours of grilles stand in the items
        if re.search(r'pierced|breeze|vent', t): i = s.n - 1 if re.search('upper|top|eave|roof', whole) else 0; s.put(k, i, ['vent', a + (b - a) * .4, a + (b - a) * .6, s.H[i] - .7, s.H[i] - .3, '']); return 'ok'
        return s.x_side(q, t, whole)
    def x_stall(s, q, t, whole):
        k = s.where(whole)[0]; a, b = s.span(whole, k); w = min(b - a, clamp(metres(q, 1.6), .6, 4))
        if not any(p[0] == 'stall' for p in s.w.get(k, {}).get(0, [])): s.put(k, 0, ['stall', a + .2, a + .2 + w - .3, 0, .85, tail(q.col('goods', 'own'), 'd60', 'fruit' if q('fruit', 'vegetables') else 'glass' if q('glass') else '')])
        return 'ok'
    def x_opening(s, q, t, whole):
        k = s.where(whole)[0]
        if k != 'f' and k not in s.w: it = one_item(q.text, s.H[0], 0); s.put(k, 0, *clear(fit([it], s.L[k], s.H[0])[0])); return 'ok'
        return 'note' if s.w.get('f') else None
    def x_side(s, q, t, whole):
        c = q.col('own', 'parapet', 'board', 'tile'); mat = material(q); ks = [k for k in s.where(whole) if k != 'f']
        if ks and (c or mat or re.search('blank|bare|plain|raw|unplastered', whole)):
            for k in ks:
                if k in s.w: continue
                for i in range(s.n): s.put(k, i, *([['band', 0, s.L[k], 0, s.H[i], tail(c or '#9a968c', mat if mat != 'concrete' else '', 'p1')]] if c or mat else []))
                s.w.setdefault(k, {}).setdefault(0, [])
            return 'ok'
        return 'note' if ks or re.search(r'corner|side|storey|floor|level|front|roof|part|room|house|gap|next|neighbour|behind', t) else None
    x_paint = x_side
    def measured(s, text, fl):                      # "blank 7 yellow plaster" on a wall measured as cream: the measured colour is right, the word only names it
        own = (s.rec.get('upper') if fl > 1 else None) or s.rec.get('lower'); own = own.get('color') if isinstance(own, dict) else None
        named = [w for w in text.split() if colour(w)]
        if '#' in text or not text.startswith('blank') or len(named) != 1 or re.search('high|sheet|fence|block', text) or not own or own[0] != '#': return text
        same = lambda c: (lambda a, b: a[1] > .07 and b[1] > .07 and min(abs(a[0] - b[0]), 1 - abs(a[0] - b[0])) < .08 or a[1] < .12 and b[1] < .12 and abs(a[2] - b[2]) < .3)(*(colorsys.rgb_to_hsv(*[v / 255 for v in rgb(x)]) for x in (c, own)))
        return ' '.join(own if w == named[0] else w for w in text.split() if w not in DARKER | LIGHTER) if same(colour(named[0])) else text
    # what the record says, in order: openings, then extras, signs, yard, colours
    def build(s, share=None, last=True, first=True):
        r, n = s.rec, s.n; s.signs, s.gable, s.raw, s.faced, s.back, said = [], None, 0, {}, {}, str(r.get('yard') or '').lower(); how = said or str(r.get('house yard') or '').lower(); m = re.search(r'(?<![\w#.])(\d+\.?\d*)', re.sub(r'#[0-9a-f]{6}|\d\.?\d* ?(m )?(high|gate)|gate \d\.?\d*', '', how)); s.away = float(m[1]) if m else .3 if 'none' in how or 'edge' in how else 1
        reach = max([.6 if re.search('gable|hip', str((r.get('roof') or {}).get('form') or 'gable')) else 0] + [metres(Look(t), 0) for t in map(str, r.get('extras') or []) if re.search(r'canopy|awning|lean-to|eave', t) and not re.search(r'upper|door|entrance|side', t)]) if m or not how else 0
        for k, d in s.L.items():                        # the outline comes from the air and holds eaves and canopies too: a wall seen further from the street, or that would hang them over the carriageway, or that the camera car would have scraped, stands back
            g = s.gap.get(k, 9); far = max(s.away if m else 0, min(reach, 1.8)) if k == 'f' else 0; cam = s.cams.get(k); back = max(far - g, cam[1] + (.2 if k != 'f' else clamp(s.away, .4, 3) if m else .4) - cam[0] if cam else 0); back = min(back, 5, s.L.get('r' if k in 'fb' else 'f', 8) * (.4 if k == 'f' else .25)); s.back[k] = round(back, 1) if back > .4 else 0; s.gap[k] = g + s.back[k]
        for k, fls in s.faces.items():
            if k not in s.L: COUNT['faces lost'] += 1; continue
            s.w.setdefault(k, {})
            for f, items in sorted(fls.items()):
                if f == 0:
                    P, Y = wall_items(items, s.L[k], 3, 0, s.tag); s.yard(k, Y + [['gate', p[1], p[2], 0, min(p[4] or 1.8, 2.2), re.sub(r' (o|d|r|l)-?\d+', '', p[5].split(' + ')[0]) + ('' if p[0] in ('grid', 'iron') else ' solid')] for p in P if p[0] in ('leaf', 'fold', 'grid', 'iron') and p[4]]); continue
                if f > n or f < 1:
                    if n == 1 and f == 2 or re.search('attic|gable|loft', str(r.get('half'))): s.gable_items(k, items)
                    else: s.deck_items(k, items)
                    continue
                P, Y = wall_items([s.measured(str(t), f) for t in items], s.L[k], s.H[f - 1], f - 1, s.tag, k == 'f' and s.real); s.w[k].setdefault(f - 1, []).extend(P)
                if Y: s.yard(k, Y, None)
        for t in [*(r.get('extras') or []), *re.findall(r'(?:upper|second) (?:floor|storey) (?:[\w ]+ )?set back[\w .]*', str(r.get('note') or ''))]:
            got = s.extra(str(t)); COUNT['extras'] += 1; COUNT['extras ' + (got or 'unknown')] += 1
            if not got: UNKNOWN['extra'].append((s.tag, t))
        for g in r.get('signs') or []:
            if isinstance(g, dict): s.signs.append((float(g.get('wide') or 1.6), float(g.get('high') or .6), colour(str(g.get('color') or '#d8d4c8').lower()) or '#d8d4c8', str(g.get('where') or '')))
        s.place_signs(); s.garden(said); s.hang_gates(); out = {}
        if re.search(r'\bpaved|cement|concrete|tiled|asphalt|\bcourt', said) and not re.search(r'garden|grass|earth|gravel|soil|lawn', said): s.x.append('paved')        # js/ground.js: the concrete runs on behind the fence
        if share: out['s'] = share
        out['h'] = [round(h, 2) for h in s.H]; low = made(r.get('lower'), 'plaster #b8b2a4'); out['m'] = [low] + [made(r.get('upper') if isinstance(r.get('upper'), dict) else r.get('lower'), low)] * (n - 1)
        for i, (mat, c) in s.faced.items(): out['m'][i] = f"{mat or out['m'][i].split()[0]} {c or out['m'][i].split()[1]}"
        if s.gable: out['m'] = out['m'] + [s.gable]
        while not s.gable and len(out['m']) > 1 and out['m'][-1] == out['m'][-2]: out['m'].pop()      # the last one counts for the storeys above too
        roof_of(r, n, s.L['f'], out)
        if s.raw or r.get('state') == 'under construction': out['roof'] += '' if ' raw' in out['roof'] else ' raw'
        if s.trim and 't' not in s.o: out['t'] = s.trim
        if any(s.back.values()): out['in'] = [s.back.get(k, 0) for k in ('frbl' if any(s.back.get(k) for k in 'rbl') else 'f')]
        out.update(s.o); out['age'] = round(clamp({'fresh': .15, 'worn': .5, 'old': .75, 'ruin': .95, 'under construction': .3}.get(r.get('state'), .5) + s.age, .05, .95), 1)
        if r.get('state') in ('ruin', 'under construction'): out['state'] = 'ruin' if r['state'] == 'ruin' else 'works'
        if s.k != 'home': out['k'] = s.k
        if r.get('shop') or s.signs: out['n'] = sign_kind(str(r.get('shop') or ('office' if s.k == 'office' else 'school' if s.k == 'school' else 'church' if s.k == 'chapel' else 'store')))
        out['w'] = {k: s.lines(k) for k in 'frbl' if k in s.w}; y = s.yards()
        if y: out['y'] = y
        if s.x: out['x'] = [short_colours(x) for x in collections.OrderedDict.fromkeys(s.x)]
        return out
    def gable_items(s, k, items):
        L, H = s.L[k], s.H[-1]; P, _ = wall_items(items, L * .6, 2.4, 1, s.tag)
        for p in P[:3]:
            if p[0] in HOLES: s.put(k, s.n - 1, [p[0], p[1] + L * .2, p[2] + L * .2, H + .15, H + min(1.1, L * .1 + .3), ' + '.join(t + ' flat' for t in p[5].split(' + '))])
    def deck_items(s, k, items):
        L, H = s.L[k], s.H[-1]; q = Look(' '.join(items)); s.deckrail = 1
        for t in expand(items): COUNT['items'] += 1; COUNT['items ok'] += 1
        if q('rail', 'rails', 'railing', 'parapet', 'balcony', 'balusters', 'terrace', 'deck', 'wall', 'grille', 'bars', 'fence', 'open'): s.put(k, s.n - 1, ['balc', 0, L, H, H + .95, tail(q.col('rail', 'grille', 'parapet', 'own') or '#8f9090', rail_style(q))])
    def place_signs(s):
        row = [g for g in s.signs if not re.search(r'upright|bracket|\bround|pole|roof\b|on the roof|hanging|beside|by the door', g[3])]; L, H = s.L['f'], s.H[0]; total = sum(g[0] for g in row)
        k = min(1, L * .96 / (total + .15 * len(row))) if row else 1; gap = (L - total * k) / (len(row) + 1); u = gap; top = max([p[4] or 0 for p in s.w.get('f', {}).get(0, []) if p[0] in HOLES and 'flat' not in p[5]] or [2.3]); y = min(max(top, 2.2) + .05, H - .3) if s.n > 1 else min(max(top, 2.1) + .05, H - .55)
        for w, h, c, where in row:
            w *= k; up = s.n > 1 and re.search(r'upper|wall\b|parapet|top', where); fl = 1 if up else 0; y0 = s.H[1] - .1 - min(h, 1) if up else y; s.put('f', fl, ['sign', u, u + w, y0, y0 + clamp(h, .3, 1.2 if s.n > 1 else max(.4, H - y0 + .25)), tail(c, 'o6')]); u += w + gap
        for i, (w, h, c, where) in enumerate(g for g in s.signs if g not in row):
            if re.search(r'roof', where) and 'upright' not in where: s.x.append(f'roofsign {num(round(clamp(w, .5, L), 1))} {num(round(clamp(h, .3, 2), 1))} {c}'); continue
            wide, high = (min(w, h), max(w, h)) if not re.search(r'\bround', where) else (w, h); wide = clamp(wide, .3, 1.2); a = L - .1 - wide if i % 2 == 0 else .1; fl = min(1, s.n - 1); y0 = .4 if fl else 2.1; s.put('f', fl, ['blade', a, a + wide, y0, min(y0 + clamp(high, .4, 2.4), s.H[fl] + (.3 if fl else .6)), tail(c)])
    def garden(s, said):
        L, g = s.L['f'], s.gap.get('f', 1); q = Look(said)
        if s.away >= .4 and re.search(r'garden|plant|pots|overgrown|hedge|grass|green', said) and not any('plant' in str(v) for v in s.y.values()): s.yard('f', [['plant', L * .04, L * (.62 if L > 5 else .4), 0, None, f' n{clamp(round(L * .7), 2, 8)}' + (' big' if re.search('overgrown|hedge|bush', said) else '')]], min(s.away * .5, 1.2))
        own = '; '.join(t for t in re.split(r'[;,:]', said) if not re.search(r'\b(side|alley|back|rear|lane|right|left)\b', t)); wall, door = re.search(r'\bwall\b|fence|grille|bars\b|hedge', own), re.search(r'(?:[\w#-]+ ){0,4}gate\b(?: (?:about )?(\d\.?\d*))?', own)
        if (wall or door) and L > 2 and not re.search('fence|behind', said) and not any(p[0] in ('wall', 'iron', 'bam', 'gate') for v in s.y.values() for p in v):
            m = clamp(float(door[1] or 2.2), .9, L * .7) if door else 0; g_ = Look(door[0]) if door else None; o = re.sub(r'(and |with )?' + re.escape(door[0]), '', own) if door else own
            s.yard('f', [[i[0], 0, L - m, *i[3:]] for i in (fence_piece(Look(o)) if wall else [])] + ([['gate', L - m, L, 0, 2 if 'high' in own else 1.7, tail(g_.own or g_.col('grille', 'board') or '#4a4744', bar_style(g_, 'bars') if g_(*GRILLE) else 'solid')]] if door else []))
        elif re.search(r'behind (a |an |the )?[\w -]*(fence|wall|gate|hedge)|fence', said) and not any(p[0] in ('wall', 'iron', 'bam') for v in s.y.values() for p in v): s.yard('f', [[i[0], 0, L * (.68 if L > 5 else .6), *i[3:]] for i in fence_piece(q)] + ([['gate', L * .7, L * .98, 0, 1.6, ' #4a4744 bars']] if L > 4 else []))
    def hang_gates(s):                              # a gate named beside the openings goes into the fence of that side; without one it gets a wall on both sides, so that it does not stand alone in the yard
        on = lambda k: [(w, v) for (w, _), v in s.y.items() if w == k and any(p[0] in FENCE for p in v)]
        for k, g in s.gates:
            L = s.L[k]
            if any(p[0] == 'gate' for _, v in on(k) for p in v) or any('gate' in str(t) for f, w in s.faces.items() if f == k for v in w.values() for t in v): continue
            if on(k): s.cut_gate(on(k)[0][1], g); continue
            low = s.rec.get('lower'); c = low.get('color') if isinstance(low, dict) else None
            s.yard(k, [['wall', a, b, 0, 1.6, tail(c or '#a9a598')] for a, b in ((0, g[1]), (g[2], L)) if b - a > .3 and s.away >= 1] + [g])
        L = s.L['f']                                # and no front yard is closed all along
        for (k, d), v in s.y.items():
            F = [p for p in v if p[0] in FENCE and p[3] < .3]
            if k == 'f' and d > .7 and L > 4 and F and all(p[0] in ('wall', 'iron') for p in F) and sum(p[2] - p[1] for p in F) > .95 * L: c = next((m[0] for p in v if p[0] == 'iron' for m in [re.search('#[0-9a-f]+', p[5])] if m), '#4a4744'); s.cut_gate(v, ['gate', L * .72, L * .72 + 1.1, 0, 1.8, f' {c} bars'])
    def cut_gate(s, v, g):
        top = max(p[4] or 0 for p in v if p[0] in FENCE); v[:] = [q for p in v for q in ([p] if p[0] not in FENCE or p[2] <= g[1] or p[1] >= g[2] else [[p[0], a, b, *p[3:]] for a, b in ((p[1], g[1]), (g[2], p[2])) if b - a > .3])] + [[*g[:4], clamp(top, 1.2, 2.2), g[5]]]
    def lines(s, k):
        fl = s.w[k]; out = []
        for i in range(max(list(fl) or [0]) + 1): out.append('; '.join(say(p, s.L[k]) for p in clear([low(p, s.H[i]) for p in tidy(fl.get(i, []), s.L[k])])))
        return out
    def yards(s):
        return [f'{k} {num(d)} | ' + '; '.join(say(p, s.L[k]) if p[0] != 'tree' else f'tree {round(p[1] / s.L[k] * 100)} 0' for p in pieces) for (k, d), pieces in s.y.items()]
def low(p, H): return [*p[:3], min(p[3], H - .4), min(p[4], H - .06), p[5]] if p[0] in HOLES and 'flat' not in p[5] and p[4] is not None and p[4] > H - .06 else p
def tidy(P, L):                                     # inside the wall, no doubles
    out, seen = [], set()
    for p in P:
        p = [p[0], clamp(p[1], 0, L), clamp(p[2], 0, L), *p[3:]]
        if p[2] - p[1] < .06: continue
        key = say(p, L)
        if key not in seen: seen.add(key); out.append(p)
    return out

# ---------- parts, several records of one house
def share_of(parts, W, walls, at):                  # parts as pieces of the front from left to right, in %
    f = walls[at]; got = []
    for i, p in enumerate(parts):
        t = str(p.get('part') or ''); m = re.search(r'(\d+\.?\d*) ?m\b', t); v = p.get('share'); v = v if isinstance(v, (int, float)) else None
        if v is None and m: v = float(m[1]) / (W or f['L'])
        if v is None: v = {'half': .5, 'third': .33, 'quarter': .25}.get(next(iter(re.findall('half|third|quarter', t)), ''), None); v = v * 2 if v and re.search('two thirds', t) else v
        c = compass(t); got.append([p, v, (c[0] * f['tx'] + c[1] * f['tz']) if c else 0, i])
    if any(g[2] for g in got): got.sort(key=lambda g: g[2])
    left = max(0, 1 - sum(g[1] or 0 for g in got)); none = [g for g in got if not g[1]]
    for g in none: g[1] = left / len(none) if left > .1 else .3
    total = sum(g[1] for g in got); u = 0; out = []
    for p, v, _, _ in got: out.append((p, [round(u * 100), round((u + v / total) * 100)])); u += v / total
    out[-1][1][1] = 100; return out
def inherit(p, r): q = {k: v for k, v in r.items() if k not in ('parts', 'front', 'extras', 'signs', 'shop', 'half', 'with', 'yard')}; q.update({k: v for k, v in p.items() if v is not None}); q['house yard'] = r.get('yard'); return q
def slice_front(fr, a, b, W):                       # the items of a whole front that belong to the share a..b, by their middle
    out = {}
    for fl, items in fr.items():
        its = [one_item(t, 3, fl - 1) for t in expand(items)]; ws = [(i['w'] if i['w'] is not None else 1) for i in its]; T = sum(ws) or 1; T = max(T, W * .8) if not any(i['gap'] for i in its) else T; pad = (T - sum(ws)) / (len(ws) + 1); u = pad
        for it, w in zip(its, ws):
            m = (u + w / 2) / T; u += w + pad
            if a <= m < b or b >= 1 and m >= 1: out.setdefault(fl, []).append(it['text'])
    return out
def floors(r, fr):
    n = int(r.get('floors') or 1); return clamp(n, 1, 6)
def score(r): return (r.get('place') or .6) * (r.get('look') or .5) + (.05 if r.get('parts') else 0) + min(.15, .012 * sum(len(f.get('items') or []) for f in r.get('front') or [])) - (.4 if not r.get('front') and not r.get('parts') else 0) + (.5 if r.get('confirmed') else 0) - (.3 if r.get('extra_source') and str(r.get('date') or '') < '2024' else 0)     # an old photo does not beat the street of 2024
def side_gap(P, M, w):                              # free metres before a wall up to the edge of the road
    best = 9
    for d, r, (dist, px, pz, *_ ) in M.near(w['mx'], w['mz'], 30):
        k = (px - w['mx']) * w['nx'] + (pz - w['mz']) * w['nz']
        if k > .3 * dist: best = min(best, max(.15, k - r['hw'] - .1))
    return best
def seen_from(M, w):                                 # how near the wall line the street pictures were taken: metres from the wall as the map has it, and half the street the camera car drove in the middle of
    best = None
    for x, z in M.cams:
        n = (x - w['x']) * w['nx'] + (z - w['z']) * w['nz']; u = (x - w['x']) * w['tx'] + (z - w['z']) * w['tz']
        if -2 < u < w['L'] + 2 and -4 < n < 5 and (best is None or n < best[0]):
            d = next((d for d in M.near(x, z, 12)), None)
            if d and d[0] < 4.2 and (d[2][1] - w['x']) * w['nx'] + (d[2][2] - w['z']) * w['nz'] > 0: best = n, min(d[1]['hw'], 2.6)
    return best
def street_first(r, M):
    F = r.get('front') or []; a = [f for f in F if M.lines(f.get('face'))]; return dict(r, front=a + [f for f in F if f not in a]) if F and a and F[0] not in a else r
def repainted(old, recs):                           # hand-made houses (from older pictures) whose wall colours the survey of 2024 no longer finds: rebuilt or painted since
    rgb = lambda c: [int(c[i:i + 2], 16) for i in (1, 3, 5)]; out = set()
    for i, m in re.findall(r"^  (\d{5}): \{.*?\bm: \[(.*?)\]", open(os.path.join(ROOT, 'js/oldhouses.js')).read(), re.M):
        r = max(recs.get(int(i)) or [{}], key=score); seen = [p[k]['color'] for p in r.get('parts') or [r] for k in ('lower', 'upper') if (p.get(k) or {}).get('color')]
        if int(i) in old and seen and (r.get('look') or 0) >= .8 and any(min(sum(abs(a - b) for a, b in zip(rgb(c), rgb(s))) for s in seen) > 84 for c in re.findall('#[0-9a-f]{6}', m)[:2]): out.add(int(i))
    return out
def against(r, w, M):                               # parts told by rising street metres ("shop at metres 113-124, wood house 124-135") on a side where these run from right to left
    note = str(r.get('note')); near = M.near(w['mx'], w['mz'], 30); m = [(float(a), float(b)) for a, b in re.findall(r'(\d+(?:\.\d+)?)-(\d+(?:\.\d+)?)', note)]
    if 'left to right' in note or 'left)' in note or not near or not (len(m) == len(r['parts']) and all(a[0] < b[0] for a, b in zip(m, m[1:])) or 'low metres' in note or 'low-metre' in note): return False
    return near[0][2][4] * w['tx'] + near[0][2][5] * w['tz'] < 0
def canopy_only(r, part):                            # a petrol station: no walls, a slab on posts over the forecourt
    m = re.search(r'canopy only, (\d\.?\d*)', ' '.join(map(str, r.get('extras') or [])))
    return m and dict({k: v for k, v in part.items() if k in ('at', 't', 'age', 'n', 'y', 'sure', 'src')}, h=[.15], m=[part['m'][0]], roof=f"deck #a5a49e {r.get('trim') or part['t']} shade y{m[1]}", k='wall', w={})
def convert(tag, recs, P, M):
    recs = sorted((street_first(r, M) for r in recs), key=score, reverse=True); r = recs[0]; parts = [p for p in r.get('parts') or [] if isinstance(p, dict)]; F = faces(r, P, M); PF = [faces(p, P, M) if p.get('front') else {} for p in parts]
    if parts and any(PF): votes = collections.Counter(next(iter(f)) for f in PF if f); at = next(iter(F)) if F and next(iter(F)) in votes else votes.most_common(1)[0][0]
    else: at = next(iter(F)) if F else pick_wall(P, M, '', world(r.get('best')), set(), True)
    if len(parts) > 1 and against(r, P.walls[at], M):  # the walk ran from right to left past this front
        parts, back = parts[::-1], lambda f: {i: {k: v[::-1] for k, v in fl.items()} if i == at else fl for i, fl in f.items()}; PF, F = [back(f) for f in PF[::-1]], collections.OrderedDict(back(F))
    for o in recs[1:]:                              # sides only another record has seen
        for i, fl in faces(o, P, M).items():
            if i not in F and not any(i in f for f in PF): F[i] = fl
    letters = P.letters(at); by = {id(w): k for k, w in letters.items()}; name = lambda i: by.get(id(P.walls[i])); W = letters['f']['L']; gap = {k: side_gap(P, M, w) for k, w in letters.items()}; cams = {k: c for k, w in letters.items() for c in [seen_from(M, w)] if c}
    def find(text):
        lines = M.lines(text)
        if lines: return [k for k, w in letters.items() if k in 'frbl' and min(on_line(l['p'], w['mx'], w['mz'])[0] for l in lines) < 25 and k == name(pick_wall(P, M, text, None, set(), False))]
        m = re.search(r'\b(north-?east|north-?west|south-?east|south-?west|north|south|east|west|[ns][ew]?|[ew]) (side|end wall|wall|fire ?wall|flank|gable)', text.lower()); w = m and m[1].replace('-', ''); c = w and COMPASS[w.upper() if len(w) < 3 else w[0].upper() + (w[5].upper() if len(w) > 5 else '')]
        return [max((k for k in letters if k in 'frbl'), key=lambda k: letters[k]['nx'] * c[0] + letters[k]['nz'] * c[1])] if c else []
    if not r.get('extras'): r = dict(r, extras=next((o['extras'] for o in recs[1:] if o.get('extras')), []))
    if not r.get('roof'): r = dict(r, roof=next((o['roof'] for o in recs[1:] if o.get('roof')), None))
    todo = [(inherit(p, r), s, PF[parts.index(p)]) for p, s in share_of(parts, r.get('wide'), P.walls, at)] if len(parts) > 1 else [(dict(inherit(parts[0], r), **{k: r[k] for k in ('extras', 'signs', 'shop') if r.get(k)}) if parts else r, None, PF[0] if parts and PF[0] else F)]; out, even = [], []
    for i, (p, s, own) in enumerate(todo):
        first, last = i == 0, i == len(todo) - 1; got = collections.OrderedDict(); k_ = (s[1] - s[0]) / 100 if s else 1
        for w, fl in own.items():
            k = name(w)
            if k: got.setdefault(k, fl)
            else: COUNT['faces lost'] += 1
        if s:                                       # faces the record gives for the whole house: the front in shares, the ends to the end parts
            for w, fl in F.items():
                k = name(w)
                if k and k not in got and (k in 'fb' or k == 'l' and first or k == 'r' and last):
                    cut = slice_front(fl, s[0] / 100, s[1] / 100, W) if k == 'f' else slice_front(fl, 1 - s[1] / 100, 1 - s[0] / 100, W) if k == 'b' else fl
                    if cut and not any(name(x) == k for x in own): got[k] = cut
            if i == 0 or not p.get('extras') or not r.get('front'): p = dict(p, extras=(p.get('extras') or []) + ((r.get('extras') or []) if i == 0 and r.get('front') else [e for e in r.get('extras') or [] if re.search('canopy', e) and not re.search(r'\bon\b(?! a brown)|entrance', e)]))
        L = {k: w['L'] * (k_ if k in 'fb' else 1) for k, w in letters.items()}; a = Part(p, floors(p, got), L, gap, find, tag); a.faces = got; a.cams = {k: c for k, c in cams.items() if not s or not (k == 'l' and not first or k == 'r' and not last)}; a.real = float(p.get('wide') or 0) * k_; q = a.build(s)
        for k in 'rl':                              # a wall between two parts is not seen
            if s and (k == 'l' and not first or k == 'r' and not last) and k in q['w'] and not any(name(x) == k for x in own): del q['w'][k]
        if first: q['at'] = f'f{at}'; q['sure'] = round((r.get('place') or .6) * (r.get('look') or .5), 2); q['src'] = f"{'SV' if str(r.get('src')).startswith('SV') else 'video' if 'video' in str(r.get('src')) else 'photo'} {str(r.get('date') or '')[:7]}".strip()
        if p.get('in'): q['in'] = p['in']
        out.append({k: q[k] for k in ('s', 'd', 'at', 'in', 'h', 'm', 'base', 't', 'so', 'par', 'st', 'cut', 'roof', 'age', 'state', 'out', 'k', 'n', 'w', 'y', 'x', 'sure', 'src') if k in q})
        if r.get('part'): out[-1].update((r['part'] if isinstance(r['part'], list) else [r['part']])[i] if i < (len(r['part']) if isinstance(r['part'], list) else 1) else {})      # lines of the format written by hand, for what the words of a record cannot say
        if len(todo) > 1 and not p.get('yard') and not p.get('in'): even.append(out[-1])
    top = max((q['in'][0] for q in even if 'in' in q), default=0)      # parts of one row stand on one line unless the record says more
    for q in even:
        if top: q['in'] = [top, *q.get('in', [0])[1:]]
    return out

def from_photo(r):                                  # a photo or video record in the words of the survey
    r = dict(r); c = r.get('close') if isinstance(r.get('close'), dict) else {}; front = []; n = int(r.get('floors') or 1); g = r.get('ground')
    if r.get('front'): return r
    sides = c.get('sides') if isinstance(c.get('sides'), list) else [c]
    for j, s in enumerate(sides):
        if not isinstance(s, dict): continue
        for fl, key in ((1, 'ground'), (2, 'upper'), (3, 'third')):
            items = [f"{i.get('t') or i.get('type') or 'window'} {i['w'] if isinstance(i.get('w'), (int, float)) else ''}".strip() for i in s.get(key) or [] if isinstance(i, dict)] if isinstance(s.get(key), list) else []
            if items: front.append(dict(face=str(s.get('name') or '') if j else '', floor=fl, items=[re.sub(r'\d+(?:\.\d+)?(?= ?(?:leaf|leaves|x|rows|panes|bays))', 'some', t) if re.search(r' [\d.]+$', t) else t for t in items]))
    if not front:
        d, b = clamp(int(r.get('doors') or 1), 1, 5), clamp(int(r.get('bays') or r.get('doors') or 2), 1, 6); win = str(r.get('windows') or 'glass'); win = 'glass' if win == 'none' else win; win = f'window 1.6 {win}' + (' with grille' if r.get('grilles') else ''); shut = 'roller shutter' in str(r.get('note'))
        front.append(dict(face='', floor=1, items=([('roller shutter 2.8' if shut else 'open shop 2.8')] * d if g == 'shops' else ['garage opening 3', 'door 0.9'] if g == 'garage' else ['door 1'] + [win] * max(1, b - 1))))
        front += [dict(face='', floor=k, items=[win] * max(2, b)) for k in range(2, n + 1)]
    r['front'] = front; h = c.get('h') if isinstance(c.get('h'), dict) else c.get('size') if isinstance(c.get('size'), dict) else {}; r['close'] = {'h': {'lower': h.get('lower', h.get('lower_h')), 'upper': h.get('upper', h.get('upper_h'))}}; return r

# ---------- everything together
def survey(folder):
    """-> records by building, footprint notes [(part, note)], what Map needs: {colour name of a street: its ways}, [(way, name)]"""
    files = ['houses.json'] if os.path.exists(os.path.join(folder, 'houses.json')) else [f'sv{i}.json' for i in range(1, 9)]; recs, notes, coloured, called = collections.defaultdict(list), [], {}, []
    for f in files:
        if not os.path.exists(os.path.join(folder, f)): continue
        d = load(folder, f); d = d if isinstance(d, dict) else {'records': d}
        if 'houses' in d: d = dict(d, records=list(d['houses'].values()), streets=[dict(t, way=int(k)) for k, v in d['streets'].items() for t in v['stretches']])      # the merged and checked survey
        for r in d.get('records', []):
            if r.get('id') is not None: recs[r['id']].append(r)
        notes += [(f, n) for n in d.get('footprints', []) if isinstance(n, dict)]
        for s in d.get('streets', []):
            if isinstance(s.get('way'), int): called.append((s['way'], str(s.get('street'))))
            m = re.match(r'(blue|white|green|red|yellow) street', str(s.get('street')).lower())
            if m and isinstance(s.get('way'), int): coloured.setdefault(m[1], []).append(s['way'])
    for f in ('photos1.json', 'photos2.json', 'videoB.json'):
        if os.path.exists(os.path.join(folder, f)):
            for r in load(folder, f).get('records', []):
                if f == 'videoB.json' and recs.get(r['id']) and files[0] == 'houses.json' and 'newer' not in recs[r['id']][0]: continue      # its notes are often one house off: only where the check confirmed a change
                recs[r['id']].append(dict(from_photo(r), extra_source=True, confirmed=f == 'videoB.json' and any('newer' in q and q.get('floors') == r.get('floors') for q in recs[r['id']])))
    fixes = {}
    for f in sorted(glob.glob(os.path.join(folder, 'fixes*.json'))):      # corrections after another look
        d = load(f); at = {n['where'] for n in d.get('footprints', [])}; notes[:] = [n for n in notes if n[1].get('where') not in at] + [(f, n) for n in d.pop('footprints', [])]
        for k, v in d.items(): fixes[k] = {**fixes.get(k, {}), **v, **({'_file': f} if ',' in k else {})} if isinstance(v, dict) else fixes.get(k, []) + v      # a later file corrects field by field
    for k, v in fixes.items():
        if k.isdigit(): recs[int(k)] = [dict(max(recs[int(k)], key=score, default={'id': int(k)}), **v, confirmed=True)] + ([] if 'front' in v or 'parts' in v else recs[int(k)])
    return recs, notes, (coloured, called), fixes
def city_sets():                                    # buildings a landmark model draws, and the houses drawn by hand
    js = lambda f: open(os.path.join(ROOT, 'js', f)).read()
    m = re.search(r'TAKEN\s*=[^\[]*\[([\d,\s]+)\]', js('city.js')); return {int(k) for k in re.findall(r'\d+', m[1])}, {int(k) for k in re.findall(r'^\s*(\d{5}):', js('oldhouses.js'), re.M)}

# ---------- buildings the map data does not have
def inside(q, x, z):
    c = False
    for (ax, az), (bx, bz) in zip(q, q[1:] + q[:1]):
        if (az > z) != (bz > z) and x < (bx - ax) * (z - az) / (bz - az) + ax: c = not c
    return c
def hits(p, q):                                     # do two outlines of any shape touch
    if max(a[0] for a in p) < min(a[0] for a in q) or max(a[0] for a in q) < min(a[0] for a in p) or max(a[1] for a in p) < min(a[1] for a in q) or max(a[1] for a in q) < min(a[1] for a in p): return False
    turn = lambda a, b, c: (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
    if any(inside(q, *a) for a in p) or any(inside(p, *a) for a in q): return True
    return any((turn(a, b, c) > 0) != (turn(a, b, d) > 0) and (turn(c, d, a) > 0) != (turn(c, d, b) > 0) for a, b in zip(p, p[1:] + p[:1]) for c, d in zip(q, q[1:] + q[:1]))
def shrink(r, by): return rect_ring([r[0], r[1], max(.2, r[2] - by), max(.2, r[3] - by), r[4]])
def on_road(M, r, room=0):
    x, z, a, d, t = r; c, s = math.cos(t), math.sin(t); pts = [(x + u * a * c - v * d * s, z + u * a * s + v * d * c) for u in (-1, -.5, 0, .5, 1) for v in (-1, -.5, 0, .5, 1)]
    far = math.hypot(a, d); return any(on_line(w['p'], *p)[0] < w['hw'] + room for e, w, _ in M.near(x, z, far + 10) if e < far + w['hw'] + room for p in pts)
def box_of(poly):                                   # the rectangle round an outline, along its longest edge
    (ax, az), (bx, bz) = max(zip(poly, poly[1:] + poly[:1]), key=lambda e: math.hypot(e[1][0] - e[0][0], e[1][1] - e[0][1])); t = math.atan2(bz - az, bx - ax); c, s = math.cos(t), math.sin(t); U, V = [x * c + z * s for x, z in poly], [-x * s + z * c for x, z in poly]; u, v = (min(U) + max(U)) / 2, (min(V) + max(V)) / 2
    return [u * c - v * s, u * s + v * c, (max(U) - min(U)) / 2, (max(V) - min(V)) / 2, t]
NUMB = r'(-?\d+(?:\.\d+)?)'
def spot(where):                                    # the place a note names: centre and, if given, both ends
    t = str(where); m = re.search(rf'x {NUMB} ?(?:\.\.|-|to) ?{NUMB},? z {NUMB}(?: ?(?:\.\.|-|to) ?{NUMB})?', t)
    if m: a, b, c = map(float, m.groups()[:3]); d = float(m[4] or c); return (a + b) / 2, (c + d) / 2
    p = re.findall(rf'\(?{NUMB}, ?{NUMB}\)?', re.sub(r'(m|metres) \d[\d.]*-\d[\d.]*', '', t)) if ' x ' not in ' ' + t else []; m = re.search(rf'x {NUMB},? z {NUMB}', t)
    if m: return float(m[1]), float(m[2])
    if p: p = [(float(a), float(b)) for a, b in p[:2]]; return (sum(a for a, _ in p) / len(p), sum(b for _, b in p) / len(p)) if 'to' in t else p[0]
SIZE = re.compile(r'(\d+(?:\.\d+)?) ?(?:m )?(?:x|by) ?(\d+(?:\.\d+)?)(?: ?m\b)?')
def told(text):                                     # a record out of a sentence
    text = re.sub(r'\([^()]*(footprint|picture|satellite|ids?)[^()]*\)', '', text); t = re.sub(r'^\s*(MISSING[^:]*:|missing[\w -]*:|big new building)', '', text).strip(); n = 1; r = dict(front=[], extras=[], state='old' if re.search(r'\bold\b|rusty|weathered', t) else 'fresh' if re.search('modern|new', t) else 'worn', ground='home', src='SV', place=.7, look=.6)
    for k, v in (('three', 3), ('four', 4), ('two', 2), ('one', 1), ('2', 2), ('3', 3)):
        if re.search(rf'\b{k}[ -](storey|floor)|\b{k} high floors', t): n = v; break
    m = SIZE.search(t); w = re.search(r'(?:about |front |along the street )?(\d+(?:\.\d+)?) (?:m )?(?:wide|long|along the street)|front (\d+(?:\.\d+)?)|(\d+(?:\.\d+)?) m wide', t); r['floors'] = n; r['wide'] = float(next(g for g in w.groups() if g)) if w else float(m[1]) if m else None; r['deep'] = float(m[2]) if m else None; fl = 1; got = {}
    for ph in re.split(r'[;:,.] |, | and (?=a )', t):
        k = re.search(r'floor (\d)|(upper floor|balcony|upper)', ph)
        if k: fl = min(n, int(k[1] or 2))
        elif re.search(r'ground floor|below|in front', ph): fl = 1
        q = Look(ph)
        if 'roof' in ph and 'roof' not in r: r['roof'] = dict(form='gable-to-street' if re.search('gables? to the street', t) else 'hip' if 'hip' in t else 'flat' if re.search(r'flat (roof|top|grey roof)|roof deck', t) else 'gable-side', color=q.col('awning', 'own', 'tile', 'board') or '#8a5a48', mat='tiles' if 'tile' in ph else 'concrete' if 'flat' in ph else 'sheet')
        elif re.search(r'house|building|plaster|walls?|boards|bungalow|shack|eatery', ph) and 'lower' not in r and (q.own or q.c): r['lower'] = dict(mat=material(q) or ('boards' if 'wooden' in ph else 'plaster'), color=q.col('own', 'parapet', 'board', 'tile') or next(iter(q.c.values())))
        elif re.search(r'window|door|shutter|\bgate|balcony|garage|porch|carport|terrace|shop front|mesh front|cage front|open front|stall', ph): got.setdefault(fl, []).append(re.sub(r'^.*?(?=(?:\w+ )?(?:window|door|shutter|gate|balcony|garage|porch|carport|terrace|stall))', '', ph) if re.match(r'(floor|with|a |the )', ph) else ph)
        else: r['extras'].append(ph)
    if re.search(r'shop|store|eatery|stall|barber|studio|restaurant', t): r['ground'] = 'shops'; r['shop'] = t[:60]
    r.setdefault('lower', dict(mat='boards' if re.search('wooden|shack|boards', t) else 'sheet' if 'sheet' in t else 'plaster', color=(re.search('#[0-9a-f]{6}', t) or ['#b9b2a2'])[0]))
    if not got: got = {1: ['open shop 2.6'] if r['ground'] == 'shops' else ['door 0.9', 'window 1.4']}
    for k in range(2, n + 1): got.setdefault(k, ['window 1.4', 'window 1.4'])
    r['front'] = [dict(face='', floor=k, items=v) for k, v in sorted(got.items())]; r['extras'] = [e for e in r['extras'] if len(e) > 3 and not re.match(r'(about |each |centre )?\d|both gone|long$|narrow$', e) and not re.search(r'footprint|\bgone\b|satellite|seen from|about \d+ x|\d there', e)]; return r
class Ground:                                       # what a new building must not touch
    def __init__(s, B, M, gone, landmarks):
        s.B, s.M, s.gone, s.marks, s.new, s.of, s.cells = B, M, gone, landmarks, [], {}, collections.defaultdict(list)
        for i, p in enumerate(B): s.cells[p.x // 60, p.z // 60].append(i)
    def clash(s, r, skip=(), room=.15):
        q = shrink(r, .3)
        for k, m in s.marks.items():
            if hits(q, m): return 'landmark ' + k
        if on_road(s.M, shrink_rect(r, .05), room): return 'road'
        for i in (i for a in (-1, 0, 1) for b in (-1, 0, 1) for i in s.cells.get((r[0] // 60 + a, r[1] // 60 + b), ())):
            p = s.B[i]
            if abs(p.x - r[0]) < 60 and abs(p.z - r[1]) < 60 and i not in s.gone and i not in skip and hits(q, p.ring): return f'building {i}'
        return next((f'new building {k}' for k, o in s.new if k not in skip and hits(q, shrink(o, .3))), None)
    def fit(s, x, z, wide, deep, names, exact=False, yard=.4):            # a rectangle along the street near this place that touches nothing
        if exact or not s.M.near(x, z, 45):             # the note gives the centre itself
            n = s.M.near(x, z, 110)
            if n: t = math.atan2(n[0][2][5], n[0][2][4]); rect = next((r for k in (1, .85, .7) for r in [[x, z, wide * k / 2, deep * k / 2, t]] if not s.clash(r)), None)
            if n and rect: return rect, None
        near = s.M.near(x, z, 45); named = [r['way'] for r in s.M.lines(names)]; near = [k for k in near if k[1]['way'] in named] or near
        if not near: return None, 'no street near'
        d, r, (_, px, pz, m, dx, dz) = near[0]; sgn = 1 if (x - px) * -dz + (z - pz) * dx > 0 else -1; nx, nz = -dz * sgn, dx * sgn; why = None    # from the street to the house
        for f, w in ((1, 1), (.85, 1), (.7, 1), (.85, .85), (.6, .85), (.5, 1), (.7, .7), (.45, .8), (.4, .65), (.35, .55)):
            for back in sorted((.4, 1.2, 2.5, 4, 6, 9), key=lambda b: abs(b - yard)):
                for along in (0, .8, -.8, 1.6, -1.6, 2.6, -2.6, 4, -4, 5.5, -5.5):
                    D, W_ = deep * f, wide * w; e = r['hw'] + back + D / 2
                    if W_ < 2 or D < 2 or back > max(1.2, yard) and abs(e - d) > 6: continue
                    rect = [px + dx * along + nx * e, pz + dz * along + nz * e, W_ / 2, D / 2, math.atan2(nx, -nz)]; bad = s.clash(rect)
                    if not bad: return rect, None
                    why = why or bad
        return None, why
def shrink_rect(r, by): return [r[0], r[1], r[2] - by, r[3] - by, r[4]]
GONE = re.compile(r'\bno (house|houses|building|buildings)\b|\bgone\b|nothing (solid )?stands|not there\b|not houses|not a house|lies inside the missing|only a small red kiosk|not seen at this place|aerial picture shows|house not seen: overgrown', re.I)
def gone_ids(notes, recs, keep):
    out, odd = {}, []
    for f, n in notes:
        where, what = str(n.get('where')), str(n.get('what')); t = re.sub(r'(between|opposite|next to|in front of|behind|near|of|over) (footprints? )?\d{5}( (and|or) \d{5})?', '', where)
        ids = [int(k) for k in re.findall(r'\b(\d{5})\b(?! behind)', t)] + [int(k) for k in re.findall(r'\b(\d{5})\b(?=[ ,and\d]* are not there)', what)] + list(n.get('replaces') or [])
        if n.get('replaces') or GONE.search(what) and not n.get('record') and 'behind' not in where:
            for i in ids:
                if i in keep: continue
                if n.get('replaces') or not any(r.get('front') and not r.get('extra_source') and (r.get('place') or 0) > .7 for r in recs.get(i, [])): out[i] = what[:60]
                else: odd.append((i, what[:80]))
    for i, rs in recs.items():
        if isinstance(i, int) and i not in keep and max(rs, key=score).get('state') == 'empty lot': out[i] = 'empty lot'
    return out, odd
def newer(recs, notes, B):                          # a building site of 2024 that a later film shows finished: its record takes the place of the site and of the hut before it
    out = {}
    for i, rs in recs.items():
        late = next((r for r in rs if r.get('extra_source') and str(r.get('date')) >= '2025' and r.get('front')), None)
        if not late or not any('new building stands there now' in str(r.get('note')) for r in rs): continue
        for f, n in notes:
            q, r = n.get('poly') or n.get('polygon'), n.get('record')
            if q and r and r.get('state') == 'under construction' and min(math.hypot(x - B[i].x, z - B[i].z) for x, z in q) < 15:
                street = r['front'][0]['face']; n['record'] = dict({k: v for k, v in late.items() if k not in ('id', 'extra_source')}, best=r.get('best'), front=[dict(k, face=street) for k in late['front']]); out[i] = 'hut before the site'
    return out
def missing(notes, G, M, recs, fixes):
    out, lost = [], []; k = 0; jobs = []; void = []
    for f, n in notes:
        what, r = str(n.get('what')), n.get('record'); poly = n.get('poly') or n.get('polygon')
        if isinstance(r, dict) and (r.get('front') or r.get('parts') or r.get('lower')) or poly: jobs.append((f, n, dict(r or told(what))))
        elif not re.search(r'inside the missing|gate of the cemetery', what) and re.search(r'\bmissing\b(?! in the footprints, see)', what, re.I) or re.search(r'has no footprint|without footprint|replaced by one', what):
            two = re.split(r'\([ab]\) ', what)[1:] or [what]
            for i, t in enumerate(two): jobs.append((f, dict(n, shift=(i - (len(two) - 1) / 2) * 5.5), told(t)))
    for f, n, r in jobs:
        where, what = str(n.get('where')), str(n.get('what')); names = where + ' ' + ' '.join(str(x.get('face')) for x in r.get('front') or []); poly = n.get('poly') or n.get('polygon'); rid = r.get('id')
        if isinstance(rid, int) and rid < len(G.B): continue
        r.setdefault('floors', max([int(x.get('floor') or 1) for x in r.get('front') or []] or [1])); r.setdefault('src', 'SV'); k += 1
        free = [*(n.get('replaces') or ()), *(void if n.get('own') else ())]      # own: the plot of a house taken away is open ground
        if poly: rect = box_of([tuple(p) for p in poly]); why = G.clash(rect, free)
        else:
            s = spot(what[what.index('centre about x'):]) if 'centre about x' in what else spot(where); size = SIZE.search(re.sub(r'\d+(\.\d+)? ?x ?\d+(\.\d+)? (high|sign)', '', what)); cam = r.get('best'); wide = float(r.get('wide') or (float(size[1]) if size else 6)); deep = float(r.get('deep') or (float(size[2]) if size else 8))
            if size and r.get('wide') and abs(float(size[2]) - wide) < abs(float(size[1]) - wide): deep = float(size[1])
            if not s and cam:
                x, z = world(cam); h = math.radians(cam[2] if len(cam) > 2 else 0); s = x + math.sin(h) * 9, z - math.cos(h) * 9
            if not s: lost.append((f, where, 'no place given')); continue
            if n.get('shift'): d = G.M.near(*s, 60); s = (s[0] + d[0][2][4] * n['shift'], s[1] + d[0][2][5] * n['shift']) if d else s
            twin = next((k for k, o in G.new if inside(rect_ring([o[0], o[1], o[2] + .5, o[3] + .5, o[4]]), *s) and G.of.get(k) != f), None)
            if twin: lost.append((f, where, f'the same as {twin}')); continue
            mark = next((m for m, q in G.marks.items() if inside(q, *s)), None); rect, why = (None, 'landmark ' + mark) if mark else G.fit(s[0], s[1], clamp(wide, 2.5, 42), clamp(deep, 3, 16 if 'centre' not in what else 40), names, 'centre' in what + where, float((re.findall(r'^\D{0,12}(\d+\.?\d*)', str(r.get('yard') or '')) or ['.4'])[0]))
        if why and poly and 'landmark' not in why:   # an outline that touches a neighbour gives way a little
            for by in (.4, .8, 1.3, 2):
                q = [rect[0], rect[1], *(max(min(1, v) if n.get('own') else 1, v - by) for v in rect[2:4]), rect[4]]
                if not G.clash(q, free): rect, why = q, None; break
            if why and not n.get('own'): q, w2 = G.fit(rect[0], rect[1], clamp(float(r.get('wide') or 2 * max(rect[2:4])), 2.5, 42), clamp(2 * min(rect[2:4]), 3, 16), names); rect, why = (q, None) if q else (rect, w2)
        if why: lost.append((f, where, why)); continue
        late = [(at, v) for at, v in fixes.items() if ',' in at and (not n.get('own') or v['_file'] > f)]      # own: a correction older than this note was meant for another house
        own = next((v['rect'] for at, v in late if v.get('rect') and math.dist(map(float, at.split(',')), rect[:2]) < 2.5), None)      # an added house that lies wrong
        if own: why = G.clash(own, free); rect = rect if why else own
        if why: lost.append((f, where, f'its own rect stands on {why}'))
        rect = [round(v, 2) for v in rect[:4]] + [rect[4]]; k_ = f'a{len(out) + 1}'; G.new.append((k_, rect)); G.of[k_] = f; under = [i for i in G.gone if hits(shrink(rect, .3), G.B[i].ring)]
        e = dict(id=k_, rect=rect[:4] + [round(math.degrees(rect[4]) % 360, 1)]); P = Place(rect=rect); more = {'replaces': under} if under else {}
        for at, v in late: r.update(v if math.dist(map(float, at.split(',')), rect[:2]) < 2.5 else {})
        if r.get('gone'): out.append(None); void.append(k_); continue
        if not r.get('front') and not r.get('parts'): r = dict(told(what), **{a: b for a, b in r.items() if b})
        out.append(dict(e, **more, parts=convert(k_, [r], P, M)))
    return [a for a in out if a], lost

# ---------- trees that the walk noted ("large mango tree R m 52-68") as [x, z, model of js/plants.js, size]
TREE = [(r'coconut|palm', (2,), .85), (r'banana|papaya', (16,), 1), (r'very (large|big)|huge', (6,), 1.1), (r'acacia', (10,), .9), (r'small tree|cacao|moringa|young', (8,), .7), (r'mango|big|large|dense|tall', (5,), .92), (r'\btrees?\b|jackfruit|overgrown', (8, 5), .9), (r'shrub|bush|hedge|thicket|bougainvillea|vines', (17,), .8)]      # few models of js/plants.js each: every other one costs draw calls
def trees(folder, M, B, G, more):
    S_ = load(folder, 'houses.json')['streets'] if os.path.exists(os.path.join(folder, 'houses.json')) else {}; out = [list(t) for t in more if t[3] and not any(not o[3] and math.dist(o[:2], t[:2]) < 1 for o in more)]      # size 0: no tree stands here, whatever an earlier file says
    rings = [(B[i].x, B[i].z, B[i].ring) for i in range(len(B)) if i not in G.gone] + [(r[0], r[1], rect_ring(r)) for _, r in G.new] + [(sum(p[0] for p in q) / len(q), sum(p[1] for p in q) / len(q), q) for q in G.marks.values()]
    def free(x, z, room): return not on_road(M, [x, z, room, room, 0]) and not any(math.hypot(a - x, b - z) < 60 and (inside(q, x, z) or on_line(q + q[:1], x, z)[0] < room) for a, b, q in rings) and all(math.hypot(t[0] - x, t[1] - z) > 4 + room for t in out)
    for way, st in S_.items():
        for t in (str((s.get('facts') if isinstance(s.get('facts'), dict) else {}).get('trees') or '').lower() for s in st['stretches']):
            r = M.roads[int(way)]; side, at = 0, []
            for clause in t.split(';'):
                for piece in re.split(r',(?! ?\d)', clause):
                    k = next((k for k in TREE if re.search(k[0], piece)), None); num = re.findall(r'(\d+(?:\.\d+)?)(?:-(\d+(?:\.\d+)?))?', piece); c = compass(piece); w = re.search(r'\b(left|l|right|r)\b', piece)
                    if num: at = [(float(a), float(b or a)) for a, b in num]
                    if not k or not at or re.search(r'\bpark\b|\bpots?\b|river', piece): continue
                    n = at_metre(r['p'], at[0][0]); side = (-1 if w[1][0] == 'l' else 1) if w else (1 if c[0] * -n[3] + c[1] * n[2] > 0 else -1) if c else side
                    if not side: continue
                    many = 'trees' in piece or 'palms' in piece or 'bananas' in piece or 'overgrown' in piece or k is TREE[-1]
                    for a, b in at:
                        for j in range(max(1, min(4, round((b - a) / 7))) if many else 1):
                            q = max(1, min(4, round((b - a) / 7))) if many else 1; x, z, dx, dz = at_metre(r['p'], a + (b - a) * (j + .5) / q); low = k[1][0] > 13; kind = k[1][int(a + j) % len(k[1])]
                            for off in (1.6, 2.6, 4, 6) if low else (3.4, 5, 7, 9.5, 12.5):
                                X, Z = x - dz * side * (r['hw'] + off), z + dx * side * (r['hw'] + off)
                                if free(X, Z, .7 if low else 1.5): out.append([X, Z, kind, k[2] * (.9 + .2 * ((int(a) * 7 + j * 3) % 10) / 9)]); break
    return [[round(x, 1), round(z, 1), m, round(s, 2)] for x, z, m, s in out]

# ---------- the short form of the file; unpack() in format.md turns it back
EVEN = dict(pane='.9 2.15|.85 2.15', jal='.9 2.15|.85 2.15', shell='.9 2.15|.85 2.15', louv='.9 2.15|.85 2.15', leaf='0 2.1|0 2.1', shop='0 2.6|0 2.2', roll='0 2.6|.1 2.3', fold='0 2.6|0 2.2', grid='0 2.2|0 2.2', balc='0 .95|0 .95')
LETTER = dict(pane='P', band='B', leaf='L', iron='I', balc='C', open='O', grid='G', shop='S', wall='W', plant='T', roll='R', hood='H', cloth='A', pots='Q', sign='N', jal='J', louv='V')
SLOPE = {'gable side': '18 .6', 'gable front': '18 .6', 'hip': '20 .6', 'shed': '8 .6'}
three = lambda t: re.sub(r'#(\w)\1(\w)\2(\w)\3(?!\w)', r'#\1\2\3', t)
def pack_line(line, upper):
    rows = []
    for it in filter(None, line.split('; ')):
        kind, a, b, rest = re.fullmatch(r'(\w+) (\S+) (\S+)(.*)', it).groups() if not it.startswith('tree') else ('tree', it.split()[1], None, ' 0'); even = EVEN.get(kind, '|').split('|')[upper]
        if even and (rest + ' ').startswith(f' {even} '): rest = rest[len(even) + 1:]
        same = next((r for r in rows if r[0] == kind and r[2] == rest), None) if 'o-' not in rest else rows[-1] if rows and rows[-1][0] == kind and rows[-1][2] == rest else None
        at = a if b is None else '*' if (a, b) == ('0', '100') else f'{a}-{b}'
        if same and b is not None: same[1] += ',' + at
        else: rows.append([kind, at, rest])
    return three(';'.join(LETTER.get(k, k + ' ') + at + rest for k, at, rest in rows).replace(' + iron', '+I').replace(' + ', '+'))
def pack(p):
    head = [f"@{p['at'][1:]}" if 'at' in p else '', 's' + '-'.join(map(str, p['s'])) if 's' in p else '', 'd' + '-'.join(map(str, p['d'])) if 'd' in p else '', 'h' + ','.join(num(round(v, 2)) for v in p['h'])] + ['m' + m.replace('plaster ', '').replace(' ', '') for m in p['m']]
    head += [l + str(p[k]) for l, k in zip('tboknz', ('t', 'base', 'so', 'k', 'n', 'state')) if k in p] + ([f"e{num(p['st'])}"] if p.get('st') else []) + ([f"a{num(p['age'])}"] if p['age'] != .5 else []) + ([f"p{num(p['par'])}"] if 'par' in p else []) + [c + ','.join(num(v) for v in p[k]) for c, k in (('j', 'out'), ('i', 'in'), ('q', 'cut')) if k in p]
    roof = p['roof']
    for f, v in SLOPE.items(): roof = re.sub(rf'^({f} \S+) {re.escape(v)}(?= |$)', r'\1', roof)
    out = [' '.join(filter(None, head)), '^' + roof] + [k + '|'.join(pack_line(l, int(i > 0)) for i, l in enumerate(fl)) for k, fl in p['w'].items()] + ['y' + l.split(' | ')[0] + '|' + pack_line(l.split(' | ')[1], 0) for l in p.get('y', [])] + [three('k' + x[6:] if x.startswith('skirt ') else 'x' + x) for x in p.get('x', [])]
    return '/'.join(out)
def write(path, D, short=True):
    dump = lambda v: json.dumps(v, separators=(',', ':'), ensure_ascii=False); part = pack if short else lambda p: p; row = lambda d: ',\n'.join(f'"{k}":{dump([part(p) for p in v])}' for k, v in sorted(d.items()))
    text = '{"grammar":%d,\n"houses":{\n' % (2 if short else 1) + row(D['houses']) + '\n},\n"old":{\n' + row(D['old']) + '\n},\n"add":[\n' + ',\n'.join(dump(dict(a, parts=[part(p) for p in a['parts']])) for a in D['add']) + '\n],\n"trees":' + dump(D.get('trees', [])) + ',\n"gone":' + dump(D['gone']) + '}\n'; open(path, 'w').write(text); return len(text.encode())

KINDS = set('pane shell jal louv leaf open shop roll grid prop vent fan bal show fold balc iron cloth blade stall pipe meter vine trim band hood awn pots hang wash ac sign posts steps wall gate plant tree bam'.split())
def check(D, B, M, marks):                          # the rules of the format, for every line that was written
    bad = []; tell = lambda *a: bad.append(' '.join(map(str, a))) if len(bad) < 40 else None
    for part_of, d in (('house', D['houses']), ('old', D['old']), ('add', {a['id']: a['parts'] for a in D['add']})):
        for i, parts in d.items():
            if len(parts) > 1 and (parts[0]['s'][0] != 0 or parts[-1]['s'][1] != 100 or any(a['s'][1] != b['s'][0] for a, b in zip(parts, parts[1:]))): tell(i, 'shares', [p['s'] for p in parts])
            if 'at' not in parts[0]: tell(i, 'no front')
            for p in parts:
                for c in re.findall(r'#\S*', json.dumps(p).replace('"', ' ').replace(',', ' ').replace(';', ' ')):
                    if not re.fullmatch(r'#[0-9a-f]{6}', c): tell(i, 'colour', c)
                if not 1 <= len(p['h']) <= 6 or any(not 2.4 <= h <= 6.5 for h in p['h']) and 'shade y' not in p['roof']: tell(i, 'heights', p['h'])
                for k, fl in p['w'].items():
                    if len(fl) > len(p['h']): tell(i, 'floors', k)
                    for h, line in zip(p['h'], fl):
                        rows = []
                        for it in filter(None, line.split('; ')):
                            for j, one in enumerate(it.split(' + ')):
                                w = one.split(); v = [float(x) for x in w[1:] if re.fullmatch(r'-?[\d.]+', x)]
                                if w[0] not in KINDS: tell(i, 'kind', w[0])
                                if j == 0:
                                    if len(v) < 3 or not -.1 <= v[0] < v[1] <= 100.6: tell(i, 'place', one)
                                    if w[0] in HOLES and 'flat' not in w and not any(re.fullmatch(r'o-?\d+', x) for x in w): rows.append((v, one))
                        for a in range(len(rows)):
                            v, one = rows[a]
                            if len(v) < 4 or v[3] > h + .01 or v[2] >= v[3]: tell(i, 'height', one, h)
                            for u, two in rows[:a]:
                                if v[0] < u[1] - .6 and u[0] < v[1] - .6 and v[2] < u[3] - .06 and u[2] < v[3] - .06: tell(i, k, 'overlap', one, '|', two)
    for x, z, model, size in D['trees']:
        if not (model in (*range(19), 22) and .3 <= size <= 2) or any(n[0] < n[1]['hw'] for n in M.near(x, z, 12)): tell('tree', x, z, 'on a road or of no kind')
    G = Ground(B, M, set(D['gone']), marks)
    for a in D['add']:
        r = a['rect'][:4] + [math.radians(a['rect'][4])]; why = G.clash([r[0], r[1], r[2] - .1, r[3] - .1, r[4]], a.get('replaces', ()), 0); G.new.append((a['id'], r))
        if why: tell(a['id'], 'stands on', why)
    return bad

def main(folder, path, long=None):
    B, M_ = buildings(), None; recs, notes, coloured, fixes = survey(folder); M_ = Map(*coloured); M_.cams = sorted({(round(x - .1, 1), round(z + 1.28, 1)) for rs in recs.values() for r in rs if r.get('best') and str(r.get('src')).startswith('SV') for x, z in [world(r['best'])]}); taken, old = city_sets(); late = repainted(old, recs) | {i for i in old if str(i) in fixes}; old -= late; marks = {k: [tuple(p) for p in v] for k, v in load(ROOT, 'data/footprints.json').items() if isinstance(v, list) and v and isinstance(v[0], list) and len(v[0]) == 2}
    for i in taken: marks[f'{i}'] = B[i].ring
    marks['court'] = [(91.4, 73.7), (104.9, 58.7), (133, 80), (121, 96)]       # the public hall of js/landmarks/sights-lmtown2.js, not in footprints.json
    gone, odd = gone_ids(notes, recs, taken | old); D = dict(houses={}, old={}, add=[], gone=[])
    gone.update(newer(recs, notes, B)); gone.update({int(k): 'fixed' for k, v in fixes.items() if k.isdigit() and v.get('gone')})
    for k, v in fixes.items():                      # a footprint that lies wrong: the record moves to a rectangle of its own
        if k.isdigit() and v.get('rect'): gone[int(k)] = 'moved'; notes.append(('fixes', dict(poly=rect_ring(v['rect']), replaces=[int(k)], where='', what='', record={a: b for a, b in recs[int(k)][0].items() if a != 'id'})))
    for f, n in notes:                              # a note may hold the record of a building that has a footprint
        r = n.get('record')
        if isinstance(r, dict) and isinstance(r.get('id'), int) and r['id'] < len(B): recs[r['id']].append(r)
    skipped = []
    for i, rs in sorted((k, v) for k, v in recs.items() if isinstance(k, int)):
        if i in taken or i in gone: continue
        if i >= len(B) or not any(r.get('front') or r.get('parts') or r.get('floors') and r.get('lower') for r in rs): skipped.append(i); continue
        D['old' if i in old else 'houses'][i] = convert(i, rs, B[i], M_); only = canopy_only(rs[0], D['old' if i in old else 'houses'][i][0])
        if only: D['houses'][i] = [only]
    for i, rs in list(recs.items()):                # a house over two footprints: the second one, if nobody described it, gets the same walls
        for r in rs:
            for o in r.get('with') or []:
                o = o.get('id') if isinstance(o, dict) else o
                if isinstance(o, int) and o < len(B) and o not in recs and o not in taken | old and i in D['houses']:
                    p = D['houses'][i][0]; f = B[i].walls[int(p['at'][1:])]; at = max(range(len(B[o].walls)), key=lambda k: B[o].walls[k]['nx'] * f['nx'] + B[o].walls[k]['nz'] * f['nz'] + min(12, B[o].walls[k]['L']) / 60); D['houses'][o] = [dict({k: v for k, v in p.items() if k in ('h', 'm', 'base', 't', 'roof', 'age', 'src')}, at=f'f{at}', w={}, sure=.4)]
    if not D['houses']: sys.exit('no survey records found there: nothing written')
    G = Ground(B, M_, set(gone), marks); D['add'], lost = missing(notes, G, M_, recs, fixes); D['gone'] = sorted(gone); D['trees'] = trees(folder, M_, B, G, fixes.get('trees', [])); size = write(path, dict(D, old={})); write(path.replace('.json', '-old.json'), dict(houses=D['old'], old={}, add=[], gone=[])); long and write(long, D, False); bad = check(D, B, M_, marks)
    C = COUNT; pc = lambda a, b: f'{100 * a / max(1, b):.1f}%'; print(f"{len(D['houses'])} houses ({sum(len(p) > 1 for p in D['houses'].values())} in parts), {len(D['old'])} old, {len(D['add'])} added, {len(gone)} gone, {len(D['trees'])} trees, {size / 1024:.0f} KB")
    print(f"items {C['items']}, understood {pc(C['items ok'], C['items'])}; extras {C['extras']}: drawn {C['extras ok']}, said elsewhere {C['extras note']}, of the street {C['extras street']}, not understood {C['extras unknown']} ({pc(C['extras unknown'], C['extras'])}); sides without a wall {C['faces lost']}")
    print('not placed:', *[f'{f} {w[:70]}: {y}' for f, w, y in lost], sep='\n  ')
    if odd: print('called empty but described, kept:', sorted({i for i, _ in odd}))
    if late: print('hand-made houses that look different now, taken from the survey:', sorted(late))
    if skipped: print('no picture of the front, left to the town rules:', skipped)
    note = os.path.join(tempfile.gettempdir(), 'houses-unknown.txt'); open(note, 'w').write('\n'.join(f'{k}\t{t}\t{x}' for k, v in UNKNOWN.items() for t, x in v)); print('not understood:', note); print('check:', 'ok' if not bad else '\n  '.join(['', *bad])); return bad
if __name__ == '__main__':
    sys.exit(1 if main(sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else os.path.join(ROOT, 'data/houses.json'), sys.argv[3] if len(sys.argv) > 3 else None, *sys.argv[4:]) else 0)
