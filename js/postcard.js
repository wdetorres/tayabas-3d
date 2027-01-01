// Prepared only after a tap. Nothing here uploads a picture or changes the save.
import { outings, stops } from './journal.js';

const cards = {
  afternoon: { scene: 'afternoon', line: 'An afternoon in', ink: '#ac402c', file: 'an-afternoon-in-tayabas' },
  food: { scene: 'habhab', line: 'Food trip in', ink: '#366243', file: 'tayabas-food-trip' },
  pasalubong: { scene: 'yema', line: 'Pasalubong from', ink: '#99511a', file: 'tayabas-pasalubong' },
  old: { scene: 'casa', line: 'Old', ink: '#305580', file: 'old-tayabas' }
};
const caption = key => outings[key].order.map(id => stops[id].dish || stops[id].name).join('  ·  ');

function emblem(c, key) {
  if (key === 'food') {
    // A folded banana leaf.
    c.beginPath(); c.ellipse(0, 0, 74, 33, -.32, 0, 2 * Math.PI); c.fill();
    c.save(); c.clip(); c.strokeStyle = '#fff8e7';
    c.beginPath(); c.moveTo(-69, 23); c.lineTo(69, -23);
    for (let x = -40; x <= 40; x += 20) {
      c.moveTo(x - 19, -x / 3 - 31); c.lineTo(x, -x / 3); c.lineTo(x + 6, -x / 3 + 27);
    }
    c.stroke(); c.restore();
  } else if (key === 'pasalubong') {
    c.fillRect(-56, -8, 112, 9);
    c.fillRect(-50, 7, 43, 34); c.fillRect(7, 7, 43, 34);
    for (const sign of [-1, 1]) {
      c.beginPath(); c.moveTo(0, -9); c.bezierCurveTo(sign * 55, -80, sign * 60, -9, 0, -9); c.stroke();
    }
  } else if (key === 'old') {
    // Two arches of the Alitao Bridge.
    c.fillRect(-77, -23, 154, 8);
    c.beginPath(); c.moveTo(-71, -9); c.lineTo(71, -9); c.lineTo(71, 32); c.lineTo(63, 32);
    c.arc(35, 32, 28, 0, Math.PI, true); c.lineTo(-7, 32); c.arc(-35, 32, 28, 0, Math.PI, true);
    c.lineTo(-71, 32); c.closePath(); c.fill();
  } else {
    // The octagonal roof of the Patyo.
    c.beginPath(); c.moveTo(-73, -5); c.lineTo(0, -43); c.lineTo(73, -5); c.closePath(); c.fill();
    c.fillRect(-79, -6, 158, 6);
    for (const x of [-60, -28, 22, 54]) c.fillRect(x, 0, 6, 33);
    c.fillRect(-70, 33, 140, 6);
  }
}

function postmark(c, key) {
  c.save();
  c.translate(894, 1080);
  c.rotate(-.16);
  c.strokeStyle = c.fillStyle = cards[key].ink;
  c.lineWidth = 5;
  for (const r of [112, 101]) {
    c.beginPath(); c.arc(0, 0, r, 0, Math.PI * 2); c.stroke();
  }
  c.textAlign = 'center';
  c.font = '800 22px Archivo, sans-serif';
  c.fillText('TAYABAS', 0, -55);
  c.fillText('QUEZON', 0, 77);
  emblem(c, key);
  c.lineWidth = 3;
  for (const y of [-22, 0, 22]) {
    c.beginPath(); c.moveTo(-98, y);
    c.bezierCurveTo(-153, y + 30, -173, y - 30, -226, y); c.stroke();
  }
  c.restore();
}

export async function makePostcard(image, key = 'afternoon') {
  const page = document.createElement('canvas');
  page.width = 1080; page.height = 1350;
  const c = page.getContext('2d');
  if (!c) throw new Error('No canvas');
  c.fillStyle = '#fff8e7'; c.fillRect(0, 0, 1080, 1350);
  const scale = Math.max(1000 / image.width, 900 / image.height);
  const w = 1000 / scale, h = 900 / scale;
  c.drawImage(image, (image.width - w) / 2, (image.height - h) / 2, w, h, 40, 40, 1000, 900);
  c.fillStyle = '#20344a';
  c.font = '600 47px Archivo, sans-serif';
  c.fillText(cards[key].line, 50, 1019);
  c.font = '900 151px Archivo, sans-serif';
  c.fillText('Tayabas', 43, 1151, 585);
  c.font = '600 36px Archivo, sans-serif';
  c.fillText(caption(key), 52, 1231, 955);
  postmark(c, key);
  c.fillStyle = '#aaa28e'; c.fillRect(51, 1260, 978, 2);
  c.fillStyle = '#405061';
  c.font = '700 25px Archivo, sans-serif';
  c.fillText('Tayabas City, Quezon', 53, 1305);
  c.textAlign = 'right'; c.font = '450 22px Archivo, sans-serif';
  c.fillText('© OpenStreetMap contributors, Overture Maps', 1028, 1305);
  return new Promise((resolve, reject) => page.toBlob(blob => blob ? resolve(blob) : reject(new Error('No JPEG')), 'image/jpeg', .93));
}

async function photo(capture, key, fallback) {
  try {
    const live = key === 'afternoon' && capture(makePostcard);
    if (live) return await live;
  } catch { /* The local view is also available without WebGL. */ }
  const image = new Image();
  image.src = fallback;
  await image.decode();
  return makePostcard(image, key);
}

export function setupPostcard($, capture) {
  const dialog = $('postcard'), img = $('souvenir'), save = $('save-card'), share = $('share-card'), status = $('card-status');
  let version = 0, url, file;
  function clear() {
    version++;
    if (url) URL.revokeObjectURL(url);
    url = file = null;
    img.removeAttribute('src'); save.removeAttribute('href');
    img.hidden = save.hidden = share.hidden = true;
    status.textContent = 'Making your postcard…';
  }
  dialog.addEventListener('close', () => { if (!dialog.open) clear(); });
  $('keep-going').onclick = () => dialog.close();
  share.onclick = async () => {
    const current = version;
    try { await navigator.share({ title: $('postcard-title').textContent, files: [file] }); }
    catch (error) {
      if (current === version && error.name !== 'AbortError') status.textContent = 'Sharing is unavailable here. Save the picture instead.';
    }
  };
  img.onerror = () => { if (dialog.open && img.getAttribute('src')) { clear(); status.textContent = 'The picture could not load. Try again from My Tayabas.'; } };
  return async key => {
    clear();
    const current = version, { scene, file: base } = cards[key];
    const fallback = new URL(`../data/${scene}.jpg`, import.meta.url).href;
    const name = base + '.jpg';
    $('postcard-title').textContent = outings[key].title;
    img.alt = `${outings[key].title} · Tayabas City, Quezon. ${caption(key)}.`;
    let blob;
    try { blob = await photo(capture, key, fallback); } catch { /* Allow saving the scene itself. */ }
    if (current !== version || !dialog.open) return;
    url = blob && URL.createObjectURL(blob);
    save.download = name;
    img.src = save.href = url || fallback;
    save.hidden = img.hidden = false;
    status.textContent = 'You can also press and hold the picture to save it.';
    if (blob && navigator.share && navigator.canShare) {
      try {
        file = new File([blob], name, { type: 'image/jpeg' });
        share.hidden = !navigator.canShare({ files: [file] });
      } catch { /* File sharing is optional. */ }
    }
  };
}
