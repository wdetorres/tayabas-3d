# data/houses.json: the surveyed houses of the poblacion
Written by tools/houses.py from the survey, read by js/houses.js. Compact JSON, one line per building.
{"grammar":1,
 "houses":{"<building number = index in data/buildings.json>":[PART,...]},      // several parts = houses side by side in one footprint, left to right seen from the main front
 "add":[{"rect":[x,z,half a,half d,angle in degrees] or "ring":[x,z,...],"parts":[PART,...]}],        // buildings that stand there but are missing in the map data; world metres
 "trees":[[x,z,model of js/plants.js (0-13 have a trunk, 14-18 are shrubs),size],...],
 "gone":[numbers]}                                                              // footprints that are an empty lot today, or lie inside an added building
PART = {
 "s":[from,to]            share of the main front in %, only when there are several parts
 "at":"f0".."f3"          which side of the footprint is the main front "f" (index of the rect's edge or ring's longest matching edge; the other letters follow: r right, b back, l left, seen from outside)
 "h":[metres per storey, ground floor first]
 "m":["material #colour", per storey; the last one counts for the storeys above it; one more than there are storeys: the gable]          materials as in js/oldhouses.js: plaster concrete block boards planks sheet woven stone; plus tiles, glass
 "base":"#colour"         painted band at the foot, if any
 "t":"#trim"
 "roof":"form #colour [angle°] [overhang m] [marks]"   forms: gable (ridge along the front: side / across: front), hip, shed, deck, parapet (roof hidden behind a wall), as js/oldhouses.js names them; "room": small room on the deck
 "age":0..1               fresh .1, worn .5, old .75, ruin .95; "state":"ruin|works" when it is one
 "out":[f,r,b,l]          metres the upper floors stand out
 "in":[f] or [f,r,b,l]    metres the walls stand back from the outline from the air (which holds the eaves). js/houses.js, settle(), moves b.rect / b.ring in by what all parts share, so the jeepney is stopped by the wall that is drawn
 "w":{"f":["items of the ground floor","items of floor 2",...],"r":[...],...}      items separated by ; as in js/oldhouses.js: kind from% to% bottom top colours material marks. Kinds: those of js/oldhouses.js; new kinds are listed at the end of this file
 "x":["awning ...","skirt ...","fence ...","tank","dish","ac 3","steps 2","gutter #..","pots 4",...]
 "sure":0..1              place * look
 "src":"SV 2024-05"       (or photo / video 2026-05)
}
A wall that nobody saw has no entry in "w": the engine gives it the plain generic openings of the town. Everything the survey did not say is left out, not filled in.
## New kinds and extras (whoever adds one writes it here, with the exact words and numbers)
Grammar 1, settled by tools/houses.py (Dec 25). Everything here reads with words() of js/oldhouses.js: a number, a #colour, a letter with a number, a word. % and metres mean the same as there.
### Which wall
- "at":"fN": N = index of the wall in U.walls of plan() in js/city.js. Rect: 0 to 3, as `at` in oldhouses. Ring (41 buildings): the walls in the order plan() pushes them, 0 = first. For rings the other letters are: r = the longest wall whose outward normal lies within 45° of f's normal turned to the right-hand neighbour (what r is on a rect), b = opposite, l = the other side; walls without a letter are plain.
- "s":[from,to] cuts the building square to f, 0 = left end of f seen from outside. "d":[from,to] (new, rare) is the same in depth, 0 = the f side: a part that stands behind another one.
- "add" entries have "rect" in the same sense as data/buildings.json after loading ([x,z,half a,half d,degrees]): walls 0 to 3 as for a footprint. They also have "id":"a1".. (stable name) and "replaces":[numbers] when they stand on footprints that are in "gone".
### One item
- `A ; B` two items. `A + kind marks` = a second item on the same rectangle: `pane 12 30 .9 2.1 l2 #b9bab2 + iron h #c9c8c0` is the window and the grille before it. Expand a + by giving the text after it the first four numbers of the item before it. There may be several +.
- Items above the storey (y0 greater than h) belong to the gable or the parapet and have the mark `flat`: no hole.
- Items that lie inside a recess have o-NN: NN cm behind the wall face (as in 22318).
### Marks for every opening (pane shell jal louv leaf open shop roll grid fold show vent)
- `round` the head is a half round (its height = half the width, at most .6 m, inside y0..y1); `point` a pointed head.
- `cur` light curtain behind the glass.
### New kinds
- `show a b y0 y1 #frame lN` HOLE .1: shop window: glass, goods and light behind it, N panes. Without y: never, y is always there. Plain glass doors are `pane a b 0 2.2 l2 r1`.
- `fold a b y0 y1 #c` HOLE .12: folding steel gate, closed: upright folded panels every .12 m. Mark `see`: scissor grille, dark behind. Mark `wood`: boards in a frame.
- `balc a b y0 y1 #rail [#slab] dN STYLE` no hole: a balcony. y0 = floor of the balcony (slab .12 m under it), y1 = top of the rail. d > 0: it stands N cm out of the wall, with a rail on three sides. No d: the rail stands in the wall line before a recess, which is an own `open a b 0 h dNN` item before it. Marks: `round` (bowed in plan), `cage` (bars go on to the ceiling, h - .15), `belly` (rail swells out), `bare` (slab with roof posts only).
  STYLE, one of: `bars` upright bars, `slat` upright boards, `turned` balusters, `solid` plastered or stone parapet (a material word may follow), `glass`, `scroll` curled iron, `level` level rails, `block` pierced blocks, `lattice` crossed slats, `mesh`.
  With `level pN`, the rails start on a low wall N cm high. The slab colour and optional material cover this wall. A third colour adds a coping. Use `round corner` for a straight front curving into the right return.
- `iron` has the same STYLE words for its field: none = upright bars, `h` with cross bars (square grid), `dia`, `ring` (scrolls), `level`, `mesh`; `box` + dN stands out as a cage, `belly` + dN swells out at the foot. `grid` takes the same ones.
  Use `iron ... slat braced` before a deep opening for a double gate with timber slats, crosspieces and diagonal braces.
- `cloth a b y0 y1 #c` a cloth, tarpaulin or blind hanging before an opening, o cm before the wall; marks `net` (half see-through), `stripe`.
- `blade a b y0 y1 #c` a sign board square to the wall at a%; (b - a) is its reach in % of the wall, so it reads as other items.
- `stall a b y0 y1 #c dN` counter or table with goods before the wall; mark `glass` (glass case), `fruit`.
- `pots a b y nN trailing #c` puts N pots of colour #c on the sill with leaves hanging over the edge. Add `pink` for flowers.
- `pipe a b y0 y1 #c` rain pipe. `meter a b y0 y1 nN` electric meters. `vine a b y0 y1` creeper on the wall. `trim a b y0 y1 #c pN` moulded surround of an opening (frame .1 wide).
- `band ... round pN` round column. Materials for band and "m": also `tiles` (glazed tiles about .2 m), `glass`, `brick`, `split` (split stone cladding), `chip` (washed pebble plaster); "stone" stays old masonry.
- `band ... pN ribbed` adds raised horizontal ribs to the face of a projecting band (N at least 8 cm).
### x: things of the whole house
- `skirt KEY y d drop #c [#edge] [marks]` sheet strip roof, exactly a `c` line of oldhouses (KEY f, fr, f20-60 ..; marks g scal strut t26, or strut nN for long diagonal supports at the edges of N equal bays), y above the base. Mark `deck`: a flat concrete canopy slab. Mark `tile`: tiles. Mark `post`: on posts, because it reaches far.
- `gutter #c`, `tank n1 #c` (steel tank on the roof; `tower`: on a lattice stand), `dish`, `mast`, `ac n3` (boxes whose place nobody wrote down: put them where the wall is free), `lamp n2`, `wash` (lines on the roof deck).
- `roofsign W H #c` a sign board on posts on the roof edge of f, W x H metres; `cross` a cross on the ridge (chapels).
### More keys of PART
- "y": yard lines, exactly S.y of oldhouses: "f 2 | wall 0 60 0 1.2 #c block; iron 0 60 1.2 1.8 #c; gate 60 90 0 1.8 #c; plant 5 50 0 n4; tree 20 0": metres before the wall, then items along it. gate takes `solid` or a STYLE. `steps a b 0 2.6` in y is an outside stair going up along the wall to y1. New mark on wall: `sheet` as material makes a sheet fence; `bam` as there.
- "par": metres of parapet or low wall above the top storey. "so":"#colour" underside of the eaves.
- "cut":[l,r] metres cut off (slanting) at the left and right corner of f; its items are "w":{"x":[..]} (left) and "w":{"z":[..]} (right). "cutr":1 when the corner is round.
- "k": home shop garage office school market chapel wall open (ground floor use; `open` = undercroft on posts, `wall` = nobody saw more than a wall).
- "n": number of the generic sign of the shop type, a word: food bakery store drugs hardware salon phone clothes office clinic bank gas school parts laundry water rice pawn fish meat fruit print photo gym hotel church. The engine picks an invented name of that type.
### Roof marks
- `roof`: `tile` (clay or metal tiles), `n2` two or more equal gables or sheds side by side along the front, `f35` place of the ridge in % (as oldhouses), `g` gutter, `room` small room on the deck with its colour after it (`room #c`), `shade` open sheet roof on posts over the deck, `vault`, `raw` posts and starter bars stand up (unfinished), `slope b` a shed falls to the back (default), `slope f` to the front.
## The short form (grammar 2; the file may grow to 520 KB)
Every PART is one string, "/" between its lines. js/housetext.js turns it into the long form above (grammar 1), which js/houses.js works with; tools/houses.py writes it (pack) and, with a third argument, also the long form: `python3 tools/houses.py <survey folder> data/houses.json long.json`. "old" stands empty here; the hand-made houses go to data/houses-old.json for comparison only.
Head, words with a letter in front: `@` at (@1 = f1), `s` s (s0-45), `h` h, `m` one per storey (m#abc is plaster), `t` t, `b` base, `o` so, `k` k, `n` n, `z` state, `a` age (left out: .5), `p` par, `j` out, `i` in (one number = front only, or four). The old letters `u` (sure) and `c` (src) are gone: both stay in the long form only.
Lines, first letter: `^` roof, `x` an extra, `k` an extra of the kind skirt (without the word), `y` a yard line, `f r b l x z` the items of a wall, `|` between storeys. (An `x` line is always an extra; a wall x of a cut corner cannot be told from it, and no house uses one.)
Items, `;` between them: a capital letter or the kind and a blank, then the places `a-b`, several with commas, `*` = 0-100, then the rest. P pane, B band, L leaf, I iron, C balc, O open, G grid, S shop, W wall, T plant, R roll, H hood, A cloth, Q pots, N sign, J jal, V louv; `+I` = ` + iron`, `+word` = ` + word`. #abc = #aabbcc. Heights that are the usual ones (EVEN below, ground floor | upper floors) and the usual slope and overhang of a roof (SLOPE) are left out. No negative places: the dash parts a from b.
```js
// data/houses.json comes in a short form (grammar 2); this gives the long form (grammar 1)
const EVEN = { pane: '.9 2.15|.85 2.15', jal: '.9 2.15|.85 2.15', shell: '.9 2.15|.85 2.15', louv: '.9 2.15|.85 2.15', leaf: '0 2.1|0 2.1', shop: '0 2.6|0 2.2', roll: '0 2.6|.1 2.3', fold: '0 2.6|0 2.2', grid: '0 2.2|0 2.2', balc: '0 .95|0 .95' };
const SLOPE = { 'gable side': '18 .6', 'gable front': '18 .6', hip: '20 .6', shed: '8 .6' }, KEY = { t: 't', b: 'base', o: 'so', k: 'k', n: 'n', z: 'state' };
const KIND = { P: 'pane', B: 'band', L: 'leaf', I: 'iron', C: 'balc', O: 'open', G: 'grid', S: 'shop', W: 'wall', T: 'plant', R: 'roll', H: 'hood', A: 'cloth', Q: 'pots', N: 'sign', J: 'jal', V: 'louv' };
const six = t => t.replace(/#(\w)(\w)(\w)(?!\w)/g, '#$1$1$2$2$3$3');
const longLine = (s, up) => s.split(';').filter(Boolean).flatMap(t => { const [, k, at, rest] = /^([A-Z]|\w+ )([\d.,*-]+)(.*)$/.exec(t), kind = KIND[k] || k.trim(), even = EVEN[kind] && !/^ -?[\d.]/.test(rest) ? ' ' + EVEN[kind].split('|')[up] : ''; return at.split(',').map(r => `${kind} ${r === '*' ? '0 100' : r.replace('-', ' ')}${even}${rest.replace(/\+I/g, ' + iron').replace(/\+(?=\w)/g, ' + ')}`); }).map(six).join('; ');
function longPart(s) {
  const [head, ...lines] = s.split('/'), p = { h: [], m: [], age: .5, w: {} };
  for (const t of head.split(' ')) { const k = t[0], v = t.slice(1); if (k === '@') p.at = 'f' + v; else if (k === 's') p.s = v.split('-').map(Number); else if (k === 'h') p.h = v.split(',').map(Number); else if (k === 'j') p.out = v.split(',').map(Number); else if (k === 'm') p.m.push((v[0] === '#' ? 'plaster' : '') + v.replace('#', ' #')); else if (k === 'a') p.age = +v; else if (k === 'i') p.in = v.split(',').map(Number); else if (k === 'p') p.par = +v; else p[KEY[k]] = v; }
  for (const l of lines) { const v = l.slice(1), k = l[0]; if (k === '^') { const f = /^(gable side|gable front|hip|shed) #\w+/.exec(v); p.roof = f && !/^ \d/.test(v.slice(f[0].length)) ? f[0] + ' ' + SLOPE[f[1]] + v.slice(f[0].length) : v; } else if (k === 'x' || k === 'k') (p.x ??= []).push((k === 'k' ? 'skirt ' : '') + six(v)); else if (k === 'y') { const i = v.indexOf('|'); (p.y ??= []).push(v.slice(0, i) + ' | ' + longLine(v.slice(i + 1), 0)); } else p.w[k] = v.split('|').map((a, i) => longLine(a, i ? 1 : 0)); }
  return p;
}
export function unpackHouses(D) { if (D?.grammar !== 2) return D; const all = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, v.map(longPart)])); return { ...D, grammar: 1, houses: all(D.houses), old: all(D.old || {}), add: D.add.map(a => ({ ...a, parts: a.parts.map(longPart) })) }; }
```
## More marks and fields since the first version
- `sign a b y0 y1 #board #ink oN`: a flat name board; the name comes from "n". `jal` jalousie, `louv` louvres, `bal` a rail in the wall.
- Roof: `shade yN` = canopy on four posts, N m high (petrol station: "h":[.15], "k":"wall", no walls); with `thin` a thin sheet roof on steel posts (car park, tent), `eN` = it reaches N m out in front; `deck ... shade slat` = a pergola of slats over the deck; `none` = no roof.
- "n" also says what stands in an open shop (INSIDE in js/houses.js, store() in js/facade.js): store, hardware, food, fruit, clothes and laundry, parts and gas, drugs phone photo print, rice, fish and meat, bakery; any other word: bare room with a counter; no "n": a store or an empty dark room.
- A price board at a petrol station is made of yard walls: `l .4 | wall 111 118 0 4.6 #2f66c4` (l runs from the back to the front, so more than 100 % is before the front; a negative distance goes under the canopy) and two thinner lines 4 cm to each side of it for the panels.
## Corrections: fixes*.json in the survey folder, read in name order, a later file corrects field by field
{"<number>" or "x,z" (middle of an added house, within 2.5 m): {fields of the survey record that replace the old ones, and
 "gone":true, "rect":[x,z,half a,half d,angle in radians] (the footprint lies wrong), "in":[f,r,b,l],
 "part":{fields of PART} or [one for each part, {} = leave]: lines of the long form written by hand, laid over the finished part},
 "trees":[[x,z,model,size],...], "footprints":[{"where","what","poly":[[x,z]..],"replaces":[numbers],"record":{...}}]}
Never use the names a1, a2 ... as keys: they shift when a missing house is added.
## How far a wall stands back (seen_from() and Part.build() in tools/houses.py)
1. What reaches over the pavement (canopy, eave, balcony) must have room before the kerb. 2. The picture was taken from the street, so a wall may not stand nearer to that camera than half the carriageway (at most 2.6 m) plus the pavement or yard the record tells of. 3. Never more than 5 m, 40 % of the depth in front, 25 % at the sides; parts of a row share the largest setback of those without a yard of their own.
## Notes for whoever joins the parts (Dec 25, 10:25)
- survey/houses.json exists: merged, blind-checked, final (place, storeys, colour, roof, ground floor right in 93 to 95 % of a 56-house sample; 300 records looked at twice). work/housesd/tools/houses.py now reads its layout; data/houses.json and tmp/houses/houses.json are made from it (1445 houses, 131 added, 46 gone). Do not go back to sv1..8.
- videoB.json counts only for the four houses where the check wrote "newer"; elsewhere its notes are often one house off.
- 30 records with src "satellite" know only the roof; those houses keep the general town look.
- data/houses.json may grow to 520 KB.
- Landmarks are being corrected at the same time in work/lmfix (js/landmarks/sights-*.js, js/landmarks/basilica.js, js/landmarks.js, TAKEN in js/city.js): do not change them; the covered court becomes the real arcade hall.
