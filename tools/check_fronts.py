# every recorded house near a street has its main front on a street:  python3 tools/check_fronts.py [survey/fixes_s*.json ...]   (without files: all houses)
import sys, os, json, math
sys.path.insert(0, os.path.dirname(__file__)); import houses as H
h = H.load(H.ROOT, 'data/houses.json'); B = H.buildings(); R = H.roads(); ids, mids = set(), []
for f in sys.argv[1:]:
    d = json.load(open(f)); ids |= {k for k in d if k.isdigit()}; mids += [[sum(c) / len(q['poly']) for c in zip(*q['poly'])] for q in d.get('footprints', [])]

def ways(P):                                           # directions from the house to the streets next to it, the nearest first
    out = []
    for r in R:
        b = r['box']
        if b[0] - 40 > P.x or b[2] + 40 < P.x or b[1] - 40 > P.z or b[3] + 40 < P.z: continue
        best = min(((math.dist((w['mx'], w['mz']), q), q, w) for w in P.walls for q in [foot(r['p'], w['mx'], w['mz'])]), key=lambda e: e[0]); out.append((best[0] - r['hw'], best[1], best[2], r['name'] or r['way']))
    return sorted(out, key=lambda e: e[0])

def foot(p, x, z):
    best = None
    for a, b in zip(p, p[1:]):
        L = (b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2 or 1; t = max(0, min(1, ((x - a[0]) * (b[0] - a[0]) + (z - a[1]) * (b[1] - a[1])) / L)); q = (a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1]))
        if best is None or math.dist(q, (x, z)) < math.dist(best, (x, z)): best = q
    return best

L = [(k, B[int(k)], v) for k, v in h['houses'].items() if not sys.argv[1:] or k in ids]
for a in h['add']:
    r = a.get('rect'); P = H.Place(rect=[*r[:4], math.radians(r[4])]) if r else H.Place(ring=list(zip(a['ring'][::2], a['ring'][1::2])))
    if not sys.argv[1:] or any(math.dist(m, (P.x, P.z)) < 4 for m in mids): L.append((a['id'], P, a['parts']))
bad = n = 0
for k, P, parts in L:
    W = [w for w in ways(P) if w[0] < 14]
    if not W: continue
    n += 1; f = P.walls[int(parts[0][1]) if parts[0][0] == '@' else 0]; ok = False
    for d, q, _, _ in W[:3]:
        if d > W[0][0] + 9: break
        v = (q[0] - f['mx'], q[1] - f['mz']); ok |= (f['nx'] * v[0] + f['nz'] * v[1]) / (math.hypot(*v) or 1) > .5
    if not ok: bad += 1; print(k, round(P.x, 1), round(P.z, 1), 'front', round(math.degrees(math.atan2(f['nx'], -f['nz'])) % 360), '| nearest', W[0][3], f'{W[0][0]:.1f} m')
print(n, 'houses beside a street,', bad, 'with the front on another side')
