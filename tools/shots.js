// Runs inside the page. Puts the camera at a fixed view, waits until everything near it is built,
// draws one frame and measures it. Used by tools/shot.mjs.
const deg = Math.PI / 180;
export const VIEWS = {
  street: { drive: [57, -127, 3.77], sun: [38.6, 136] },
  basilica: { drive: [13, 7, 0], eye: [13, 7, 1.65], look: [-36, -28, 12], fov: 50, sun: [40.8, 71] },
  rural: { drive: [3986, 1965, 4.71], sun: [16.1, 240] },
  river: { drive: [2714, 1413, 0], eye: [2714, 1413, 1.65], lookAt: [2755, 94, 1384], fov: 45, day: 'overcast' },
  banahaw: { drive: [3077, 1584, 294 * deg], sun: [18, 290.5] },
  town: { map: { x: 0, z: 0, d: 650, el: 32 * deg, from: 160 * deg }, sun: [36.1, 255.8] },
  city: { map: { x: 2300, z: 1300, d: 25500, el: 42 * deg, from: 160 * deg } },
  baguio: { drive: [-387, 611, 0] }, calumpang: { drive: [-3566, 5248, 0] }, forest: { drive: [4496, 4158, 0] }, paddy: { drive: [4883, -3598, 0] },
  plaza: { drive: [57, -127, 3.77] }, night: { drive: [57, -127, 3.77], day: 'night' }, rain: { drive: [57, -127, 3.77], day: 'rain' }, after: { drive: [57, -127, 3.77], day: 'after' },
  sky: { drive: [13, 7, 0], eye: [13, 7, 9], look: [-60, -60, 45], fov: 60, day: 'afternoon' }, sky2: { drive: [3077, 1584, 294 * deg], eye: [3077, 1584, 8], look: [2900, 1660, 60], fov: 62, day: 'golden' },
  // close to the ground: eye height views of road, junction, verge, field, river bank and bridge deck
  near_street: { drive: [40, -100, 3.77], eye: [57.5, -127, 1.6], look: [64, -137, 0], fov: 60, sun: [38.6, 136] }, near_road: { drive: [-3541, 5210, 0], eye: [-3560.7, 5239.8, 1.6], look: [-3555, 5231, 0], fov: 60 }, near_lane: { drive: [4474, 4118, 0], eye: [4490, 4149, 1.6], look: [4484, 4140, 0], fov: 60 },
  near_paddy: { drive: [4883, -3598, 0], eye: [4893, -3606, 1.7], look: [4912, -3625, 0], fov: 60 }, near_river: { drive: [2714, 1413, 0], eye: [2734, 1402, 1.7], look: [2755, 1384, 0], fov: 60 }, deck: { drive: [3960, 1950, 0], eye: [3991, 1969, 1.7], look: [3981, 1962, 0], fov: 60, sun: [16.1, 240] },
  stone: { drive: [-1160, 1778, 2], eye: [-1095, 1777, 2], look: [-1114, 1748, 3], fov: 60 }, alitao: { drive: [-141, 51, .8], eye: [-104, 60, 2], look: [-128, 37, 2], fov: 60 }, concrete: { drive: [2790, 1618, 1.7], eye: [2806, 1660, 2], look: [2818, 1625, 4], fov: 60 },
  cross: { drive: [57, -127, 3.77], eye: [0, -40, 14], look: [0, -80, 0], fov: 60, sun: [38.6, 136] },
  // plants close up: a coconut grove floor, a palm crown from below, a field edge, the garden plants of a street, a grove from the air
  leaves: { drive: [4496, 4158, 0], eye: [4499.5, 4150, 1.5], look: [4506, 4138, 1.2], fov: 50 }, crowns: { drive: [4496, 4158, 0], eye: [4496, 4150, 1.6], look: [4490, 4115, 13], fov: 55 }, rows: { drive: [4883, -3598, 0], eye: [4887, -3600, 1.6], look: [4920, -3622, 1], fov: 55 }, grove: { map: { x: 4496, z: 4158, d: 260, el: 24 * deg, from: 200 * deg } },
  // houses: at eye height, walls close enough to touch
  wall1: { drive: [57, -127, 3.77], eye: [57, -127, 1.65], look: [40, -122, 2.2], fov: 50, sun: [38.6, 136] }, wall2: { drive: [57, -127, 3.77], eye: [57, -127, 1.65], look: [70, -112, 2.6], fov: 50, sun: [38.6, 136] },
  roofs: { drive: [57, -127, 3.77], eye: [57, -127, 26], look: [-60, 40, 6], fov: 45, sun: [38.6, 136] }, village: { drive: [-387, 611, 0], eye: [-387, 611, 1.65], look: [-365, 600, 2.4], fov: 55 },
  porch3: { drive: [-7456.3, 2138.7, 0], eye: [-7456.3, 2138.7, 1.65], look: [-7450.5, 2133.9, 2.2], fov: 60, sun: [40, 299] },
  farm0: { drive: [-6721.7, 181.8, 0], eye: [-6721.7, 181.8, 1.65], look: [-6713.7, 186.7, 1.6], fov: 60, sun: [40, 2] },
  shed0: { drive: [-4891.8, 6492.7, 0], eye: [-4891.8, 6492.7, 1.65], look: [-4893.6, 6510, 1.8], fov: 60, sun: [40, 110] },
  sari0: { drive: [-1496.1, -1808.3, 0], eye: [-1496.1, -1808.3, 1.65], look: [-1498.5, -1801, 2], fov: 60, sun: [40, 83] },
  row22: { drive: [-154, 179.1, 0], eye: [-154, 179.1, 1.65], look: [-149, 170.9, 3.9], fov: 60, sun: [40, 277] },
  main1: { drive: [476.2, -67.5, 0], eye: [476.2, -67.5, 1.65], look: [469, -69.3, 3.8], fov: 60, sun: [40, 170] },
  // surfaces: looking down at the ground two metres ahead, and walls and roofs from an arm's length or two
  down_road: { drive: [-3541, 5210, 0], eye: [-3560.7, 5239.8, 1.6], look: [-3559.5, 5237.9, 0], fov: 50 }, down_street: { drive: [40, -100, 3.77], eye: [57.5, -127, 1.6], look: [58.7, -128.9, 0], fov: 50, sun: [38.6, 136] }, down_lane: { drive: [4474, 4118, 0], eye: [4490, 4149, 1.6], look: [4488.8, 4147.2, 0], fov: 50 },
  down_yard: { drive: [-387, 611, 0], eye: [-387, 611, 1.6], look: [-385, 610, 0], fov: 50 }, down_verge: { drive: [-1496.1, -1808.3, 0], eye: [-1496.1, -1808.3, 1.6], look: [-1496.8, -1806.1, 0], fov: 50, sun: [40, 83] }, down_farm: { drive: [-6721.7, 181.8, 0], eye: [-6721.7, 181.8, 1.6], look: [-6719.8, 182.9, 0], fov: 50, sun: [40, 2] },
  down_forest: { drive: [4474, 4118, 0], eye: [4478, 4158, 1.6], look: [4476, 4159.5, 0], fov: 55 }, close_stone: { drive: [3960, 1950, 0], eye: [3985.5, 1963.5, 1.6], look: [3983.6, 1965.6, .7], fov: 50, sun: [16.1, 240] },
  close_blue: { drive: [57, -127, 3.77], eye: [53.6, -126.5, 1.6], look: [51.3, -128.4, 1.2], fov: 50, sun: [38.6, 136] }, close_block: { drive: [57, -127, 3.77], eye: [57.6, -138.8, 1.6], look: [59.2, -140.2, 1.5], fov: 50, sun: [38.6, 136] }, close_shed: { drive: [-4891.8, 6492.7, 0], eye: [-4895.6, 6498.4, 1.6], look: [-4898.4, 6500.6, 2.2], fov: 50, sun: [40, 110] },
  close_porch: { drive: [-7456.3, 2138.7, 0], eye: [-7452.8, 2135.4, 1.9], look: [-7450.3, 2133.9, 1.8], fov: 50, sun: [40, 299] }, close_village: { drive: [-387, 611, 0], eye: [-383, 608.4, 1.6], look: [-380.9, 606.8, 1.3], fov: 50 }, close_main: { drive: [476.2, -67.5, 0], eye: [471.3, -68.6, 1.6], look: [469.2, -70.2, 1.4], fov: 50, sun: [40, 170] }, close_roof: { drive: [57, -127, 3.77], eye: [56.8, -52.5, 10], look: [57.9, -56.4, 7.4], fov: 50, sun: [38.6, 136] }, close_roof2: { drive: [57, -127, 3.77], eye: [2, -80.5, 10.5], look: [-2, -77, 7.6], fov: 50, sun: [38.6, 136] },
  // the player's vehicle from close by: car = [right, up, back] of the eye, look = the same for the point looked at, for the jeepney; nearer for the small ones
  jrear: { drive: [3986, 1965, 4.71], car: [2.6, 1.9, 7.6], look: [0, 1.1, 2], fov: 42 }, jback: { drive: [57, -127, 3.77], sun: [38.6, 136], car: [0, 1.7, 7.4], look: [0, 1.2, 3], fov: 38 }, jfront: { drive: [3986, 1965, 4.71], car: [-3.6, 1.5, -5.4], look: [0, 1.05, -.6], fov: 44 }, jnose: { drive: [57, -127, 3.77], sun: [38.6, 136], car: [.9, 1.4, -5.6], look: [0, 1.1, -2], fov: 40 },
  jside: { drive: [57, -127, 3.77], sun: [38.6, 136], car: [-4.6, 1.5, .8], look: [0, 1.15, .7], fov: 62 }, jwheel: { drive: [57, -127, 3.77], sun: [38.6, 136], car: [2.5, .9, 3.2], look: [.8, .6, 1.8], fov: 50 }, jin: { drive: [57, -127, 3.77], sun: [38.6, 136], car: [0, 1.62, 4.7], look: [-.1, 1.3, 0], fov: 55 }, jroof: { drive: [57, -127, 3.77], sun: [38.6, 136], car: [2.4, 4.2, 6.4], look: [0, 1.9, 1.4], fov: 40 }, jlow: { drive: [3986, 1965, 4.71], car: [1.4, .5, 7], look: [0, .8, 3], fov: 40 },
  jdriver: { drive: [57, -127, 3.77], sun: [38.6, 136], car: [-1.9, 1.75, -1.2], look: [-.38, 1.5, -.05], fov: 30 }, jseat: { drive: [57, -127, 3.77], sun: [38.6, 136], car: [.1, 1.72, 1.8], look: [-.3, 1.5, -.1], fov: 40 }, jlamp: { drive: [3986, 1965, 4.71], car: [-1.7, 1.3, -4.6], look: [-.45, .95, -2.5], fov: 30 },
  // people: rows of outfits in the open, seen from eye height; row: [first, last + 1, pose, turned by]
  face: { drive: [13, 7, 0], row: [0, 4, 'stand', 0], gap: .5, eye: [4, 2.9, 1.5], look: [4, 1, 1.42], fov: 40 }, face2: { drive: [13, 7, 0], row: [4, 8, 'stand', 0], gap: .5, eye: [4, 2.9, 1.5], look: [4, 1, 1.42], fov: 40 }, face3: { drive: [13, 7, 0], row: [8, 12, 'stand', 0], gap: .5, eye: [4, 2.9, 1.5], look: [4, 1, 1.42], fov: 40 },
  poses: { drive: [13, 7, 0], line: ['stand', 'folded', 'hips', 'phone', 'talk', 'listen', 'lean', 'sit', 'behind'], turn: .5, eye: [4, 6.4, 1.5], look: [4, 1, .85], fov: 52 }, back: { drive: [13, 7, 0], row: [0, 12, 'stand', 3.14], gap: .7, eye: [4, 7.4, 1.5], look: [4, 1, .85], fov: 52 }, side: { drive: [13, 7, 0], row: [0, 12, 'stand', 1.57], gap: .7, eye: [4, 7.4, 1.5], look: [4, 1, .85], fov: 52 },
  gait: { drive: [13, 7, 0], row: [0, 8, 'stand', 1.57], gap: 1.05, eye: [4, 6.6, 1.1], look: [4, 1, .85], fov: 48 }, gait2: { drive: [13, 7, 0], row: [0, 8, 'stand', 0], eye: [4, 6.6, 1.1], look: [4, 1, .85], fov: 48 }, gait3: { drive: [13, 7, 0], row: [0, 8, 'stand', 3.14], eye: [4, 6.6, 1.1], look: [4, 1, .85], fov: 48 },
  hands: { drive: [13, 7, 0], row: [0, 4, 'stand', .5], gap: .5, eye: [4, 2.7, 1.1], look: [4, 1, .82], fov: 36 }, feet: { drive: [13, 7, 0], row: [4, 8, 'stand', .5], gap: .5, eye: [4, 2.7, .8], look: [4, 1, .22], fov: 36 },
  folk: { drive: [13, 7, 0], row: [0, 12, 'stand', 0], eye: [4, 9.4, 1.5], look: [4, 1, .75], fov: 42 }, man: { drive: [13, 7, 0], row: [0, 3, 'stand', 0], eye: [4, 5.2, 1.4], look: [4, 1, .95], fov: 38 }, man2: { drive: [13, 7, 0], row: [3, 6, 'stand', 0], eye: [4, 5.2, 1.4], look: [4, 1, .95], fov: 38 },
  woman: { drive: [13, 7, 0], row: [6, 9, 'stand', 0], eye: [4, 5.2, 1.4], look: [4, 1, .95], fov: 38 }, woman2: { drive: [13, 7, 0], row: [9, 12, 'stand', 0], eye: [4, 5.2, 1.4], look: [4, 1, .95], fov: 38 },
  // close looks at the other vehicles: park = [kind, metres ahead, metres right, turn, look], eye and look = [ahead, right, up] from the player
  row: { drive: [13, 7, 0], sun: [40.8, 71], park: [['tricycle', 14, -8, 2.6, 0], ['motorbike', 12, -5, 2.6, .1], ['car', 14, -2, 2.6, .3], ['auv', 14, 1.6, 2.6, .6], ['jeepney', 14, 5.4, 2.6, .1], ['truck', 14, 9.6, 2.6, .1]], rel: [[2, 0, 2.4], [14, .5, .9], 60] },
};
const church = ([r, y, o]) => [-36.4 + r * .5878 + o * .809, 200 + y, -28.3 - r * .809 + o * .5878], near = (p, look, fov = 50, x = {}) => ({ drive: [13, 7, 0], p: church(p), at: church(look), fov, sun: [40.8, 71], ...x });
Object.assign(VIEWS, {
  b_front: near([1, .2, 46], [2.5, 10.5, 0], 40), b_250: near([60, 45, 225], [-4, 8, -20], 26), b_left: near([-16.2, 1.6, 36.4], [2, 11.2, 0], 44), b_near: near([-7.1, 1.6, 23], [2.2, 9.5, 0], 52), b_door: near([1.1, 1.6, 19], [2.6, 11.4, 0], 60), b_low: near([16.5, 1.6, 8.5], [4, 13, -4], 62),
  b_far: near([10, -0.1, 62], [1, 9, 0], 45), b_tower: near([21.6, 1.6, 9], [13, 13, -4], 72), b_side: near([19, 2.6, -18], [9, 9, -50], 66, { sun: [60, 200] }), b_tback: near([22.6, 1.6, -25], [13.6, 13, -8], 72), b_apse: near([16, 15, -128], [-3, 8, -96], 50), b_trans: near([44, 15, -58], [18, 8, -78], 50), b_conv: near([-24, .4, 22], [-27, 4.5, 0], 55),
  b_air: near([60, 60, 80], [-8, 5, -40], 45), b_aback: near([40, 55, -170], [-4, 5, -60], 45), b_hill: near([120, 40, 300], [0, 8, -20], 14), b_patio: near([10.3, 0.1, 60], [2, 7, 0], 70), b_gate: near([-9, -0.4, 78], [-6, 3, 40], 50),
  c_door: near([.4, 1.65, 7], [-.2, 3.2, 0], 60), c_niche: near([-4.4, 1.65, 4.4], [-5, 3, 0], 60), c_wall: near([10.4, 1.65, 4], [10.6, 2.4, 0], 60), c_window: near([14.6, 1.65, 4.6], [12.7, 3.2, 0], 58), c_cap: near([-3, 5.6, 3.2], [-3, 5.8, 0], 60), c_corn: near([7, 8.4, 5], [5.4, 9, 0], 60), c_belfry: near([15, 17.5, 9], [12.4, 17.6, -2], 50), c_conv: near([-13, 1.8, 6], [-17, 2.8, -3], 60), c_stand: near([-6.5, 0.4, 38], [-11.7, -2.6, 33], 50), c_gate: near([-8, -0.3, 70], [-10, 2.2, 64], 65), c_apse: near([6, 5.2, -108], [2, 7, -98], 60), c_statue: near([3, 0.4, 55.5], [6.6, 3.6, 50], 60), c_path: near([14.6, 1.9, -30], [9.6, 4.6, -40], 62)
});
// the cameras of four photos of the front, solved together from 35 points seen in two or more of them (mean error 1.8 pixels of 1280; use size=1280x960)
const photo = ([r, y, o], yaw, pitch, f) => near([r, y, o], [r + 60 * Math.sin(yaw) * Math.cos(pitch), y + 60 * Math.sin(pitch), o - 60 * Math.cos(yaw) * Math.cos(pitch)], 2 * Math.atan(480 / f) / deg);
Object.assign(VIEWS, { p_437: photo([-13.94, 6.15, 60.82], 0.1080, 0.0742, 1389), p_438: photo([-14.25, 4.26, 34.96], 0.3962, 0.1752, 1123), p_405: photo([0.60, 3.79, 19.13], 0.1108, 0.3387, 861), p_404: photo([27.03, -0.44, 23.60], -0.8426, 0.4090, 1168) });
// the town square group (js/sights-lmtown.js): t = world x, z, height above the ground there; first the eye, then the point looked at
const spot = (eye, look, fov = 60, x = {}) => ({ drive: [57, -127, 3.77], eye, look: [look[0], look[1], look[2]], fov, sun: [42, 110], ...x });
Object.assign(VIEWS, {
  t_casa: spot([85.6, 1.6, 1.65], [57, 3, 4], 64), t_casa_road: spot([88, 9, 1.9], [56, 6, 4], 60), t_casa_se: spot([67.5, 21.5, 1.7], [57, 6, 4], 74), t_casa_door: spot([61.5, -15.6, 1.6], [54, -6, 3], 60), t_casa_air: spot([110, 20, 40], [48, 0, 4], 40), t_casa_court: spot([47.4, 5, 1.6], [42, 11, 3], 75), t_casa_nw: spot([28, -20, 1.6], [38, 0, 4], 60),
  t_rizal: spot([152.3, 40.8, 1.55], [155.6, 36.5, 2.7], 60), t_rizal_face: spot([153.4, 39.4, 4.4], [155.6, 36.5, 5], 30), t_rizal_wide: spot([140.2, 52.6, 1.7], [160, 27, 7], 62), t_rizal_road: spot([118, 31, 1.9], [150, 34, 4], 60), t_rizal_air: spot([110, 75, 42], [155, 38, 2], 45), t_park_edge: spot([138, 8, 1.6], [152, 14, 2], 65), t_gazebo: spot([137, 44.5, 1.6], [126.5, 36.8, 2], 58),
  t_hall: spot([150, 37.4, 1.6], [135.3, 55.4, 5.5], 62), t_hall_low: spot([150.6, 60.1, 1.6], [134, 58, 9], 62), t_hall_air: spot([170, 30, 35], [128, 65, 4], 40), t_hall_road: spot([152, 65, 1.9], [130, 52, 4], 60),
  t_glor: spot([30.9, -19.9, 1.55], [19.7, -26.7, 2.7], 46), t_glor_air: spot([45, -45, 22], [19, -26, 1], 45), t_glor_road: spot([33.5, -37, 1.9], [19, -26, 2], 55),
  t_court: spot([98, 91, 1.6], [101, 72, 4], 70), t_court_nw: spot([96, 60, 1.6], [104, 68, 4], 75), t_court_air: spot([70, 110, 40], [102, 68, 4], 45),
  t_agus: spot([59.9, -11, 1.6], [65.8, -18.2, 2.3], 60), t_agus_road: spot([52, -20, 1.9], [66, -18, 2.4], 55), t_agus_air: spot([45, -5, 20], [69, -22, 1], 45),
  t_yat: spot([143.6, -72, 1.6], [147.5, -52, 4], 74), t_yat_road: spot([123, -45, 1.9], [146, -58, 4], 55), t_court_in: spot([98, 77, 1.7], [112, 78, 3], 80), t_yat_side: spot([163, -58, 1.7], [150, -52, 3.5], 66), t_quezon: spot([147.2, 78.6, 1.7], [144.4, 81.4, 3.2], 50), t_hall_yard: spot([110, 54, 2], [116, 62, 1.5], 60), t_man: spot([153.9, 38.9, 5.4], [155.66, 36.5, 5.6], 22), t_yat_air: spot([115, -90, 34], [147, -48, 2], 42),
  t_square: spot([100, 90, 70], [100, 10, 0], 60), t_start: spot([13, 7, 1.7], [30, -18, 3], 65)
});
// chapels and river side of the town: places in the landmark's own axes [right, up, out], as in js/sights-chapels.js
const local = (A, drive) => (p, look, fov = 50, x = {}) => { const s = Math.sin(A[3]), c = Math.cos(A[3]), P = ([r, y, o]) => [A[0] + r * s + o * c, A[1] + y, A[2] - r * c + o * s]; return { drive, p: P(p), at: P(look), fov, sun: [42, 118], ...x }; };
const al = local([-128.6, 194.73, 37.7, Math.PI / 4], [-141, 51, .8]);
const es = local([0, 190.6, 165, Math.PI / 2], [46, 214, 3.9]), ma = local([118.6, 193.65, 28.7, .6807], [124, 25, 5]), bu = local([304.42, 190.1, -25.5, -2.4674], [298, -18, .7]);
const mo = (p, look, fov, x) => { const s = Math.sin(.244), c = Math.cos(.244), P = ([r, y, o]) => [-592.03 + r * s + o * c, 345.43 - r * c + o * s, y]; return { drive: [-381, 398, 4.5], eye: P(p), look: P(look), fov, sun: [42, 118], ...x }; };
const sa = local([508, 171.75, 467.8, -3 * Math.PI / 4], [486.3, 448.1, 5.5]);
const er = local([-99.7, 205.75, -184.7, Math.PI / 4], [-80.9, -184.9, 3.9]);
Object.assign(VIEWS, {
  al_photo: al([1.4, 2.4, -27], [.9, 2.6, 0], 40), al_road: al([-34, 5.4, 1.4], [6, 4.6, 0], 60), al_gauge: al([4, 1.3, 14], [1.6, 2.2, 0], 50), al_island: al([33, 6.7, 5], [41.6, 7.8, -.4], 62), al_air: al([28, 24, 44], [4, 1, 4], 55),
  es_gate: es([50, .9, 53], [38, .5, 43], 62), es_walk: es([20, 1.9, 24], [0, 1, 2], 62), es_river: es([-15, 2.6, -21.5], [-44, .4, -46], 62), es_air: es([62, 34, 40], [2, 0, -2], 55),
  ma_photo: ma([-3.6, 1.5, 7.4], [3.4, 3.7, 0], 58), ma_road: ma([-13, 1.9, 5.2], [8, 3, -1], 55), ma_casa: ma([24.5, 1.4, 8.4], [18.2, 2.7, 0], 60), ma_air: ma([14, 17, 24], [11, 2, -3], 55),
  bu_photo: bu([25, 1.6, -.4], [6, 1.5, .3], 58), bu_stall: bu([3.4, 1.5, -.5], [6.6, 1.35, -4], 60), bu_road: bu([-15, 2, -1.1], [10, 1.4, 0], 58), bu_air: bu([22, 17, -14], [6, 0, 1], 55), bu_corner: bu([20, 2, -1], [36, 4, 8], 60),
  mo_road: mo([-22, 1, 217], [-13, 2.6, 200], 60), mo_photo: mo([-1.9, .9, 24.5], [-.2, 4.6, 0], 46), mo_path: mo([-2.9, 1.2, 42], [-.6, 3.4, 0], 50, { day: 'overcast' }), mo_gate: mo([-14.4, .9, 215], [-13.2, 3, 203], 62), mo_air: mo([-18, 27, 58], [0, 0, 8], 55),
  sa_road: sa([-24, .6, 26], [-10, 3.6, 8], 60), sa_photo: sa([-6.5, .7, 21.5], [-1.2, 5.6, 0], 52, { day: 'overcast' }), sa_gate: sa([-23.6, .7, 18.5], [-14, 3.6, 10.5], 66, { day: 'overcast' }), sa_front: sa([-.6, .8, 24], [0, 5.6, 0], 50), sa_air: sa([-14, 26, 48], [0, 3, 2], 52),
  er_road: er([12.5, .55, 15.5], [0, 5, 0], 60), er_photo: er([10.6, .5, 7.7], [2.2, 4.9, -1.5], 68, { day: 'overcast' }), er_front: er([1, .1, 20], [0, 6, 0], 46), er_air: er([24, 24, 26], [0, 4, -12], 50),
});
// along the streets, for js/street.js: s_ from behind the jeepney, w_ at eye height
for (const [n, ...d] of [['ponce', 111.9, -31.1, -2.41], ['alandy', -156.2, -167.2, -2.55], ['recto', 135, 116, 2.24], ['luispalad', 334.7, 141.8, .59], ['quezon', 14, -193, -1.1], ['luna', 269.2, 114.1, -2.56], ['mabini', 179, 58, -2.5], ['paterno', 159, -14, -2.45], ['rizalst', 92.4, 13.6, -.81], ['delpilar', -124, -144, .6], ['orias', -729.9, -39.1, -1.01], ['bonifacio', -40.1, -126.9, -.79], ['rosal', 634.3, 722.7, 2.39], ['bypass', -524.8, -458.9, .32], ['maharlika', -4590.2, 6324.7, 1], ['isabang', -3540.9, 5210.1, .59], ['baguio', -331.7, 643.8, -1.18], ['sari', -1495.1, -1809, 2.32], ['calroad', -260.2, 209.9, .65], ['village', -387, 611, 1.6]]) { VIEWS['s_' + n] = { drive: d }; VIEWS['w_' + n] = { drive: d, rel: [[0, 0, 1.65], [14, -3.5, 1.9], 62] }; }
const frame = () => new Promise(r => requestAnimationFrame(r)), wait = ms => new Promise(r => setTimeout(r, ms));
const main = await import('../js/main.js'), drive = await import('../js/drive.js'), W = await import('../js/world.js'), folk = await import('../js/people.js').catch(() => null), veh = await import('../js/vehicles.js');
// the same camera spots as the Street View panoramas used to compare the town square: latitude, longitude, heading, pitch
const from = (lat, lon, heading, pitch = 12, fov = 75) => { const x = (lon - 121.5913) * 108021.95, z = (14.0256 - lat) * 110638.86, a = heading * deg; return { drive: [57, -127, 3.77], eye: [x, z, 2.5], look: [x + 30 * Math.sin(a), z - 30 * Math.cos(a), 2.5 + 30 * Math.tan(pitch * deg)], fov, sun: [42, 110] }; };
Object.assign(VIEWS, {
  g_hall1: spot([95.6, 88.1, 2.5], [103, 78, 4.6], 75), g_hall2: spot([93, 61.5, 2.2], [98, 66.2, 5], 75), g_hall3: spot([109, 101, 2.5], [116, 92, 4.4], 75),
  g_corner: from(14.0253142, 121.5923901, 145, 12, 40), g_paterno: from(14.0253142, 121.5923901, 165, 18, 80), g_gate: from(14.0249102, 121.5928796, 275, 16, 80), g_front: from(14.0249102, 121.5928796, 315, 10, 40), g_yard: from(14.0248674, 121.5928072, 312),
  g_park1: from(14.0255286, 121.5925697, 165), g_park2: from(14.0254605, 121.5925111, 100), g_park3: from(14.0250606, 121.5929431, 275), g_park4: from(14.0255916, 121.5927221, 195), g_park5: from(14.0253142, 121.5923901, 95),
  g_casa1: from(14.0254472, 121.5918779, 313), g_casa2: from(14.0253801, 121.5918157, 350), g_casa3: from(14.0256465, 121.591985, 250), g_casa4: from(14.0258318, 121.5917745, 200), g_casa5: from(14.025769, 121.5918497, 215, 3, 80),
  g_glo1: from(14.0259812, 121.5915927, 220, 6), g_glo2: from(14.0258911, 121.5916918, 250, 6), g_glo3: from(14.0259812, 121.5915927, 270, 6), g_glo4: from(14.0261498, 121.5914039, 190, 6),
  g_ruin4: spot([66.5, -8.5, 1.8], [72.5, -15.5, 2.6], 70), g_ruin5: spot([104, -20, 1.8], [92, -16, 2.2], 75), g_ruin1: from(14.0256465, 121.591985, 15, 8), g_ruin2: from(14.025769, 121.5918497, 41, 8), g_ruin3: from(14.0255868, 121.5920133, 330, 8),
  g_school1: from(14.026169, 121.5926007, 130), g_school2: from(14.0262151, 121.5926605, 190), g_school3: from(14.0260321, 121.5924786, 95), g_school4: from(14.0260483, 121.5928851, 290),
});
export async function ready() { for (let i = 0; i < 400; i++) { const m = main.inside(); if (m.renderer && m.controls && !document.getElementById('loader')) return true; await wait(150); } throw new Error('the map did not finish loading'); }
export async function go(name, opt = {}) {
  await ready(); const v = typeof name === 'string' ? VIEWS[name] : name, m = main.inside();
  if (m.hold) m.hold(null); drive.choose(opt.ride || 'tricycle'); const near = drive.car.ride === 'jeepney' ? 1 : .6; if (m.day) { m.day(opt.day || v.day || 'afternoon'); if (v.sun && !opt.day) m.day({ el: v.sun[0], az: v.sun[1] }); }
  if (v.drive) { const [x, z, h] = v.drive; if (document.getElementById('map-ui').hidden) drive.place(x, z, h); else m.startDrive(x, z, null, h); drive.view.mode = opt.cam || 0; drive.view.fresh = true; }
  else { if (!document.getElementById('drive-ui').hidden) m.leaveDrive(); m.setPose(v.map); m.controls.update(); }
  let calm = 0; const t0 = performance.now(); while (calm < 40 && performance.now() - t0 < 25000) { await frame(); m.controls.dispatchEvent({ type: 'change' }); calm = performance.now() - t0 < 1500 || (m.busy && m.busy()) ? 0 : calm + 1; }
  document.getElementById('labels').style.visibility = opt.ui ? '' : 'hidden'; for (const id of ['drive-ui', 'map-ui']) document.getElementById(id).style.visibility = opt.ui ? '' : 'hidden';
  go.clear?.(); if (v.row || v.line) { const [a, b, pose, turn] = v.row || [0, v.line.length, 0, v.turn], n = b - a; go.clear = folk.placePeople(Array.from({ length: n }, (_, i) => ({ x: 4 + (i - (n - 1) / 2) * (v.gap || .92), z: 1, h: Math.PI + turn, look: a + i, pose: pose || v.line[i], stool: v.line?.[i] === 'sit' }))); await wait(900); }
  veh.removeParked('test'); for (const [k, f, r, t, look, crew = v.crew] of v.park || []) { const S = Math.sin(v.drive[2]), C = Math.cos(v.drive[2]), x = drive.car.x + S * f + C * r, z = drive.car.z - C * f + S * r, g = veh.addParked('test', k, x, W.surface(x, z), z, v.drive[2] + t, look); if (crew) { g.still = false; g.v = 0; } }
  m.still = null; if (v.at) m.hold({ p: v.p, look: v.at, fov: v.fov }); else if (v.car) { const { car } = drive, s = Math.sin(car.h), c = Math.cos(car.h), at = ([r, u, b]) => [car.x + (c * r - s * b) * near, car.y + u, car.z + (s * r + c * b) * near]; m.hold({ p: at(v.car), look: at(v.look), fov: v.fov }); car.body.visible = true; }
  else if (v.eye) { const [x, z, up] = v.eye, y = W.surface(x, z) + up, L = v.lookAt || [v.look[0], y - up + v.look[2], v.look[1]]; m.hold({ p: [x, y, z], look: L, fov: v.fov }); } else if (m.hold) m.hold(null);
  if (v.rel) { const S = Math.sin(v.drive[2]), C = Math.cos(v.drive[2]), y = drive.car.y, P = ([f, r, u]) => [drive.car.x + S * f + C * r, y + u, drive.car.z - C * f + S * r]; m.hold({ p: P(v.rel[0]), look: P(v.rel[1]), fov: v.rel[2] }); }
  for (let i = 0; i < 4; i++) { m.controls.dispatchEvent({ type: 'change' }); await frame(); }
  return true;
}
// brightness spread of the last frame and the cost of drawing it again and again
export async function measure(n = 60) {
  const m = main.inside(), r = m.renderer, gl = r.getContext(), px = new Uint8Array(4), w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, draw = m.draw || (() => r.render(m.scene, m.camera));
  r.info.autoReset = false; r.info.reset(); draw(); const calls = r.info.render.calls, tris = r.info.render.triangles; r.info.autoReset = true;
  const a = new Uint8Array(w * h * 4); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, a); const L = []; for (let i = 0; i < a.length; i += 4 * 37) L.push(.2126 * a[i] + .7152 * a[i + 1] + .0722 * a[i + 2]); L.sort((p, q) => p - q); const pc = q => Math.round(L[Math.floor(q * (L.length - 1))]);
  const sync = () => { gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); }; draw(); sync(); let js = 0; const t = performance.now(); for (let i = 0; i < n; i++) { const s = performance.now(); draw(); js += performance.now() - s; }
  sync(); const all = (performance.now() - t) / n;   // the queue is drained once, so this is throughput
  return { size: `${w}x${h}`, ms: +all.toFixed(2), js: +(js / n).toFixed(2), calls, mtris: +(tris / 1e6).toFixed(2), p5: pc(.05), p50: pc(.5), p95: pc(.95), textures: r.info.memory.textures, geometries: r.info.memory.geometries, programs: r.info.programs.length };
}
