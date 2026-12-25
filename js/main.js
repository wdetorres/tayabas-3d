// Loads the data, builds the scene and runs the two modes: map and drive.
import * as THREE from 'three';
import { MapControls } from 'three/addons/controls/MapControls.js';
import { W, CLASS, PATH, build, ground, height, nearestRoad, barangayAt, coverAt, clamp } from './world.js';
import { U, NOISE, groundTextures, initPaint, updatePaint, redrawGround, terrain, initTerrain, updateTerrain } from './ground.js';
import { city, initCity, updateCity, buildLandmarks, at } from './city.js';
import { nature, initNature, updateNature, redrawNature } from './nature.js';
import { car, input, pad, buildCar, place, choose, rides, drive, view, follow, VIEWS } from './drive.js';
import { PLACES } from './places.js';
import { Q, AIR, makeRenderer, initLight, updateLight, day, bakeSky, skyBusy, lostContext, setAO, NOW, lampLight } from './light.js';
import { initRain, updateRain } from './rain.js';
import { people as folk, initPeople, updatePeople, redrawPeople } from './people.js';
import { initTraffic, fillTraffic, clearTraffic, updateTraffic, wanted, nearest } from './traffic.js';
import { initVehicles, updateVehicles } from './vehicles.js';
import { drawMasonry } from './masonry.js';
import { lamps as church } from './basilica.js';
import { lamps as square } from './sights-lmtown.js';
import { lamps as chapels } from './sights-chapels.js';
import { lamps, initStreet, updateStreet } from './street.js';
import { startSound, stopSound, updateSound, mute } from './sound.js';

const $ = id => document.getElementById(id), canvas = $('view'), touch = matchMedia('(pointer: coarse)').matches, calm = matchMedia('(prefers-reduced-motion: reduce)');
const want = new URLSearchParams(location.search).get('q'), LITE = want ? want === 'low' : touch || (navigator.hardwareConcurrency || 8) < 6;
if (LITE) Object.assign(Q, { low: true, shadow: 1024, reach: 120, sky: [1536, 384], pixels: 1.3e6 }); else if (want === 'med') Object.assign(Q, { ao: false, reach: 220, pixels: 2.1e6 });

// ---------- loading
const FILES = ['terrain', 'roads', 'rivers', 'buildings', 'footprints', 'barangays', 'grid-barangay', 'grid-cover', 'houses'], TOTAL = 6.8;
let got = 0, failed = false; const progress = n => { if (failed) return; got += n; const mb = got / 1e6; $('load-text').textContent = `Loading the 3D map, ${mb.toFixed(1)} of ${TOTAL} MB`; $('bar').firstElementChild.style.transform = `scaleX(${Math.min(1, mb / TOTAL)})`; };
async function bytes(path) {
  const r = await fetch(path); if (!r.ok) throw new Error(`${path} answered ${r.status}`); const parts = [], rd = r.body.getReader();
  for (;;) { const { done, value } = await rd.read(); if (done) return new Blob(parts); parts.push(value); progress(value.length); }
}
const pause = () => new Promise(r => setTimeout(r));
function fail(text) { failed = true; $('say').textContent = text; $('load-text').textContent = text; $('bar').hidden = true; $('retry').hidden = false; $('retry').onclick = () => location.reload(); }

let renderer, scene, camera, controls, mode = 'map', frame = 0, awake = 90, last = 0;
async function start() {
  try { renderer = makeRenderer(canvas); } catch { return fail('This map needs WebGL, and this browser has it turned off or does not support it.'); }
  const D = {}; let sat;
  try {
    const jobs = FILES.map(async f => { D[f] = JSON.parse(await (await bytes(`data/${f}.json`)).text()); });
    jobs.push(bytes('data/satellite.jpg').then(async b => { sat = new THREE.Texture(await createImageBitmap(b)); }));
    await Promise.all(jobs);
  } catch (e) { console.error(e); return fail('The map data did not load. Check your connection.'); }
  $('load-text').textContent = 'Building the city'; await pause();
  build(D); scene = new THREE.Scene(); camera = new THREE.PerspectiveCamera(45, 1, 10, 60000);
  initLight(scene, camera); day('afternoon'); bakeSky(); await pause();
  groundTextures(sat); initPaint(renderer, LITE ? 1024 : 2048); initTerrain(); scene.add(terrain.group); await pause();
  drawMasonry(renderer); initCity(); buildLandmarks(); scene.add(city.group); initNature(LITE ? 1800 : 5000, renderer); if (LITE) { nature.reach = 420; terrain.detail = 1.2; } scene.add(nature.group); initPeople(); scene.add(folk.group);
  initRain(scene, LITE); scene.add(buildCar(city.mat)); car.body.visible = false; initTraffic(); scene.add(initVehicles(), initStreet());
  controls = new MapControls(camera, canvas); Object.assign(controls, { enableDamping: true, dampingFactor: .14, zoomToCursor: true, minDistance: 45, maxDistance: 36000, maxPolarAngle: 1.5, rotateSpeed: .6 });
  controls.addEventListener('change', wake); controls.addEventListener('start', () => { flight = null; });
  setPose({ ...WHOLE(), d: WHOLE().d * 1.25 }); resize(); addEventListener('resize', resize); updatePaint(0, 0, true);
  canvas.addEventListener('webglcontextrestored', () => { lostContext(); drawMasonry(renderer); redrawNature(); redrawPeople(); const t = mode === 'drive' ? car : controls.target; redrawGround(t.x, t.z); wake(); });   // phones drop the context in the background, and the street pictures with it
  ui(); $('map-ui').hidden = false; requestAnimationFrame(t => { last = t; tick(t); $('loader').classList.add('off'); setTimeout(() => { $('loader').remove(); document.body.style.background = '#0d1416'; }, 600); flyTo(WHOLE(), 2600); });
}

// ---------- map camera: a point on the ground, a distance, a height angle and the compass side the camera stands on
const deg = Math.PI / 180, wake = () => { awake = 45; };
const WHOLE = () => { const wide = innerWidth / innerHeight || 1; return { x: 2300, z: 1300, d: wide > 1 ? 25500 : Math.min(35500, 24500 / Math.max(wide, .62)), el: 42 * deg, from: (wide > 1 ? 160 : 118) * deg }; };
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
function pose() { const o = camera.position.clone().sub(controls.target), d = o.length(); return { x: controls.target.x, z: controls.target.z, y: controls.target.y, d, el: Math.asin(clamp(o.y / d, -1, 1)), from: Math.atan2(o.x, -o.z) }; }
function setPose(p) { const y = p.y ?? ground(p.x, p.z); controls.target.set(p.x, y, p.z); camera.position.set(p.x + Math.sin(p.from) * Math.cos(p.el) * p.d, y + Math.sin(p.el) * p.d, p.z - Math.cos(p.from) * Math.cos(p.el) * p.d); lift(); camera.lookAt(controls.target); }
function lift() { const g = height(clamp(camera.position.x, W.x0, W.x1), clamp(camera.position.z, W.z0, W.z1)) + 4; if (camera.position.y < g) camera.position.y = g; }
let flight = null, held = null, pending = 1;                                                             // held: a fixed camera for test pictures
function flyTo(p, ms = 1700) {
  const a = pose(), b = { ...a, ...p }; if (p.y == null) b.y = ground(b.x, b.z); b.from = a.from + wrap(b.from - a.from); const hop = Math.hypot(b.x - a.x, b.z - a.z);
  if (calm.matches || document.hidden) { setPose(b); wake(); return; } flight = { a, b, t: 0, ms: ms * clamp(.6 + hop / 9000, .6, 1.6), top: Math.log(Math.max(a.d, b.d, hop * .9)) }; wake();
}
function stepFlight(dt) {
  const f = flight; f.t = Math.min(1, f.t + dt * 1000 / f.ms); const e = f.t < .5 ? 4 * f.t ** 3 : 1 - (2 - 2 * f.t) ** 3 / 2, L = (k) => f.a[k] + (f.b[k] - f.a[k]) * e, la = Math.log(f.a.d), lb = Math.log(f.b.d), base = la + (lb - la) * e, peak = Math.max(0, f.top - Math.max(la, lb));
  setPose({ x: L('x'), z: L('z'), y: L('y'), el: L('el'), from: L('from'), d: Math.exp(base + peak * 4 * e * (1 - e)) }); if (f.t === 1) flight = null; wake();
}
function mapStep(dt) {
  if (flight) stepFlight(dt); else {
    controls.update(); const t = controls.target, x = clamp(t.x, W.x0 + 200, W.x1 - 200), z = clamp(t.z, W.z0 + 200, W.z1 - 200), dy = (ground(x, z) - t.y) * Math.min(1, dt * 8);
    camera.position.x += x - t.x; camera.position.z += z - t.z; camera.position.y += dy; t.set(x, t.y + dy, z); if (Math.abs(dy) > .05) wake(); lift(); camera.lookAt(t);
  }
  const d = camera.position.distanceTo(controls.target); const over = camera.position.y - ground(clamp(camera.position.x, W.x0, W.x1), clamp(camera.position.z, W.z0, W.z1)); camera.near = clamp(Math.min(d * .02, over * .25), 1, 300); camera.far = d * 2 + 45000; if (camera.fov !== 45) camera.fov = 45; camera.updateProjectionMatrix(); return d;
}

// ---------- every frame
let lod = 0, blend = null; const perf = { n: 0, ms: 0, at: 0, step: 0, ratio: 1, max: 1, cap: 0, trial: null, calm: 0, wait: 2 };
function frameView() {                                     // keep the subject in the part of the screen the panels leave free
  const wide = innerWidth > 860, x = mode === 'map' && wide ? -163 : 0, y = mode === 'map' && !wide && !$('card').hidden && innerHeight > innerWidth ? innerHeight * .17 : 0;
  if (x || y) camera.setViewOffset(innerWidth, innerHeight, x, y, innerWidth, innerHeight); else camera.clearViewOffset(); wake();
}
function resize() { perf.max = Math.min(devicePixelRatio || 1, 2, Math.sqrt(Q.pixels / (innerWidth * innerHeight))); perf.ratio = perf.max * [1, .82, .66][perf.step]; renderer.setPixelRatio(perf.ratio); renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; frameView(); camera.updateProjectionMatrix(); wake(); }
const setRatio = r => { perf.ratio = r; renderer.setPixelRatio(r); renderer.setSize(innerWidth, innerHeight, false); };
function adapt(ms, now) {                                  // fewer pixels only when that really makes frames faster; some screens are simply capped at 30 a second
  perf.ms += ms; perf.n++; if (now - perf.at < 5000 || perf.n < 50) return; const avg = perf.ms / perf.n, was = perf.trial, set = k => { perf.step = k; setAO(Q.ao && k < 2); setRatio(perf.max * [1, .82, .66][k]); }; perf.n = perf.ms = 0; perf.at = now; perf.avg = avg;
  if (was) { perf.trial = null; if (avg > was * .92) { perf.cap = was; set(perf.step - 1); } }
  else if (avg > Math.max(20, perf.cap * 1.25) && perf.step < 2) { perf.trial = avg; perf.calm = 0; perf.wait *= 2; set(perf.step + 1); }
  else if (avg < 17.5 && perf.step && ++perf.calm > perf.wait) { perf.calm = 0; set(perf.step - 1); }
}
function tick(now) {
  requestAnimationFrame(tick); const ms = now - last, dt = Math.min(ms / 1000, .1); last = now;
  const driving = mode === 'drive'; if (!driving && !flight && awake <= 0) { controls.update(); if (awake <= 0) return; } awake--; frame++;
  let d, fx, fz;
  if (driving) {
    car.bump = Math.max(car.bump, updateTraffic(dt, car, wanted(car, LITE, busy()))); drive(dt); updatePeople(dt, car, AIR.uNight.value, LITE ? 18 : 60); follow(camera, dt); hear(dt); fx = car.x; fz = car.z; d = 60;
    if (blend) { blend.t = Math.min(1, blend.t + dt / 1.8); const e = 1 - (1 - blend.t) ** 4 * (1 + 4 * blend.t), p = camera.position.clone(), q = camera.quaternion.clone(); camera.position.lerpVectors(blend.p, p, e); camera.quaternion.slerpQuaternions(blend.q, q, e); if (blend.t === 1) blend = null; }
  } else { d = mapStep(dt); fx = controls.target.x; fz = controls.target.z; }
  if (held) { camera.clearViewOffset(); camera.position.set(...held.p); camera.fov = held.fov; camera.near = 1; camera.far = 32000; camera.lookAt(...held.look); camera.updateProjectionMatrix(); }
  camera.updateMatrixWorld(); updateVehicles(camera, driving ? dt : 0); const c = camera.position, low = c.y - ground(clamp(c.x, W.x0, W.x1), clamp(c.z, W.z0, W.z1));
  updatePaint(fx, fz, false, d); lod = updateTerrain(c, frame, driving ? 4 : 7);
  const more = updateCity(c, driving ? (LITE ? 1500 : 2600) : (LITE ? 3200 : 6500), driving ? 3 : 7), trees = updateNature(driving ? fx + Math.sin(car.h) * 180 : fx, driving ? fz - Math.cos(car.h) * 180 : fz, driving || d < 2600, driving ? 3 : 6, camera);
  const walls = updateStreet(fx, fz, driving ? 0 : d, driving ? 2 : 5); lampLight([...lamps, ...church, ...square, ...chapels], driving ? fx + Math.sin(car.h) * 16 : fx, driving ? fz - Math.cos(car.h) * 16 : fz); nature.near = folk.group.visible = driving; pending = lod + more + trees + walls + (blend || flight ? 1 : 0) + skyBusy(); if (pending) awake = Math.max(awake, 12); updateLight(driving && !blend, d, low, calm.matches ? 0 : now / 1000);
  updateRain(camera, driving ? car.vx : 0, driving ? car.vz : 0); if (!calm.matches) nature.time.value = now / 1000;
  if (ms < 90 && !document.hidden && !lod && !more && !trees && !walls) adapt(ms, now);   // loading work is not slowness; resizing clears the canvas, so do it before drawing
  renderer.render(scene, camera); if (driving) hud(now); labels(driving, d);
}

// ---------- labels
const marks = [], roadLabels = [], V = new THREE.Vector3(); let chosen = null, pin = null;
function mark(cls, text, x, z, up, rank, click) { const el = document.createElement('div'); el.className = cls; el.textContent = text; $('labels').append(el); const m = { el, cls, text, click, x, z, y: ground(x, z) + up, rank, w: 0, on: false }; marks.push(m); return m; }
function screen(x, y, z) { V.set(x, y, z).project(camera); return V.z > 1 || V.z < -1 ? null : [(V.x * .5 + .5) * innerWidth, (.5 - V.y * .5) * innerHeight]; }
function hiddenByHill(m) { const c = camera.position; for (let i = 1; i < 14; i++) { const t = i / 14; if (ground(c.x + (m.x - c.x) * t, c.z + (m.z - c.z) * t) > c.y + (m.y - c.y) * t + 6) return true; } return false; }
function labels(driving, d) {
  const sort = frame % 6 === 1; if (sort) { if (!driving) streets(d); const boxes = [], all = marks.concat(roadLabels.filter(r => r.live)); all.sort((a, b) => a.rank - b.rank);
    for (const m of all) {
      let ok = true; const far = Math.hypot(m.x - camera.position.x, m.z - camera.position.z);
      if (m.cls === 'l-place') ok = driving ? far < 250 && far > 30 : d < 11000 || m.rank < 2; else if (m.cls === 'l-area') ok = !driving && (d > 700 || m === chosen); else if (m.cls === 'l-road') ok = !driving && d < 1900; else if (m.cls === 'l-pin') ok = !driving;
      if (ok && driving) { const t = `${m.text}, ${far < 1000 ? Math.round(far / 10) * 10 + ' m' : (far / 1000).toFixed(1) + ' km'}`; if (m.shown !== t) { m.el.textContent = m.shown = t; m.w = 0; } } else if (ok && m.shown) { m.el.textContent = m.text; m.shown = null; m.w = 0; }
      const s = ok && screen(m.x, m.y, m.z); ok = !!s && s[0] > -80 && s[0] < innerWidth + 80 && s[1] > -30 && s[1] < innerHeight + 30 && !hiddenByHill(m);
      if (ok) { if (!m.w) { m.w = m.el.offsetWidth; m.h = m.el.offsetHeight; } const r = m.turned ? [m.w * .5, m.w * .32] : [m.w / 2 + 5, m.h / 2 + 5], cy = m.cls === 'l-place' ? s[1] - 24 : s[1]; ok = !boxes.some(b => Math.abs(b[0] - s[0]) < b[2] + r[0] && Math.abs(b[1] - cy) < b[3] + r[1]); if (ok) boxes.push([s[0], cy, ...r]); }
      if (ok !== m.on) { m.on = ok; m.el.classList.toggle('on', ok); }
    } }
  for (const m of marks.concat(roadLabels)) if (m.on) { const s = screen(m.x, m.y, m.z); if (!s) continue; let a = ''; if (m.turned) { const q = screen(m.x + m.dx * 10, m.y, m.z + m.dz * 10); if (q) { let t = Math.atan2(q[1] - s[1], q[0] - s[0]); if (t > Math.PI / 2) t -= Math.PI; if (t < -Math.PI / 2) t += Math.PI; a = ` rotate(${t.toFixed(3)}rad)`; } } m.el.style.transform = `translate(${s[0].toFixed(1)}px,${s[1].toFixed(1)}px) translate(-50%,${m.cls === 'l-place' ? 'calc(-100% - 12px)' : '-50%'})${a}`; }
}
function streets(d) {                                      // names of the streets closest to the middle of the view
  const best = new Map(), t = controls.target, R = Math.min(d * .7, 700), S = W.seg, B = W.segB;
  if (d < 1900) for (let z = t.z - R; z <= t.z + R; z += 64) for (let x = t.x - R; x <= t.x + R; x += 64) { const c = B.cell(x, z); if (c < 0) continue; for (let k = B.start[c]; k < B.start[c + 1]; k++) { const s = B.items[k], o = W.ways[S.way[s]]; if (!o.name || o.c === PATH || S.len[s] < 9) continue; const mx = (S.ax[s] + S.bx[s]) / 2, mz = (S.az[s] + S.bz[s]) / 2, q = Math.hypot(mx - t.x, mz - t.z) - Math.min(S.len[s], 60); const b = best.get(o.name); if (!b || q < b.q) best.set(o.name, { q, s, mx, mz, c: o.c }); } }
  const list = [...best].sort((a, b) => a[1].c * 60 + a[1].q - b[1].c * 60 - b[1].q).slice(0, 26);
  while (roadLabels.length < 26) { const m = mark('l-road', '', 0, 0, 0, 50); marks.pop(); m.turned = true; roadLabels.push(m); }
  const free = roadLabels.filter(r => !r.live || !list.some(([n]) => n === r.text)); for (const r of free) { r.live = false; if (r.on) { r.on = false; r.el.classList.remove('on'); } }
  list.forEach(([name, b], i) => { let r = roadLabels.find(q => q.text === name && q.live); if (!r) { r = free.pop(); if (!r) return; r.text = name; r.el.textContent = name; r.w = 0; r.live = true; } if (r.s !== b.s) { r.s = b.s; r.x = b.mx; r.z = b.mz; r.y = height(b.mx, b.mz) + .5; r.dx = (S.bx[b.s] - S.ax[b.s]) / S.len[b.s]; r.dz = (S.bz[b.s] - S.az[b.s]) / S.len[b.s]; } r.rank = 50 + i; });
}

// ---------- card, search and buttons
const people = n => n.toLocaleString('en'), roadName = o => o.name || `Unnamed ${CLASS[o.c].toLowerCase()}`;
let spot = null;
function card(title, sub, body, note, x, z, look) {
  $('say').textContent = sub ? `${title}. ${sub}` : title; $('card-title').textContent = title; $('card-sub').textContent = sub || ''; $('card-body').textContent = body || ''; $('card-note').textContent = note || ''; spot = { x, z, look }; $('card-drive').hidden = !nearestRoad(x, z, 1500, 7); $('card').hidden = false; frameView(); $('card').scrollTop = 0; $('drive-start').hidden = innerWidth <= 860;
  for (const b of $('place-list').children) b.setAttribute('aria-current', b.dataset.id === (look && look.id) ? 'true' : 'false');
}
function closeCard() { $('card').hidden = true; frameView(); $('drive-start').hidden = false; U.uSel.value = -1; if (chosen) { chosen.el.classList.remove('pick'); chosen.w = 0; chosen.rank = chosen.home; chosen = null; } if (pin) { marks.splice(marks.indexOf(pin), 1); pin.el.remove(); pin = null; } for (const b of $('place-list').children) b.setAttribute('aria-current', 'false'); wake(); }
function showPlace(p) { closeCard(); const [x, z] = at(...p.at); card(p.name, p.year, p.fact, `Model: ${p.look}`, x, z, p); flyTo({ x, z, d: p.d * (innerWidth < 700 ? 1.5 : 1.15), el: (p.id === 'banahaw' ? 20 : 33) * deg, from: p.from * deg }); }
function showArea(i, fly = true) { closeCard(); const b = W.barangays[i], m = b.mark, [x, z] = b.at; U.uSel.value = i + 1; chosen = m; m.el.classList.add('pick'); m.w = 0; m.rank = -1; card(`Barangay ${b.name}`, `${people(b.pop)} people in 2020, ${b.km2 < 1 ? b.km2.toFixed(2) : b.km2.toFixed(1)} km²`, '', b.src === 'osm' ? '' : 'The border comes from a national file and is approximate.', x, z); if (fly) flyTo({ x, z, d: Math.sqrt(b.km2) * 2100 + 500, el: 45 * deg }); wake(); }
function showSpot(x, z, fly) {
  closeCard(); const r = nearestRoad(x, z, fly ? 200 : 60, PATH), id = barangayAt(x, z), b = id && W.barangays[id - 1]; if (r && fly) { x = r.x; z = r.z; }
  pin = mark('l-pin', '', x, z, 1, -2); const where = b ? `Barangay ${b.name}` : 'Outside Tayabas City', y = Math.round(ground(x, z));
  if (r) card(roadName(r.way), `${CLASS[r.way.c]}${r.way.bridge ? ' bridge' : ''}, ${where}`, `${y} m above sea level.`, '', x, z); else card(where, b ? `${people(b.pop)} people in 2020` : '', `${y} m above sea level. No street within 60 m.`, '', x, z);
  if (fly) flyTo({ x, z, d: 620, el: 45 * deg }); wake();
}
const named = e => marks.find(m => { if (!m.on || !m.click) return false; const r = m.el.getBoundingClientRect(); return e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom; });   // names do not catch the pointer, or they would block zoom and drag
function pick(e) {
  const hit = named(e); if (hit) return hit.click();
  const r = new THREE.Raycaster(); r.setFromCamera(new THREE.Vector2(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2), camera); const o = r.ray.origin, v = r.ray.direction; let t = 0, was = 0;
  for (let i = 0; i < 900; i++) { const x = o.x + v.x * t, z = o.z + v.z * t, y = o.y + v.y * t; if (t > 80000) return; const inside = x > W.x0 && x < W.x1 && z > W.z0 && z < W.z1, gap = y - (inside ? ground(x, z) : -260); if (gap < 0) { if (!inside) return; let a = was, b = t; for (let k = 0; k < 18; k++) { const m = (a + b) / 2; if (o.y + v.y * m < ground(o.x + v.x * m, o.z + v.z * m)) b = m; else a = m; } return showSpot(o.x + v.x * b, o.z + v.z * b); } was = t; t += Math.max(2, gap * .5); }
}
function ui() {
  PLACES.forEach((p, i) => { const [x, z] = at(...p.at); mark('l-place', p.short, x, z, p.id === 'basilica' ? 30 : p.id === 'banahaw' ? 60 : 13, p.top ? 1 : 5 + i * .01, () => showPlace(p)); const b = document.createElement('button'); b.type = 'button'; b.textContent = p.short; b.dataset.id = p.id; b.onclick = () => { showPlace(p); if (!b.offsetParent) canvas.focus({ preventScroll: true }); }; $('place-list').append(b); });
  W.barangays.forEach((b, i) => { b.mark = mark('l-area', b.name, b.at[0], b.at[1], 6, 20 - Math.min(b.km2, 9), () => showArea(i)); b.mark.home = b.mark.rank; });
  const roads = new Map(); for (const o of W.ways) if (o.name && o.c < PATH) { const m = Math.max(0, Math.floor(o.p.length / 6) * 3 - 3), x = (o.p[m] + o.p[m + 3]) / 2, z = (o.p[m + 1] + o.p[m + 4]) / 2; if (barangayAt(x, z) && (roads.get(o.name)?.len || 0) < o.len) roads.set(o.name, { len: o.len, x, z }); }
  const plain = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(), tight = s => plain(s).replace(/[^a-z0-9]/g, ''), index = [...PLACES.map(p => ({ name: p.name, key: plain([p.name, p.short, p.also || ''].join(' ')), kind: 'Landmark', go: () => showPlace(p) })), ...W.barangays.map((b, i) => ({ name: b.name, key: plain('barangay ' + b.name), kind: 'Barangay', go: () => showArea(i) })), ...[...roads].map(([name, r]) => ({ name, key: plain(name), kind: 'Street', go: () => showSpot(r.x, r.z, true) }))];
  const box = $('find'), list = $('results'); let found = [], cur = -1;
  const close = () => { list.hidden = true; box.setAttribute('aria-expanded', 'false'); box.removeAttribute('aria-activedescendant'); $('places').classList.remove('covered'); cur = -1; found = []; };
  const move = i => { cur = i; [...list.children].forEach((li, k) => li.setAttribute('aria-selected', k === i)); if (i >= 0) { box.setAttribute('aria-activedescendant', 'r' + i); list.children[i].scrollIntoView({ block: 'nearest' }); } };
  const choose = i => { const f = found[i]; if (!f) return; box.value = f.name; close(); if (touch) box.blur(); f.go(); };
  box.addEventListener('input', () => {
    const q = plain(box.value.trim()), tq = tight(q); if (!q) return close(); const rank = k => k.key.startsWith(q) || k.key.startsWith('barangay ' + q) ? 0 : k.key.includes(' ' + q) ? 1 : 2;
    found = index.filter(k => k.key.includes(q) || (tq && tight(k.key).includes(tq))).sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name)).slice(0, 7); list.replaceChildren(...(found.length ? found.map((f, i) => { const li = document.createElement('li'), s = document.createElement('span'); li.id = 'r' + i; li.setAttribute('role', 'option'); li.append(f.name, s); s.textContent = f.kind; li.addEventListener('pointerdown', e => e.preventDefault()); li.onclick = () => choose(i); return li; }) : [Object.assign(document.createElement('li'), { className: 'none', textContent: 'No match in Tayabas City' })])); list.hidden = false; box.setAttribute('aria-expanded', 'true'); cur = -1; if (found.length) move(0);
  });
  box.addEventListener('keydown', e => { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { if (found.length && !list.hidden) { e.preventDefault(); move((cur + (e.key === 'ArrowDown' ? 1 : found.length - 1)) % found.length); } } else if (e.key === 'Enter') { e.preventDefault(); choose(Math.max(cur, 0)); } else if (e.key === 'Escape') close(); });
  box.addEventListener('blur', close); box.addEventListener('focus', () => { if (box.value) box.select(); });
  const zoom = k => { const p = flight ? flight.b : pose(); flyTo({ ...p, d: clamp(p.d * k, 45, 36000) }, 450); };
  $('zoom-in').onclick = () => zoom(.55); $('zoom-out').onclick = () => zoom(1.8); $('north').onclick = () => flyTo({ ...pose(), from: Math.PI }, 700); $('tilt').onclick = () => { const p = pose(); flyTo({ ...p, el: (p.el > 65 * deg ? 35 : p.el > 28 * deg ? 14 : 85) * deg }, 800); }; $('whole').onclick = () => { closeCard(); flyTo(WHOLE()); };
  $('about-open').onclick = () => $('about').showModal(); $('about-close').onclick = () => $('about').close(); $('about').addEventListener('click', e => { const r = $('about').getBoundingClientRect(); if (e.target === $('about') && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)) $('about').close(); });
  $('card-close').onclick = () => { closeCard(); canvas.focus({ preventScroll: true }); }; $('card-drive').onclick = () => spot.look?.id === 'basilica' ? startDrive(...DRIVE_FROM) : startDrive(spot.x, spot.z, spot.look); $('drive-start').onclick = () => { const p = pose(); if (p.d < 2500 && barangayAt(p.x, p.z) && nearestRoad(p.x, p.z, 1500, 7)) startDrive(p.x, p.z, null, p.from + Math.PI); else startDrive(...DRIVE_FROM); };
  let down = null; canvas.addEventListener('pointerdown', e => { down = e.isPrimary || mode === 'drive' ? { x: e.clientX, y: e.clientY, t: e.timeStamp, id: e.pointerId } : null; if (mode === 'drive') { canvas.setPointerCapture(e.pointerId); view.idle = 0; } });
  canvas.addEventListener('pointermove', e => { if (mode === 'drive' && down && down.id === e.pointerId && e.buttons) { view.yaw += (e.clientX - down.x) * .005; view.tilt = clamp(view.tilt + (e.clientY - down.y) * .004, -.25, 1.1); view.idle = 0; down.x = e.clientX; down.y = e.clientY; } else if (mode === 'map' && !e.buttons) canvas.style.cursor = named(e) ? 'pointer' : ''; });
  canvas.addEventListener('pointerup', e => { if (mode === 'map' && down && e.button === 0 && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 6 && e.timeStamp - down.t < 500) pick(e); down = null; }); canvas.addEventListener('contextmenu', e => e.preventDefault());
  canvas.addEventListener('keydown', e => { if (mode !== 'map') return; if (e.repeat && flight && /^(Arrow.*|[-+=,.])$/.test(e.key)) return e.preventDefault(); const p = pose(), s = p.d * .12, f = p.from + Math.PI, go = (a, b) => flyTo({ ...p, y: undefined, x: clamp(p.x + a, W.x0, W.x1), z: clamp(p.z + b, W.z0, W.z1) }, 300), k = e.key; if (k === 'ArrowUp') go(Math.sin(f) * s, -Math.cos(f) * s); else if (k === 'ArrowDown') go(-Math.sin(f) * s, Math.cos(f) * s); else if (k === 'ArrowLeft') go(-Math.cos(f) * s, -Math.sin(f) * s); else if (k === 'ArrowRight') go(Math.cos(f) * s, Math.sin(f) * s); else if (k === '+' || k === '=') zoom(.7); else if (k === '-') zoom(1.4); else if (k === ',') flyTo({ ...p, from: p.from - .35 }, 300); else if (k === '.') flyTo({ ...p, from: p.from + .35 }, 300); else return; e.preventDefault(); });
  for (const s of document.querySelectorAll('.hour')) s.onchange = () => { setHour(s.value); canvas.focus({ preventScroll: true }); };
  driveUi();
}
// a new hour needs a new sky picture, so the view dips to dark while it is drawn
function setHour(name) {
  for (const s of document.querySelectorAll('.hour')) s.value = name; canvas.style.opacity = 0; wake();
  setTimeout(() => { day(name); wake(); const back = setInterval(() => { wake(); if (!skyBusy()) { clearInterval(back); canvas.style.opacity = 1; } }, 40); }, calm.matches ? 0 : 360);
}

// ---------- drive mode
const DRIVE_FROM = [57, -127, null, 3.77], KEYS = { KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right', Space: 'hand', KeyB: 'back' };
function startDrive(x, z, look, want) {
  const r = nearestRoad(x, z, 25, 7) || nearestRoad(x, z, 130, 5) || nearestRoad(x, z, 1500, 7); if (!r) return; if (look && look.at) { const [a, b] = at(...look.at); want = Math.atan2(a - r.x, -(b - r.z)); } if (!place(r.x, r.z, want)) return;
  closeCard(); flight = null; mode = 'drive'; frameView(); controls.enabled = false; car.body.visible = true; car.travelled = 0; U.uMap.value = 0; U.uSel.value = -1; Object.keys(input).forEach(k => input[k] = 0); view.yaw = view.tilt = 0; blend = calm.matches ? null : { t: 0, p: camera.position.clone(), q: camera.quaternion.clone() };
  fillTraffic(car, wanted(car, LITE, busy())); updatePaint(car.x, car.z, true); $('map-ui').hidden = true; $('drive-ui').hidden = false; $('help').textContent = touch ? 'Hold Gas to go. Slide a thumb on the arrows to steer. Drag the view to look around.' : 'W A S D or arrow keys to drive. Space is the handbrake. Drag to look around, hold B to look behind. E horn, V other vehicle, C view, T time, H hides everything.'; $('help').classList.remove('off'); startSound(); shown.street = shown.name = null; showTools(); canvas.focus({ preventScroll: true });
}
function leaveDrive() { mode = 'map'; stopSound(); clearTraffic(); horn = 0; frameView(); controls.enabled = true; car.body.visible = false; U.uMap.value = 1; blend = null; $('drive-ui').hidden = true; $('map-ui').hidden = false; camera.fov = 45; setPose({ x: car.x, z: car.z, d: 420, el: 38 * deg, from: car.h + Math.PI }); updatePaint(car.x, car.z, true); wake(); $('drive-start').focus({ preventScroll: true }); }
const busy = () => AIR.uNight.value > .5 ? .45 : NOW.wet > .5 ? .7 : NOW.el > 55 ? .75 : 1;   // fewer vehicles at midday, in rain and at night
let horn = 0, around = { road: 'asphalt', trees: 0, night: 0, rain: 0, bell: 1e4, others: [] }; const quiet = () => { $('sound').textContent = mute() ? 'Sound off' : 'Sound on'; };
function hear(dt) {                                        // what the ears need to know, looked up a few times a second
  if (frame % 12 === 0) { let t = 0; for (let i = 0; i < 9; i++) t += coverAt(car.x + (i % 3 - 1) * 45, car.z + (Math.floor(i / 3) - 1) * 45) === 1; around = { trees: t / 9, night: AIR.uNight.value, rain: NOW.falling || 0, wet: AIR.uWet.value, bell: Math.hypot(car.x + 40, car.z + 30) }; }
  around.road = car.under; around.others = nearest(car, 4); updateSound(car, around, horn || pad.horn, dt);
}
const toRoad = () => { place(car.x, car.z, car.h); }, nextView = () => { view.mode = (view.mode + 1) % 3; view.fresh = true; $('cam').textContent = 'View: ' + VIEWS[view.mode]; },
  nextRide = () => { choose(rides[(rides.indexOf(car.ride) + 1) % rides.length]); $('ride').textContent = 'Ride: ' + car.ride[0].toUpperCase() + car.ride.slice(1); };
function driveUi() {
  addEventListener('pointermove', showTools); addEventListener('pointerdown', showTools); $('drive-tools').addEventListener('focusin', showTools);
  document.addEventListener('visibilitychange', () => { if (mode === 'drive') document.hidden ? stopSound() : startSound(); }); $('sound').onclick = quiet;
  $('ride').onclick = nextRide; $('cam').onclick = nextView; $('reset').onclick = toRoad; $('leave').onclick = leaveDrive; for (const id of ['ride', 'cam', 'reset', 'sound']) $(id).addEventListener('click', () => canvas.focus({ preventScroll: true }));
  addEventListener('keydown', e => { if (mode !== 'drive' || e.ctrlKey || e.metaKey || e.altKey) return; const k = KEYS[e.code]; if (k) { if (k === 'hand' && e.target.tagName === 'BUTTON') return; input[k] = 1; e.preventDefault(); } else if (e.repeat) return; else if (e.code === 'KeyH') document.body.classList.toggle('clean'); else if (e.code === 'KeyE') horn = 1; else if (e.code === 'KeyM') quiet(); else if (e.code === 'KeyT') { const s = document.querySelector('.hour'); setHour(s.options[(s.selectedIndex + 1) % s.options.length].value); } else if (e.code === 'KeyV') nextRide(); else if (e.code === 'KeyC') nextView(); else if (e.code === 'KeyR') toRoad(); else if (e.code === 'Escape') leaveDrive(); });
  addEventListener('keyup', e => { const k = KEYS[e.code]; if (k) input[k] = 0; if (e.code === 'KeyE') horn = 0; }); addEventListener('blur', () => { horn = 0; for (const k in input) input[k] = 0; });
  pad.press = what => ({ ride: nextRide, view: nextView, road: toRoad })[what](); const wheel = $('steer'), aim = e => { const r = wheel.getBoundingClientRect(), x = e ? clamp((e.clientX - r.left - r.width / 2) / (r.width / 2 - 20), -1, 1) : 0, v = Math.sign(x) * Math.max(0, Math.abs(x) - .1) / .9; input.left = Math.max(0, -v); input.right = Math.max(0, v); wheel.style.setProperty('--x', x); };       // the farther from the middle, the more it steers
  wheel.addEventListener('pointerdown', e => { e.preventDefault(); wheel.setPointerCapture(e.pointerId); aim(e); }); wheel.addEventListener('pointermove', e => { if (wheel.hasPointerCapture(e.pointerId)) aim(e); }); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) wheel.addEventListener(n, () => aim()); wheel.addEventListener('contextmenu', e => e.preventDefault());
  for (const b of $('pads').querySelectorAll('button')) { const k = b.dataset.k, set = v => { input[k] = v; b.classList.toggle('held', !!v); }; b.addEventListener('pointerdown', e => { e.preventDefault(); set(1); b.setPointerCapture(e.pointerId); }); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(n, () => set(0)); b.addEventListener('contextmenu', e => e.preventDefault()); }
}
const shown = {}, text = (id, v) => { if (shown[id] !== v) { shown[id] = v; $(id).textContent = v; } }; let miniAt = 0, nameTill = 0, toolsTill = 0; const showTools = () => { toolsTill = performance.now() + 3000; };
function hud(now) {
  text('kph', String(Math.round(Math.abs(car.speed) * 3.6))); text('unit', car.speed < -.4 ? 'km/h reverse' : 'km/h'); if (car.travelled > 70) $('help').classList.add('off'); if (now - miniAt < 80) return; miniAt = now;
  const r = car.road, id = barangayAt(car.x, car.z); text('street', r && r.d < r.way.hw + 5 ? roadName(r.way) : 'Off the road'); if (shown.name !== shown.street) { shown.name = shown.street; nameTill = now + 3200; } $('street-sign').classList.toggle('off', now > nameTill); $('drive-tools').classList.toggle('off', now > toolsTill && !touch); text('where', id ? `Barangay ${W.barangays[id - 1].name}` : car.x < W.x0 + 45 || car.x > W.x1 - 45 || car.z < W.z0 + 45 || car.z > W.z1 - 45 ? 'Edge of the map' : 'Outside Tayabas City'); mini();
}
let stamp, stampN = 0;
function mini() {                                          // heading-up street map, 420 m to each side
  const cv = $('mini'), g = cv.getContext('2d'), n = cv.width, R = 420, k = n / 2 / R, S = W.seg, B = W.segB; stamp ||= new Uint32Array(S.n); stampN++; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, n, n); g.fillStyle = 'rgba(18,26,24,.62)'; g.fillRect(0, 0, n, n); g.translate(n / 2, n * .6); g.rotate(-car.h); g.scale(k, k); g.translate(-car.x, -car.z); g.lineCap = 'round';
  const Q = R * 1.65, put = new Map(), water = new Path2D(); for (let z = car.z - Q; z <= car.z + Q; z += 64) for (let x = car.x - Q; x <= car.x + Q; x += 64) {
    let c = B.cell(x, z); if (c < 0) continue; for (let i = B.start[c]; i < B.start[c + 1]; i++) { const s = B.items[i]; if (stamp[s] === stampN) continue; stamp[s] = stampN; const q = W.ways[S.way[s]].c; let p = put.get(q); if (!p) put.set(q, p = new Path2D()); p.moveTo(S.ax[s], S.az[s]); p.lineTo(S.bx[s], S.bz[s]); }
    for (let i = W.rvB.start[c]; i < W.rvB.start[c + 1]; i++) { const r = W.rv[W.rvB.items[i]]; water.moveTo(r[0], r[1]); water.lineTo(r[2], r[3]); }
  }
  g.strokeStyle = 'rgba(96,150,178,.75)'; g.lineWidth = 9; g.stroke(water); for (const q of [...put.keys()].sort((a, b) => b - a)) { g.lineWidth = q < 3 ? 21 : q < 5 ? 16 : q < 7 ? 12 : 6; g.strokeStyle = q < 3 ? '#e8c069' : q < 7 ? 'rgba(240,243,240,.88)' : 'rgba(190,184,165,.6)'; g.stroke(put.get(q)); }
  g.setTransform(1, 0, 0, 1, n / 2, n * .6); g.fillStyle = '#c23327'; g.strokeStyle = '#fff'; g.lineWidth = 4; g.beginPath(); g.moveTo(0, -20); g.lineTo(14, 16); g.lineTo(0, 8); g.lineTo(-14, 16); g.closePath(); g.stroke(); g.fill();
  const a = -car.h - Math.PI / 2, e = n / 2 - 22, m = Math.min(e / Math.max(Math.abs(Math.cos(a)), .01), e / Math.max(Math.abs(Math.sin(a)), .01)); g.setTransform(1, 0, 0, 1, n / 2 + Math.cos(a) * m, n / 2 + Math.sin(a) * m); g.fillStyle = 'rgba(18,26,24,.85)'; g.beginPath(); g.arc(0, 0, 18, 0, 7); g.fill(); g.fillStyle = '#fff'; g.font = '600 24px Barlow, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('N', 0, 2);
}
export const inside = () => ({ busy: () => pending, day, draw: () => renderer.render(scene, camera), hold: h => { held = h; car.body.visible = !h && mode === 'drive'; }, LITE, renderer, scene, camera, controls, perf, pose, setPose, flyTo, startDrive, leaveDrive, terrain, city, nature });   // for tests and the console
start().catch(e => { console.error(e); fail('Something went wrong while building the map.'); });
