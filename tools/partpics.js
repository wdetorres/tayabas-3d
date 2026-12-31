// Runs inside the page: the pictures of the parts for the tricycle, the second row of data/goods.jpg, in the order of PARTS in js/pasada.js. The first row comes from tools/foodpics.html
//   node tools/shot.mjs out views=town time=0 q=high size=600x600 limit=60 "eval=return (await import('/tools/partpics.js')).sheet()" > out/parts.txt      then the base64 in it goes under the dishes
import { inside } from '../js/main.js'; import { PARTS } from '../js/pasada.js'; import { car, fit, coat } from '../js/drive.js';
const N = 256, SEEN = { flaps: [[.9, .75, 2.7], [.1, .28, .9], 26], lights: [[1.9, 2.0, -2.1], [.12, 1.55, .05], 30], rails: [[1.6, 2.25, 2.6], [.27, 1.35, .35], 31] };      // where the camera stands and looks: to the right of the vehicle, up, and back
export async function sheet() {
  const M = inside(), c = Object.assign(document.createElement('canvas'), { width: N * PARTS.length, height: N }), g = c.getContext('2d'); M.enter(); M.startDrive(57, -127, null, 3.77); M.day('afternoon'); g.imageSmoothingQuality = 'high'; coat('#174f9e');
  for (const [i, [id]] of PARTS.entries()) {
    const s = Math.sin(car.h), k = Math.cos(car.h), at = ([x, y, z]) => [car.x + x * k - z * s, car.y + y, car.z + x * s + z * k], [p, look, fov] = SEEN[id]; fit([id]); M.hold({ p: at(p), look: at(look), fov }); car.body.visible = true; await new Promise(r => setTimeout(r, i ? 500 : 5000));
    M.camera.near = .2; M.camera.updateProjectionMatrix(); M.draw(); const v = M.renderer.domElement, w = Math.min(v.width, v.height); g.drawImage(v, (v.width - w) / 2, (v.height - w) / 2, w, w, i * N, 0, N, N);
  }
  return c.toDataURL('image/jpeg', .92);
}
