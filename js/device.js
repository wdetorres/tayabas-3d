// Which picture quality fits this device, guessed before anything is drawn: 0 full, 1 without the soft corner shade, 2 low, 3 light. js/main.js still lowers it while running when frames come slowly. least: what was learned on this device before
const NONE = /swiftshader|llvmpipe|softpipe|basic render|software/i;                                          // no graphics chip at work at all
const OLD = /Mali[- ]?(4|T\d|G5[0-7](?=\b|MC)|G31|G7[12]\b)|Adreno\s*(?:\(TM\))?\s*([2-5]\d\d|6[01]\d|702)\b|PowerVR|VideoCore|Vivante/i;            // cheap and old phones
const SMALL = /Intel.*(HD|UHD|GMA|Iris(?!.*Xe))|Intel\(R\) Graphics|Radeon(\(TM\))? (HD|R[2-7]|Vega \d+|Graphics)|AMD Radeon\(TM\) Graphics|GeForce (MX|GT |GT\d|[2-9]\d\dM|9[1-4]0)|Mali|Adreno|Microsoft/i;      // chips that share the memory of a plain laptop
const MIDDLE = /Iris.*Xe|Arc\(TM\) Graphics|Radeon(\(TM\))? \d\d\dM\b|GeForce (GTX )?(9[5-9]\d|10[2-5]\d)/i;
export function tier({ want, gpu = '', touch, cores = 8, memory = 8, least = 0 }) {
  const asked = { full: 0, high: 0, med: 1, low: 2, light: 3 }[want]; if (asked !== undefined) return least > 2 && asked === 2 ? 3 : asked;
  if (/GTX 980.*or similar/.test(gpu)) gpu = '';                // what Firefox calls every newer GeForce
  const guess = NONE.test(gpu) || touch && (memory <= 2 || OLD.test(gpu)) ? 3 : touch || cores < 6 || memory <= 2 || SMALL.test(gpu) ? 2 : MIDDLE.test(gpu) ? 1 : 0;
  return Math.max(guess, least);
}
function rendererName(gl) {
  const x = gl.getExtension('WEBGL_debug_renderer_info');
  return String(gl.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
}
// Even Light can stall other tabs if the CPU is drawing the city.
export function software(gl) {
  try { return NONE.test(rendererName(gl)); } catch { return false; }
}
export function chip(context) {
  try {
    if (context !== undefined) return context ? rendererName(context) : '';
    const gl = document.createElement('canvas').getContext('webgl2'), name = rendererName(gl);
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return name;
  } catch { return ''; }
}
