"""Turns downloaded open data into the small JSON files the map loads.
Usage: python build_data.py <raw dir> <out dir> [terrain|roads|buildings|areas ...]
World frame: metres east (x) and south (z) of 121.5913E 14.0256N (church plaza); heights in metres."""
import json, re, sys, math, numpy as np, shapely
from shapely.geometry import shape, Point, LineString, Polygon, box
from shapely.ops import polygonize, linemerge, unary_union
RAW, OUT = sys.argv[1], sys.argv[2]; STEPS = sys.argv[3:] or ['terrain', 'roads', 'buildings', 'areas']
LO, LA, KX, KY = 121.5913, 14.0256, 108021.95, 110638.86
W, S, E, N = 121.470, 13.935, 121.757, 14.106
X0, X1, Z0, Z1 = (W-LO)*KX, (E-LO)*KX, -(N-LA)*KY, -(S-LA)*KY
J = lambda q: json.load(open(f'{RAW}/{q}.json'))
els = lambda q: J(q)['elements']
P = lambda lon, lat: ((lon-LO)*KX, -(lat-LA)*KY)
xz = lambda g: [P(p['lon'], p['lat']) for p in g]
def rel_poly(r):
    ls = [LineString(xz(m['geometry'])) for m in r['members'] if m['type'] == 'way' and m['role'] in ('outer', '') and m.get('geometry')]
    return unary_union(list(polygonize(unary_union(ls))))
def dump(name, rows, head=None):
    with open(f'{OUT}/{name}.json', 'w') as f:
        f.write('[\n' + ',\n'.join(json.dumps(r, separators=(',', ':'), ensure_ascii=False) for r in rows) + '\n]\n')
    import os, gzip; b = open(f'{OUT}/{name}.json', 'rb').read(); print(f'{name}.json {len(rows)} rows {len(b)/1e6:.2f} MB, gz {len(gzip.compress(b,6))/1e6:.2f} MB')

# ---------- city and barangays: OSM where mapped, national file elsewhere, no gaps or overlaps
city = rel_poly(els('boundary')[0]).buffer(0)
osm = {r['tags']['name']: rel_poly(r).intersection(city) for r in els('brgy') if r['tags']['name'] != 'Nangka Ibaba'}   # the OSM shape for Nangka Ibaba swallows Tongko, its barangay hall included
psa = {f['properties']['adm4_en']: shapely.transform(shape(f['geometry']), lambda a: np.c_[(a[:, 0]-LO)*KX, -(a[:, 1]-LA)*KY]).buffer(0) for f in J('brgy66')['features']}
B = {}; left = city.difference(unary_union(list(osm.values())))
for n in psa: B[n] = osm[n] if n in osm else psa[n].intersection(left)
parts = lambda g: [p for p in (g.geoms if hasattr(g, 'geoms') else [g]) if p.geom_type == 'Polygon' and p.area > 1]
gap = parts(left.difference(unary_union([B[n] for n in B if n not in osm]).buffer(.01)))
for p in sorted(gap, key=lambda p: -p.area):   # hand every sliver to the neighbour it touches most
    q = p.buffer(1.5); n = max((k for k in B if k not in osm), key=lambda k: (q.intersection(B[k]).area, -B[k].distance(p)))
    B[n] = B[n].union(p.buffer(.02))
names = sorted(B); print('barangays', len(names), 'city km2 %.1f' % (city.area/1e6), 'covered %.4f' % (unary_union(list(B.values())).intersection(city).area/city.area))
inbox = lambda x, z: X0 < x < X1 and Z0 < z < Z1

# ---------- terrain
dem = np.load(f'{RAW}/dem25.npy').astype('float64'); H, WD = dem.shape
from scipy.ndimage import gaussian_filter, map_coordinates
dem = gaussian_filter(dem, 1.0)                       # Copernicus is a surface model: soften roofs and tree tops
px, pz = (X1-X0)/WD, (Z1-Z0)/H
def h_at(x, z): return map_coordinates(dem, [(np.asarray(z)-Z0)/pz-.5, (np.asarray(x)-X0)/px-.5], order=1, mode='nearest')
if 'terrain' in STEPS:
    q = np.round(dem*10).astype(int)
    dump('terrain', [[WD, H, round(X0, 2), round(Z0, 2), round(px, 5), round(pz, 5)]] + np.diff(np.diff(np.pad(q, ((1, 0), (1, 0))), axis=1), axis=0).tolist())      # steps between neighbours, less the same steps one row up: js/world.js adds them up again

# ---------- roads
CLS = ['trunk', 'primary', 'secondary', 'tertiary', 'unclassified', 'residential', 'service', 'track', 'path']
WID = [10.5, 7.4, 6.7, 6.1, 5.0, 5.0, 3.8, 3.0, 1.5]
def cls(t):
    h = t.get('highway', '').replace('_link', '')
    h = {'living_street': 'residential', 'pedestrian': 'service', 'footway': 'path', 'steps': 'path'}.get(h, h)
    return CLS.index(h) if h in CLS else None
def width(t, c):
    try: w = float(re.match(r'[\d.]+', t.get('width', '')).group())
    except AttributeError: w = max(WID[c], 3.1*int(t['lanes'])) if t.get('lanes', '').isdigit() and int(t['lanes']) > 1 and c < 7 else WID[c]
    return min(max(w, 1.2), 22)
near = city.buffer(600)
def roads():
    pts, idx, ways = [], {}, []
    def node(x, z):
        k = (round(x, 1), round(z, 1))
        if k not in idx: idx[k] = len(pts); pts.append(k)
        return idx[k]
    for e in els('roads'):
        t = e['tags']; c = cls(t)
        if c is None or t.get('area') == 'yes': continue
        g = xz(e['geometry']); line = LineString(g)
        if c > 3 and not line.intersects(near): continue
        if c == 8 and not line.intersects(city): continue
        w = width(t, c); ids = []
        for a, b in zip(g, g[1:]):                    # a vertex at least every 24 m so roads can follow the hills
            n = max(1, math.ceil(math.dist(a, b)/24))
            ids += [node(a[0]+(b[0]-a[0])*i/n, a[1]+(b[1]-a[1])*i/n) for i in range(n)]
        ids.append(node(*g[-1])); ids = [i for k, i in enumerate(ids) if k == 0 or i != ids[k-1]]
        if len(ids) > 1: ways.append(dict(c=c, n=t.get('name', ''), w=w, one={'yes': 1, '-1': -1}.get(t.get('oneway'), 1 if t.get('junction') == 'roundabout' else 0), br=int(t.get('bridge', 'no') != 'no'), paved=int(t.get('surface', 'concrete') not in ('unpaved', 'gravel', 'dirt', 'ground', 'grass')), ids=ids))
    A = np.array(pts); h0 = h_at(A[:, 0], A[:, 1])
    # smooth heights along the network (50 m scale); bridge interiors ignore the ground and span between their ends
    import scipy.sparse as sp; from scipy.sparse.linalg import spsolve
    m = np.zeros(len(pts)); I, K, V = [], [], []
    for w in ways:
        for a, b in zip(w['ids'], w['ids'][1:]):
            L = max(math.dist(pts[a], pts[b]), .5); k = 50**2/L
            if not w['br']: m[a] += L/2; m[b] += L/2
            I += [a, b, a, b]; K += [a, b, b, a]; V += [k, k, -k, -k]
    m += 1e-4; y = spsolve((sp.csr_matrix((V, (I, K)), shape=(len(pts),)*2) + sp.diags(m)).tocsc(), m*h0)
    print('road nodes', len(pts), 'ways', len(ways), 'height change vs ground, p95 %.1f m' % np.percentile(abs(y-h0), 95))
    G = [abs(y[a]-y[b])/max(math.dist(pts[a], pts[b]), 1) for w in ways if w['c'] < 7 for a, b in zip(w['ids'], w['ids'][1:])]; print('grade p50/p95/max %.3f %.3f %.3f' % (*np.percentile(G, [50, 95]), max(G)))
    nm = sorted({w['n'] for w in ways}); rows = [nm]
    for w in ways:
        d = [[round(pts[i][0]*10), round(pts[i][1]*10), round(y[i]*10)] for i in w['ids']]
        flat = d[0] + [v for a, b in zip(d, d[1:]) for v in (b[0]-a[0], b[1]-a[1], b[2]-a[2])]
        rows.append([w['c'], nm.index(w['n']), round(w['w']*10), w['one'], w['br'], w['paved'], *flat])
    km = sum(LineString([pts[i] for i in w['ids']]).intersection(city).length for w in ways if w['c'] < 8)/1000
    print('drivable km inside the city %.0f' % km); dump('roads', rows); return km
if 'roads' in STEPS:
    KM = roads()
    rows = []
    for e in els('land'):
        w = e['tags'].get('waterway')
        if w in ('river', 'stream', 'canal') and e['type'] == 'way':
            g = LineString(xz(e['geometry'])).simplify(1.5)
            if g.intersects(near): rows.append([{'river': 0, 'stream': 1, 'canal': 2}[w], e['tags'].get('name', ''), round(float(re.sub(r'[^\d.]', '', e['tags'].get('width', '')) or {'river': 14, 'stream': 4, 'canal': 4}[w]), 1)] + [round(v) for p in g.coords for v in p])
    dump('rivers', rows)

# ---------- buildings
MODELLED = {21051415: 'basilica', 21051416: 'basilica', 19797985: 'casa', 314996493: 'oldhall', 1534449756: 'cityhall', 1531687227: 'santuario', 828189162: 'ermita', 1531542128: 'bandstand'}
NOT_BUILDINGS = {'a9beab96-9e0d-4013-b0f5-bb75d7e104d9'}   # a 1.6 ha green lot on Quezon Avenue, mapped as a building
def buildings():
    import duckdb
    rows = duckdb.connect().execute(f"select src,height,num_floors,class,subtype,wkb,id from '{RAW}/bld.parquet'").fetchall()
    g = shapely.from_wkb([r[5] for r in rows]); g = shapely.transform(g, lambda a: np.c_[(a[:, 0]-LO)*KX, -(a[:, 1]-LA)*KY])
    cen = shapely.centroid(g); shapely.prepare(near); shapely.prepare(city); keep = shapely.contains(near, cen); inn = shapely.contains(city, cen)
    lm = {}
    for e in els('bldg'):
        k = MODELLED.get(e['id'])
        if not k: continue
        poly = Polygon(xz(e['geometry'])) if e['type'] == 'way' else rel_poly(e)
        lm[k] = poly.buffer(0) if k not in lm else lm[k].union(poly.buffer(0))
    for k in lm: lm[k] = max(parts(lm[k].buffer(.3).buffer(-.3)), key=lambda p: p.area)
    taken = unary_union([p.buffer(1) for p in lm.values()]); out = []; n_in = 0; est = 0; roadl = []; lanes = []
    for e in els('roads'):
        c = cls(e['tags'])
        if c is not None and c < 8 and len(e['geometry']) > 1: roadl.append(LineString(xz(e['geometry'])).buffer(WID[c]/2*(.55 if c < 6 else .3)))
        if c is not None and c < 7 and len(e['geometry']) > 1: lanes.append(LineString(xz(e['geometry'])).buffer(max(width(e['tags'], c)/2+.3, 2.9)))
    from shapely.strtree import STRtree
    rt = STRtree(roadl); on_road = set(); lt = STRtree(lanes); trimmed = 0
    def trim(p):                                       # streets and footprints come from different surveys; shave walls back until a vehicle fits
        hit = [lanes[j] for j in lt.query(p) if lanes[j].intersects(p)]
        if not hit: return p
        cut = unary_union(hit); r = p.minimum_rotated_rectangle
        if p.area/max(r.area, 1) <= .8: return max(parts(p.difference(cut)) or [p.buffer(-99)], key=lambda q: q.area).simplify(.4)
        c = list(r.exterior.coords)[:4]; m = r.centroid; ux, uz = c[1][0]-c[0][0], c[1][1]-c[0][1]; L = math.hypot(ux, uz) or 1; ux, uz = ux/L, uz/L; f = math.sqrt(p.area/r.area)
        us = [((x-m.x)*ux+(z-m.y)*uz)*f for x, z in c]; vs = [(-(x-m.x)*uz+(z-m.y)*ux)*f for x, z in c]; b = [min(us), max(us), min(vs), max(vs)]
        quad = lambda b: Polygon([(m.x+u*ux-v*uz, m.y+u*uz+v*ux) for u, v in ((b[0], b[2]), (b[1], b[2]), (b[1], b[3]), (b[0], b[3]))])
        for _ in range(60):
            if b[1]-b[0] < 2 or b[3]-b[2] < 2: return p.buffer(-99)
            q = quad(b)
            if q.intersection(cut).area < .25: return q
            tries = [[b[0]+.4, *b[1:]], [b[0], b[1]-.4, *b[2:]], [*b[:2], b[2]+.4, b[3]], [*b[:3], b[3]-.4]]
            b = max(tries, key=lambda t: q.difference(quad(t)).intersection(cut).area/(q.area-quad(t).area))
        return p.buffer(-99)
    lm['cityhall'] = trim(lm['cityhall'].buffer(-1.5, join_style=2))                # mapped on the same line as the road around it
    town = Point(150, -50)
    for i in np.where(keep)[0]:
        if rows[i][6] in NOT_BUILDINGS: continue
        p = g[i]
        if p.geom_type == 'MultiPolygon': p = max(p.geoms, key=lambda q: q.area)
        if p.area < 7 or taken.intersects(cen[i]): continue
        if any(roadl[j].intersection(p).area > (.25*p.area if rows[i][0] == 'OpenStreetMap' else 1.5) for j in rt.query(p)): on_road.add(i); continue   # footprints sitting on the carriageway; AI-detected ones get less benefit of the doubt
        p = Polygon(p.exterior).simplify(.6); t = trim(p)
        if t is not p:
            if t.is_empty or t.area < max(7, .4*p.area): on_road.add(i); continue
            p = t; trimmed += 1
        r = p.minimum_rotated_rectangle; src, hh, fl, cl, sub = rows[i][:5]; a = p.area
        rnd = (int(rows[i][6].replace('-', '')[-6:], 16) % 1000)/1000; dt = town.distance(cen[i])
        if fl: f = min(int(fl), 12); known = 1
        else:
            known = 0; f = 1 if a < 30 or a > 700 else (2 if rnd < (.62 if dt < 700 else .3 if dt < 2500 else .16) else 1)
            if a > 180 and dt < 700 and rnd > .85: f = 3
        hd = hh or (5.5 if a > 700 and not fl else 2.5 if a < 14 else 3.05*f + .2)
        kind = 3 if (cl in ('school', 'college', 'university') or sub == 'education') else 2 if (cl in ('church', 'chapel') or sub == 'religious') else 4 if a > 700 or cl in ('industrial', 'warehouse') else 1 if (dt < 750 or cl in ('commercial', 'retail', 'hotel', 'office')) else 0
        n_in += int(inn[i]); est += int(not known and inn[i])
        if p.area/max(r.area, 1) > .8:
            c = list(r.exterior.coords); e1 = (c[1][0]-c[0][0], c[1][1]-c[0][1]); e2 = (c[2][0]-c[1][0], c[2][1]-c[1][1])
            w, d = math.hypot(*e1), math.hypot(*e2)
            if w < d: e1, w, d = e2, d, w
            s = math.sqrt(p.area/r.area); m = r.centroid
            out.append([kind, round(hd*10), f, round(m.x*10), round(m.y*10), round(w*s*10), round(d*s*10), round(math.degrees(math.atan2(e1[1], e1[0])) % 180)])
        else:
            p = shapely.geometry.polygon.orient(p); c = [(round(x*10), round(z*10)) for x, z in p.exterior.coords[:-1]]
            out.append([kind, round(hd*10), f, *c[0], *[v for a_, b_ in zip(c, c[1:]) for v in (b_[0]-a_[0], b_[1]-a_[1])]])
    print('buildings', len(out), 'inside city', n_in, 'height estimated', est, 'dropped on roads', len(on_road), 'shaved back', trimmed)
    out.sort(key=lambda r: (r[3]//10000, r[4]//10000)); dump('buildings', out)
    json.dump({k: [[round(x, 1), round(z, 1)] for x, z in shapely.geometry.polygon.orient(p.simplify(.4)).exterior.coords[:-1]] for k, p in lm.items()}, open(f'{OUT}/footprints.json', 'w'))
    print({k: (round(p.area), len(p.exterior.coords)) for k, p in lm.items()}); return n_in
if 'buildings' in STEPS: buildings()

# ---------- barangay outlines, id grid and land cover grid
if 'areas' in STEPS:
    pop = json.load(open(f'{RAW}/pop.json')) if __import__('os').path.exists(f'{RAW}/pop.json') else {}
    rows = []
    for n in names:
        g = B[n].buffer(.6).buffer(-.6).simplify(4); q = max(parts(g), key=lambda p: p.area); c = q.representative_point() if not q.contains(q.centroid) else q.centroid
        rows.append({'name': n, 'pop': pop.get(n), 'km2': round(B[n].area/1e6, 3), 'at': [round(c.x), round(c.y)], 'src': 'osm' if n in osm else 'national', 'rings': [[round(v, 1) for xy in p.exterior.coords for v in xy] for p in parts(g) if p.area > 400]})
    dump('barangays', rows)
    GW, GH = 1550, 946; gx = X0+(np.arange(GW)+.5)*(X1-X0)/GW; gz = Z0+(np.arange(GH)+.5)*(Z1-Z0)/GH
    XX, ZZ = np.meshgrid(gx, gz); grid = np.zeros((GH, GW), int)
    for i, n in enumerate(names):
        g = B[n]; shapely.prepare(g); a, b, c, d = g.bounds; m = (XX > a) & (XX < c) & (ZZ > b) & (ZZ < d)
        k = np.where(m); hit = shapely.contains_xy(g, XX[k], ZZ[k]); grid[k[0][hit], k[1][hit]] = i+1
    shapely.prepare(city); print('id grid: city cells without a barangay', int(((grid == 0) & shapely.contains_xy(city, XX, ZZ)).sum()))
    cov = np.load(f'{RAW}/cover.npy'); lut = {10: 1, 20: 2, 30: 2, 40: 3, 50: 4, 60: 5, 80: 6, 90: 2, 95: 1}
    cov = np.vectorize(lambda v: lut.get(int(v), 2))(cov)
    def rle(a):
        rows = [[GW, GH]]
        for r in a:
            e = np.r_[np.flatnonzero(np.diff(r)), len(r)-1]; rows.append([int(v) for p in zip(r[e], np.diff(np.r_[-1, e])) for v in p])
        return rows
    dump('grid-barangay', rle(grid)); dump('grid-cover', rle(cov))
    halls = 0; tot = 0; key = lambda s: re.sub(r'[^a-z0-9]', '', s.lower().replace('zone 1', 'zone i').replace('mayuwi', 'mayowe'))
    K = {key(n): n for n in names}; seen = set(); miss = []
    for e in els('poi'):
        t = e['tags'].get('name', ''); k = key(re.sub(r'(?i)barangay|hall|\bof\b|\bng\b', '', t))
        if re.search('(?i)barangay.*hall|hall.*barangay', t) and k in K and k not in seen:
            seen.add(k); c = e.get('center', e); d = B[K[k]].distance(Point(P(c['lon'], c['lat']))); tot += 1; halls += d == 0
            if d: miss.append((K[k], round(d)))
    print(f'barangay halls inside own barangay: {halls}/{tot}', miss)
