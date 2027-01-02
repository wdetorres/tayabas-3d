// Loads the data, builds the scene and runs the two modes: map and drive.
import * as THREE from 'three';
import { MapControls } from 'three/addons/controls/MapControls.js';
import { Line2 } from 'three/addons/lines/Line2.js';
import { LineGeometry } from 'three/addons/lines/LineGeometry.js';
import { LineMaterial } from 'three/addons/lines/LineMaterial.js';
import { W, CLASS, PATH, raise, ground, height, nearestRoad, street, barangayAt, coverAt, wall, clamp, smooth } from './world.js';
import { makeSurfaces } from './surfaces.js';
import { U, groundTextures, satellite, initPaint, updatePaint, redrawGround, terrain, initTerrain, updateTerrain } from './ground.js';
import { city, TAKEN, resetHouseTexture, initCity, updateCity, buildLandmarks, at } from './city.js';
import { nature, initNature, updateNature, redrawNature } from './nature.js';
import { car, input, pad, buildCar, place, choose, rides, wear, mount, dismount, drive, view, follow, VIEWS, seat, gaze, lights, whole, sight as clearBehind } from './drive.js';
import { PLACES } from './places.js';
import { Q, AIR, makeRenderer, unshed, initLight, updateLight, day, bakeSky, skyBusy, lostContext, setAO, NOW, lampLight } from './light.js';
import { initRain, updateRain } from './rain.js';
import { people as folk, initPeople, updatePeople, placePeople, redrawPeople, beside as company, greet as turnTo } from './people.js';
import { initTraffic, fillTraffic, clearTraffic, updateTraffic, wanted, nearest, agents } from './traffic.js';
import { initVehicles, updateVehicles } from './vehicles.js';
import { drawMasonry } from './masonry.js';
import { lamps as church } from './landmarks/basilica.js';
import { lamps as square } from './landmarks/sights-lmtown.js';
import { lamps as chapels } from './landmarks/sights-chapels.js';
import { lamps as outside } from './landmarks/sights-lmbridges.js';
import { falls } from './landmarks/sights-river.js';
import { lamps as gardens, building } from './resort-kit.js';
import { lamps, initStreet, updateStreet } from './street.js';
import { findWay, keepUp, point, drawMini } from './nav.js';
import { initLine, showLine } from './line.js';
import { searcher } from './search.js';
import { setupReport } from './report.js';
import { setupPostcard } from './postcard.js';
import { setupPasada } from './pasada.js';
import { collected, newProgress, progress as outingProgress, outings, places as journalPlaces, stops as items } from './journal.js';
import { setupShops } from './shops.js';
import { LOOKS } from './figure.js';
import { chat, voiceOf, warm as fetchVoice } from './talk.js';
import { tier, chip, software } from './device.js';
import { posts } from './posts.js';
import { getOff, stroll, trail } from './walk.js';
import { at as file, unpack } from './files.js';
import { startSound, stopSound, silent, updateSound, mute, tune, coin, limitVoices, hasMusic, setMusic } from './sound.js';

const $ = id => document.getElementById(id), canvas = $('view'), touch = matchMedia('(pointer: coarse)').matches, thumbs = matchMedia('(pointer: coarse), (max-width: 860px)'), calm = matchMedia('(prefers-reduced-motion: reduce)');
const kept = (k, v) => { try { return v === undefined ? sessionStorage.getItem(k) : v === null ? sessionStorage.removeItem(k) : sessionStorage.setItem(k, v); } catch { return null; } };      // for this tab only; not every browser allows it
// a page that ends without a word while it is being looked at was closed by the phone, short of memory: the light version from then on in this tab
const alive = () => kept('alive', document.hidden ? null : '1'); if (touch && kept('alive')) kept('light', 2); alive(); addEventListener('pagehide', () => kept('alive', null)); addEventListener('pageshow', alive); document.addEventListener('visibilitychange', alive);
const preset = new URLSearchParams(location.search).get('q');
const want = $('light-graphics').checked ? 'light' : preset === 'light' ? null : preset, slow = v => { try { if (v) localStorage.setItem('slow', JSON.stringify([v, Date.now()])); const [n, at] = JSON.parse(localStorage.getItem('slow') || '[0,0]'); return Date.now() - at < 14 * 864e5 ? n : 0; } catch { return 0; } };      // slow: what this device could not keep up with the last time (adapt); tried again after two weeks
// after the picture was lost (gone): where it was, and lighter from then on in this tab
function recovery() {
  try {
    const p = JSON.parse(kept('back'));
    if (p && [p.x, p.z, ...(p.street ? [p.h] : [p.y, p.d, p.el, p.from])].every(Number.isFinite)) return p;
  } catch {} // A bad recovery record must not block entry.
  return null;
}
let back = recovery(); if (!back) kept('back', null);
// Use one context on desktop, including when choosing quality automatically.
// Paint the step before a potentially slow call into the graphics driver.
const desktop = !touch || /Windows/.test(navigator.userAgent);
const direct = desktop && !back && $('doors').dataset.entry === 'door-street';
const painted = () => new Promise(resolve => requestAnimationFrame(() => setTimeout(resolve, 0)));
came = -1;
loading(.31, 'Starting graphics');
await painted();
const context = desktop ? canvas.getContext('webgl2', { alpha: false, antialias: false }) : undefined;
const TIER = tier({ want, touch, gpu: want ? '' : chip(context), cores: navigator.hardwareConcurrency, memory: navigator.deviceMemory, least: Math.max(kept('light') ? +kept('light') + 1 : 0, want ? 0 : slow()) }), LITE = TIER > 1, LIGHT = TIER > 2;
if (LITE) Object.assign(Q, { low: true, shadow: 1536, reach: 90, sky: [1536, 384], pixels: 1.3e6 }); else if (TIER) Object.assign(Q, { ao: false, reach: 220, pixels: 2.1e6 });
if (LIGHT) Object.assign(Q, { smooth: false, shadow: 896, reach: 60, sky: [1024, 256], pixels: 7.5e5 });

limitVoices(LIGHT ? 4 : LITE ? 6 : 12);

// ---------- loading
const FILES = ['terrain', 'roads', 'rivers', 'buildings', 'footprints', 'barangays', 'grid-barangay', 'grid-cover', 'houses'], PACKED = ['terrain', 'buildings'];      // packed: tools/pack.mjs
// Progress by completed files, independent of compression and the size of the survey.
let loaded = 0, failed = false, raising = false;
function progress() {
  if (!failed && !raising) { came = -1; loading(.34 + .16 * loaded / (FILES.length + (desktop ? 3 : 0))); }
}
async function bytes(path, tries = 2) {                     // a connection that breaks off gets two more chances
  try {
    const r = await fetch(file(path), { priority: /satellite/.test(path) ? 'low' : 'auto' });
    if (!r.ok) throw new Error(`${path} answered ${r.status}`);
    if (!r.body || raising) return await r.blob();
    const parts = [], rd = r.body.getReader();
    for (;;) { const { done, value } = await rd.read(); if (done) return new Blob(parts); parts.push(value); progress(); }
  } catch (e) { if (!tries) throw e; await new Promise(r => setTimeout(r, 4500 / tries - 1000)); return bytes(path, tries - 1); }
}
let small; const ground2 = async big => createImageBitmap(big ? await bytes('data/satellite.avif') : small ??= await bytes('data/satellite-small.jpg'));      // the small picture of the ground is a fifth of the download and looks the same behind the first words
// Keep the connection free for the first passenger. On phones, upgrade the
// ground picture only when the visitor actually examines the map.
let ready = false, lost = false, sharper = 0, requested = LIGHT || navigator.connection?.saveData, upgraded = false;
async function finer() {
  if (requested) return;
  requested = true; sharper = 1;
  try { satellite(await ground2(true), LITE); upgraded = true; wake(); } catch {}
  finally { sharper = 0; }
}
const pause = () => new Promise(r => setTimeout(r)); let rested = 0; const rest = async () => { if (performance.now() - rested < 30) return; await pause(); rested = performance.now(); };      // between two pieces of work, so that the page never stands still for long
function fail(text) { failed = true; loadFailed(text); }

let renderer, scene, camera, controls, mode = 'map', frame = 0, awake = 90, last = 0;
async function preparedTextures() {
  const tiles = {};
  await Promise.all(['sky', 'stone', 'ground'].map(async name => {
    const image = await createImageBitmap(await bytes(`tex/${name}-v1.webp`), { colorSpaceConversion: 'none' });
    tiles[name] = Object.assign(new THREE.Texture(image), {
      minFilter: THREE.LinearFilter, generateMipmaps: false, needsUpdate: true
    });
    loaded++; progress();
  }));
  Q.prepared = tiles;
}
async function start() {
  try { renderer = makeRenderer(canvas, context); } catch { return fail('This browser cannot show the 3D map. Update it, or open this page in Chrome or Safari.'); }
  if (software(renderer.getContext())) {
    renderer.dispose();
    return fail('This browser is using software graphics. Try a browser with hardware acceleration.');
  }
  canvas.addEventListener('webglcontextlost', () => { lost = true; stopSound(); setTimeout(gone, 3000); });
  let missed = false;
  canvas.addEventListener('webglcontextrestored', () => {
    lost = false; missed ||= !ready;
    if (mode === 'drive' && !halt && !document.hidden) startSound();
  });
  const D = {}; let picture;
  try {
    loading(.34, 'Map files');
    progress();
    const jobs = FILES.map(async f => {
      D[f] = PACKED.includes(f) ? await unpack(await (await bytes(`data/${f}.bin`)).arrayBuffer(), rest) : JSON.parse(await (await bytes(`data/${f}.json`)).text());
      loaded++; progress();
    });
    picture = ground2(); picture.catch(() => {});
    if (desktop) jobs.push(preparedTextures());
    await Promise.all(jobs);
  } catch (e) { console.error(e); return fail('The map data did not load. Check your connection.'); }
  raising = true;
  const drawing = async (fraction, step) => { loading(fraction, step); await painted(); };
  await drawing(.51, 'Sky');
  scene = new THREE.Scene(); camera = new THREE.PerspectiveCamera(45, 1, 10, 60000);
  initLight(scene, camera); day('afternoon'); if (!desktop) bakeSky();
  await drawing(.54, 'Stonework');
  drawMasonry(renderer);
  await drawing(.56, 'Ground');
  makeSurfaces(renderer);
  if (desktop && LITE) {
    Q.prepared.stone.image.close();
    Q.prepared.ground.image.close();
  }
  await drawing(.58, 'Vehicles');
  scene.add(buildCar()); car.body.visible = false;
  await pause(); scene.add(initVehicles());
  const buildingCity = fraction => loading(fraction, 'Building the city');
  buildingCity(.61); await pause();
  for (const _ of raise(D)) await rest(); for (const f of FILES) delete D[f]; buildingCity(.66); await pause();
  groundTextures(); await pause(); await initPaint(renderer, LIGHT ? 512 : LITE ? 1024 : 2048, rest); await pause(); initTerrain(); scene.add(terrain.group); await pause();
  buildingCity(.71); await initCity(rest);
  buildingCity(.79); await buildLandmarks(rest); scene.add(city.group); await pause();
  buildingCity(.85); await initNature(LIGHT ? 1000 : LITE ? 1800 : 5000, renderer, rest); if (LITE) { nature.reach = LIGHT ? 330 : 420; terrain.detail = 1.2; } scene.add(nature.group); await pause(); await initPeople(rest); Q.built = true; scene.add(folk.group);
  buildingCity(.91); await pause(); initRain(scene, LITE); await pause(); await initTraffic(rest); await pause(); scene.add(initStreet(), route, ...initLine()); await pause();
  for (const o of [scene, terrain.group, city.group, nature.group]) o.matrixAutoUpdate = false;       // they stay where they are (the people's group does not); otherwise every picture works out the place of everything in them again
  controls = new MapControls(camera, canvas); Object.assign(controls, { enableDamping: true, dampingFactor: .14, zoomToCursor: true, minDistance: 45, maxDistance: 36000, maxPolarAngle: 1.5, rotateSpeed: .6 });
  controls.addEventListener('change', wake); controls.addEventListener('start', still);
  canvas.addEventListener('wheel', e => { if (mode === 'drive' || e === fed || e.ctrlKey) return; e.preventDefault(); e.stopImmediatePropagation(); roll = clamp(roll + e.deltaY * (e.deltaMode ? 30 : 1) * 2.6, -1500, 1500); rollAt = { clientX: e.clientX, clientY: e.clientY }; wake(); }, { capture: true, passive: false });       // a notch goes a good step nearer, spread over a few pictures
  for (const b of W.barangays) for (const r of b.rings) for (let i = 0; i < r.length; i += 2) { EDGE[0] = Math.min(EDGE[0], r[i]); EDGE[1] = Math.min(EDGE[1], r[i + 1]); EDGE[2] = Math.max(EDGE[2], r[i]); EDGE[3] = Math.max(EDGE[3], r[i + 1]); }
  const h = OPEN(); setPose({ ...h, d: h.d * 2.4, el: h.el + 12 * deg, from: h.from + .35 }); resize(); addEventListener('resize', resize); await pause(); if (!direct) updatePaint(0, 0, true); await pause();
  const redraw = () => { $('lost').close(); lostContext(); resetHouseTexture(); drawMasonry(renderer); redrawNature(); redrawPeople(); if (LITE && U.uSat.value) { U.uSat.value = null; ground2(upgraded).catch(() => ground2()).then(b => { satellite(b, true); wake(); }); } const t = mode === 'drive' ? car : controls.target; redrawGround(t.x, t.z); wake(); };
  // a light version let go of its shapes (shed), so it opens again at the same place: not twice in a minute, not while someone writes a report, and only when the site answers, or a phone without signal would end on an error page
  const comeBack = async () => { if ($('wrong').open) return setTimeout(comeBack, 3000); if (!await fetch(location.pathname, { method: 'HEAD', cache: 'no-store', signal: AbortSignal.timeout?.(6000) }).then(r => r.ok, () => false)) return ask(); kept('redone', Date.now()); location.reload(); };
  const ask = () => { $('lost-again').onclick = comeBack; $('lost').onclose = () => setTimeout(ask, 3000); addEventListener('online', comeBack, { once: true }); if (!$('lost').open) show('lost'); };
  const restored = () => { if (!LITE) return redraw(); lost = true; if (ready && !back) kept('back', JSON.stringify(checkpoint())); Date.now() - kept('redone') < 6e4 ? ask() : comeBack(); };
  canvas.addEventListener('webglcontextrestored', restored); if (missed) restored();   // phones drop the context in the background, and the street pictures with it
  try { if (!small) loading(.94); satellite(await picture, LITE); loading(.96, 'Getting ready'); } catch (e) { console.error(e); return fail('The map data did not load. Check your connection.'); }
  ui(); ready = true; await pause();
  if (direct) await firstStreet();
  else {
    updateTerrain(camera.position, 0, 7);
    updateCity(camera.position, LIGHT ? 2200 : LITE ? 3200 : 6500, 7);
    await pause();
  }
  await drawing(.97, 'Preparing graphics');
  await Promise.race([shaders(), new Promise(r => setTimeout(r, 8000))]);
  for (const p of renderer.info.programs) { p.getUniforms(); await rest(); }       // asking the chip about all of them in the first picture would hold the page
  if (direct) {
    await drawing(.98, 'First street');
    updateLight(true, 60, 3, 0);
    renderer.render(scene, camera);
  }
  await drawing(.99, 'First view');
  requestAnimationFrame(async t => {
    const entry = $('doors').dataset.entry;
    try {
      if (direct) $(entry).click();
      last = t; tick(t);
      if (direct) setTimeout(tune, 400);
      else { await pause(); warm(); }
    }
    catch (e) { console.error(e); return fail('Something went wrong while building the map.'); }
    if (!LITE) setTimeout(finer, 1500);
    const times = loading(1); $('loader').remove(); $('say').textContent = ''; canvas.tabIndex = 0;
    if (times) timing = measureStart(times);
    if (direct) return;
    if (back) { again(); kept('back', null); back = null; }
    else if (entry && entry !== 'resume') $(entry).click();
    else { $('welcome').classList.remove('loading', 'waiting'); $('doors').hidden = false; flyTo(OPEN(), 7000, { turn: .004 }); }
  });
}
// some devices take the picture away when graphics memory runs short, and not all give it back: open again at the same place in a lighter version. When that is not possible, say so instead of leaving a blank screen with only the names
function gone() {
  if (!renderer.getContext().isContextLost() || $('lost').open) return; if (!ready || document.hidden || $('wrong').open) return setTimeout(gone, 3000);
  const next = LITE ? 2 : 1, reopen = () => { if (!back) kept('back', JSON.stringify(checkpoint())); location.reload(); };
  if (!LIGHT && +kept('light') < next) { kept('light', next); if (+kept('light') === next) return reopen(); }       // once for each version, so it can never go round in circles
  show('lost'); $('lost-again').onclick = reopen; $('lost').onclose = () => setTimeout(gone, 3000);
}
// Only a graphics recovery reopens a trip. Normal visits still start at the welcome screen.
// Rebuild the route and shop offer from identifiers. The saved wallet stays authoritative.
function checkpoint() {
  if (!driven) return pose();
  const { x, z, h, ride } = car.left || car;
  return {
    street: true, x, z, h, ride, hour, yaw: view.yaw, tilt: view.tilt, seat: seat(),
    walker: car.foot && { x: car.x, z: car.z, h: car.h },
    map: mode === 'map' && pose(), auto: mode === 'map' ? driver : ferry,
    trip: pasada.snapshot(), dish: errand?.dish, shop: errand?.id, added: invitation?.added,
    route: goal && !goal.quiet && { x: goal.x, z: goal.z, name: goal.name, place: goal.p?.id,
      food: goal.food, outing: goal.outing, fromStall: !!goal.stall }
  };
}
function again() {
  enter();
  const inTown = p => p && Number.isFinite(p.x) && Number.isFinite(p.z) &&
    p.x >= W.x0 && p.x <= W.x1 && p.z >= W.z0 && p.z <= W.z1;
  if (!back.street) return setPose(inTown(back) && back.d > 0 ? back : OPEN());
  if (!inTown(back)) return startDrive(...DRIVE_FROM);
  startDrive(back.x, back.z, null, back.h);
  if (mode !== 'drive') return startDrive(...DRIVE_FROM);
  if (rides.includes(back.ride) && back.ride !== car.ride) choose(back.ride);
  if (HOURS.some(([name]) => name === back.hour) && back.hour !== hour) setHour(back.hour);
  const w = back.walker, r = back.route;
  if (inTown(w) && Number.isFinite(w.h) && wall(w.x, w.z).d > .1) dismount(w.x, w.z, w.h);
  if (Number.isInteger(back.seat) && VIEWS[back.seat]) seat(back.seat);
  if (Number.isFinite(back.yaw) && Number.isFinite(back.tilt)) {
    view.yaw = back.yaw; view.tilt = back.tilt; view.fresh = true;
  }
  if (!pasada.restore(back.trip)) {
    if (back.dish) errand = shops.door(back.dish, back.shop) || shops.door(back.dish);
    if (r?.food && errand) fetchFrom(errand.dish, errand);
    else if (inTown(r) && !r.food && typeof r.name === 'string') {
      lead({ x: r.x, z: r.z, name: r.name, look: PLACES.find(p => p.id === r.place), outing: !!r.outing });
      if (goal && w && r.fromStall) goal.stall = { x: w.x, z: w.z };
    }
    const state = pasada.afternoon();
    if (state.done.includes(back.added)) afternoonStep({ ...state, added: back.added, key: 'afternoon' });
  }
  if (goal && back.auto) ride(true);
  if (inTown(back.map) && [back.map.d, back.map.el, back.map.from, back.map.y].every(Number.isFinite)) {
    leaveDrive(); still(); setPose(back.map);
  }
}

// A direct start can skip the aerial map and its descent.
// Prepare the nearest blocks in small batches while the loading screen is up.
const driveReach = LIGHT ? 700 : LITE ? 1300 : 2600;
async function firstStreet() {
  const [x, z, , h] = DRIVE_FROM, y = ground(x, z) + 3;
  camera.position.set(x, y, z);
  camera.lookAt(x + Math.sin(h), y, z - Math.cos(h));
  camera.near = .3;
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
  U.uMap.value = 0;
  updatePaint(x, z, true);
  await painted();
  car.body.visible = folk.group.visible = nature.near = true;
  for (let i = 0; i < 8; i++) {
    updateTerrain(camera.position, 0, 5);
    updateCity(camera.position, driveReach, 5);
    await pause();
    updateNature(x + Math.sin(h) * 180, z - Math.cos(h) * 180, true, 5, camera);
    updateStreet(x, z, 0, 5);
    await painted();
  }
}
// what only a drive shows is hidden on the map: have its shaders made in the background now, not all at once on the first metre
function warm() { car.body.visible = folk.group.visible = true; renderer.render(scene, camera); car.body.visible = folk.group.visible = false; setTimeout(tune, 400); shaders(); }
function shaders() { const t = LITE ? null : new THREE.WebGLRenderTarget(1, 1); renderer.setRenderTarget(t); const made = renderer.compileAsync(scene, camera).catch(() => {}); renderer.setRenderTarget(null); t?.dispose(); return made; }

// ---------- map camera: a point on the ground, a distance, a height angle and the compass side the camera stands on
const deg = Math.PI / 180, wake = () => { awake = 45; };
const WHOLE = () => { const wide = innerWidth / innerHeight || 1; return { x: 2300, z: 800, d: wide > 1 ? 21500 : Math.min(35500, 24500 / Math.max(wide, .62)), el: (wide > 1 ? 26 : 40) * deg, from: (wide > 1 ? 160 : 118) * deg }; };
const HOME = () => ({ x: -20, z: -8, d: innerWidth > innerHeight ? 330 : 430, el: (innerWidth > innerHeight ? 15 : 11) * deg, from: 112 * deg });   // over the square: the front of the church, and Mount Banahaw 11 km behind it
const OPEN = () => innerWidth > innerHeight ? { x: -75, z: -95, d: 250, el: 8 * deg, from: 160 * deg } : { x: -72, z: -110, d: 285, el: 8 * deg, from: 169 * deg };      // the opening: the church in the late sun, sky above it for the name
const EDGE = [0, 0, 0, 0], FLAT = 88.9 * deg;                                                             // the city's outermost points; as good as straight down
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
function pose() { const o = camera.position.clone().sub(controls.target), d = o.length(); return { x: controls.target.x, z: controls.target.z, y: controls.target.y, d, el: Math.asin(clamp(o.y / d, -1, 1)), from: Math.atan2(o.x, -o.z) }; }
function setPose(p) { const y = p.y ?? ground(p.x, p.z); controls.target.set(p.x, y, p.z); camera.position.set(p.x + Math.sin(p.from) * Math.cos(p.el) * p.d, y + Math.sin(p.el) * p.d, p.z - Math.cos(p.from) * Math.cos(p.el) * p.d); lift(); camera.lookAt(controls.target); }
let roof = 3;
function lift(dt = 0) {                                    // over the ground, over the roofs (the church is the tallest of them), and gliding up to a roof instead of jumping
  const c = camera.position, x = clamp(c.x, W.x0, W.x1), z = clamp(c.z, W.z0, W.z1), g = height(x, z); if (c.y > g + 60) { roof = 3; return; }
  const w = flight?.low ? null : wall(x, z, false), top = !w ? 2 : Math.hypot(x + 77, z + 58) < 75 ? 34 : w.d < 9 ? (W.bld[w.i]?.h || 9) + 4 : 6; roof += (top - roof) * (dt ? Math.min(1, dt * 7) : 1); if (c.y < g + roof) c.y = g + roof;
}
let roll = 0, rollAt = null, fed = null, flight = null, orbit = 0, flat = false, held = null, pending = 1; const still = () => { flight = null; orbit = 0; }, keys = new Set(), push = [0, 0, 0, 0, 0];   // orbit: how fast it turns round a landmark; flat: seen from straight above; push: how strongly the keys move the map now
                                                             // held: a fixed camera for test pictures
function flyTo(p, ms = 1700, then) {
  still(); const a = pose(), b = { ...a, ...p }; if (flat) b.el = FLAT; if (p.y == null) b.y = ground(b.x, b.z); b.from = a.from + wrap(b.from - a.from); const hop = Math.hypot(b.x - a.x, b.z - a.z);
  if (calm.matches || document.hidden) { setPose(b); wake(); return then?.end?.(); } flight = { a, b, t: 0, ms: ms * clamp(.6 + hop / 9000, .6, 1.6), top: Math.log(Math.max(a.d, b.d, hop * .9)), ...then }; wake();
}
function stepFlight(dt) {
  const f = flight; f.t = Math.min(1, f.t + dt * 1000 / f.ms); const e = f.t < .5 ? 4 * f.t ** 3 : 1 - (2 - 2 * f.t) ** 3 / 2, L = (k) => f.a[k] + (f.b[k] - f.a[k]) * e, la = Math.log(f.a.d), lb = Math.log(f.b.d), base = la + (lb - la) * e, peak = Math.max(0, f.top - Math.max(la, lb));
  setPose({ x: L('x'), z: L('z'), y: L('y'), el: L('el'), from: L('from'), d: Math.exp(base + peak * 4 * e * (1 - e)) }); if (f.t === 1) { flight = null; orbit = f.turn || 0; f.end?.(); } wake();
}
const MOVE = { ArrowRight: [0, 1], ArrowLeft: [0, -1], ArrowUp: [1, 1], ArrowDown: [1, -1], '-': [2, 1], '+': [2, -1], '=': [2, -1], '.': [3, 1], ',': [3, -1], PageUp: [4, 1], PageDown: [4, -1] };
function steer(dt) {                                       // held keys: right, forward, away, round, up
  const go = [0, 0, 0, 0, 0]; for (const k of keys) { const [i, s] = MOVE[k]; go[i] += s; } push.forEach((v, i) => { push[i] += (go[i] - v) * (calm.matches ? 1 : Math.min(1, dt * 9)); if (!go[i] && Math.abs(push[i]) < .01) push[i] = 0; }); if (!push.some(Boolean)) return;
  const p = pose(), f = p.from + Math.PI, s = p.d * .8 * dt, [r, u] = push; setPose({ ...p, x: p.x + (Math.cos(f) * r + Math.sin(f) * u) * s, z: p.z + (Math.sin(f) * r - Math.cos(f) * u) * s, d: clamp(p.d * Math.exp(push[2] * 1.5 * dt), 45, 36000), from: p.from + push[3] * 1.1 * dt, el: flat ? p.el : clamp(p.el + push[4] * .8 * dt, 4.1 * deg, 88 * deg) }); wake();
}
function mapStep(dt) {
  if (roll) { const part = calm.matches || Math.abs(roll) < 4 ? roll : roll * (1 - Math.exp(-11 * dt)); roll -= part; canvas.dispatchEvent(fed = new WheelEvent('wheel', { ...rollAt, deltaY: part, cancelable: true })); wake(); }
  if (flight) stepFlight(dt); else {
    if (flat) controls.maxPolarAngle = Math.max(Math.PI / 2 - FLAT, Math.min(controls.maxPolarAngle, Math.PI / 2 - pose().el) - dt * 2); controls.update(); if (orbit) { const p = pose(); setPose({ ...p, from: p.from + dt * orbit }); wake(); } steer(dt);
    const t = controls.target, x = clamp(t.x, EDGE[0], EDGE[2]), z = clamp(t.z, EDGE[1], EDGE[3]), dy = (ground(x, z) - t.y) * Math.min(1, dt * 8);
    camera.position.x += x - t.x; camera.position.z += z - t.z; camera.position.y += dy; t.set(x, t.y + dy, z); if (Math.abs(dy) > .05) wake(); lift(dt); camera.lookAt(t);
  }
  const d = camera.position.distanceTo(controls.target); const over = camera.position.y - ground(clamp(camera.position.x, W.x0, W.x1), clamp(camera.position.z, W.z0, W.z1)); camera.near = clamp(Math.min(d * .02, over * .25), 1, 300); camera.far = d * 2 + 45000; camera.fov = Math.abs(camera.fov - 45) < .1 ? 45 : camera.fov + (45 - camera.fov) * Math.min(1, dt * 4);
  const el = Math.asin(clamp((camera.position.y - controls.target.y) / d, -1, 1)), low = room[1] ? 0 : innerHeight * -.16 * (1 - smooth((el - 14 * deg) / (22 * deg))); slid.forEach((v, i) => { const to = room[i] + (i ? low : 0); slid[i] = Math.abs(to - v) < .3 || calm.matches ? to : v + (to - v) * Math.min(1, dt * 6); if (slid[i] !== to) wake(); }); offset(1); return d;       // looking far, the horizon gets the upper part of the screen
}

// ---------- every frame
let lod = 0, blend = null, pausedFrames = 0; const perf = { list: [], busy: 0, at: 0, step: 0, ratio: 1, max: 1, cap: 0, trial: null, calm: 0, wait: 2, work: 0, bad: 0, full: 0, eased: false, gap: LITE ? 10 : 0 }, SHARP = [1, .82, .66, ...(LIGHT ? [] : [.58])], WORK = [1, .75, .55];      // gap: milliseconds between two pictures at least: a light version never draws 120 a second, which only costs battery
const beside = () => innerWidth > 860 || innerHeight <= 520 && innerWidth >= 600;              // the panel stands at the side; otherwise it is a sheet at the bottom (style.css)
const room = [0, 0], slid = [0, 0], offset = k => { if (k && (slid[0] || slid[1])) camera.setViewOffset(innerWidth, innerHeight, slid[0] * k, slid[1] * k, innerWidth, innerHeight); else { camera.clearViewOffset(); camera.updateProjectionMatrix(); } };
function frameView() {                                     // keep the subject in the part of the screen the panels leave free
  const side = beside(), up = !$('panel').hidden; room[0] = side && up ? -$('panel').offsetWidth / 2 : 0; room[1] = !side && up ? innerHeight * .22 : 0; wake();
}
function resize() { fitGuide(); perf.max = Math.min(devicePixelRatio || 1, 2, Math.sqrt(Q.pixels / (innerWidth * innerHeight))); perf.ratio = perf.max * SHARP[perf.step]; miniN = 0; renderer.setPixelRatio(perf.ratio); renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; frameView(); if (mode === 'drive') { camera.clearViewOffset(); camera.updateProjectionMatrix(); } else { slid[0] = room[0]; slid[1] = room[1]; } }
const setRatio = r => { perf.ratio = r; renderer.setPixelRatio(r); renderer.setSize(innerWidth, innerHeight, false); };
// fewer pixels, or things closer by, only when that really makes frames faster; some screens are simply capped at 30 a second. When nothing helps enough, the next visit starts a version lighter: never a reload
const ease = k => { perf.work = k; if (LITE) nature.reach = (LIGHT ? 330 : 420) * WORK[k]; Q.reach = perf.shade * WORK[k]; };
function adapt(ms, now, loading) {
  if (perf.mode !== mode) { perf.mode = mode; perf.list = []; perf.busy = 0; perf.at = now + 5000; perf.trial = null; perf.gap = LITE ? 10 : 0; } if (now < perf.at) return;      // the first seconds of the map and of a ride are all loading
  perf.list.push(ms); if (loading) perf.busy++; const n = perf.list.length; if (now - perf.at < (perf.avg > 24 ? 2500 : 5000) || n < 20) return; const m = Math.ceil(n * .8), avg = perf.list.sort((a, b) => a - b).slice(0, m).reduce((a, b) => a + b) / m, skip = perf.busy > n / 2 && avg < 40; perf.list = []; perf.busy = 0; perf.at = now; if (skip) return;      // the mean without the slowest fifth, so single hitches do not count; loading work is not slowness, though it never takes 40 ms by itself
  const was = perf.trial, set = k => { perf.step = k; setAO(Q.ao && k < 2); setRatio(perf.max * SHARP[k]); }; perf.shade ??= Q.reach; perf.avg = avg; perf.trial = null;
  if (was && avg > was * .92) { if (perf.eased) { ease(perf.work - 1); perf.full = was; } else { perf.cap = was; set(perf.step - 1); } }
  else if (perf.gap > 20 && avg < 36) { if (++perf.calm > 24) { perf.calm = 0; perf.gap = 10; } }      // about once a minute it tries full speed again: the phone may only have been busy
  else if (avg > Math.max(19, perf.cap * 1.25) && perf.step < SHARP.length - 1) { perf.trial = avg; perf.eased = false; perf.calm = 0; perf.wait *= 2; set(perf.step + 1); }
  else if (avg > Math.max(24, perf.full * 1.25) && perf.work < 2) { perf.trial = avg; perf.eased = true; perf.calm = 0; perf.wait *= 2; ease(perf.work + 1); }
  else if (LITE && avg > 24) perf.gap = 28;      // nothing left to take away: an even 30 a second looks calmer than 25 to 40 in turns
  else if (avg < 17.5 && (perf.step || perf.work) && ++perf.calm > perf.wait) { perf.calm = 0; if (perf.work) ease(perf.work - 1); else set(perf.step - 1); }
  perf.bad = avg > 40 && !perf.trial ? perf.bad + 1 : 0; if (perf.bad === 8 && !want && !LIGHT) slow(TIER + 1);
}
// Count completed game frames, including stalls. Avoid reporting a slow run
// when the player paused or switched tabs during the eight-second sample.
let timing;
function measureStart(times) {
  const report = $('start-report'), start = times.at(-1)[1], seconds = ms => (ms / 1000).toFixed(1) + ' s';
  let slowest = '', longest = 0, early = 0, late = 0;
  for (let i = 1; i < times.length; i++) {
    const [name, at] = times[i - 1], ms = times[i][1] - at;
    if (ms > longest) { longest = ms; slowest = name; }
  }
  const quality = ['Full', 'Medium', 'Low', 'Light'][TIER];
  report.textContent = quality + ' · Loaded in ' + seconds(start - times[0][1]) + '\nSlowest step · ' + slowest + ' (' + seconds(longest) + ')';
  report.hidden = false;
  const cancel = () => {
    document.removeEventListener('visibilitychange', cancel);
    timing = null;
  };
  document.addEventListener('visibilitychange', cancel);
  return () => {
    if (halt || mode !== 'drive') return cancel();
    const elapsed = performance.now() - start;
    if (elapsed <= 3000) early++;
    if (elapsed >= 5000 && elapsed <= 8000) late++;
    if (elapsed >= 8000) {
      report.textContent += '\n0–3 s · ' + Math.round(early / 3) + ' fps     5–8 s · ' + Math.round(late / 3) + ' fps';
      cancel();
    }
  };
}
function tick(now) {
  requestAnimationFrame(tick); const ms = now - last, dt = Math.min(ms / 1000, .1); if (ms && ms < perf.gap) return; last = now;
  if (lost) return; // Freeze the ride as soon as the picture disappears.
  const driving = mode === 'drive'; padKeys();
  // Menus do not need a new street picture every frame. Keep controller input,
  // settings previews, resizes, the moving workshop and context recovery alive.
  if (driving && halt && !$('mine').open && !staged && !skyBusy() && !held) {
    if (pausedFrames++ >= 2 && awake < 45) return;
  } else pausedFrames = 0;
  if (!driving && !flight && awake <= 0) { controls.update(); if (awake <= 0) return; } awake--; frame++;
  let d, fx, fz;
  if (driving && halt) { fx = car.x; fz = car.z; d = 60; } else if (driving) {        // a menu or the large map is open: everything waits
    car.horn = car.foot ? 0 : horn || pad.horn || input.horn || 0; car.bump = Math.max(car.bump, updateTraffic(dt, car, wanted(car, LITE, busy()))); if (car.foot) stroll(dt); else { chauffeur(dt); drive(dt); } pasada.step(dt); noteVisit(dt); shops.step(dt, car.x, car.z, placePeople); updatePeople(dt, car, AIR.uNight.value, Math.round((LITE ? 18 : 60) * WORK[perf.work])); car.foot ? trail(camera, dt) : follow(camera, dt); frameArrival(); hear(dt); fx = car.x; fz = car.z; d = 60;
    if (blend) { blend.t = Math.min(1, blend.t + dt / 1.8); const e = 1 - (1 - blend.t) ** 4 * (1 + 4 * blend.t), p = camera.position.clone(); camera.position.lerpVectors(blend.p, p, e).y = Math.max(blend.p.y + (p.y - blend.p.y) * e ** 3, p.y); camera.lookAt(V.lerpVectors(blend.look, view.look, e)); { const to = camera.fov; camera.fov = blend.fov + (to - blend.fov) * e; offset(1 - e); camera.fov = to; } if (blend.t > .55 && U.uMap.value) { U.uMap.value = 0; updatePaint(car.x, car.z, true); } if (blend.t === 1) { blend = null; slid.fill(0); } }      // over the roofs first, then down to the street
  } else { d = mapStep(dt); if (LITE && !requested && !$('top').hidden && !flight && d < 1500) finer(); fx = controls.target.x; fz = controls.target.z; if (!U.uMap.value && !(flight?.low && flight.t < .3)) { U.uMap.value = 1; updatePaint(fx, fz, true); } }
  if (!driving || !halt) showLine(driving && !held && !document.body.classList.contains('clean') ? way : null, dt, pasada.now?.is !== 'ride', !!goal?.dark);      // a passenger says where to stop
  if (halt && driving && !held) stage(dt); if (held) { camera.clearViewOffset(); camera.position.set(...held.p); camera.fov = held.fov; camera.near = 1; camera.far = 32000; camera.lookAt(...held.look); camera.updateProjectionMatrix(); }
  camera.updateMatrixWorld(); updateVehicles(camera, driving && !halt ? dt : 0); const c = camera.position, low = c.y - ground(clamp(c.x, W.x0, W.x1), clamp(c.z, W.z0, W.z1));
  updatePaint(fx, fz, false, d); lod = updateTerrain(c, frame, driving ? 4 : 7);
  const more = updateCity(c, driving ? driveReach * WORK[perf.work] : (LIGHT ? 2200 : LITE ? 3200 : 6500), driving ? 3 : 7), trees = updateNature(driving ? fx + Math.sin(car.h) * 180 : fx, driving ? fz - Math.cos(car.h) * 180 : fz, driving || d < 2600, driving ? 3 : 7, camera);
  const walls = updateStreet(fx, fz, driving ? 0 : d, driving ? 2 : 5); lampLight([...lamps, ...church, ...square, ...chapels, ...outside, ...gardens], driving ? fx + Math.sin(car.h) * 16 : fx, driving ? fz - Math.cos(car.h) * 16 : fz); nature.near = folk.group.visible = driving || !!flight?.low; pending = lod + more + trees + walls + building() + (blend || flight ? 1 : 0) + skyBusy() + sharper; if (pending > sharper) awake = Math.max(awake, 12); updateLight(driving && !blend, d, low, calm.matches ? 0 : now / 1000);
  updateRain(camera, driving ? car.vx : 0, driving ? car.vz : 0); if (!calm.matches) nature.time.value = now / 1000;
  if (!halt && ms < 400 && !document.hidden) adapt(ms, now, lod || more || trees || walls);   // resizing clears the canvas, so do it before drawing
  renderer.render(scene, camera); if (driving) hud(now); labels(driving, d); timing?.();
}

// ---------- labels
const marks = [], roadLabels = [], V = new THREE.Vector3(); let chosen = null, pin = null, seen = null, taken = [];      // seen: the landmark on the card; taken: what the panels cover
const unmark = m => { marks.splice(marks.indexOf(m), 1); m.el.remove(); };
function mark(cls, text, x, z, up, rank, click) { const el = document.createElement('div'); el.className = cls; el.textContent = text; $('labels').append(el); const m = { el, cls, text, click, x, z, y: ground(x, z) + up, rank, w: 0, on: false }; marks.push(m); return m; }
function screen(x, y, z) { V.set(x, y, z).project(camera); return V.z > 1 || V.z < -1 ? null : [(V.x * .5 + .5) * innerWidth, (.5 - V.y * .5) * innerHeight]; }
const NEAR = [['Lucban', 14.1133, 121.5569], ['Sariaya', 13.9636, 121.5256], ['Lucena City', 13.9373, 121.6172], ['Pagbilao', 13.972, 121.687]];      // the towns around, only to find one's way
function wants(m, d, far, driving) {                       // the names that belong to this height: the city, the town, the street
  if (m.hail) return driving && far > 3 && far < 130;
  if (driving) return m.goal && !goal?.dark && far > (m.near ? 3 : 12) && !way?.turns.some(t => !t.soft && t.s > way.at + 2);       // in the street only a mark over the goal once it lies straight ahead, no names
  if (m.goal || m.me) return true;
  if (m.cls === 'l-place') return m.p !== seen && m.p !== goal?.p && (group ? inSet(m.p, group) : m.p.id === 'banahaw' || far < d * 3 + 1200 && (m.p.top || d < 450));      // the set that is open; otherwise what one must see, and close by everything
  if (m.cls === 'l-area') return m === chosen || (m.b.km2 < .25 ? d > 450 && d < 1700 : d > 900 && (d < 5000 || d < 13000 && m.b.km2 > 2.4 || m.b.km2 > 5.5 || m.b.pop > 5000));
  return m.cls === 'l-road' ? d < 1900 && camera.position.y - controls.target.y > d * .2 : m.cls === 'l-town' ? d > 2400 : m.cls === 'l-near' ? d > 6000 : true;
}
const boxOf = id => { const r = $(id).getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2, r.width / 2, r.height / 2]; };
function covered() {                                       // the screen that is not free for names: the panels, and the landmark that was picked
  taken = [...['brand', 'to-street', 'menu-open', 'wrong', 'panel', 'dock', 'zoom', 'credit', 'corner', 'help', 'fare', 'wallet', 'act'].map($).filter(e => e.checkVisibility({ visibilityProperty: true, opacityProperty: true })), ...$('pads').children].map(e => e.getBoundingClientRect()).filter(r => r.width).map(r => [r.x + r.width / 2, r.y + r.height / 2, r.width / 2, r.height / 2]);
}
function hiddenByHill(m) { const c = camera.position; for (let i = 1; i < 14; i++) { const t = i / 14; if (ground(c.x + (m.x - c.x) * t, c.z + (m.z - c.z) * t) > c.y + (m.y - c.y) * t + 6) return true; } return false; }
function labels(driving, d) {
  const sort = frame % 6 === 1; if (sort) { if (!driving) streets(d); if (!driving || frame % 48 === 1) covered(); const boxes = [...taken], all = marks.concat(roadLabels.filter(r => r.live)), first = m => m.rank - (m.on ? m.rank < 10 ? .3 : .9 : 0); all.sort((a, b) => first(a) - first(b));       // a name on the screen keeps its place against an equal one
    if (seen && !driving) { const [x, z] = at(...seen.at), s = screen(x, ground(x, z) + 8, z), r = seen.d * .2 * innerHeight / (.83 * d); if (s) boxes.push([s[0], s[1], r, r * .8]); }
    for (const m of all) {
      let ok = true; const far = Math.hypot(m.x - camera.position.x, m.z - camera.position.z);
      ok = wants(m, d, far, driving);
      if (ok && m.goal && m.bare !== driving) { m.bare = driving; m.el.textContent = driving ? '' : m.text; m.el.classList.toggle('bare', driving); m.w = 0; }
      const s = ok && screen(m.x, m.y, m.z); if (s && m.turned) { const q = screen(m.x + m.dx * 10, m.y, m.z + m.dz * 10); m.px = q ? Math.hypot(q[0] - s[0], q[1] - s[1]) / 10 : 0; m.cos = q ? Math.abs(q[0] - s[0]) / (m.px * 10 || 1) : 1; } ok = !!s && (!m.turned || m.len * (m.px || 0) > (m.w || 90) * .5) && s[0] > -80 && s[0] < innerWidth + 80 && s[1] > -30 && s[1] < innerHeight + 30 && (m.p?.id === 'banahaw' || !hiddenByHill(m));
      if (ok) { if (!m.w) { m.w = m.el.offsetWidth; m.h = m.el.offsetHeight; } const r = m.turned ? [(m.w * m.cos + m.h * Math.sqrt(1 - m.cos ** 2)) / 2 + 3, (m.w * Math.sqrt(1 - m.cos ** 2) + m.h * m.cos) / 2 + 3] : [m.w / 2 + 5, m.h / 2 + (m.cls === 'l-place' ? 14 : 5)], cy = m.cls === 'l-place' ? s[1] - 21 : s[1]; if (m.on) { r[0] -= 3; r[1] -= 3; } ok = s[0] > r[0] - 4 && s[0] < innerWidth - r[0] + 4 && cy > r[1] - 4 && (m.near || !boxes.some(b => Math.abs(b[0] - s[0]) < b[2] + r[0] && Math.abs(b[1] - cy) < b[3] + r[1])); if (ok) boxes.push([s[0], cy, ...r]); }
      if (ok !== m.on) { m.on = ok; m.el.classList.toggle('on', ok); }
    } }
  for (const m of marks.concat(roadLabels)) if (m.on) { const s = screen(m.x, m.y, m.z); if (!s) continue; let a = ''; if (m.turned) { const q = screen(m.x + m.dx * 10, m.y, m.z + m.dz * 10); if (q) { let t = Math.atan2(q[1] - s[1], q[0] - s[0]); if (t > Math.PI / 2) t -= Math.PI; if (t < -Math.PI / 2) t += Math.PI; if (m.on && Math.abs(t) > 1.35 && t * m.turned < 0) t -= Math.sign(t) * Math.PI; m.turned = t || 1e-6; a = ` rotate(${t.toFixed(3)}rad)`; } } m.el.style.transform = `translate(${s[0].toFixed(1)}px,${s[1].toFixed(1)}px) translate(-50%,${m.cls === 'l-place' ? 'calc(-100% - 18px)' : '-50%'})${a}`; }
}
function streets(d) {                                      // names of the streets closest to the middle of the view, from high up only of the bigger ones
  const live = new Map(roadLabels.filter(r => r.live).map(r => [r.text, r.s])), most = Math.round((d > 1100 ? 9 : 18) * Math.min(1, innerWidth / 900 + .25)), best = new Map(), t = controls.target, R = Math.min(d * .7, 700), S = W.seg, B = W.segB;
  if (d < 1900) for (let z = t.z - R; z <= t.z + R; z += 64) for (let x = t.x - R; x <= t.x + R; x += 64) { const c = B.cell(x, z); if (c < 0) continue; for (let k = B.start[c]; k < B.start[c + 1]; k++) { const s = B.items[k], o = W.ways[S.way[s]]; if (!o.name || o.c > (d > 1100 ? 4 : 7) || S.len[s] < 9) continue; const mx = (S.ax[s] + S.bx[s]) / 2, mz = (S.az[s] + S.bz[s]) / 2, q = Math.hypot(mx - t.x, mz - t.z) - Math.min(S.len[s], 60) - (live.get(o.name) === s ? R * .35 : 0); const b = best.get(o.name); if (!b || q < b.q) best.set(o.name, { q, s, mx, mz, c: o.c }); } }
  const list = [...best].sort((a, b) => a[1].c * 60 + a[1].q - b[1].c * 60 - b[1].q).slice(0, most);
  while (roadLabels.length < 26) { const m = mark('l-road', '', 0, 0, 0, 50); marks.pop(); m.turned = true; roadLabels.push(m); }
  const free = roadLabels.filter(r => !r.live || !list.some(([n]) => n === r.text)); for (const r of free) { r.live = false; if (r.on) { r.on = false; r.el.classList.remove('on'); } }
  list.forEach(([name, b], i) => { let r = roadLabels.find(q => q.text === name && q.live); if (!r) { r = free.pop(); if (!r) return; r.text = name; r.el.textContent = name; r.w = 0; r.live = true; } if (r.s !== b.s) { r.s = b.s; r.len = S.len[b.s]; r.x = b.mx; r.z = b.mz; r.y = height(b.mx, b.mz) + .5; r.dx = (S.bx[b.s] - S.ax[b.s]) / S.len[b.s]; r.dz = (S.bz[b.s] - S.az[b.s]) / S.len[b.s]; } r.rank = 50 + i; });
}

// ---------- card, search and buttons
const people = n => n.toLocaleString('en'), roadName = o => o.name || `Unnamed ${CLASS[o.c].toLowerCase()}`;
let spot = null, trial = null, goal = null, way = null, driven = false;                                       // spot: what the card is about; trial: the way there; goal, way: where the player is being led, and how
const span = m => m < 995 ? `${Math.round(m / 10) * 10} m` : `${(m / 1000).toFixed(1)} km`, from = () => driven ? [car.x, car.z, null, car.h] : DRIVE_FROM;
// one panel, with one thing in it: 'search', 'places' (the set that is open), 'card', or nothing
const MUST = 'Must see', SETS = [MUST, 'Bridges', 'Churches', 'Old town', 'Daily life', 'Nature and food'], inSet = (p, s) => s === MUST ? !!p.top : p.group[0] === s, setOf = s => s === MUST ? PLACES.filter(p => p.top).sort((a, b) => a.top - b.top) : PLACES.filter(p => inSet(p, s)); let group = null;
function panel(what) { for (const id of ['search', 'places', 'card']) $(id).hidden = id !== what; $('panel').hidden = !what; document.body.classList.toggle('open', !!what); frameView(); }
function setGroup(s) { group = s; for (const b of $('dock').querySelectorAll('[aria-pressed]')) b.setAttribute('aria-pressed', b.textContent === s); wake(); }
const shut = () => { closeCard(); setGroup(null); panel(null); canvas.focus({ preventScroll: true }); };
function openSet(s) {                                       // its list, its names on the map, and the map far enough back to hold them; far Banahaw is seen from anywhere
  closeCard(); setGroup(s); const list = setOf(s), h = Object.assign(document.createElement('h2'), { textContent: s, tabIndex: -1 });
  $('places').replaceChildren(h, ...list.map(p => { const b = Object.assign(document.createElement('button'), { type: 'button', textContent: p.short, onclick: () => { showPlace(p); $('card-title').focus({ preventScroll: true }); } }); b.dataset.id = p.id; b.append(Object.assign(document.createElement('span'), { textContent: p.group[1] })); return b; })); panel('places'); $('places').scrollTop = 0;
  const [X, Z] = [0, 1].map(i => list.filter(p => p.id !== 'banahaw').map(p => at(...p.at)[i])), span = Math.hypot(Math.max(...X) - Math.min(...X), Math.max(...Z) - Math.min(...Z)); flyTo({ x: (Math.max(...X) + Math.min(...X)) / 2, z: (Math.max(...Z) + Math.min(...Z)) / 2, d: span * (beside() ? 1.25 : 2) + 350, el: 48 * deg });
}
function card(title, sub, body, note, x, z, look) {      // the first sentence; the others only for who asks
  const [lead = '', ...more] = (body || '').split(/(?<=[a-z\d]\.) /), rest = more.join(' ');
  $('say').textContent = sub ? `${title}. ${sub}` : title; $('card-title').textContent = title; $('card-sub').textContent = sub || ''; $('card-body').textContent = lead; $('card-note').textContent = note || ''; $('card-rest').textContent = rest; $('card-more').hidden = !note && !rest; $('card-more').open = false; spot = { x, z, look, name: title };
  const to = stop(x, z, look), [a, b] = from(); trial = to && findWay(a, b, to.x, to.z); $('card-far').textContent = trial ? span(trial.L) : ''; $('card-way').hidden = !trial; $('card-drive').hidden = !to; $('card-go').hidden = !to;
  $('card-list').hidden = $('card-walk').hidden = !look; if (look) { const list = setOf(group), i = list.indexOf(look), step = (id, k) => { $(id).onclick = () => { showPlace(list[i + k]); if ($(id).disabled) $('card-title').focus({ preventScroll: true }); else $(id).focus({ preventScroll: true }); }; $(id).disabled = !list[i + k]; }; $('card-list').textContent = `${group}, ${i + 1} of ${list.length}`; $('card-list').onclick = () => { const s = group; openSet(s); $('places').firstElementChild.focus({ preventScroll: true }); }; step('card-prev', -1); step('card-next', 1); }
  panel('card'); $('card').scrollTop = 0; trace();
}
function closeCard() { if (!$('card').hidden) panel(null); $('find').value = ''; trial = spot = null; trace(); U.uSel.value = -1; if (chosen) { chosen.el.classList.remove('pick'); chosen.w = 0; chosen.rank = chosen.home; chosen = null; } seen = null; orbit = 0; if (flight) flight.turn = 0; if (pin) { unmark(pin); pin = null; } wake(); }
function showPlace(p) { closeCard(); if (!group || !inSet(p, group)) setGroup(p.top ? MUST : p.group[0]); const [x, z] = at(...p.at); seen = p; card(p.short, p.group[1], p.fact, [p.name !== p.short && `${p.name}.`, p.year && !/^Year/.test(p.year) && `${p.year}.`, p.look].filter(Boolean).join(' '), x, z, p); flyTo({ x, z, d: p.d * (innerWidth < 700 ? 1.5 : 1.15), el: (p.id === 'banahaw' ? 14 : 27) * deg, from: p.from * deg }, 1700, { turn: .07 }); }
function showArea(i, fly = true) { closeCard(); setGroup(null); const b = W.barangays[i], m = b.mark, [x, z] = b.at; U.uSel.value = i + 1; chosen = m; m.el.classList.add('pick'); m.w = 0; m.rank = -1; card(`Barangay ${b.name}`, `${people(b.pop)} people in 2020, ${b.km2 < 1 ? b.km2.toFixed(2) : b.km2.toFixed(1)} km²`, '', b.src === 'osm' ? '' : 'The border comes from a national file and is approximate.', x, z); if (fly) flyTo({ x, z, d: Math.sqrt(b.km2) * 2100 + 500, el: 45 * deg }); wake(); }
function about(x, z, fly, house = -1) {                      // what stands at a point: a landmark, or its name and what is below that
  const w = house >= 0 && W.bld[house], p = !fly && PLACES.find(p => { const [a, b] = at(...p.at); return Math.hypot(a - x, b - z) < (w ? 16 : 9) || w && !w.gone && inRing(w.ring, a, b); }); if (p) return { p };
  const river = !fly && !w && waterAt(x, z), r = nearestRoad(x, z, fly ? 200 : 60, PATH), id = barangayAt(x, z), b = id && W.barangays[id - 1], where = b ? `Barangay ${b.name}` : 'Outside Tayabas City'; if (r && fly) { x = r.x; z = r.z; }
  const [title, sub] = w ? [r ? `Building on ${roadName(r.way).replace(/^Unnamed/, 'an unnamed')}` : 'Building', where] : river ? [river, where] : r ? [roadName(r.way), `${CLASS[r.way.c]}${r.way.bridge ? ' bridge' : ''}, ${where}`] : [where, b ? `${people(b.pop)} people in 2020` : ''];
  return { x, z, title, sub, where };
}
function showSpot(x, z, fly, house) {
  const q = about(x, z, fly, house); if (q.p) return showPlace(q.p);
  closeCard(); setGroup(null); pin = mark('l-pin', '', q.x, q.z, 1, -2); card(q.title, q.sub, '', '', q.x, q.z); if (fly) flyTo({ x: q.x, z: q.z, d: 620, el: 45 * deg }); wake();
}
const inRing = (q, x, z) => { let on = false; for (let i = 0, j = q.length - 2; i < q.length; j = i, i += 2) if (q[i + 1] > z !== q[j + 1] > z && x < (q[j] - q[i]) * (z - q[i + 1]) / (q[j + 1] - q[i + 1]) + q[i]) on = !on; return on; };
function waterAt(x, z) { for (const o of W.rivers) for (let i = 0, p = o.p; i + 3 < p.length; i += 2) { const X = p[i + 2] - p[i], Z = p[i + 3] - p[i + 1], t = clamp(((x - p[i]) * X + (z - p[i + 1]) * Z) / (X * X + Z * Z || 1), 0, 1); if (Math.hypot(x - p[i] - t * X, z - p[i + 1] - t * Z) < o.hw + 1) return o.name || (o.kind ? 'Unnamed stream' : 'Unnamed river'); } }
const named = e => marks.find(m => { if (!m.on || !m.click) return false; const r = m.el.getBoundingClientRect(); return e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom; });   // names do not catch the pointer, or they would block zoom and drag
function aim(nx, ny, eye, all) {                            // the ground or the building under a point of the picture; all: without the outlines a landmark model stands for, sight() tests the model
  const r = new THREE.Raycaster(); r.setFromCamera(new THREE.Vector2(nx * 2 - 1, 1 - ny * 2), eye); const o = r.ray.origin, v = r.ray.direction; let t = 0, was = 0;
  for (let i = 0; i < 900; i++) { const x = o.x + v.x * t, z = o.z + v.z * t, y = o.y + v.y * t; if (t > 80000) return; const inside = x > W.x0 && x < W.x1 && z > W.z0 && z < W.z1, gap = y - (inside ? ground(x, z) : -260), w = inside && gap < 45 && wall(x, z, false); if (w && w.d < 0 && gap > 0 && w.i < W.bld.length && !W.bld[w.i].gone && !(all && TAKEN.has(w.i)) && gap < W.bld[w.i].h) return { x, z, t, house: w.i }; if (gap < 0) { if (!inside) return; let a = was, b = t; for (let k = 0; k < 18; k++) { const m = (a + b) / 2; if (o.y + v.y * m < ground(o.x + v.x * m, o.z + v.z * m)) b = m; else a = m; } return { x: o.x + v.x * b, z: o.z + v.z * b, t: b }; } was = t; t += Math.max(2, gap * .5); }
}
function pick(e) { const hit = named(e); if (hit) return hit.click(); const q = aim(e.clientX / innerWidth, e.clientY / innerHeight, camera); if (q) showSpot(q.x, q.z, false, q.house); }
function sight(nx, ny, eye) {                               // the landmark model under a point of the picture; it has the name of the place whose walls these are, or of a place close by
  const r = new THREE.Raycaster(); r.setFromCamera(new THREE.Vector2(nx * 2 - 1, 1 - ny * 2), eye); const h = unshed(city.sights, r.ray, () => r.intersectObjects(city.sights, true)[0]); if (!h) return;
  const { x, z } = h.point, beside = ring => [0, 1, 2, 3, 4, 5, 6, 7].some(k => inRing(ring, x + 3 * Math.cos(k * Math.PI / 4), z + 3 * Math.sin(k * Math.PI / 4))), near = PLACES.map(p => { const [a, b] = at(...p.at), w = wall(a, b, false); return { p, d: w.d < 0 && beside(W.solid[w.i]) ? 0 : Math.hypot(a - x, b - z) }; }).sort((a, b) => a.d - b.d)[0]; return { x, z, t: h.distance, name: near.d < 25 ? near.p.short : null };
}
function snapshot(card) {                                      // for js/report.js: the picture as it stands, what a point in it shows, and where the eye is
  renderer.render(scene, camera); const eye = camera.clone(), street = mode === 'drive', c = street ? car : controls.target, name = q => q.p ? q.p.short : [q.title, q.title.includes(q.where) ? '' : q.where].filter(Boolean).join(', '), v = eye.getWorldDirection(new THREE.Vector3()), open = !street && spot, p = open && new THREE.Vector3(open.x, ground(open.x, open.z) + 4, open.z).project(eye), seen = open && p.z < 1 && Math.abs(p.x) < 1 && Math.abs(p.y) < 1;      // the open card counts only while its place is in the picture, unless its own button was pressed
  return { canvas, x: c.x, z: c.z, near: `Near ${name(about(c.x, c.z, false))}`, spot: open && (seen || card) ? { x: open.x, z: open.z, name: open.name, at: seen ? [p.x * .5 + .5, .5 - p.y * .5] : null } : null, view: { street, hour, eye: eye.position.toArray(), look: v.toArray(), fov: eye.fov, lost: renderer.getContext().isContextLost(), light: LIGHT ? 2 : LITE ? 1 : 0 },
    hit(nx, ny) { const q = aim(nx, ny, eye, true), s = sight(nx, ny, eye); if (s && !(q?.t < s.t - 1)) return { ...s, name: s.name || name(about(s.x, s.z, false)) }; return q && { ...q, name: name(about(q.x, q.z, false, q.house)) }; } };
}
function ui() {
  for (const [i, p] of PLACES.entries()) { const [x, z] = at(...p.at), w = wall(x, z, false); mark('l-place', p.short, x, z, p.id === 'basilica' ? 36 : p.id === 'banahaw' ? -250 : (w.d < 3 && W.bld[w.i]?.h || 5) + 5, p.top ? 1 : 5 + i * .01, () => showPlace(p)).p = p; }
  for (const s of SETS) { const b = Object.assign(document.createElement('button'), { type: 'button', textContent: s, onclick: () => group === s && !$('places').hidden ? shut() : (openSet(s), $('places').firstElementChild.focus({ preventScroll: true })) }); b.setAttribute('aria-pressed', false); $('dock').append(b); }
  mark('l-town', 'Poblacion', 120, 0, 12, .5, home); for (const [name, ...o] of NEAR) mark('l-near', name, ...at(...o), 6, 9);
  W.barangays.forEach((b, i) => { b.mark = mark('l-area', b.name, b.at[0], b.at[1], 6, 20 - Math.min(b.km2, 9), () => showArea(i)); b.mark.b = b; b.mark.home = b.mark.rank; });
  const roads = new Map(); for (const o of W.ways) if (o.name && o.c < PATH) { const m = Math.max(0, Math.floor(o.p.length / 6) * 3 - 3), x = (o.p[m] + o.p[m + 3]) / 2, z = (o.p[m + 1] + o.p[m + 4]) / 2; if (barangayAt(x, z) && (roads.get(o.name)?.len || 0) < o.len + (Math.hypot(x, z) < 1500 ? 1e5 : 0)) roads.set(o.name, { len: o.len + (Math.hypot(x, z) < 1500 ? 1e5 : 0), x, z }); }      // of streets with the same name the one in the town, then the longest
  const search = searcher([...PLACES.map(p => ({ name: p.short, long: p.name, also: [p.also, ...p.group].join(' '), kind: 'Landmark', go: () => showPlace(p) })), ...W.barangays.map((b, i) => ({ name: b.name, also: 'barangay', kind: 'Barangay', go: () => showArea(i) })), ...[...roads].sort((a, b) => a[0].localeCompare(b[0])).map(([name, r]) => ({ name, after: .6, kind: 'Street', go: () => showSpot(r.x, r.z, true) }))]);
  const box = $('find'), list = $('results'); let found = [], cur = -1;
  const close = () => { list.hidden = true; box.setAttribute('aria-expanded', 'false'); box.removeAttribute('aria-activedescendant'); cur = -1; found = []; };
  const move = i => { cur = i; [...list.children].forEach((li, k) => li.setAttribute('aria-selected', k === i)); if (i >= 0) { box.setAttribute('aria-activedescendant', 'r' + i); list.children[i].scrollIntoView({ block: 'nearest' }); } };
  const choose = i => { const f = found[i]; if (!f) return; box.value = f.name; close(); f.go(); $('card-title').focus({ preventScroll: true }); };
  box.addEventListener('input', () => {
    if (!box.value.trim()) return close(); const hits = search(box.value).slice(0, 25); found = hits.map(h => h.f); list.scrollTop = $('search').scrollTop = 0;
    list.replaceChildren(...(hits.length ? hits.map(({ f, title }, i) => { const li = document.createElement('li'), s = document.createElement('span'); li.id = 'r' + i; li.setAttribute('role', 'option'); li.append(title, s); s.textContent = f.kind; li.onclick = () => choose(i); return li; }) : [Object.assign(document.createElement('li'), { className: 'none', textContent: 'Not on this map. Try a street, a barangay or a landmark.' })])); list.hidden = false; box.setAttribute('aria-expanded', 'true'); cur = -1; if (found.length) move(0);
  });
  box.addEventListener('keydown', e => { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { if (found.length && !list.hidden) { e.preventDefault(); move((cur + (e.key === 'ArrowDown' ? 1 : found.length - 1)) % found.length); } } else if (e.key === 'Enter') { e.preventDefault(); choose(Math.max(cur, 0)); } else if (e.key === 'Escape') { e.preventDefault(); if (!list.hidden) close(); else shut(); } });
  list.addEventListener('touchmove', () => box.blur(), { passive: true }); $('find-open').onclick = () => { close(); closeCard(); setGroup(null); panel('search'); box.focus({ preventScroll: true }); };
  const zoom = k => { const p = flight ? flight.b : pose(); flyTo({ ...p, d: clamp(p.d * k, 45, 36000) }, 450); };
  $('zoom-in').onclick = () => zoom(.55); $('zoom-out').onclick = () => zoom(1.8); const turned = (id, f) => { $(id).onclick = () => { closeAll(); f(); }; }; turned('north', () => flyTo({ ...pose(), from: Math.PI }, 900)); turned('whole', () => { shut(); flyTo(WHOLE()); });
  turned('flat', () => { flat = !flat; $('flat').lastElementChild.textContent = flat ? 'Look at an angle' : 'Look straight down'; if (!flat) controls.maxPolarAngle = 1.5; flyTo({ ...pose(), el: 35 * deg }, 900); }); $('brand').onclick = () => { if (mode === 'drive') leaveDrive(); home(); };
  $('panel-close').onclick = shut; $('card-drive').onclick = () => { pasada.end(); startDrive(spot.x, spot.z, spot.look, spot.look ? null : pose().from + Math.PI); };
  $('card-way').onclick = () => { pasada.end(); if (car.foot) { mount(); const s = stop(spot.x, spot.z, spot.look); trial = s && findWay(car.x, car.z, s.x, s.z) || trial; } const to = spot, [x, z] = from(), [, , dx, dz] = point(trial, 3); startDrive(x, z, null, Math.atan2(dx, -dz)); lead(to); if (goal) ride(true); };      // set down facing the way, with someone who drives
  $('panel').addEventListener('keydown', e => { if (e.key === 'Escape' && e.target !== box) { e.preventDefault(); shut(); } }); sheet(); $('to-street').onclick = toStreet; $('mini-open').onclick = leaveDrive; $('door-tour').onclick = () => { enter(); setGroup(MUST); showPlace(setOf(MUST)[0]); $('card-title').focus({ preventScroll: true }); }; $('door-map').onclick = () => { enter(); home(); canvas.focus({ preventScroll: true }); }; $('door-street').onclick = () => { enter(); pasada.start(true); };
  let down = null; canvas.addEventListener('pointerdown', e => { down = e.isPrimary || mode === 'drive' ? { x: e.clientX, y: e.clientY, X: e.clientX, Y: e.clientY, t: e.timeStamp, id: e.pointerId } : null; if (mode === 'drive') { arrival = null; if (!free) canvas.setPointerCapture(e.pointerId); view.idle = -1e9; } });
  canvas.addEventListener('pointermove', e => {
    if (mode === 'drive') { const held = down?.id === e.pointerId && e.buttons; if (free === 'lock') gaze(clamp(e.movementX, -150, 150) * .003, clamp(e.movementY, -150, 150) * .0024); else if (held || free && e.pointerType === 'mouse') { const o = held ? down : free, k = e.pointerType === 'mouse' ? .005 : .008; gaze((e.clientX - (o.x ?? e.clientX)) * k, (e.clientY - (o.y ?? e.clientY)) * k * .8); for (const q of [down, free]) if (q) { q.x = e.clientX; q.y = e.clientY; } } }
    else if (!e.buttons) canvas.style.cursor = named(e) ? 'pointer' : '';
  });
  const up = e => { const d = down; if (d?.id !== e.pointerId) return; down = null; if (mode === 'drive') view.idle = 0; if (e.type !== 'pointerup' || e.button || Math.hypot(e.clientX - d.X, e.clientY - d.Y) > 6 || e.timeStamp - d.t > 500) return; if (mode === 'map') pick(e); else if (e.pointerType === 'mouse') free ? unlook() : lookFree(); };
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up); canvas.addEventListener('pointerleave', () => { if (free && free !== 'lock') free = {}; }); canvas.addEventListener('contextmenu', e => e.preventDefault());
  let rolled = 0, rolledAt = 0; canvas.addEventListener('wheel', e => { if (mode !== 'drive') return; e.preventDefault(); if (car.foot) return; if (e.timeStamp - rolledAt > 250) rolled = 0; rolledAt = e.timeStamp; rolled += e.deltaY * (e.deltaMode ? 30 : 1); if (Math.abs(rolled) < 50) return; const i = NEARER.indexOf(seat()), j = clamp(i + Math.sign(rolled), 0, NEARER.length - 1); rolled = -Math.sign(rolled) * 60; if (i !== j) sit(NEARER[j]); }, { passive: false });
  const tips = new Map(); canvas.addEventListener('pointerdown', e => { if (e.pointerType === 'touch') tips.set(e.pointerId, [e.clientX, e.clientY]); }); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) canvas.addEventListener(n, e => tips.delete(e.pointerId));
  canvas.addEventListener('pointermove', e => { if (mode !== 'map' || !tips.has(e.pointerId)) return; const lean = () => { const [a, b] = [...tips.values()]; return Math.atan2(b[1] - a[1], b[0] - a[0]); }, two = tips.size === 2, was = two && lean(); tips.set(e.pointerId, [e.clientX, e.clientY]); if (two) { const p = pose(); setPose({ ...p, from: p.from - wrap(lean() - was) }); wake(); } });      // two fingers turned: the map turns with them
  canvas.addEventListener('keydown', e => { if (mode !== 'map' || e.ctrlKey || e.metaKey || e.altKey) return; if (e.key === 'Escape' && !$('panel').hidden) shut(); if (!MOVE[e.key]) return; still(); clearTimeout(keys.last?.[e.key]); keys.add(e.key); wake(); e.preventDefault(); });
  addEventListener('keyup', e => { if (keys.has(e.key)) (keys.last ??= {})[e.key] = setTimeout(() => keys.delete(e.key), 90); }); addEventListener('blur', () => keys.clear()); canvas.addEventListener('blur', () => keys.clear());      // a short tap still moves the map a step
  driveUi(); windows();
}
// the symbols of the menu: the sun low in the east, high, and low in the west, the vehicles from the side, the vehicle in a camera from near and far
const DISC = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}"/>`, RAYS = d => `<path d="${d}"/>`, CLOUD = y => `<path d="M7 ${y}h10a3.700 3.700 0 0 0 .4-7.400 5.500 5.500 0 0 0-10.600-.6A4 4 0 0 0 7 ${y}z"/>`, SEEN = d => `<path class="faint" d="M3 8V4h4M17 4h4v4M21 16v4h-4M7 20H3v-4"/><path d="${d}"/>`;
const ART = { dawn: RAYS('M7.500 16a4.500 4.500 0 0 1 9 0M2.500 16h2M19.500 16h2M5.300 9.300l1.400 1.400M18.700 9.300l-1.400 1.400M2.500 20.500h19M12 8V2.500M9.500 5L12 2.500 14.500 5'), morning: DISC(7.4, 9.5, 2.8) + RAYS('M12.4 9.5L13.8 9.5M10.9 13L11.9 14M7.4 14.5L7.4 15.9M3.9 13L2.9 14M2.4 9.5L1 9.5M3.9 6L2.9 5M7.4 4.5L7.4 3.1M10.9 6L11.9 5M2.5 20.5h19'), noon: DISC(12, 12, 4.8) + RAYS('M20 12L22.2 12M17.7 17.7L19.2 19.2M12 20L12 22.2M6.3 17.7L4.8 19.2M4 12L1.8 12M6.3 6.3L4.8 4.8M12 4L12 1.8M17.7 6.3L19.2 4.8'), afternoon: DISC(16.6, 9.5, 2.8) + RAYS('M21.6 9.5L23 9.5M20.1 13L21.1 14M16.6 14.5L16.6 15.9M13.1 13L12.1 14M11.6 9.5L10.2 9.5M13.1 6L12.1 5M16.6 4.5L16.6 3.1M20.1 6L21.1 5M2.5 20.5h19'), golden: RAYS('M7.500 14a4.500 4.500 0 0 1 9 0M2.500 14h2M19.500 14h2M12 4v2.500M5.300 7.300l1.400 1.400M18.700 7.300l-1.400 1.400M4 17.500h16M8 21h8'), clear: DISC(12, 12, 4) + RAYS('M12 3v2M12 19v2M3 12h2M19 12h2M5.600 5.600l1.500 1.500M16.900 16.900l1.500 1.500M5.600 18.400l1.500-1.500M16.900 7.100l1.500-1.500'), night: '<path d="M19.500 14.500A8 8 0 0 1 9.500 4.500a8 8 0 1 0 10 10z"/>', overcast: CLOUD(17.500), rain: CLOUD(14.500) + '<path d="M8 18l-1 2.500M12.500 18l-1 2.500M17 18l-1 2.500"/>',
  motorcycle: '<circle cx="8" cy="17" r="4.200"/><circle cx="32" cy="17" r="4.200"/><path d="M8 17l5-6h12l-3.500 6h-6L13 11M32 17L27 5.500h-3.500M9.500 8.500h8"/>', tricycle: '<circle cx="9.500" cy="18" r="3.300"/><circle cx="33" cy="18" r="3.300"/><path d="M3 4.500h22l4 2.500M5 4.500v13h1M22 4.500V11M5 11h19v6.500H13M24 14.500h5M33 18L29.500 9h-3"/>', jeepney: '<circle cx="9.500" cy="18" r="3.300"/><circle cx="31" cy="18" r="3.300"/><path d="M6 18H2.500V4.500H26l3 6h6q2.500 0 2.500 2.500v5h-3M13 18h14.500M2.500 10.500H29M10 4.500v6M18 4.500v6"/>',
  0: SEEN('M7.500 7h9v8.500h-9zM9 15.500v2M15 15.500v2M7.500 11.500h9'), 1: SEEN('M9 9h6v5.500H9zM10 14.500V16M14 14.500V16'), 2: SEEN('M11 11h2v2h-2z'), 3: '<circle cx="12" cy="12" r="8.500"/><circle cx="12" cy="12" r="2"/><path d="M3.700 10.500l6.400 1M20.300 10.500l-6.400 1M12 14v6.500"/>', 4: '<path d="M12 12.500l8.500 4-8.500 4-8.500-4zM12 2.500v6.500M9 6.200l3 3 3-3"/>' };
const HOURS = [['dawn', 'Early'], ['morning', 'Morning'], ['noon', 'Noon'], ['afternoon', 'Afternoon'], ['golden', 'Sunset'], ['night', 'Night'], ['overcast', 'Cloudy'], ['rain', 'After rain']]; let hour = 'afternoon', sun = hour; const WEATHER = HOURS.slice(6);      // the weathers have their own light; sun: the time to go back to when it clears up
const home = () => { shut(); flyTo({ ...HOME(), d: 900, el: 40 * deg }); };
function enter() { const w = $('welcome'); if (!w || w.inert) return; w.classList.add('off'); w.inert = true; setTimeout(() => w.remove(), 600); $('top').hidden = false; $('map-ui').hidden = mode === 'drive'; }      // the opening makes way
// a new hour needs a new sky picture, so the view dips to dark while it is drawn
function setHour(name) {
  hour = name; choices(); canvas.style.opacity = 0; wake();
  setTimeout(() => { day(name); lights(); wake(); const back = setInterval(() => { wake(); if (!skyBusy()) { clearInterval(back); canvas.style.opacity = 1; } }, 40); }, calm.matches ? 0 : 360);
}

// ---------- the sheet of a phone, and the windows over the picture
function sheet() {                                         // pulled down with a finger, or tapped, it closes
  const panel = $('panel'), grab = $('grab'); let y = null; grab.addEventListener('pointerdown', e => { y = e.clientY; grab.setPointerCapture(e.pointerId); }); grab.addEventListener('pointermove', e => { if (y !== null) panel.style.transform = `translateY(${Math.max(0, e.clientY - y)}px)`; });
  for (const n of ['pointerup', 'pointercancel']) grab.addEventListener(n, e => { if (y === null) return; const by = e.clientY - y; y = null; panel.style.transform = ''; if (n === 'pointerup' && (by > 40 || Math.abs(by) < 6)) shut(); });
}
let halt = 0, by = touch ? 'touch' : 'keys';                // halt: how many windows are open; by: what the player drives with, for the help
const HELP = { touch: '', keys: '<kbd>↑</kbd><kbd>←</kbd><kbd>→</kbd> to ride, <kbd>↓</kbd> to stop.', pad: '<kbd>RT</kbd> go, <kbd>LT</kbd> brake, left stick steers.' };
// the tricycle in the light while its window is open: the camera goes round to where there is room and keeps it in the part of the screen that the window leaves free
let staged = null, before = null, lit = 0; const unstage = () => { if (!staged) return; staged = null; renderer.toneMappingExposure = lit; whole(view.mode !== 1); camera.clearViewOffset(); camera.updateProjectionMatrix(); view.fresh = true; };
function stage(dt) {
  const c = car.left || car; if (!$('mine').open || (car.left?.ride || car.ride) !== 'tricycle') return unstage();
  if (blend) { blend = null; U.uMap.value = 0; slid.fill(0); updatePaint(car.x, car.z, true); }       // opened on the way down to the street
  if (!staged) { lit = renderer.toneMappingExposure; renderer.toneMappingExposure = lit * (1 + 1.5 * AIR.uNight.value); } whole(true);
  const back = pasada.behind; if (staged?.back !== back) { let best = null; for (const a of back ? [2.6, -2.6, 2.2, -2.2, 3.1] : [-.62, .62, -1, 1, 1.6, -1.6, 2.6, -2.6]) { const d = clearBehind(c.x, c.z, c.h + Math.PI + a, 6, [])[1]; if (!best || d > best.d + .6) best = { a, d }; if (d > 5) break; } staged = { ...best, back, t: 0, k: calm.matches ? 1 : 0, p: camera.position.clone(), q: camera.quaternion.clone(), f: camera.fov }; }
  const s = staged, r = $('mine').getBoundingClientRect(), wide = r.height > innerHeight * .9, w = wide ? 1 - r.right / innerWidth : 1, h = wide ? 1 : r.top / innerHeight, D = clamp(s.d, 2.6, 5.4); if (!calm.matches) { s.t += dt; s.k = Math.min(1, s.k + dt / .8); }
  const a = c.h + Math.PI + s.a + .16 * Math.sin(s.t * .45), y = ground(c.x, c.z), e = 1 - (1 - s.k) ** 3; camera.position.lerpVectors(s.p, V.set(c.x - Math.sin(a) * D, Math.max(c.y ?? y, y) + 1.75, c.z + Math.cos(a) * D), e); camera.fov = s.f; const q = camera.quaternion.clone(); camera.lookAt(c.x, (c.y ?? y) + .92, c.z); q.copy(camera.quaternion); camera.quaternion.slerpQuaternions(s.q, q, e);
  camera.fov = s.f + (clamp(2 * Math.atan(Math.max(1.12 / h, 1.4 / (w * camera.aspect)) / D) * 180 / Math.PI, 18, 78) - s.f) * e; camera.near = .25; camera.setViewOffset(innerWidth, innerHeight, wide ? -r.right / 2 * e : 0, wide ? 0 : (innerHeight - r.top) / 2 * e, innerWidth, innerHeight);
}
function show(id) {                                         // the browser keeps the focus inside, closes on Escape and gives the focus back
  if ($(id).open) return; dismissNotice(); if (id === 'keys') for (const s of $('keys').querySelectorAll('section')) s.classList.toggle('first', s.dataset.for === (mode === 'map' ? 'map' : by)); if (id === 'menu') { choices(); $('menu-other').textContent = mode === 'drive' ? 'Map' : 'Street'; $('mount').hidden = mode !== 'drive' || !car.foot && pasada.now?.is === 'ride'; $('mount').textContent = car.foot ? `Back to the ${car.ride}` : 'Walk'; $('pasada-open').firstElementChild.textContent = pasada.now?.is === 'ride' ? 'End this ride' : pasada.on ? 'End Pasada' : 'Find passenger'; $('pasada-now').textContent = pasada.on ? '' : pasada.book.rides ? `₱${pasada.book.money}` : 'Pasada'; $('ferry').hidden = mode !== 'drive' || !goal; $('way-end').hidden = $('ferry').hidden || pasada.on; }
  if (!halt++ && mode === 'drive') { unlook(); horn = 0; for (const k in input) input[k] = 0; stopSound(); } $(id).showModal(); $(id).scrollTop = 0; wake();
}
const closeAll = () => { for (const d of [...document.querySelectorAll('dialog[open]')].reverse()) d.close(); };
function windows() {
  for (const d of document.querySelectorAll('dialog')) { d.addEventListener('close', () => { if (!--halt && mode === 'drive') startSound(); wake(); }); d.addEventListener('click', e => { const r = d.getBoundingClientRect(); if (e.target.closest('.shut') || e.target === d && e.detail && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)) d.close(); }); }
  const opens = (list, f) => { for (const b of list) b.onclick = e => { if (mode === 'drive' && !halt && e.detail) canvas.focus({ preventScroll: true }); f(); }; };       // after a click the keys go back to the vehicle, not to the button
  opens([$('outing-note')], () => {
    if (notice) notice.complete ? postcard(notice.key) : pasada.open(notice.key);
  });
  opens([$('menu-open')], () => show('menu')); opens([$('pasada-open')], () => { closeAll(); pasada.on ? pasada.quit() : requestPassenger(); }); opens([$('book-open')], () => pasada.open()); opens([$('mine-open')], () => pasada.mine()); opens([$('food-open')], () => pasada.food()); opens([$('money')], () => pasada.purseOpen()); for (const at of ['mine', 'food', 'book']) { const n = document.createElement('nav'); n.className = 'tabs'; n.ariaLabel = 'What money is for'; n.append(...[['mine', 'Tricycle', () => pasada.mine()], ['food', 'Food', () => pasada.food()], ['book', 'Places', () => pasada.open()]].map(([id, textContent, run]) => { const b = Object.assign(document.createElement('button'), { type: 'button', textContent, onclick: () => id === at || run() }); if (id === at) b.setAttribute('aria-current', 'page'); return b; })); $(at).prepend(n); } $('mine').addEventListener('close', () => { if ($('mine').open) return; pasada.dressed(); unstage(); if (before) takeRide(before); before = null; }); opens([$('settings-open')], () => { closeAll(); show('settings'); }); opens([$('menu-other')], () => { closeAll(); mode === 'drive' ? leaveDrive() : toStreet(); }); opens([$('keys-open')], () => { closeAll(); show('keys'); }); opens([$('about-open')], () => { closeAll(); show('about'); }); $('about-close').onclick = () => $('about').close(); const wrong = setupReport(snapshot, show); if (wrong) { opens([$('wrong'), $('menu-wrong')], () => { closeAll(); wrong(); }); opens([$('card-wrong')], () => { closeAll(); wrong(true); }); }
  const full = $('full'); full.hidden = !document.fullscreenEnabled; full.onclick = () => { closeAll(); (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => {}); }; document.addEventListener('fullscreenchange', () => { full.lastElementChild.textContent = document.fullscreenElement ? 'Small screen' : 'Full screen'; });
  addEventListener('pointerdown', e => { by = e.pointerType === 'touch' ? 'touch' : by === 'touch' ? 'keys' : by; }, true); addEventListener('keydown', e => { if (!/INPUT|TEXTAREA/.test(e.target.tagName)) by = 'keys'; }, true); addEventListener('gamepadconnected', () => { by = 'pad'; });
}
const padWas = {}; function padKeys() {                     // what the controller does with the menus and on the map; the driving itself is in js/drive.js
  let p; try { p = [...navigator.getGamepads()].find(q => q?.connected); } catch {} if (!p) return; const [a, b, start, up, down, left, right] = [0, 1, 9, 12, 13, 14, 15].map(i => { const on = !!p.buttons[i]?.pressed, hit = on && !padWas[i]; padWas[i] = on; return hit; }), box = [...document.querySelectorAll('dialog[open]')].at(-1), e = document.activeElement;
  const onMap = mode === 'map' && !box; if (start) return box ? box.close() : $('top').hidden || show('menu'); if (!box && !onMap) { if (up) leaveDrive(); else if (down) act(); return; } if (b) return box ? box.close() : $('panel').hidden ? toStreet() : shut(); if (a) return e.click();
  if (up || down || left || right) { const all = [...(box || document).querySelectorAll('button, a, summary')].filter(q => q.checkVisibility({ visibilityProperty: true }) && !q.disabled); all.at((all.indexOf(e) + (down || right ? 1 : -1)) % all.length)?.focus({ focusVisible: true }); }
}

// ---------- drive mode
// looking around without a button held: the browser takes the mouse in when it may (free is 'lock'), otherwise, as in a page inside another page, the bare mouse turns the view
let free = null, freed = 0, tipTill = 0, taught = false; const NEARER = [3, 0, 1, 2, 4], tip = (t, s) => { note(t); $('help').classList.remove('off'); tipTill = performance.now() + s * 1000; };
const unlook = () => { if (!free) return; if (free === 'lock') document.exitPointerLock(); free = null; freed = performance.now(); document.body.classList.remove('looking'); tip('Click the picture to look around.', 2.5); };
const lookFree = () => { free = {}; document.body.classList.add('looking'); tip('<kbd>Esc</kbd> to stop looking around.', 3); try { canvas.requestPointerLock()?.catch(() => {}); } catch {} };
document.addEventListener('pointerlockchange', () => { if (document.pointerLockElement === canvas) { if (free) free = 'lock'; else document.exitPointerLock(); } else if (free === 'lock') unlook(); });
const sit = n => { arrival = null; seat(n); choices(); wake(); };
const DRIVE_FROM = [-60, -160, null, 4.29], KEYS = { KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right', Space: 'hand', KeyB: 'back', ShiftLeft: 'run', ShiftRight: 'run' };
// the street where one stops for a landmark or any other spot
function stop(x, z, look, ways = street) {
  const side = (look?.from ?? 0) * deg, front = look?.from == null ? null : [0, .5, -.5, 1, -1].flatMap(a => [18, 30, 45, 65, 85].map(k => nearestRoad(x + Math.sin(side + a) * k, z - Math.cos(side + a) * k, 16, 7, ways))).find(r => r && Math.hypot(r.x - x, r.z - z) > (look.id === 'basilica' ? 75 : look.d < 100 ? 10 : look.d * .2) && (look.d < 200 || wall(r.x, r.z, false).d > 6));      // the street before the landmark, on the side it is looked at from
  const on = look && nearestRoad(x, z, 8, 7, ways), before = on && Array.from({ length: 32 }, (_, i) => nearestRoad(x + Math.sin(i / 5.1) * 32, z - Math.cos(i / 5.1) * 32, 6, 7, ways)).filter(r => r && r.way.c === on.way.c).sort((a, b) => Math.abs(b.dx * (x - b.x) + b.dz * (z - b.z)) - Math.abs(a.dx * (x - a.x) + a.dz * (z - a.z)))[0];      // a bridge: some way before it on its own street
  return before || front || nearestRoad(x, z, 25, 7, ways) || nearestRoad(x, z, 130, 5, ways) || nearestRoad(x, z, 1500, 7, ways);
}
function startDrive(x, z, look, want, resume = false) {
  const near = look ? null : street, walks = car.foot && !look && x === car.x && z === car.z, r = walks || resume ? car : stop(x, z, look, near), again = mode === 'drive'; if (!r) return; if (look && look.at) { const [a, b] = at(...look.at); want = Math.atan2(a - r.x, -(b - r.z)); } if (!resume && !walks && !place(r.x, r.z, want, near)) return;      // to look at a landmark also on its footpath
  const opening = direct && !driven;
  arrival = null; enter(); closeAll(); closeCard(); setGroup(null); panel(null); still(); keys.clear(); mode = 'drive'; driven = true;
  if (!resume) { lead(null); errand = invitation = null; ride(false); }
  else {
    // Reuse the same curb, route and offer. Don't roll into traffic while
    // the map camera is descending or silently advance past a stop.
    car.vx = car.vz = car.speed = car.w = car.steer = 0;
    trace();
  }
  if (me) { unmark(me); me = null; } layer(); if (again) clearTraffic(); frameView(); controls.enabled = false; car.body.visible = true; if (!resume) car.travelled = 0; U.uSel.value = -1; Object.keys(input).forEach(k => input[k] = 0); if (!resume) { view.tilt = 0; view.yaw = look && Math.hypot(x - car.x, z - car.z) > 8 ? wrap(Math.atan2(x - car.x, car.z - z) - car.h) : 0; } tipTill = 0; blend = calm.matches || again || opening ? null : { t: 0, fov: camera.fov, p: camera.position.clone(), look: controls.target.clone() }; if (!blend) { U.uMap.value = 0; slid.fill(0); offset(0); }
  if (walks) { if (!resume) view.yaw = car.h; view.fresh = true; trail(camera, 0); view.fresh = true; } else for (const a of [view.yaw, view.yaw / 2, 0]) { view.yaw = a; view.fresh = true; follow(camera, 0); if (Math.hypot(view.p.x - car.x, view.p.z - car.z) > 3) break; } view.fresh = true;      // it looks at the landmark; with a house right behind the camera has no room, so then less far aside, or ahead
  // Leave room for the controls in a tight portrait view. At the Patyo,
  // keep the tree at the edge and the church behind the bandstand.
  if (!walks && look && camera.aspect < 1 && Math.abs(view.yaw) < 1.2 &&
      (look.id === 'glorietta' || Math.hypot(view.p.x - car.x, view.p.z - car.z) < 5.2 &&
       clearBehind(car.x, car.z, car.h + view.yaw / 2, 9, [])[1] > 5.2)) {
    view.yaw /= 2; view.fresh = true; follow(camera, 0); view.fresh = true;
  }
  if (look && !walks && !view.mode) {
    view.yaw = wrap(openAngle(car.h + view.yaw) - car.h);
    view.fresh = true; follow(camera, 0); view.fresh = true;
  }
  fillTraffic(car, wanted(car, LITE, busy())); updatePaint(car.x, car.z, !opening); $('map-ui').hidden = true; $('drive-ui').hidden = false; tipTill = 0; startSound(); resize(); canvas.focus({ preventScroll: true }); met = null; metTill = 0; if (look?.group) meet(look, performance.now() + 1000);
}
function leaveDrive() {                                     // up over the vehicle, which waits there; so does the way it was on
  if (mode !== 'drive') return; progressNotice(performance.now()); dismissNotice(); pasada.hint(); closeAll(); driver = ferry; ride(false); unlook(); mode = 'map'; stopSound(); clearTraffic(); horn = 0; for (const k in input) input[k] = 0; frameView(); controls.enabled = true; car.body.visible = false; blend = null; $('drive-ui').hidden = true; $('map-ui').hidden = false; layer(); me = mark('l-place', 'You are here', car.x, car.z, 3, -1.5, toStreet); me.me = true; me.el.classList.add('me'); trace(); if (calm.matches) camera.fov = 45; controls.target.copy(view.look); flyTo({ x: car.x, z: car.z, d: 300, el: 38 * deg }, 2600, { low: true }); if (!flight) { U.uMap.value = 1; updatePaint(car.x, car.z, true); } canvas.focus({ preventScroll: true });
}
let me = null, driver = false; const MAPWORDS = canvas.ariaLabel, layer = () => { document.body.dataset.layer = mode === 'drive' ? 'street' : 'map'; canvas.ariaLabel = mode === 'drive' ? 'Street of Tayabas City. Arrow keys drive, M goes up to the map.' : MAPWORDS; };
function toStreet(then) {                                       // back to the vehicle when it is on its way or in view, down to the place on the card, or to the street under the middle of the map. The sound is woken here, in the tap: after the flight an iPhone refuses it
  if (mode === 'drive') return; startSound(); stopSound(); const busy = driven && !!(goal || errand || invitation || pasada.on); if (!busy && !$('card').hidden && !$('card-drive').hidden) { $('card-drive').click(); return then?.call?.(); } const p = pose(), back = busy || driven && Math.hypot(p.x - car.x, p.z - car.z) < Math.max(80, p.d * .35), [x, z, , h] = back ? [car.x, car.z, , car.h] : barangayAt(p.x, p.z) && nearestRoad(p.x, p.z, 1500, 7) ? [p.x, p.z, , p.from + Math.PI] : DRIVE_FROM;
  const land = () => { startDrive(x, z, null, h, !!back); if (back && goal && driver) ride(true); then?.call?.(); }; if (p.d > 1000 || Math.hypot(p.x - x, p.z - z) > 600) flyTo({ x, z, d: 420, el: 32 * deg }, 1500, { end: land }); else land();
}
// ---------- the one who drives: follows the way on the right-hand side, slows for corners, stops behind others, and gives way the moment the player touches anything
let ferry = false, parking = false, waiting = 0, stuck = 0, best = [null, 0, 0]; const mine = () => { if (ferry || parking) { ride(false); tip('You drive now.', 2.5); } };
function ride(on) {
  if (on && car.foot) { mount(); if (goal) seek(); }
  if (on && way && car.road && !street(car.road.way)) { const [, , dx, dz] = point(way, 3); place(car.x, car.z, Math.atan2(dx, -dz)); }      // no turning between the walls of a footpath: the driver starts on the street
  if (ferry || parking) for (const k in input) input[k] = 0; ferry = on; parking = false; waiting = stuck = 0; best[0] = null; $('ferry').textContent = on ? 'I will drive' : 'Drive me there'; if (on) { taught = true; $('pads').classList.remove('new', 'stop'); tip(by === 'touch' ? 'Sit back. Touch the controls to drive.' : 'Sit back. Any arrow key to drive.', 4); } }
const blocked = (wide, e = 0) => { const S = Math.sin(car.h), C = Math.cos(car.h); let gap = 1e9; for (const g of agents) { const f = (g.x - car.x) * S - (g.z - car.z) * C, r = (g.x - car.x) * C + (g.z - car.z) * S; if (f > 0 && f < 26 && Math.abs(r - Math.sin(e) * f * .6) < wide) gap = Math.min(gap, f - g.kind.L / 2 - 3.2); } return gap; };       // metres to who drives ahead
function chauffeur(dt = 1 / 60) {
  if (!ferry && !parking) return; if (Math.abs(pad.gas) > .2 || Math.abs(pad.steer) > .2) return mine(); const v = car.speed; input.hand = input.up = input.down = input.left = input.right = 0;
  if (parking) { if (v > .5) input.down = 1; else ride(false); return; } if (!way) return ride(false);
  const left = way.L - way.at;
  // A passenger waits for an actual stop. Keep the driver for the second leg.
  if (goal?.quiet && left < 10 && way.off < 8 && (pasada.now?.near || Math.hypot(goal.x - car.x, goal.z - car.z) < 13)) {
    if (v > .5) input.down = 1;
    return;
  }
  if (best[0] !== goal || left < best[1] - 1 || left > best[1] + 60) best = [goal, left, 0]; else if ((best[2] += dt) > 15) { const [x, z, dx, dz] = point(way, Math.min(way.L, way.at + 6)); best = [null, 0, 0]; stuck = 0; if (place(x, z, Math.atan2(dx, -dz))) view.fresh = true; return; }      // fifteen seconds without getting nearer, also when it circles and the way is looked up anew: set down again a little farther on
  const wide = car.ride === 'jeepney' ? 2 : 1.5, ahead = Math.min(way.L, way.at + 3.5 + Math.abs(v) * .7), [x, z, dx, dz] = point(way, ahead), hw = car.road?.way.hw || 3, off = way.L - way.at < 8 ? 0 : clamp(Math.min(hw * .42, hw - wide), 0, 1.7) * (car.road?.way.one ? .4 : 1);
  let keep = off, room = 0; for (const k of [0, -.3, .3, -.6, .6, -.9, .9, -1.3, 1.3, -1.7]) { const o = clamp(off + k, 0, Math.max(off, hw - 1)), d = Math.min(wide + .1, wall(x - dz * o, z + dx * o, 'hard').d); if (d > room + .05) { room = d; keep = o; } }      // on the right, or a little beside that where a wall, a post or a guard house stands
  const X = x - dz * keep, Z = z + dx * keep, e = wrap(Math.atan2(X - car.x, car.z - Z) - car.h);
  let top = Math.hypot(car.x, car.z) < 1500 ? 8 : 13; for (const s of [6, 14, 24, 36]) { const [, , a, b] = point(way, Math.min(way.L, way.at + s)), bend = Math.abs(wrap(Math.atan2(a, -b) - car.h)); top = Math.min(top, Math.sqrt((3.2 / (1 + bend * 1.6)) ** 2 + Math.max(0, s - 5) * 2.6 + (bend < .25 ? 1e3 : 0))); }
  const gap = blocked(wide, e);
  waiting = gap < 2 ? waiting + dt : 0; if (waiting < 5) top = Math.min(top, Math.max(0, gap - 1) * .55); else if (waiting > 7) waiting = 0;      // after five seconds behind something that does not move it squeezes past
  stuck = stuck < 0 ? Math.min(0, stuck + dt) : top > .5 && Math.abs(v) < .4 ? stuck + dt : 0; if (stuck > 1.5) stuck = -1.8; if (stuck < 0) { input.down = .7; input.left = e > 0 ? 1 : 0; input.right = e > 0 ? 0 : 1; return; }      // against a wall in a tight bend: back a little with the wheel the other way
  top = Math.max(top / (1 + Math.abs(e) * 1.6), top > .5 ? 1.8 : 0); input.left = clamp(-e * 2.6, 0, 1); input.right = clamp(e * 2.6, 0, 1); input.up = v < top ? clamp((top - v) * .8, .25, 1) : 0; input.down = v > top + .8 && v > .4 ? clamp((v - top) * .4, .2, 1) : 0;
}
const busy = () => AIR.uNight.value > .5 ? .45 : NOW.wet > .5 ? .7 : NOW.el > 55 ? .75 : 1;   // fewer vehicles at midday, in rain and at night
let horn = 0, around = { road: 'asphalt', trees: 0, night: 0, rain: 0, bell: 1e4, others: [] }; const quiet = () => $('sound').setAttribute('aria-checked', !mute());
function hear(dt) {                                        // what the ears need to know, looked up a few times a second
  if (frame % 12 === 0) { let t = 0; for (let i = 0; i < 9; i++) t += coverAt(car.x + (i % 3 - 1) * 45, car.z + (Math.floor(i / 3) - 1) * 45) === 1; around = { trees: t / 9, night: AIR.uNight.value, rain: NOW.falling || 0, wet: AIR.uWet.value, bell: Math.hypot(car.x + 40, car.z + 30), weir: falls.reduce((m, [x, z, w]) => Math.max(m, w / (1 + (Math.hypot(car.x - x, car.z - z) / 16) ** 2)), 0) }; }
  around.road = car.under; around.others = nearest(car, 4); updateSound(car, around, car.horn, dt);
}
const toRoad = () => { closeAll(); const [, , a, b] = way && way.off < 30 ? point(way, way.at + 3) : []; place(car.x, car.z, a === undefined ? car.h : Math.atan2(a, -b)); }, nextView = () => sit((seat() + 1) % VIEWS.length),
  takeRide = name => { if (pasada.now?.is === 'ride' && name !== 'tricycle') return tip('First bring the passenger there.', 3); if (name !== 'tricycle' && pasada.now?.is === 'fetch') pasada.cancelPickup(); arrival = null; choose(name); choices(); wake(); }, nextRide = () => takeRide(rides[(rides.indexOf(car.ride) + 1) % rides.length]),
  choices = () => { const dull = WEATHER.some(w => w[0] === hour); if (!dull) sun = hour; for (const [id, v] of [['hours', dull ? '' : hour], ['weather', dull ? hour : 'clear'], ['ride', car.ride], ['cam', seat()]]) { let now = ''; for (const b of $(id).children) { const on = b.dataset.v === `${v}`; b.setAttribute('aria-pressed', on); if (on) now = b.title; } $(id + '-now').textContent = now || 'Daytime'; } };
function driveUi() {
  const pick = (id, list, f) => $(id).append(...list.map(([v, name]) => { const b = Object.assign(document.createElement('button'), { type: 'button', title: name, innerHTML: `<svg viewBox="0 0 ${id === 'ride' ? 40 : 24} 24" aria-hidden="true">${ART[v]}</svg><span class="heard">${name}</span>`, onclick: () => f(v) }); b.dataset.v = v; return b; })); pick('ride', rides.map(n => [n, n[0].toUpperCase() + n.slice(1)]), takeRide); pick('cam', VIEWS.map((n, i) => [i, n]), sit); pick('hours', HOURS.filter(h => !WEATHER.includes(h)), setHour); pick('weather', [['clear', 'Clear'], ...WEATHER], v => setHour(v === 'clear' ? sun : v));
  document.addEventListener('visibilitychange', () => { if (mode === 'drive') document.hidden || halt ? stopSound() : startSound(); }); for (const tap of ['touchend', 'click', 'keydown']) addEventListener(tap, () => { if (mode === 'drive' && !halt && silent()) startSound(); }, { capture: true, passive: true });      // an iPhone starts sound only inside a tap, also after a call
  $('sound').onclick = quiet; const band = () => $('music').setAttribute('aria-checked', hasMusic()); $('music').onclick = () => { setMusic(!hasMusic()); band(); }; band();
  $('reset').onclick = toRoad; $('mount').onclick = () => { closeAll(); if (car.foot) mount(); else { ride(false); if (!getOff()) tip('No room to get off here.', 2.5); } canvas.focus({ preventScroll: true }); }; $('way-end').onclick = () => { closeAll(); ride(false); lead(null); errand = null; canvas.focus({ preventScroll: true }); }; $('ferry').onclick = () => { closeAll(); if (!ferry) pasada.hint(); ride(!ferry); if (!ferry) { taught = false; tipTill = 0; } canvas.focus({ preventScroll: true }); };
  addEventListener('keydown', e => { if (mode === 'map' && !halt && !$('top').hidden && e.code === 'KeyM' && e.target.tagName !== 'INPUT' && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey) return toStreet(); if (mode !== 'drive' || halt || e.ctrlKey || e.metaKey || e.altKey) return; const k = KEYS[e.code]; if (k) { if (k === 'hand' && e.target.tagName === 'BUTTON') return; if (k !== 'back') mine(); input[k] = 1; e.preventDefault(); } else if (e.repeat) return; else if (e.code === 'KeyH') document.body.classList.toggle('clean'); else if (e.code === 'KeyE') horn = 1; else if (e.code === 'KeyF') act(); else if (e.code === 'KeyM') leaveDrive(); else if (e.code === 'KeyN') { quiet(); tip($('sound').ariaChecked === 'true' ? 'Sound on' : 'Sound off', 1.5); } else if (e.code === 'KeyT') { setHour(HOURS[(HOURS.findIndex(h => h[0] === hour) + 1) % HOURS.length][0]); } else if (e.code === 'KeyV') car.foot || nextRide(); else if (e.code === 'KeyC') car.foot || nextView(); else if (e.code === 'KeyR') toRoad(); else if (e.code === 'Escape') { if (free) unlook(); else if (performance.now() - freed > 500) leaveDrive(); } });
  addEventListener('keyup', e => { const k = KEYS[e.code]; if (k) input[k] = 0; if (e.code === 'KeyE') horn = 0; }); addEventListener('blur', () => { unlook(); horn = 0; for (const k in input) input[k] = 0; });
  pad.press = what => ({ ride: () => car.foot ? act() : nextRide(), view: () => car.foot || nextView(), road: toRoad })[what]?.(); const wheel = $('steer'), aim = e => { const r = wheel.getBoundingClientRect(), x = e ? clamp((e.clientX - r.left - r.width / 2) / (r.width / 2 - 20), -1, 1) : 0, y = e ? clamp((e.clientY - r.top - r.height / 2) / (r.height / 2 - 20), -1, 1) : 0, far = Math.max(1, Math.hypot(x, y)), v = Math.sign(x) * (Math.max(0, Math.abs(x) - .06) / .94) ** 1.5; input.stick = car.foot && e ? 1 : 0; if (car.foot) { input.left = Math.max(0, -x / far); input.right = Math.max(0, x / far); input.up = Math.max(0, -y / far); input.down = Math.max(0, y / far); } else { input.left = Math.max(0, -v); input.right = Math.max(0, v); } wheel.style.setProperty('--x', x / far); wheel.style.setProperty('--y', y / far); };       // soft in the middle, full lock at the ends
  wheel.addEventListener('pointerdown', e => { e.preventDefault(); mine(); wheel.setPointerCapture(e.pointerId); aim(e); }); wheel.addEventListener('pointermove', e => { if (wheel.hasPointerCapture(e.pointerId)) aim(e); }); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) wheel.addEventListener(n, () => aim()); wheel.addEventListener('contextmenu', e => e.preventDefault());
  for (const b of $('pads').querySelectorAll('button')) { const k = b.dataset.k, set = v => { input[k] = v; b.classList.toggle('held', !!v); }; b.addEventListener('pointerdown', e => { e.preventDefault(); mine(); set(1); b.setPointerCapture(e.pointerId); }); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(n, () => set(0)); b.addEventListener('contextmenu', e => e.preventDefault()); }
}
const shown = {}, text = (id, v) => { if (shown[id] !== v) { shown[id] = v; $(id).textContent = v; } }; let miniAt = 0, placeTill = 0, miniN = 0, miniR = 300, lostAt = 0, backAt = 0, foundAt = 0, sideAt = 0, there = 0; const note = html => { if (shown.help !== html) { shown.help = html; $('help').innerHTML = html; } };       // miniN: the pixels of the small map, 0 when they have to be looked up; there: until when it says that one has arrived
function hud(now) {
  if (car.aid) { tip(car.aid === 1 ? 'Stuck. Backing out.' : 'Back on the road.', 3); car.aid = 0; } if (now - miniAt < 80 || halt) return; miniAt = now; offer();
  if (now > tipTill) { const help = car.foot || by === 'keys' && thumbs.matches ? '' : HELP[by]; if (!taught) note(help); taught ||= car.travelled > 20; $('help').classList.toggle('off', taught || !help);      // the thumb buttons speak for themselves
    $('pads').classList.toggle('new', !taught); }
  const r = car.road, id = barangayAt(car.x, car.z); const area = id ? `Barangay ${W.barangays[id - 1].name}` : car.x < W.x0 + 45 || car.x > W.x1 - 45 || car.z < W.z0 + 45 || car.z > W.z1 - 45 ? 'Edge of the map' : 'Outside Tayabas City', road = r && r.d < r.way.hw + 5 && r.way.name; greet(now); const sight = now < metTill && met.short, title = sight || road || area; if (shown.street !== title || shown.where !== area) { text('street', title); text('where', area); $('where').hidden = !!sight || title === area; placeTill = now + 4500; } $('now').classList.toggle('on', now < placeTill); guide(now);
  progressNotice(now);
  const cv = $('mini'); if (!cv.clientWidth) return; if (!miniN) { miniR = 60 + .8 * (cv.clientWidth || 150); miniN = Math.round((cv.clientWidth || 150) * Math.min(devicePixelRatio || 1, 2.5)); cv.width = miniN; cv.height = Math.round(miniN * cv.clientHeight / cv.clientWidth); } drawMini(cv.getContext('2d'), miniN, cv.height, car, goal?.dark ? null : way, goal, miniR, pasada.hails);
}
// ---------- the way to a place
const ARROW = { on: 'M12 21V4M6 10l6-6 6 6', turn: 'M7 21v-8a4 4 0 0 1 4-4h8M14 4l5 5-5 5', back: 'M7 21V9.5a5 5 0 0 1 10 0V17M12.5 12.5L17 17l4.5-4.5', end: 'M12 21s-6.5-6-6.5-11a6.5 6.5 0 0 1 13 0c0 5-6.5 11-6.5 11zM12 10h.01', ok: 'M4 12.5l5.5 5.5L20 7' };
// its name in place of the street's when one comes to a landmark
let met = null, metTill = 0, errand = null; const meet = (p, now) => { met = p; metTill = now + 6000; };
// Only a deliberate pause counts. The Simbahan's curb is just 19 m from the Patyo.
let visitPoints, lastDrop, sampling = 0, lingering = 0, nearby = null;
function noteVisit(dt) {
  const trip = pasada.now;
  if (trip?.is === 'paid') lastDrop = trip;
  if (pasada.on || Math.abs(car.speed) >= .6 || held || blend) { sampling = lingering = 0; nearby = null; return; }
  if ((sampling += dt) < .2) return;
  const elapsed = sampling; sampling = 0;
  if (lastDrop) {
    if (Math.hypot(car.x - lastDrop.x, car.z - lastDrop.z) < 8) return;
    lastDrop = null;
  }
  visitPoints ||= PLACES.filter(p => journalPlaces.has(p.id)).map(p => {
    const [x, z] = at(...p.at);
    return { id: p.id, x, z, curb: stop(x, z, p) };
  });
  let best = null, distance = 15;
  for (const p of visitPoints) {
    // Walking directions also end at the curb, often well outside a large building.
    const curb = p.curb ? Math.hypot(car.x - p.curb.x, car.z - p.curb.z) : Infinity;
    // The bridge and the cake stalls are on the road itself, well beyond the approach curb.
    const center = car.foot || p.id === 'alitao' || p.id === 'callebudin' ? Math.hypot(car.x - p.x, car.z - p.z) : Infinity;
    const d = Math.min(curb, center <= 12 ? center : Infinity);
    if (d <= distance) { best = p; distance = d; }
  }
  if (nearby !== best) { nearby = best; lingering = 0; }
  if (!best || lingering >= 1.5) return;
  lingering += elapsed;
  if (lingering >= 1.5) {
    pasada.visit(best.id);
    if (goal?.outing && goal.p?.id === best.id) goal.arrived = true;
  }
}
function greet(now) {
  if (frame % 5 || there || car.travelled < 15) return; let best = null, least = 1; for (const p of PLACES) { const [x, z] = at(...p.at), d = Math.hypot(x - car.x, z - car.z) / clamp(p.d * .45, 26, 75); if (d < least) { least = d; best = p; } }
  if (best && best !== met) meet(best, now);
}
// the way on the map from above: over the ground, and through the houses that stand before it
const route = new Line2(new LineGeometry(), new LineMaterial({ color: '#f6cb55', linewidth: 6, depthTest: false, transparent: true, toneMapped: false })); route.frustumCulled = route.visible = false; route.renderOrder = 50;
function trace() { const w = mode === 'map' && (trial && driven ? trial : way); route.visible = !!w && w.s.length > 1; if (route.visible) { route.geometry.dispose(); route.geometry = new LineGeometry(); route.geometry.setPositions(w.x.flatMap((x, i) => [x, ground(x, w.z[i]) + 1.5, w.z[i]])); } wake(); }
function lead(to) {                                         // to: { x, z, look, name }, or null for no way; food: it is a stall
  if (to) { invitation = null; arrival = null; }
  if (to && !to.food) errand = null;
  const old = marks.findIndex(m => m.goal); if (old >= 0) marks.splice(old, 1)[0].el.remove(); goal = way = null; there = lostAt = backAt = 0; $('guide').hidden = true; $('guide').classList.remove('done'); trace(); if (!to) return;
  const s = stop(to.x, to.z, to.look);
  if (!s) return tip('No street leads there.', 4);
  goal = { x: to.x, z: to.z, name: to.name, p: to.look, s, quiet: to.quiet, up: to.up, dark: !!to.dark, food: to.food, outing: to.outing }; if (!seek()) { lead(null); return tip('No street leads there.', 4); }
  const m = mark('l-place', goal.name, goal.x, goal.z, to.up || 12, -1); m.near = !!to.up; m.el.classList.add('goal'); m.goal = true; $('say').textContent = `The way to ${goal.name}: ${span(way.L)}`;
}
const seek = (now = performance.now()) => { const t = performance.now(); foundAt = now; lostAt = 0; way = findWay(car.x, car.z, goal.s.x, goal.s.z, car.h); perf.way = performance.now() - t; return way; };
// The drop-off is beside a wall. At these two stops, use the open side of
// the plaza while the player is stopped. Steering or looking takes over immediately.
const plazaViews = {
  basilica: [26, 15, -18, -49, 11, -33],
  glorietta: [60, 16, -11, -16, 6, -38]
};
let arrival = null;
// Prefer the original direction. Move aside just enough to avoid the nearest
// wall, tree or electricity pole when looking back at a landmark.
function openAngle(heading, curb = false) {
  const obstacles = posts(car.x, car.z), angles = [0, .25, -.25, .48, -.48, .65, -.65];
  if (curb) angles.push(.92, -.92); // a narrow stop may only be clear looking along the street
  let best = heading, score = -Infinity;
  for (const offset of angles) {
    const a = heading + offset, s = Math.sin(a), c = Math.cos(a);
    let room = clearBehind(car.x, car.z, a, 8, [])[1];
    for (const [x, z, radius] of obstacles) {
      const dx = x - car.x, dz = z - car.z, depth = dz * c - dx * s;
      if (depth > 0 && Math.abs(dx * c + dz * s) < radius + .65) room = Math.min(room, depth - radius);
    }
    if (room >= 6.5) return a;
    if (room - Math.abs(offset) * 2 > score) { best = a; score = room - Math.abs(offset) * 2; }
  }
  return best;
}
function face(x, z) {
  const place = PLACES.find(p => {
    if (!plazaViews[p.id]) return false;
    const [a, b] = at(...p.at);
    return Math.hypot(a - x, b - z) < 1;
  });
  if (place && !car.foot && !view.mode && view.idle >= 0 && (parking || Math.abs(car.speed) < .6)) {
    arrival = { shot: plazaViews[place.id], x: car.x, z: car.z };
    return;
  }
  const curb = !car.foot && !view.mode && view.idle >= 0 && Math.abs(car.speed) < .6;
  const a = openAngle(Math.atan2(x - car.x, car.z - z), curb);
  if (clearBehind(car.x, car.z, a, 7, [])[1] < 3) return;
  // At the curb a pan can sweep through a wall and leave the camera pressed
  // against the tricycle. Cut straight to the clear view when stopped.
  if (curb) view.fresh = true;
  view.yaw = wrap(a - (car.foot ? 0 : car.h)); view.idle = 0;
}
function frameArrival() {
  if (!arrival || parking) return;
  if (car.foot || view.mode || view.idle < 0 || goal || blend || input.up || input.down || input.left ||
      input.right || input.back || pad.back || Math.abs(pad.gas) > .1 || Math.abs(pad.steer) > .1 ||
      Math.hypot(car.x - arrival.x, car.z - arrival.z) > 6) { arrival = null; return; }
  if (Math.abs(car.speed) > .6) return;
  const [x, y, z, a, b, c] = arrival.shot, h = height(x, z);
  camera.position.set(x, h + y, z); camera.lookAt(a, h + b, c);
  camera.fov = 2 * Math.atan(Math.tan(27 * deg) * Math.max(.74, .64 / camera.aspect)) / deg;
  camera.updateProjectionMatrix();
}
// words that would run off the screen (large text on a small phone) go below the arrow instead of beside it
const fitGuide = () => { const g = $('guide'); g.classList.remove('big'); g.classList.toggle('big', $('guide-text').getBoundingClientRect().right > innerWidth - 4); };
function guide(now) {
  if (there) { if (now > there) { there = 0; $('guide').hidden = true; $('guide').classList.remove('done'); } return; } if (!way) return; keepUp(way, car.x, car.z); const left = way.L - way.at, sign = (d, flip, far, say) => { if (shown.arrow !== d + flip) { shown.arrow = d + flip; $('guide-arrow').firstElementChild.setAttribute('d', ARROW[d]); $('guide-arrow').style.transform = flip ? 'scaleX(-1)' : ''; } text('guide-far', far); const news = shown['guide-text'] !== say; text('guide-text', say); $('guide').hidden = !!goal?.dark; if (news) fitGuide(); };
  // A normal 15 m arrival can leave the driver outside the stall or visit radius.
  const close = goal.food || goal.outing;
  if (goal.quiet) { if (left < 4 && way.off > 10 && now - foundAt > 1500) seek(now); } else if (goal.arrived || left < (close ? 6 : 15) && way.off < (close ? 10 : 22)) { const { name, p } = goal, was = ferry; lead(null); $('guide').classList.add('done'); meet(p || { short: name }, now); sign('ok', false, 'Arrived', name); there = now + 6000; tipTill = 0; if (was) { ferry = false; parking = true; } if (p) face(...at(...p.at)); $('say').textContent = `You have arrived: ${name}`; return; }
  if (way.off < 30) lostAt = 0; else { lostAt ||= now; if (now - foundAt > 2000 && (now - lostAt > 1200 || way.off > 70)) seek(now); }        // the player took another street: a new way from there
  if (way.off > 30) return sign('on', false, span(way.off), 'Back to the street'); const [, , dx, dz] = point(way, way.at + 5), t = way.turns.find(t => (t.e ?? t.s) > way.at - 3), wrong = dx * Math.sin(car.h) - dz * Math.cos(car.h) < -.5; if (!wrong) backAt = 0; else { backAt ||= now; if (car.speed > 2 && now - backAt > 2500 && now - foundAt > 2500) seek(now); }        // who drives on gets a way that goes on
  const side = dx * Math.cos(car.h) + dz * Math.sin(car.h); if (wrong || Math.abs(side) < .8 || t && t.s - way.at < 9) sideAt = 0; else sideAt ||= now;      // it stands across the street
  if (pasada.now?.near) sign('end', false, '', goal.name); else if (wrong) sign('back', false, '', 'Turn round'); else if (sideAt && now - sideAt > 500) sign('turn', side < 0, '', side < 0 ? 'Left' : 'Right'); else if (t && t.s - way.at < 70) { const u = Math.abs(t.a) > 2.6, side = t.a < 0 ? 'left' : 'right'; if (t.ring && way.at > t.s) sign('turn', false, span(Math.max(0, t.e - way.at)), 'Leave the circle'); else sign(t.ring && Math.abs(t.a) < .6 ? 'on' : u ? 'back' : 'turn', t.a < 0, span(t.s - way.at), t.ring ? 'Round the circle' : u ? 'Turn round' : t.soft ? `Keep ${side}` : t.a < 0 ? 'Left' : 'Right'); } else if (t) sign('on', false, span(t.s - way.at), 'Straight'); else left < 14 ? sign('end', false, '', goal.name) : sign(left < 60 ? 'end' : 'on', false, span(left), 'Straight');
}
// Render the Patyo once at the current hour. Copy the pixels synchronously
// before restoring the street. Keep the live camera and drawing buffer size.
function capturePatyo(compose) {
  if (mode !== 'drive' || goal || Math.hypot(car.x - 20, car.z + 27) > 48 || renderer.getContext().isContextLost()) return;
  const shot = camera.clone(), surface = renderer.domElement, h = height(21, -26);
  shot.clearViewOffset();
  shot.aspect = surface.width / surface.height;
  shot.fov = 2 * Math.atan(Math.tan(27.5 * deg) * Math.max(.72, .8 / shot.aspect)) / deg;
  shot.near = 1;
  shot.position.set(60, h + 16, -11);
  shot.lookAt(-16, h + 6, -38);
  shot.updateProjectionMatrix();
  try {
    renderer.render(scene, shot);
    if (!renderer.getContext().isContextLost()) return compose(surface);
  } finally {
    renderer.render(scene, camera);
  }
}
const prepareCard = setupPostcard($, capturePatyo);
function postcard(key) {
  if (!outingProgress(pasada.book, key).complete) return;
  if (key === 'afternoon') { invitation = null; if (there && !goal) lead(null); }
  closeAll(); show('postcard'); prepareCard(key);
}
const pasada = setupPasada({ $, postcard, requestPassenger,
  synced: () => { seenStops = collected(pasada.book); },
  canSuggest: () => !goal && !errand && !(car.eating > 0),
  suggest: to => mode === 'drive' ? lead({ ...to, outing: true }) : showPlace(to.look),
  lead, stop, tip, show, closeAll, goal: () => goal || there, face, press: k => { $('pads').classList.toggle('stop', k === 'down'); $('pads').classList.toggle('new', k === 'up'); }, idle: () => performance.now() > tipTill, left: () => goal && way ? way.L - way.at : null, dark: on => { if (goal) goal.dark = on; if (on) $('guide').hidden = true; }, led: () => ferry || parking, stopDriver: () => ride(false), blocked: () => blocked(2) < 4, food: dish => { const go = () => { if (car.foot) mount(); fetchFrom(dish); }; mode === 'drive' ? go() : toStreet(go); }, tricycle: look => { const { ride } = car.left || car; if (mode !== 'drive' || ride === 'tricycle') return; if (look) before = ride; takeRide('tricycle'); }, down: then => mode !== 'drive' && (toStreet(() => requestAnimationFrame(() => requestAnimationFrame(then))), true), ring: () => { before = null; startSound(); coin(); setTimeout(() => (halt || mode !== 'drive') && stopSound(), 700); }, stall: dish => { const s = shops.door(dish); if (!s) return ''; const n = nearestRoad(s.x, s.z, 40, 3)?.way.name, d = Math.hypot(s.x - car.x, s.z - car.z), far = d < 950 ? `${Math.max(10, Math.round(d / 10) * 10)}\u00a0m` : `${(d / 1000).toFixed(1)}\u00a0km`; return mode === 'drive' ? n ? `${n}, ${far}` : far : n || ''; }, street: () => mode === 'drive' && !car.foot, flag: c => { const i = marks.findIndex(m => m.hail); if (i >= 0) marks.splice(i, 1)[0].el.remove(); if (c) { const m = mark('l-place', '', c.X, c.Z, 2.1, -1); m.hail = m.near = true; m.el.classList.add('bare', 'hail'); m.el.append($('find-passenger').querySelector('svg').cloneNode(true)); } }, ahead: () => { if (!car.foot) view.yaw = view.tilt = 0; }, keys: () => by === 'pad' ? ['<kbd>RT</kbd>', '<kbd>LT</kbd>'] : ['<kbd>↑</kbd>', '<kbd>↓</kbd>'], turn: () => { if (!way) return; const [, , dx, dz] = point(way, 3); if (dx * Math.sin(car.h) - dz * Math.cos(car.h) < -.2) place(car.x, car.z, Math.atan2(dx, -dz)); }, begin: () => { if (mode !== 'drive' || Math.hypot(car.x, car.z) > 700) startDrive(...DRIVE_FROM); ride(false); takeRide('tricycle'); canvas.focus({ preventScroll: true }); }, place: p => { leaveDrive(); showPlace(p); } });      // the game with passengers
// Compare with this session's last observation. Purchases and visits are saved by their owners.
let seenStops = collected(pasada.book), notice = null;
// At the stall or the last stop, keep one next step under the same thumb until the player moves on.
let invitation = null;
function afternoonStep(update) {
  if (update.key !== 'afternoon' || pasada.selected !== 'afternoon') return false;
  if (!update.complete && update.next !== 'glorietta') return !!pasada.treat?.caption;
  if (goal || errand || (pasada.on && pasada.now.is !== 'paid')) return false;
  const caption = `${items[update.added].name} · ${update.done.length}/${update.total}`;
  const visitPatyo = () => {
    pasada.suggestPlace('glorietta');
    // Only at the spot where the player finished eating. Moving toward the tricycle restores Ride.
    if (goal?.outing && update.added === 'habhab' && car.foot && Math.hypot(car.x - car.left.x, car.z - car.left.z) < 14)
      goal.stall = { x: car.x, z: car.z };
  };
  const action = update.complete
    ? { text: 'See your postcard', run: () => postcard('afternoon') }
    : { text: 'Visit the Patyo', run: visitPatyo };
  invitation = { ...action, added: update.added, caption, x: car.x, z: car.z };
  return true;
}
function dismissNotice() {
  notice = null;
  $('outing-note').hidden = true;
  seenStops = collected(pasada.book);
}
function progressNotice(now) {
  const done = collected(pasada.book);
  const update = newProgress(seenStops, pasada.selected, pasada.book, done);
  seenStops = done;
  const button = $('outing-note');
  // A purchase may finish Food trip while lingering at the same stall adds Calle Budin.
  // Keep the postcard invitation while the vendor is speaking or the player is eating.
  if (update && (!notice?.complete || update.complete && update.key === pasada.selected)) {
    if (afternoonStep(update)) return dismissNotice();
    const { key, added, done, total, complete } = update;
    const name = outings[key].short;
    notice = { key, complete, until: 0 };
    button.hidden = true;
    button.textContent = complete ? `${name} complete · View postcard`
      : `${key === 'afternoon' ? items[added].name : name} · ${done.length}/${total}`;
  }
  if (!notice) return;
  const waiting = pasada.busy || car.eating > 0 || now < tipTill;
  if (goal || errand || pasada.on && pasada.now.is !== 'paid' || Math.abs(car.speed) >= .6 ||
      document.body.classList.contains('clean') || notice.until && (waiting || now > notice.until)) {
    dismissNotice();
    return;
  }
  if (waiting || pasada.on) return;
  notice.until ||= now + 5000;
  button.hidden = false;
}

const shops = setupShops({ pasada, wear, turnTo });
// at the door of what one came for the button buys it at once: he gets off, stands before it and eats
const ate = () => { errand = null; if (goal?.food) lead(null); }, fetchFrom = (dish, shop = shops.door(dish)) => { errand = shop; if (!errand) { ate(); return tip(`No open stall for ${dish.toLowerCase()} here.`, 4); } if (Math.hypot(errand.x - car.x, errand.z - car.z) > 14) lead({ x: errand.x, z: errand.z, name: dish, food: true }); };
const fetchFood = () => { const s = errand; if (!s) return null; const o = shops.offer(s); return { ...o, run: () => { ride(false); if (shops.takes(s) || pasada.book.money < s.price) return o.run(); if (!getOff()) return tip('No room to get off here.', 2.5); const d = wall(s.x + Math.sin(s.h) * .9, s.z - Math.cos(s.h) * .9).d > .3 ? .9 : 0, x = s.x + Math.sin(s.h) * d, z = s.z - Math.cos(s.h) * d, l = car.left, free = a => { let m = 9; for (let k = 1; k < 4; k += .5) { const X = x - Math.sin(a) * k, Z = z + Math.cos(a) * k; m = Math.min(m, Math.hypot(X - l.x, Z - l.z) - 1.6, wall(X, Z).d * 2 - .6); } return m; };       // seen from where neither the tricycle nor a wall stands between
    Object.assign(car, { x, z, h: s.h }); view.yaw = [0, .8, -.8, 1.3, -1.3].map(a => s.h + Math.PI + a).reduce((a, b) => free(a) > 0 || free(a) >= free(b) ? a : b); view.fresh = true; o.run(); } }; };
// the one button of the street: what one can do right here, or nothing
let deal = null; const act = () => { if (!deal || $('act').hidden) return; deal.run(); if (errand && (car.eating > 0 && car.eats === errand.dish || pasada.book.bag === errand.dish)) ate(); stood = -12; offer(); }; $('act').onclick = () => { act(); if (!halt) canvas.focus({ preventScroll: true }); };      // stood: for a moment nothing new stands under the thumb
const REACH = { shop: 2.6, ride: 2.4, talk: 2.1 }, ALITAO = at(...PLACES.find(p => p.id === 'alitao').at); let stood = 0;
const gift = () => pasada.now?.is === 'paid' && !$('fare-heart').textContent ? shops.give(folk.list.find(p => p.post?.voice)) : null;       // for the passenger who just got out, unless something new was learned: that line stays
// Reuse the waiting passenger. After merienda the tricycle is still at the door.
function canFindPassenger() {
  if (mode !== 'drive' || goal || there || errand || ferry || parking || car.eating > 0 ||
      pasada.on || pasada.busy || document.body.classList.contains('clean')) return false;
  if (car.foot) return car.left.ride === 'tricycle' && (Math.hypot(car.x - car.left.x, car.z - car.left.z) < 14 ||
    nearby?.id === 'glorietta' && pasada.afternoon().complete);
  return car.ride === 'tricycle' && !!pasada.hails && !pasada.hail;
}
function requestPassenger() {
  invitation = null;
  if (!canFindPassenger()) return pasada.start();
  if (car.foot) mount();
  dismissNotice();
  pasada.findPassenger();
  offer();
  canvas.focus({ preventScroll: true });
}
$('find-passenger').onclick = () => {
  if (!halt && canFindPassenger()) requestPassenger();
};
const offerDriver = () => ({ text: 'Drive for me', primary: true, run: () => ride(true) });
function offer() {                                          // riding: get off, when it has stood for a moment. On foot: whatever is nearest, the shop or what was ridden here
  let to = null, least = 1; const put = (d, r, f) => { if (d / r < least) { least = d / r; to = f; } };
  // After arriving, leave the purchase available until the visitor moves on.
  if (errand && !goal && Math.hypot(errand.x - car.x, errand.z - car.z) > 18) errand = null;
  if (errand?.shut && !car.foot && pasada.now?.is !== 'ride') fetchFrom(errand.dish);       // seen from near, something stands before that door: the next one
  const finder = $('find-passenger'), showFinder = canFindPassenger();
  if (finder.hidden === showFinder) finder.hidden = !showFinder;
  const clean = document.body.classList.contains('clean');       // with the text hidden nothing can be bought by mistake
  const stopped = Math.abs(car.speed) <= .3 && !ferry && !parking;
  if (invitation && (pasada.selected !== 'afternoon' || goal || errand || Math.hypot(car.x - invitation.x, car.z - invitation.z) > (car.foot ? 3 : 12))) invitation = null;
  if (goal?.stall && (!car.foot || Math.hypot(car.x - goal.stall.x, car.z - goal.stall.z) > .5)) goal.stall = null;
  if (car.eating > 0) stood = 0;
  else if (!clean && stopped && invitation && !pasada.on && !pasada.busy && !pasada.hail) to = () => invitation;
  else if (!clean && stopped && goal?.stall) to = offerDriver;
  else if (car.foot) {
    const l = car.left, X = car.x - l.x, Z = car.z - l.z, sl = Math.sin(l.h), cl = Math.cos(l.h), f = X * sl - Z * cl, s = !clean && shops.near(car.x, car.z, REACH.shop);
    put(Math.max(0, Math.hypot(f - clamp(f, -l.size.back, l.size.front), X * cl + Z * sl) - l.size.half), REACH.ride, () => ({ text: 'Ride', run: () => { mount(); canvas.focus({ preventScroll: true }); } }));
    if (s) put(Math.hypot(s.x - car.x, s.z - car.z), REACH.shop, () => shops.offer(s));
    if (!to && !clean) { const p = company(car.x, car.z, REACH.talk); if (p) { const voice = p.post?.voice || voiceOf(LOOKS[p.look].id); fetchVoice(voice); const gift = shops.give(p); to = () => gift || ({ text: 'Talk', run: () => { const waits = p.still && !p.stool && !p.post; turnTo(p, 6); pasada.say(chat(voice, Math.hypot(car.x - ALITAO[0], car.z - ALITAO[1]) < 90, waits), 6); } }); } }
  } else if (pasada.hail) to = () => ({ text: 'Give a ride', run: () => { takeRide('tricycle'); pasada.take(); } });
  else if (!clean && gift()) to = gift;
  else if (!clean && pasada.treat) to = () => pasada.treat;
  else if (!clean && errand && !errand.shut && pasada.now?.is !== 'ride' && Math.abs(car.speed) < .6 && Math.hypot(errand.x - car.x, errand.z - car.z) < 14) to = fetchFood;
  else if (!stopped) stood = 0;
  else if (!clean && goal && (goal.outing || goal.food ||
    pasada.now?.is === 'fetch' && pasada.now.led && !pasada.now.stopping ||
    pasada.now?.is === 'ride' && !pasada.now.near)) to = offerDriver;
  else if (pasada.on && pasada.now.is !== 'paid') stood = 0;
  else if (++stood > 8) to = () => !clean && !pasada.on && shops.stall(car.x, car.z) || ({ text: 'Walk', run: () => { ride(false); if (!getOff()) return tip('No room to get off here.', 2.5); if (by === 'keys' && !thumbs.matches) tip('<kbd>Shift</kbd> to run.', 3); else tipTill = 0; } });
  if (document.body.classList.contains('foot') !== car.foot) { document.body.classList.toggle('foot', car.foot); for (const k in input) input[k] = 0; }
  deal = to && to(); const e = $('act');
  const [, dot, name, price] = e.children, caption = deal?.caption || '';
  if (name.dataset.caption !== caption) name.dataset.caption = caption;
  e.classList.toggle('primary', !!(deal?.primary || caption || !car.foot && pasada.hail ||
    deal?.price && errand?.dish === deal.text && pasada.book.money >= deal.price));
  $('wallet').classList.toggle('outing', !!invitation || goal?.p?.id === 'glorietta' && !!goal.outing || car.eating > 0);
  finder.classList.toggle('secondary', !!caption);
  if (e.hidden !== !deal) e.hidden = !deal; if (!deal) return;
  const sum = deal.price ? `₱${deal.price}` : ''; if (name.textContent !== deal.text) name.textContent = deal.text; if (price.textContent !== sum) price.textContent = sum; dot.className = deal.dot ? 'dot' : ''; dot.style.background = deal.dot || ''; const said = deal.price ? `Buy ${deal.text}, ${deal.price} pesos` : caption ? deal.text + ', ' + caption : deal.text; if (e.ariaLabel !== said) e.ariaLabel = said;
}
export const inside = () => ({ pasada, shops, offer, act, get deal() { return deal; }, enter, openSet, shut, toStreet, ride, chauffeur, guide, SETS, setOf, get ferry() { return ferry; }, get hour() { return hour; }, route, closeAll, lead, get way() { return way; }, get goal() { return goal; },  busy: () => pending, day, draw: () => renderer.render(scene, camera), hold: h => { held = h; car.body.visible = !h && mode === 'drive'; }, LITE, renderer, scene, camera, controls, perf, pose, setPose, flyTo, startDrive, leaveDrive, terrain, city, nature });   // for tests and the console
start().catch(e => { console.error(e); fail('Something went wrong while building the map.'); });
