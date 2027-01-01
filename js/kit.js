// A small box of building blocks. Everything solid in the city is made from these; js/facade.js draws their surfaces.
import * as THREE from 'three';
export const hex = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
export const PLAIN = -1, ROOF = -2, STONE = -3, GLASS = -4, HOUSE = 0, SHOP = 1, CHURCH = 2, SCHOOL = 3, SHED = 4, SIGN = 5, METAL = 6;
// wall make-up, kept in the style byte: a material, plus these marks
export const PLASTER = 0, CONCRETE = 1, BLOCK = 2, BOARDS = 3, PLANKS = 4, SHEET = 5, WOVEN = 6, OLDSTONE = 7, BLANK = 8, FRONT = 16, OLD = 32, FULL = 64;
const byte = v => v < 0 ? 0 : v > 255 ? 255 : v;

export class Kit {
  constructor(size = 256) { this.n = this.t = 0; this.room = 0; this.look(); this.grow(size); }
  // what the next faces are made of: width of a window bay and of a storey (metres), style byte, age 0..1, height of the eave above v = 0 (0: none)
  look(style = 0, age = .5, bay = 3, storey = 3.05, eave = 0) { this.style = style; this.age = byte(age * 255); this.bay = byte(bay * 31.875); this.storey = byte(storey * 31.875); this.eave = byte(eave * 10); }
  grow(room) {
    const more = (T, n, old) => { const a = new T(room * n); if (old) a.set(old); return a; };
    this.P = more(Float32Array, 3, this.P); this.N = more(Int8Array, 4, this.N); this.C = more(Uint8Array, 4, this.C); this.F = more(Int16Array, 4, this.F); this.M = more(Uint8Array, 4, this.M); this.I = more(Uint32Array, 1.5, this.I); this.room = room;
  }
  // one corner of the current face: u and v up to 256 m in steps of 8 mm (finer for signs, where they run from 0 to 1), a seed below 65536
  put(x, y, z, u, v, nx, ny, nz, col, type, seed) {
    const n = this.n++, a = n * 3, b = n * 4, { P, N, C, F, M } = this; P[a] = x; P[a + 1] = y; P[a + 2] = z; N[b] = nx; N[b + 1] = ny; N[b + 2] = nz; C[b] = col[0]; C[b + 1] = col[1]; C[b + 2] = col[2]; C[b + 3] = this.eave; const e = type === SIGN ? 32768 : 128; F[b] = u * e; F[b + 1] = v * e; F[b + 2] = type; F[b + 3] = (seed & 65535) - 32768; M[b] = this.bay; M[b + 1] = this.style; M[b + 2] = this.age; M[b + 3] = this.storey;
  }
  tie(three) { const { I } = this, k = this.n - (three ? 3 : 4); let t = this.t; I[t++] = k; I[t++] = k + 1; I[t++] = k + 2; if (!three) { I[t++] = k; I[t++] = k + 2; I[t++] = k + 3; } this.t = t; }
  // four corners, anticlockwise seen from outside; uv in metres (u in window bays for walls)
  quad(a, b, c, d, col, type = PLAIN, seed = 0, uv = null, three = false) {
    if (this.n + 4 > this.room) this.grow(this.room * 2);
    let x = (b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]), y = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]), z = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    const l = 127 / (Math.hypot(x, y, z) || 1); x *= l; y *= l; z *= l;
    if (uv) { this.put(a[0], a[1], a[2], uv[0][0], uv[0][1], x, y, z, col, type, seed); this.put(b[0], b[1], b[2], uv[1][0], uv[1][1], x, y, z, col, type, seed); this.put(c[0], c[1], c[2], uv[2][0], uv[2][1], x, y, z, col, type, seed); if (!three) this.put(d[0], d[1], d[2], uv[3][0], uv[3][1], x, y, z, col, type, seed); }
    else { const flat = Math.abs(y) > 90, U = q => flat ? q[0] : q[0] * .7 + q[2] * .7, V = q => flat ? q[2] : q[1], u = Math.floor(U(a) / 64) * 64, v = Math.floor(V(a) / 64) * 64; for (const q of three ? [a, b, c] : [a, b, c, d]) this.put(q[0], q[1], q[2], U(q) - u, V(q) - v, x, y, z, col, type, seed); }
    this.tie(three);
  }
  tri(a, b, c, col, type = PLAIN, seed = 0, uv = null) { this.quad(a, b, c, c, col, type, seed, uv && [...uv, uv[2]], true); }
  // walls around a ring of [x,z,...]; u counts window bays so windows never get cut at corners
  walls(r, y0, y1, col, type = PLAIN, seed = 0, base = y0, bay = 3.1) {
    let s = 0; const n = r.length; for (let i = 0, j = n - 2; i < n; j = i, i += 2) s += r[j] * r[i + 1] - r[i] * r[j + 1]; const e = s > 0 ? 1 : -1, top = y1 - base, B = Math.floor(seed * 9973);
    for (let k = 0; k < n; k += 2) {
      let a = [r[k], r[k + 1]], b = [r[(k + 2) % n], r[(k + 3) % n]]; if (e < 0) [a, b] = [b, a]; const L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < .05) continue;
      const m = type >= 0 ? Math.max(1, Math.round(L / bay)) : L; if (type >= 0) this.look((type === CHURCH && top > 10 ? OLDSTONE : PLASTER) | (type === SHOP ? FRONT : 0) | (L < 1.4 ? BLANK : 0), .55, L / m, type === CHURCH ? Math.min(top, 7.9) : 3.05, top);
      this.quad([b[0], y0, b[1]], [a[0], y0, a[1]], [a[0], y1, a[1]], [b[0], y1, b[1]], col, type >= 0 ? type + 16 * 63 : type, type >= 0 ? B * 4 + (k >> 1 & 3) : 0, [[0, y0 - base], [m, y0 - base], [m, y1 - base], [0, y1 - base]]);
    }
    this.look();
  }
  cap(r, y, col, type = PLAIN) {
    const pts = []; for (let i = 0; i < r.length; i += 2) pts.push(new THREE.Vector2(r[i], r[i + 1]));
    for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(pts, [])) { const A = pts[a], B = pts[b], C = pts[c], up = (B.x - A.x) * (C.y - A.y) - (B.y - A.y) * (C.x - A.x) < 0; const q = up ? [A, B, C] : [A, C, B]; this.tri([q[0].x, y, q[0].y], [q[1].x, y, q[1].y], [q[2].x, y, q[2].y], col, type); }
  }
  // pitched roof over a rectangle (half sizes a >= b); hip=1 slopes all four sides
  roof(x, z, a, b, t, y, rise, col, wallCol, hip = 0, over = .55, seed = 0) {
    const c = Math.cos(t), s = Math.sin(t), A = a + over, B = b + over, ye = y - rise * over / b, yr = y + rise, r = hip ? Math.max(A - B, .05) : A, P = (u, v, h) => [x + u * c - v * s, h, z + u * s + v * c], L = Math.hypot(B, rise), sd = Math.floor(seed * 9973) * 4;
    this.quad(P(-A, B, ye), P(A, B, ye), P(r, 0, yr), P(-r, 0, yr), col, ROOF, sd, [[-A, 0], [A, 0], [r, L], [-r, L]]); this.quad(P(A, -B, ye), P(-A, -B, ye), P(-r, 0, yr), P(r, 0, yr), col, ROOF, sd, [[A, 0], [-A, 0], [-r, L], [r, L]]);
    if (hip) { this.tri(P(A, B, ye), P(A, -B, ye), P(r, 0, yr), col, ROOF, sd, [[B, 0], [-B, 0], [0, L]]); this.tri(P(-A, -B, ye), P(-A, B, ye), P(-r, 0, yr), col, ROOF, sd, [[-B, 0], [B, 0], [0, L]]); }
    else { this.tri(P(a, b, y), P(a, -b, y), P(a, 0, yr - .05), wallCol); this.tri(P(-a, -b, y), P(-a, b, y), P(-a, 0, yr - .05), wallCol); }
  }
  // box centred on x,z sitting on y; w along the turned x axis, d across it
  box(x, y, z, w, h, d, t, col, type = PLAIN, seed = 0) {
    const c = Math.cos(t), s = Math.sin(t), P = (u, v) => [x + u * c - v * s, z + u * s + v * c], r = [...P(-w / 2, -d / 2), ...P(w / 2, -d / 2), ...P(w / 2, d / 2), ...P(-w / 2, d / 2)];
    this.walls(r, y, y + h, col, type, seed); this.quad([r[0], y + h, r[1]], [r[6], y + h, r[7]], [r[4], y + h, r[5]], [r[2], y + h, r[3]], col, type === STONE || type === METAL ? type : PLAIN);
  }
  // upright round thing: column, cone (r1 = 0) or drum
  cyl(x, z, y0, y1, r0, r1, col, n = 12, type = PLAIN) {
    for (let i = 0; i < n; i++) { const a = i / n * 6.28319, b = (i + 1) / n * 6.28319, q = (r, t, y) => [x + Math.cos(t) * r, y, z + Math.sin(t) * r], h = Math.hypot(y1 - y0, r0 - r1); this.quad(q(r0, b, y0), q(r0, a, y0), q(r1, a, y1), q(r1, b, y1), col, type, 0, [[-b * r0, 0], [-a * r0, 0], [-a * r1, h], [-b * r1, h]]); if (r1 > .02) this.tri([x, y1, z], q(r1, b, y1), q(r1, a, y1), col, type); }
  }
  dome(x, z, y, r, h, col, n = 16) { for (let j = 0, m = 5; j < m; j++) { const a = j / m * 1.5708, b = (j + 1) / m * 1.5708; for (let i = 0; i < n; i++) { const s = i / n * 6.28319, e = (i + 1) / n * 6.28319, q = (t, u) => [x + Math.cos(t) * Math.cos(u) * r, y + Math.sin(u) * h, z + Math.sin(t) * Math.cos(u) * r]; this.quad(q(e, a), q(s, a), q(s, b), q(e, b), col, ROOF, 0, [[-e * r, a * r], [-s * r, a * r], [-s * r, b * r], [-e * r, b * r]]); } } }
  geometry(position) {
    const g = new THREE.BufferGeometry(), n = this.n, set = (name, a, k, norm) => g.setAttribute(name, new THREE.BufferAttribute(a.slice(0, n * k), k, norm)); if (position) g.setAttribute('position', position); else set('position', this.P, 3, false); set('normal', this.N, 4, true); set('tint', this.C, 4, true); set('face', this.F, 4, false); set('more', this.M, 4, true);
    g.setIndex(new THREE.BufferAttribute(n > 65535 ? this.I.slice(0, this.t) : new Uint16Array(this.I.subarray(0, this.t)), 1)); return g;
  }
  // around: a middle to store the corners from, in steps of 1/64 m, or coarser where a cell reaches further than 511 m (they would come out on its other side); saves a third of their memory
  mesh(mat, around) {
    const mesh = position => { const m = new THREE.Mesh(this.geometry(position), mat); m.castShadow = m.receiveShadow = true; return m; };
    if (!around) return mesh();
    const { x, y, z } = around, P = this.P, q = new Int16Array(this.n * 4); let far = 511; for (let a = 0; a < this.n * 3; a += 3) far = Math.max(far, Math.abs(P[a] - x), Math.abs(P[a + 1] - y), Math.abs(P[a + 2] - z)); const u = Math.min(64, 32767 / far);
    for (let i = 0, a = 0; i < q.length; i += 4, a += 3) { q[i] = Math.round((P[a] - x) * u); q[i + 1] = Math.round((P[a + 1] - y) * u); q[i + 2] = Math.round((P[a + 2] - z) * u); }
    // Supply the packed positions directly, avoiding a discarded copy of the float array.
    const m = mesh(new THREE.BufferAttribute(q, 4, true)); m.position.set(x, y, z); m.scale.setScalar(32767 / u); return m;
  }
}
