// Small things west of the church that people know by sight and the survey format cannot say (street views of May 2024): the day care centre of Barangay Baguio,
// the name on the multi-purpose building of San Diego Zone II with the yellow kiosk before it, the road signs at Ponce Street, a planter on Regidor Street, gardens and yards whose plants the map only guessed at.
import * as THREE from 'three';
import { W, height } from './world.js';
import { hex } from './kit.js';
import { surveyPlans } from './houses.js';
import { SHEET, PAINT, TRIM, WOOD } from './masonry.js';
import { sight, soil, bar, text, IRON, WHITE } from './sights-lmtown.js';

const plant = (...l) => (W.planted ??= []).push(...l), park = (...l) => (W.parked ??= []).push(...l), clear = (...l) => (W.clear ??= []).push(...l);
const TEAL = hex('#4fb8ac'), GREEN = hex('#2f7a4a'), YEL = hex('#e8c03c');

const WEST = [
  ['18249', (m, l) => {                                       // porch of the day care centre: turquoise wall and wire under a green hip roof, the name on the round gable
    const y = soil(m, l / 2, 1), D = 2.1, T = y + 2.75, R = hex('#3f8f6f');
    for (const [a, b] of [[0, l * .4], [l * .6, l]]) m.box(a, b, y - .4, y + 1, D - .12, D, TEAL, PAINT, .35, 'fblrt'); for (const x of [.06, l - .06]) m.box(x - .06, x + .06, y - .4, y + 1, 0, D, TEAL, PAINT, .35, 'lrt');
    m.twice(() => { m.quad([-.3, T - .55, D + .5], [l + .3, T - .55, D + .5], [l - 1, T + .15, .05], [1, T + .15, .05], R, SHEET, .3); m.quad([-.3, T - .55, 0], [-.3, T - .55, D + .5], [1, T + .15, .05], [1, T + .15, .05], R, SHEET, .3); m.quad([l + .3, T - .55, D + .5], [l + .3, T - .55, 0], [l - 1, T + .15, .05], [l - 1, T + .15, .05], R, SHEET, .3); });
    for (const x of [.06, l * .4, l * .6, l - .06]) m.box(x - .05, x + .05, y + 1, T - .4, D - .11, D - .01, R, PAINT, .2, 'fblr'); if (m.lo) return;
    for (const [a, b] of [[0, l * .4], [l * .6, l]]) { for (let x = a; x < b; x += .16) bar(m, [x, y + 1, D - .06], [x, T - .45, D - .06], .012, IRON); for (let h = 1.16; h < 2.2; h += .16) bar(m, [a, y + h, D - .06], [b, y + h, D - .06], .012, IRON); }
    text(m, 'BARANGAY BAGUIO', l / 2, 3.72, .06, .3, GREEN); text(m, 'DAY CARE CENTER', l / 2, 3.24, .06, .3, GREEN);
    for (const x of [l * .2, l * .78]) { m.box(x - .7, x + .7, y + .66, y + .72, D + .7, D + 1.3, hex('#3f6fb0'), PAINT, .2, 'fblrtu'); for (const u of [-.6, .6]) m.box(x + u - .03, x + u + .03, y - .1, y + .66, D + .97, D + 1.03, IRON, PAINT, .1, 'fblr'); }
  }],
  ['22240', (m, l) => {
    text(m, 'BARANGAY MULTI-PURPOSE BUILDING', l * .54, 3.79, .14, .15, hex('#8a9296')); text(m, 'SAN DIEGO ZONE II', l * .54, 3.59, .14, .14, hex('#8a9296')); text(m, 'TAYABAS CITY', l * .54, 3.42, .14, .12, hex('#8a9296'));
    const a = l * .42, b = a + 2.4, z0 = 1, z1 = 2.1, y = soil(m, a + 1, 1.5); for (const x of [a, b]) for (const z of [z0, z1]) m.box(x - .03, x + .03, y - .3, y + 2.1, z - .03, z + .03, YEL, PAINT, .2, 'fblr'); m.box(a, b, y + .05, y + .8, z0, z1, YEL, PAINT, .3, 'fblr');
    m.twice(() => m.quad([a - .2, y + 2.05, z1 + .25], [b + .2, y + 2.05, z1 + .25], [b + .2, y + 2.35, z0 - .2], [a - .2, y + 2.35, z0 - .2], YEL, SHEET, .2)); if (m.lo) return;
    for (let x = a; x < b; x += .12) for (const z of [z0, z1]) bar(m, [x, y + .8, z], [x, y + 2.05, z], .014, YEL);
  }],
];
export const poblacionWest = () => {
  // P. Zamora crossing: mangoes and scrub where the map set coconut palms; the garden by Alandy Street; the building lot beside it, where cars stand
  clear([-324, 44, -326, 14, -420, -60, -440, 0, -404, 20, -352, 48, -336, 54]); plant([-330, 39, 6, .95], [-338, 32, 4, .95], [-347, 35, 6, .9], [-341, 43, 5, .8], [-333.5, 45.4, 18, 1.5], [-337, 24, 7, .9], [-352, 22, 4, 1.05], [-364, 14, 6, 1], [-377, 8, 5, 1], [-358, -4, 6, 1.05], [-374, -14, 4, 1], [-392, 2, 6, 1], [-396, -24, 5, 1.05], [-414, -10, 4, 1]);
  plant([-206.4, -183, 0, .5], [-203.2, -179.6, 0, .55], [-209.2, -185.6, 15, 1.4], [-208, -184.3, 18, 1.5], [-206.7, -183, 17, 1.4], [-205.4, -181.6, 15, 1.4], [-204.2, -180.4, 18, 1.5], [-203, -178.4, 15, 1.3]); plant([-184.6, -139.4, 7, .85], [-188.4, -134.4, 9, .8], [-191.6, -140.6, 2, .8], [-186, -144, 5, .8]);
  park(['car', -179.2, -147.4, 5.6, .6], ['car', -182.4, -150.6, 5.7, .2]);
  // Quezon Avenue extension, at the bend: the planted bank under big trees, the fruit trees behind the bamboo fence; the green thicket on J. P. Rizal Street before the crossing
  plant([-82.4, -407.4, 4, .95], [-91.5, -398, 5, 1], [-78.6, -399.6, 6, .95], [-84, -411.2, 15, 1.6], [-87.2, -410.6, 18, 1.9], [-89.4, -409, 15, 1.9], [-91.6, -407.6, 18, 1.8], [-85.6, -411.6, 15, 1.7], [-82, -412.6, 18, 1.6], [-68, -420.4, 8, .8], [-105, -388.6, 9, .8], [-99.6, -392.6, 5, .7], [-101.5, -395.6, 18, 1.5], [-105, -392.6, 15, 1.5]);
  for (const [x, z, k] of [[51.6, -30.6, 0], [49.3, -32.5, 1], [47, -34.3, 0], [44.8, -36.1, 1], [42.6, -37.8, 0], [40.6, -39.4, 1]]) plant([x, z, 15, 2.6 - .2 * k], [x - .9, z - .5, 15, 2.2 + .4 * k], [x + .7, z + .3, 18, 2.4 - .3 * k]);
  // Orias crossing: the curtain of mango, bougainvillea and fern before the old wooden house
  plant([-189.4, 166.6, 4, .72], [-199.3, 171.2, 5, .85], [-194.8, 165.2, 18, 1.7], [-196.8, 163.6, 15, 1.7], [-199, 161.8, 18, 1.8], [-187.4, 170, 18, 1.4]);
  // Calumpang road: five thin palms in the yard behind the picket fence; the thin tree in the planter
  plant([-300.6, 273, 1, .6], [-299.6, 272.6, 2, .7], [-298.8, 271.4, 1, .55], [-298, 271.2, 2, .65], [-297.4, 270.4, 1, .6], [18, -249.2, 8, .5]);
  const g = new THREE.Group(); g.add(sight('ponce signs', [35.9, height(35.9, 44), 44, Math.atan2(-.731, .682)], [function* (m) { // one post at the corner: no entry, the way to Sariaya and Lucena, no parking
    const y = soil(m, 0, 0), b = (w, a, c, col) => m.box(-w, w, y + a, y + c, .03, .05, col, PAINT, .3, 'fblrtu'); m.box(-.22, .22, y - .3, y + .35, -.22, .22, YEL, PAINT, .6, 'fblrt'); m.box(-.035, .035, y, y + 3.5, -.035, .035, WHITE, PAINT, .3, 'fblr'); b(.36, 2.85, 3.5, YEL); b(.75, 1.5, 2.7, GREEN); if (m.lo) return;
    text(m, 'NO', 0, y + 3.22, .055, .18, IRON); text(m, 'ENTRY', 0, y + 2.94, .055, .18, IRON); text(m, 'SARIAYA', -.1, y + 2.36, .055, .17, WHITE); text(m, 'LUCENA', -.1, y + 1.98, .055, .17, WHITE); for (const v of [2.4, 2.02]) m.box(.5, .68, y + v, y + v + .05, .05, .056, WHITE, PAINT, 0, 'f');
  }]), sight('planter', [18, height(18, -249.2), -249.2, Math.atan2(-.84, .54)], [function* (m) { const y = soil(m, 0, 0); m.box(-1, 1, y - .4, y + .7, -.5, .5, YEL, PAINT, .6, 'fblr'); m.box(-.9, .9, y + .5, y + .62, -.4, .4, hex('#5a4a38'), PAINT, .5, 't'); m.box(-1.05, 1.05, y + .7, y + .76, -.55, -.4, YEL, TRIM, .5, 'fblrtu'); m.box(-1.05, 1.05, y + .7, y + .76, .4, .55, YEL, TRIM, .5, 'fblrtu'); }])); for (const [id, draw] of WEST) { const U = !W.bld[id].gone && W.houses?.[id] && surveyPlans(W.bld[id], +id)[0], f = U && U.front; if (f) g.add(sight('west ' + id, [f.x, U.base, f.z, Math.atan2(f.tx, -f.tz)], [function* (m) { draw(m, f.L); }])); } return g;
};
