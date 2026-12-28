// Luis Palad National High School on Pedro Orias Street, as plain numbers: buildings, walls, yards and trees.
// resort-ground.js reads it for what is solid and what covers the ground, js/landmarks/sights-school.js builds the campus from it.
// Places and roofs from the satellite view of 2026, street sides from street views of May 2024. World metres, angles in degrees.
const D = Math.PI / 180, rect = (x, z, w, d, t = 0) => { const c = Math.cos(t), s = Math.sin(t); return [[-1, -1], [1, -1], [1, 1], [-1, 1]].flatMap(([a, b]) => [x + (a * w * c - b * d * s) / 2, z + (a * w * s + b * d * c) / 2]); };
const bank = (a, b, t = .4) => rect((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, Math.hypot(b[0] - a[0], b[1] - a[1]), t, Math.atan2(b[1] - a[1], b[0] - a[0])), post = (x, z, r = .3) => rect(x, z, 2 * r, 2 * r, .74);
// x, z, width along the front, depth, yaw of the front (js/masonry.js), then the look: n storeys, h height of one, wall, trim, roof [form, colour, rise], c corridor in front, base, part of the campus
const box = ([x, z, w, d, y]) => rect(x, z, w, d, (y - 90) * D), G = ['gable'], H = ['hip'], CREAM = '#e6d9ae', WHITE = '#dfddd2', SEA = '#8fbda0', LIME = '#b5c65a', GREY = '#a5a6a4', MAROON = '#7a3a34', roof = (f, c, r) => [f[0], c, r];
export const HALLS = [
  { id: 'filipino', at: [-643.5, -2.4, 53.2, 10.6, 43], n: 1, h: 3.5, wall: CREAM, trim: SEA, roof: roof(G, '#83917a', 2), c: 2, part: 1 },
  { id: 'english', at: [-610.4, -37.6, 41.6, 10.6, 43], n: 1, h: 3.5, wall: CREAM, trim: SEA, roof: roof(G, '#7d8f72', 2), c: 2, part: 1 },
  { id: 'science', at: [-592, -16.7, 44.6, 12.6, 131], n: 2, h: 3.2, wall: CREAM, trim: SEA, roof: roof(H, '#35534f', 2.4), c: 2.2, part: 1 },
  { id: 'oldlibrary', at: [-576.4, -33.6, 37.8, 11, 129], n: 1, h: 3.6, wall: WHITE, trim: SEA, roof: roof(G, '#6c877a', 2.1), c: 2, part: 1 },
  { id: 'white', at: [-596.8, 6.7, 24, 13, 221], n: 2, h: 3.2, wall: WHITE, trim: LIME, roof: roof(G, '#d9d7ca', 2.1), c: 2.2, part: 1 },
  { id: 'ntype', at: [-611.3, 33.3, 28.4, 10.6, 221], n: 1, h: 3.3, wall: CREAM, trim: SEA, roof: roof(G, '#86a892', 2), c: 2, part: 1 },
  { id: 'newlibrary', at: [-596.2, 43.6, 11.4, 9.4, 41], n: 1, h: 3.4, wall: CREAM, trim: MAROON, roof: roof(G, '#4b403c', 1.8), c: 0, part: 2 },
  { id: 'maths', at: [-608.3, 55.2, 16.6, 11.2, 221], n: 1, h: 3.4, wall: CREAM, trim: SEA, roof: roof(G, '#574943', 2), c: 2, part: 3 },
  { id: 'etype', at: [-594.5, 60.8, 27.2, 12, 42], n: 2, h: 3.2, wall: WHITE, trim: '#7fb596', roof: roof(H, '#36575a', 2.3), c: 2.2, pil: 1, part: 3 },
  { id: 'gateside', at: [-610.1, 78.4, 16.7, 7, -55], n: 2, h: 3.6, wall: WHITE, trim: '#7fb596', roof: roof(G, '#5b4a44', 1.5), c: 1.8, pil: 1, street: 1, part: 3 },
  { id: 'gateside2', at: [-621.8, 68.2, 13, 6.9, -41.3], n: 2, h: 3.4, wall: WHITE, trim: '#7fb596', roof: roof(G, '#5b4a44', 1.4), c: 1.8, pil: 1, street: 1, blind: 1, part: 3 },
  { id: 'admin', at: [-582, 105.4, 18.4, 10.4, -50], n: 1, h: 4.1, wall: WHITE, trim: SEA, roof: roof(H, '#2f5a55', 2.8), c: 0, base: .9, porch: 1, part: 3 },
  { id: 'home', at: [-572.2, 116.4, 13, 9, -50], n: 1, h: 3.3, wall: CREAM, trim: MAROON, roof: roof(G, '#6e4d42', 1.9), c: 1.8, part: 3 },
  { id: 'comfort', at: [-555.6, 141.2, 14, 6, -40], n: 1, h: 2.8, wall: WHITE, trim: SEA, roof: roof(G, '#a2513f', 1.2), c: 0, small: 1, part: 4 },
  { id: 'rust', at: [-564.3, 88.5, 39.2, 11.2, 131], n: 1, h: 3.4, wall: CREAM, trim: MAROON, roof: roof(G, '#b0573c', 2.1), c: 2, part: 3 },
  { id: 'greenrooms', at: [-541.5, 37.4, 37.8, 14, 219], n: 1, h: 3.4, wall: '#4f9577', trim: '#2f7d5f', roof: roof(G, '#4b5957', 2.2), c: 2, slats: 1, patch: [[-9, 3.4, 13, 3.2], [8.5, 3.4, 7, 4]], part: 2 },
  { id: 'teal1', at: [-568.4, 66.2, 12.2, 10.6, 224], n: 1, h: 3.3, wall: CREAM, trim: SEA, roof: roof(G, '#3f5a50', 1.8), c: 1.8, part: 3 },
  { id: 'teal2', at: [-560.6, 57.3, 11.8, 11.6, 220], n: 1, h: 3.3, wall: CREAM, trim: SEA, roof: roof(G, '#41584f', 1.8), c: 1.8, part: 3 },
  { id: 'shs1', at: [-502.1, 162.6, 27.6, 13.4, 43], n: 4, h: 3.1, wall: '#efe3a6', trim: '#d9b63e', roof: roof(G, '#c9cdd0', 2), eave: '#3f6fae', c: 2.4, ped: 1, blind: 1, stair: [1], part: 4 },
  { id: 'shs2', at: [-489, 137.9, 24.2, 13, 129], n: 3, h: 3.2, wall: '#efe3a6', trim: '#d9b63e', roof: roof(G, '#d8d8cc', 2), eave: '#3f6fae', c: 2.4, ped: 1, part: 4 },
  { id: 'store', at: [-518.7, 113.3, 13.4, 11.8, -50], n: 1, h: 3.2, wall: GREY, trim: MAROON, roof: roof(G, '#4c3a36', 1.8), c: 0, part: 4 },
  { id: 'values', at: [-582.2, -85.7, 45.6, 12.6, 127], n: 1, h: 3.5, wall: CREAM, trim: SEA, roof: roof(G, '#d5d6cf', 2.1), c: 2, part: 5 },
  { id: 'north1', at: [-560.8, -92.4, 26.2, 10.6, 126], n: 2, h: 3.1, wall: WHITE, trim: SEA, roof: roof(G, '#555a5c', 2), c: 2, part: 5 },
  { id: 'north2', at: [-545, -75.8, 17, 10.4, 123], n: 1, h: 3.4, wall: CREAM, trim: MAROON, roof: roof(G, '#6e4c40', 1.9), c: 1.8, part: 5 },
  { id: 'north3', at: [-516.5, -56.7, 41.4, 10.6, 127], n: 2, h: 3.1, wall: WHITE, trim: LIME, roof: roof(G, '#dcdcd4', 2), c: 2, part: 5 },
  { id: 'north4', at: [-516.5, -39.2, 12.8, 12, 218], n: 1, h: 3.3, wall: CREAM, trim: SEA, roof: roof(G, '#557a66', 1.9), c: 1.8, part: 5 },
  { id: 'north5', at: [-552.7, -44.3, 25.6, 8.6, 133], n: 1, h: 3.3, wall: CREAM, trim: SEA, roof: roof(G, '#5f7a6c', 1.7), c: 1.8, part: 5 },
  { id: 'ejv', at: [-466.6, 3.6, 27.6, 11, 220], n: 4, h: 3.2, wall: '#e6dfc4', trim: '#e0c35a', roof: roof(G, '#c9cdd0', 1.8), eave: '#3f6fae', c: 2.2, ped: 1, blind: 1, stair: [], part: 5 },
  { id: 'fieldside', at: [-495, -8.4, 17.4, 14.6, 39], n: 1, h: 3.4, wall: CREAM, trim: SEA, roof: roof(G, '#9c9a92', 2.1), c: 2, part: 5 },
  // neighbours: the office of the Department of Education, and Ipilan-Alitao Elementary School
  { id: 'deped', at: [-649.9, -15.1, 22.8, 11, 223], n: 1, h: 3.4, wall: WHITE, trim: '#3f7f63', roof: roof(G, '#6f938a', 2), c: 1.8, part: 1 },
  { id: 'elem1', at: [-481.6, 175.4, 21, 9, 35], n: 1, h: 3.4, wall: CREAM, trim: '#4f9a5c', roof: roof(G, '#3d5a55', 1.8), c: 1.8, part: 6 },
  { id: 'elem2', at: [-470.2, 159.5, 23.8, 11.6, 222], n: 2, h: 3.1, wall: CREAM, trim: '#4f9a5c', roof: roof(G, '#6a3633', 2), c: 2, patch: [[6, 3.6, 11.4, 5.2]], part: 6 },
  { id: 'elem3', at: [-468.6, 185, 19.2, 13, 133], n: 1, h: 3.3, wall: CREAM, trim: '#4f9a5c', roof: roof(G, '#9fc1ab', 2), c: 1.8, part: 6 },
  { id: 'elem4', at: [-460.1, 168.4, 18.6, 10, 221], n: 1, h: 3.3, wall: CREAM, trim: '#4f9a5c', roof: roof(G, '#647f7d', 1.8), c: 1.8, part: 6 },
  { id: 'elem5', at: [-447.8, 154.2, 19, 10, 221], n: 1, h: 3.4, wall: CREAM, trim: '#4f9a5c', roof: roof(G, '#aab3b2', 1.8), c: 1.8, part: 6 },
  { id: 'elem6', at: [-439.2, 144.4, 10, 7, 221], n: 1, h: 3.3, wall: CREAM, trim: '#4f9a5c', roof: roof(G, '#8c4438', 1.5), c: 0, part: 6 },
];
export const ORN = [-571.4, 11.4, 63.8, 16.8, 42];                                                         // the old building with the arches
export const COURTS = [{ at: [-630.7, 17.5, 33.2, 17.6, 43], eave: 5.6, rise: 2.8, col: '#9496b8', part: 1 }, { at: [-529, 148.7, 37.2, 23.6, -44], eave: 6, rise: 3.6, col: '#63312e', wall: '#8f8e89', part: 4 }, { at: [-542.4, 132, 23.6, 15.2, 46], eave: 5.6, rise: 2.4, col: '#9698ae', part: 4 }];      // open halls: a roof on columns
// ground cut level for the buildings on the slope, which the 25 m grid does not know: [ring, height, metres of slope round it, 0]
export const BENCHES = [[box([-565.8, 16.4, 66, 34, 42]), 215.6, 3, 0], ...[['maths', 216.3], ['etype', 215], ['gateside', 214.6], ['gateside2', 215.6], ['admin', 213.5], ['home', 212.9], ['rust', 212.7], ['greenrooms', 213.7], ['teal2', 213.8], ['elem3', 206.8]].map(([id, y]) => { const [x, z, w, d, t] = HALLS.find(h => h.id === id).at; return [box([x, z, w + 1.5, d + 1.5, t]), y, 3, 0]; }), [box([-529, 148.7, 38, 25, -44]), 209.6, 4, 0], [box([-539.2, 113, 26, 13, -48]), 210.8, 3, 0]];
export const REPLACED = [15866, 15868, 15869, 15872, 15873, 15874, 15875, 15876, 15877, 15878, 15880, 15881, 15977, 15978, 15979, 17621, 17622, 17624, 17625, 17626, 17627, 17637, 17638, 17651, 17652, 17653, 17654, 17655, 17656, 17657, 17658, 17659, 17665, 17666, 17667, 17668, 17669, 17670, 17671, 17672, 17674, 17675, 17680, 17682, 17684, 17685, 17686, 17687, 17688, 17691, 17692, 17693, 17697, 17683];
// the gate: L0 = .5 m left of the way in, u = along the front to the south-east; metres along it are the places of the columns
export const GATE = { o: [-605.43, 93.24], u: [.738, .675], yaw: 132.45 }; export const gateAt = (s, d) => [GATE.o[0] + GATE.u[0] * s + GATE.u[1] * d, GATE.o[1] + GATE.u[1] * s - GATE.u[0] * d];       // d = into the campus
// the painted wall on Pedro Orias Street, from the north-west to the gate, and from the gate to the elementary school
export const FRONT = [[[-672, 8], [-661.6, 23]], [[-638.4, 57.2], [-630.2, 68.5], [-617.4, 83.1], [-611, 94.2]], [[-591.2, 119.2], [-586.5, 127.4], [-576.7, 138.5], [-561.2, 155.4], [-541.5, 165.4], [-519.5, 172.2], [-503, 179.4], [-491.4, 185.6], [-478, 191.6]]];
export const ANNEX = [[-592.9, 104.6], [-591.2, 119.2]];                                                   // the low building on the street right of the gate, with the green awnings
export const BACK = [[-477.7, -33.6], [-480.3, -28.4]];                                                     // the grey sheet gate on EJV Orias Street
export const SIDE = [[[-480.3, -28.4], [-469.4, -20.2], [-456.4, -9.2], [-443.4, .8], [-426.4, 15.8], [-410.4, 29.8], [-393.4, 44.8], [-377.4, 58.8], [-368, 67]]];                                                                            // the bare grey wall there
export const FLAG = [-547.4, 13.1], WELCOME = [-588.35, 65.3, 42], STAND = [-539.2, 113, 24.8, 11.4, -48], FIELD = { at: [-482, 79], a: 57, b: 31, t: 45 };
export const DRIVE = [[-571, 56.8], [-565, 50], [-551, 33], [-537, 17], [-524, 1], [-514, -10]], COURT = [gateAt(3.1, 0), [-597, 85.2], [-588.6, 77.4], [-576.6, 63.4], [-571, 56.8]];
export const CAMPUS = [-676, 4, -646, -34, -640, -50, -600, -110, -570, -112, -545, -92, -500, -60, -468, -24, -398, 42, -430, 90, -428, 140, -455, 192, -480, 191, -520, 172, -560, 156, -606, 95, -640, 56], GRASS = Array.from({ length: 20 }, (_, i) => { const a = i / 20 * 2 * Math.PI, u = 66 * Math.cos(a), v = 39 * Math.sin(a), c = Math.SQRT1_2; return [-482 + (u + v) * c, 79 + (u - v) * c]; }).flat();
export const COVER = [[5, CAMPUS], [2, GRASS], [2, [-622, -26, -604, -10, -620, 0, -634, -12]]];
const local = ([x, z, , , y], u, v) => [x + u * Math.sin(y * D) + v * Math.cos(y * D), z - u * Math.cos(y * D) + v * Math.sin(y * D)], line = P => P.slice(1).map((q, i) => bank(P[i], q));
// paved ground where nothing grows: [half width, kind, x, z, x, z ...]
export const PAVING = [[9.1, 'brick', ...local(ORN, -11.4, 17.7), ...local(ORN, 27.4, 17.7)], [2.8, 'brick', ...DRIVE.flat()], [3.6, 'concrete', ...COURT.flat()], [4.2, 'concrete', ...gateAt(-3, -4), ...gateAt(17, -4)], [2.6, 'concrete', ...FRONT[2].flatMap(([x, z]) => [x - 1.6, z + 1.8])], [3.6, 'concrete', ...ANNEX.flatMap(([x, z]) => [x - 3.4, z + .2])]];
export const pillars = ([x, z, w, d, y]) => { const n = Math.max(2, Math.round(w / 6)); return Array.from({ length: n + 1 }, (_, i) => [-1, 1].map(e => [(i / n - .5) * (w - .6), e * (d / 2 - .3)])).flat(); };
export const WALLS = [...HALLS.map(h => box(h.at)), box(ORN), rect(...local(ORN, 14.2, 9.5), 11.6, 2.2, (ORN[4] - 90) * D), ...COURTS.flatMap(c => pillars(c.at).map(([u, v]) => post(...local(c.at, u, v)))), ...FRONT.flatMap(line), ...SIDE.flatMap(line),
  bank(FRONT[1].at(-1), gateAt(-2.5, 0)), bank(gateAt(-2.5, 0), gateAt(-.5, 0), .5), bank(gateAt(5.2, 0), gateAt(16.9, 0), .5), bank(gateAt(5.7, 8.6), gateAt(16.6, 8.6)), bank(...ANNEX), rect(...local(COURTS[1].at, -18.5, 0), 24, .5, COURTS[1].at[4] * D), post(...FLAG, 1.5), box([...WELCOME.slice(0, 2), 7, 1.1, WELCOME[2]]), box([...local([...WELCOME.slice(0, 2), 0, 0, WELCOME[2]], 0, 2.1), 1, 1, WELCOME[2]]), box(STAND)];
// trees by place: [x, z, model of js/plants.js, size]
export const TREES = [[-611, 63.6, 6, 1.45], [-576.6, 88.6, 6, 1.3], [-549, 74.6, 6, 1.45], [-537.5, 92, 10, 1.4], [-572, 130.6, 4, 1.45], [-567.4, 143.2, 7, 1.35], [-574.6, 135.8, 5, 1.2], [-555.4, 152.4, 4, 1.15], [-638, 73, 10, .85], [-663.5, 13.5, 6, 1.35], [-436, 13.6, 4, 1.3], [-426, 23, 7, 1.3], [-447.6, 5, 6, 1.1], [-598.8, 25.8, 6, 1.6], [-598.6, -51, 4, 1.3], [-562, -58, 8, 1.4], [-548, -24, 9, 1.4], [-537, -27, 6, 1.2], [-527, -20, 7, 1.7], [-530, -48, 8, 1.4], [-503, 9, 6, 1.4], [-486, 5, 4, 1.4], [-477.5, 18, 5, 1.4], [-491, -26.5, 6, 1.1], [-446, 40, 4, 1.2], [-438, 46, 9, 1.4], [-431, 52, 5, 1.2], [-442, 34, 2, .8], [-435, 41, 1, .9], [-428, 48.6, 2, .8], [-425, 57, 1, .8],
  [-530, 5, 7, .8], [-537, 12, 8, .7], [-545.4, 21.4, 7, .75], [-550, 26.6, 8, .7], [-555, 32.6, 7, .75], [-540.5, -2.4, 8, .75], [-568.6, 34.4, 8, .95], [-586, 49, 8, .9], [-654, 6, 7, 1.3], [-633, 2, 4, 1.05], [-624.6, -8.6, 8, 1.4], [-608, 17.6, 7, .9], [-619, 43, 5, .8], [-507.6, 124.5, 6, 1.6], [-540, 165, 4, 1.1], [-478.6, 126, 9, 1.4], [-441, 131, 8, 1.4], [-473, 172.4, 8, 1.3], [-517, 163, 7, 1.2], [-495, 180.6, 4, 1.05], [-520, 32, 1, .8], [-515, 27, 2, .8], [-508, 27.5, 1, .7], [-476, 31, 2, .8],
  [-537, 162.4, 16, 1], [-541.6, 160.4, 14, 1.05], [-532, 165, 14, .9],
  ...[[-656, 22], [-648, 15.4], [-628, 69.4], [-632, 62.6], [-580.6, 124], [-576, 131], [-567, 141.4], [-563, 147.5], [-551, 155.4], [-547, 158.6]].map(([x, z], i) => [x, z, [16, 15, 14, 17][i % 4], .85])];
