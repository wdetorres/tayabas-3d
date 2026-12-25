// What traffic feels of each vehicle of js/garage.js, for the checks that run without three.js. feel.mjs fails when a row differs from the garage.
export const SIZES = {
  tricycle: { front: 1.02, back: 1.06, half: .74, mass: 330, twist: 2.87, line: [-.32, .28] },
  motorcycle: { front: 1, back: .92, half: .37, mass: 185, twist: 4.205, line: [-.55, .63] },
  jeepney: { front: 2.8, back: 4, half: .9, mass: 3400, twist: .245, line: [-2.5, 2.5] },
};
export const asked = () => SIZES[process.argv[2] || 'tricycle'] || (console.error('no such vehicle: ' + process.argv[2]), process.exit(2));
