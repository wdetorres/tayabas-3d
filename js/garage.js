// The player's vehicles as numbers, one row each; js/drive.js does the same sums for all of them. Metres, kilograms, seconds, radians, newton metres.
import { BODY, makeJeepney } from './jeepney.js';
import { RIDES } from './ride.js';
export const G = 9.81;
const jeepney = {                                          // 3.4 tonnes with a diesel, four wheels on leaf springs
  make: makeJeepney, body: { ...BODY, eye: [-.38, 1.78, .06], tail: [.31, .37, 3.98], lamp: [0, 1.1, -2.4], wheels: [[BODY.af, -BODY.tw, BODY.rw, 1], [BODY.af, BODY.tw, BODY.rw, 1], [-BODY.ar, -BODY.tw, BODY.rw, 0], [-BODY.ar, BODY.tw, BODY.rw, 0]] },
  M: 3400, IZ: 13900, IP: 14000, IR: 2300, HCG: 1, lever: .48, arm: .6 / BODY.tw, springs: [1.55, 1.75], travel: .11, soak: 1, most: 1.6, show: [.7, .15], tilt: [.16, .13],                                                                           // lever: height of the mass over the springs. rubs: what steering into a wall costs along it. whirl: fastest turn a knock can give. arm: leaf springs sit inside the wheels. hands: how fast the handlebar goes to full and back, shares per second. town: how much more of the grip it uses when slow. keep: how firmly the nose follows the handlebar. hold: sideways pull in a full turn at speed, as a share of the tyres' real grip. bite: how much better than real tyres they hold sideways, so that the way follows the nose. scrub: what a full turn at speed costs, m/s2, so that the bend gets tighter by itself. press: how fast the brake is put on. soak: how much harder the dampers hold against a landing. show: how much more it is drawn to dip and lean than the numbers say, so that it reads on screen
  torque: [[600, 130], [1200, 175], [2000, 200], [2800, 190], [3500, 165], [3900, 0]], boost: [1.6, 1.8, 1.75, 1.7, 1.35], gears: [5, 2.9, 1.75, 1.12, .82], reverse: 4.9, final: 4.3, astern: 5.5, idle: 700, clutch: 900, revs: [650, 3950], up: 3100, down: 1450, shift: [.28, .18], air: 5.9e-4, drag: .45, wade: 1.6,
  brake: [7.4, .58, .42], grab: .6, locked: .03, spin: [.9, .1], lock: .66, hold: 1, bite: 1.3, scrub: 1.6, slide: 2, hands: [3.9, 4.6], town: 0, keep: 5, press: 3.2, tug: [0, 0], rubs: 0, whirl: 1e9,
  hubs: [1.2, -2.2], probes: () => [...[1.85, 1.05, .25, -.6, -1.45, -2.3, -3.05].map(e => [e, 0, .9]), ...[2.5, -3.7].flatMap(e => [-.62, -.21, .21, .62].map(u => [e, u, .36, e > 0 && Math.abs(u) > .5]))], tip: 2.4, rail: [.85, 1.5], line: [-2.5, 2.5], ring: [-1.75, 1.95], behind: 3.55, twist: .245,
  cam: { fast: 27.8, arm: 10.3, up: 2.45, lift: 2.6, high: [21, 33], dip: .105, near: .15, wide: 82, bank: .6 }, turns: 5, pair: 1, track: [.09, .12], fume: 1, shade: [.92, 3.35, .6, .36, 1],
};
const tricycle = {                                         // a tired 125 pulling a steel sidecar: strong first gear, no hurry after that, brakes and drive only on the left
  ...RIDES.tricycle,
  M: 330, IZ: 115, IP: 85, IR: 62, HCG: .42, lever: .36, arm: 1, springs: [2.4, 2.5, 2.7], travel: .12, soak: 2.2, most: 2.8, show: [.1, .32], tilt: [.12, .085],
  torque: [[1000, 7], [2500, 9], [5000, 10.4], [7000, 10.2], [8000, 9], [8800, 0]], boost: [.95, 1, 1, 1], gears: [2.75, 1.75, 1.27, 1], reverse: 2.75, final: 14.6, astern: 3, idle: 1400, clutch: 3200, revs: [1300, 8600], up: 7200, down: 3500, shift: [.3, .2], air: .0047, drag: .3, wade: 1,
  knock: 1.6, brake: [7.4, .55, .45], grab: .9, locked: .5, spin: [.9, 5], lock: .57, hold: .8, bite: 1.5, scrub: 2.6, slide: 1.2, hands: [4, 5], town: -.1, keep: 6.5, press: 4.5, tug: [.12, .045], rubs: .15, whirl: 3,
  hubs: [0], probes: b => [...[b.front - .2, .2 - b.back].flatMap((e, i) => [-.54, -.18, .18, .54].map(u => [e, u, .2, !i && Math.abs(u) > .5])), ...[.45, 0, -.45].flatMap(e => [-1, 1].map(u => [e, u * (b.half - .4), .4]))], tip: .6, rail: [.75, .4],
  cam: { fast: 17, arm: 6.2, up: 1.85, lift: 2, high: [9, 20], dip: .4, near: .06, wide: 92, bank: .6 }, turns: 1, pair: 0, track: [.045, .045], fume: .4, shade: [.6, .85, 0, .3, .85],
};
const motorcycle = {                                       // a 150 with its rider: it leans by what speed and turn ask for (bank: how far at most)
  ...RIDES.motorcycle,
  M: 185, IZ: 44, IP: 48, IR: 20, HCG: .55, lever: 0, arm: 1, springs: [2.3, 2.5], travel: .11, soak: 2.2, most: 3.3, show: [.4, 0], tilt: [.14, 0], bank: .66,
  torque: [[1000, 7], [2500, 9], [5000, 11.2], [7000, 11.4], [8500, 10.4], [9600, 0]], boost: [1, 1, 1, 1, 1], gears: [2.9, 1.85, 1.35, 1.1, .92], reverse: 2.9, final: 9.8, astern: 1.5, idle: 1400, clutch: 2100, revs: [1300, 9400], up: 8200, down: 4000, shift: [.2, .15], air: .002, drag: .5, wade: 1,
  knock: 4.2, brake: [8.2, .7, .3], grab: .66, locked: .9, spin: [.9, 5], lock: .66, hold: 1.08, bite: 1.5, scrub: 2.2, slide: 1, hands: [4.4, 5.6], town: -.1, keep: 9, press: 5, tug: [0, 0], rubs: .15, whirl: 3,
  hubs: [0], probes: b => [...[b.front - .16, .16 - b.back].flatMap(e => [-.21, .21].map(u => [e, u, .16])), ...[.42, 0, -.42].map(e => [e, 0, b.half])], tip: .6, rail: [.4, .5],
  cam: { fast: 27.8, arm: 5.8, up: 1.76, lift: 1.4, high: [9, 20], dip: .4, near: .06, wide: 92, bank: .35 }, turns: 1, pair: 0, track: [.045, .055], fume: .3, shade: [.2, .75, 0, .3, .8],
};
// what follows from a row: the spring of every wheel from the weight it carries at rest, the outline that others see
function ready(v) {
  const b = v.body, W = b.wheels, n = W.length, M = v.M, A = b.af, B = b.ar, L = A + B, third = n === 3 ? W[2] : [0, 0], x0 = W[0][1], car = n === 4 ? 2 : 1, S = n === 3 ? M * -x0 / (third[1] - x0) : 0, loads = [((M - S) * B - S * third[0]) / L / car, ((M - S) * A + S * third[0]) / L / car, S], { half } = b;
  const spring = (m, f) => { const k = m * (2 * Math.PI * f) ** 2; return [k, .45 * Math.sqrt(k * m), m * G / k]; }, rail = [-(b.back + .5 - half - .46), b.front + .51 - half - .46];
  const pitch = n === 4 ? g => (g[0] + g[1] - g[2] - g[3]) / 2 / L : g => (g[0] - g[1]) / L, roll = n === 4 ? g => (g[1] + g[3] - g[0] - g[2]) / 4 / b.tw : n === 3 ? g => (g[2] - g[1] - pitch(g) * (third[0] + B)) / (third[1] - x0) : () => 0;      // the plane through the points where the wheels stand
  return Object.assign(v, { A, B, RW: b.rw, front: b.front, back: b.back, half, wheels: W.map(([f, x, r, steers], i) => { const q = n === 4 ? i >> 1 : i; return { f, x, r, steers, axle: q, arm: n === 4 ? Math.sign(x) * .6 : x * v.arm, spring: spring(loads[q], v.springs[q]), drives: q === 1 }; }), axles: (n === 4 ? [[0, 1], [2, 3]] : W.map((_, i) => [i])).map((on, a) => ({ f: W[on[0]][0], x: n === 4 ? 0 : W[on[0]][1], on, share: loads[a] * car })), pitch, roll, mid: n === 4 ? g => ((g[0] + g[1]) * B + (g[2] + g[3]) * A) / 2 / L : g => g[1] + pitch(g) * B - roll(g) * x0,
    probes: v.probes(b).map(([e, u, R, corner]) => { const hub = v.hubs[1] !== undefined && e < -1 ? 1 : 0; return [e, u, R, hub, Math.hypot(e - v.hubs[hub], u) + R + .15, corner]; }),
    knock: v.knock ?? M / v.IZ, size: { front: b.front, back: b.back, half, mass: M, twist: v.twist ?? M / v.IZ, behind: v.behind ?? b.back + .3, line: v.line ?? [half - b.back, b.front - half], ring: v.ring ?? rail } });
}
export const GARAGE = Object.fromEntries(Object.entries({ tricycle, motorcycle, jeepney }).map(([k, v]) => [k, ready(v)]));
