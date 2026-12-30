// Runs inside the page: the small pictures of the places one can visit, one sheet of 6 columns in the order of targets() in js/pasada.js. Make it again when that list changes:
//   node tools/shot.mjs out views=town time=0 motion=1 q=high size=600x600 limit=170 "eval=return (await import('/tools/placepics.js')).sheet()" > out/sheet.txt      then the base64 in it goes to data/visited.jpg
import { inside } from '../js/main.js'; import { targets } from '../js/pasada.js'; import { at } from '../js/city.js';
const N = 144, COLS = 6, deg = Math.PI / 180;
export async function sheet() {
  const M = inside(), list = targets(), c = Object.assign(document.createElement('canvas'), { width: N * COLS, height: N * Math.ceil(list.length / COLS) }), g = c.getContext('2d'), wait = t => new Promise(r => setTimeout(r, t)); M.enter(); M.hold(null); M.day('afternoon'); g.imageSmoothingQuality = 'high';
  for (const [i, p] of list.entries()) {
    const [x, z] = at(...p.at); M.setPose({ x, z, d: Math.min(p.d, 130), el: 31 * deg, from: p.from * deg }); for (let k = 0; k < 14 || M.busy() && k < 40; k++) { M.controls.dispatchEvent({ type: 'change' }); await wait(60); }
    M.draw(); const v = M.renderer.domElement, s = Math.min(v.width, v.height) * .55; g.drawImage(v, (v.width - s) / 2, (v.height - s) / 2, s, s, i % COLS * N, Math.floor(i / COLS) * N, N, N);
  }
  return list.map(p => p.id).join(' ') + ' ' + c.toDataURL('image/jpeg', .8);
}
