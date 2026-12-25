// One material draws every wall, roof and sign: plaster, block, timber, corrugated sheet, stone, and windows, doors and shop
// fronts with real depth. All of it is worked out from a seed on each face, plus two small noise maps and one sheet of painted signs.
// Photos (photos.js) lie over it as detail: each is divided by its own mean, so the paint keeps its colour, and fades out with distance.
import * as THREE from 'three';
import { lit, Q } from './light.js';
import { TABLE } from './houses.js';
import { WALL } from './photos.js';

// ---------- noise maps that repeat without a seam
function octave(N, fx, fy, seed, out, amp) {                 // smooth random hills, fx by fy of them across the map
  let h = seed * 7919 | 1; const g = new Float32Array(fx * fy); for (let i = 0; i < g.length; i++) { h = Math.imul(h ^ h >>> 15, 0x2c1b3c6d); h = Math.imul(h ^ h >>> 12, 0x297a2d39) + 0x9e3779b9 | 0; g[i] = ((h ^ h >>> 15) >>> 0) / 4294967296; }
  const X = new Int32Array(N), Y = new Int32Array(N), U = new Float32Array(N); for (let i = 0; i < N; i++) { const x = i * fx / N, a = Math.floor(x), t = x - a; X[i] = a; Y[i] = (a + 1) % fx; U[i] = t * t * (3 - 2 * t); }
  for (let j = 0, o = 0; j < N; j++) { const y = j * fy / N, b = Math.floor(y), t = y - b, v = t * t * (3 - 2 * t), r0 = b * fx, r1 = (b + 1) % fy * fx; for (let i = 0; i < N; i++, o++) { const p = g[r0 + X[i]], q = g[r1 + X[i]], a = p + (g[r0 + Y[i]] - p) * U[i], c = q + (g[r1 + Y[i]] - q) * U[i]; out[o] += (a + (c - a) * v) * amp; } }
}
function field(N, list) { const f = new Float32Array(N * N); let s = 0, lo = 1e9, hi = -1e9; for (const [fx, fy, a, k] of list) octave(N, fx, fy, k + fx * 31 + fy, f, a); for (const v of f) { s += v; lo = Math.min(lo, v); hi = Math.max(hi, v); } s /= f.length; const m = Math.max(hi - s, s - lo); for (let i = 0; i < f.length; i++) f[i] = .5 + (f[i] - s) / m * .5; return f; }   // average is exactly one half, so far away it changes nothing
function map(N, w) { const t = new THREE.DataTexture(w, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t; }
function noiseMaps() {
  const N = Q.low ? 256 : 512, f = N / 512, a = new Uint8Array(N * N * 4), b = new Uint8Array(N * N * 4);
  const blot = field(N, [[4, 4, 1, 1], [9, 9, .55, 2], [19, 19, .3, 3], [41, 41, .16, 4], [96 * f, 96 * f, .09, 5]]), grain = field(N, [[128 * f, 128 * f, .6, 6], [256 * f, 256 * f, 1, 7], [61, 61, .35, 8]]), streak = field(N, [[23, 2, .9, 9], [61, 3, 1, 10], [128 * f, 5, .5, 11], [7, 1, .5, 12], [96 * f, 24, .22, 25]]), edge = field(N, [[5, 5, 1, 13], [11, 11, .6, 14], [27, 27, .3, 15], [64, 64, .15, 16]]);
  const h1 = field(N, [[14, 14, 1, 17], [31, 31, .5, 18], [70, 70, .25, 19]]), h2 = field(N, [[110 * f, 110 * f, 1, 20], [220 * f, 220 * f, .8, 21]]), M = N - 1;
  for (let j = 0, o = 0; j < N; j++) for (let i = 0; i < N; i++, o += 4) {
    const k = j * N + i, r = j * N + (i + 1 & M), u = (j + 1 & M) * N + i; a[o] = blot[k] * 255; a[o + 1] = grain[k] * 255; a[o + 2] = streak[k] * 255; a[o + 3] = edge[k] * 255;
    b[o] = 128 + (h1[k] - h1[r]) * 2200 * f; b[o + 1] = 128 + (h1[k] - h1[u]) * 2200 * f; b[o + 2] = 128 + (h2[k] - h2[r]) * 420 * f; b[o + 3] = 128 + (h2[k] - h2[u]) * 420 * f;
  }
  return [map(N, a), map(N, b)];
}

// ---------- signs: 56 long boards and 8 square ones, all names invented
const BOARDS = [
  ['ALING NENA', 'SARI-SARI STORE', 'Load  •  Yelo  •  Softdrinks', '#f3ead2', '#9c2a22', 0], ['R.V. MERCADO', 'HARDWARE & CONSTRUCTION SUPPLY', 'Semento  Bakal  Yero  Pintura', '#e9c53d', '#1f2a55', 1], ['TRES MARIA', 'BAKERY', 'Mainit na Pandesal araw-araw', '#7a2f26', '#f6e3b4', 2], ['KUYA BOY', 'VULCANIZING', 'Interior • Tire Patch • Hangin', '#e7e5dd', '#1c1c1c', 3],
  ['MARIKIT', 'Beauty Salon', 'Gupit  Rebond  Kulay  Manicure', '#d9a3b4', '#5a1f3d', 2], ['LUTONG BAHAY', 'CARINDERIA', 'Tapsilog • Pansit • Lugaw', '#2f6b45', '#f7f0d8', 0], ['STA. ROSA', 'BOTIKA', 'Gamot at Bitamina', '#eef1ee', '#1f7a4a', 1], ['J & L', 'WATER REFILLING STATION', 'Purified • Mineral   FREE DELIVERY', '#cfe3ec', '#1b4f86', 1],
  ['ILAW NG TAHANAN', 'ELECTRICAL SUPPLY', 'Wires  Bulbs  Breakers', '#1f3f73', '#f2d24a', 1], ['BIGASAN NI TATAY', 'RICE RETAILER', 'Dinorado  Sinandomeng  Malagkit', '#efe6c8', '#2f5a2a', 0], ['D & G', 'MOTOR PARTS', 'Accessories • Repair • Change Oil', '#22252b', '#e2e0d8', 3], ['LUNTIAN', 'AGRI SUPPLY', 'Abono  Binhi  Feeds', '#c8d8a6', '#2b4d1f', 1],
  ['BARBERO NG BAYAN', '', 'Gupit 60   Ahit 40', '#f0ede4', '#1f3d6e', 3], ['LAMBANOG', 'NI MANG ISKO', 'Tunay na gawang Tayabas', '#6b4a2b', '#f1dfb0', 2], ['ESKWELA', 'SCHOOL SUPPLIES', 'Xerox  Print  Lamination  ID', '#dfe7ee', '#b0312a', 1], ['TELA AT SINULID', 'TAILORING', 'Uniform • Barong • Repair', '#e5d2b0', '#4a2a52', 2],
  ['BAHAY KAPE', '', 'Kapeng Barako', '#3b2a20', '#e8d2a4', 2], ['UKAY-UKAY', 'BAGONG BUKAS', 'P35  P50  P100', '#e6e2d6', '#a8352c', 3], ['SAN ISIDRO', 'LPG & BIGAS', 'Tumatanggap ng Order', '#b7432f', '#f5ead0', 1], ['CELLTECH', 'CELLPHONE REPAIR', 'E-Load • Accessories', '#dcdfe0', '#22408a', 1],
  ['ROOM FOR RENT', '', 'Inquire inside', '#e8dfc6', '#2a2a28', 3], ['MATAAS NA KAHOY', 'FURNITURE', 'Sala Set  Aparador  Kama', '#8b5a36', '#f4e6c6', 0], ['ANI', 'FRUITS & VEGETABLES', 'Sariwa araw-araw', '#e9e4cf', '#3b7a35', 0], ['PAMILIHAN', 'GENERAL MERCHANDISE', 'Wholesale & Retail', '#d8dcd8', '#8a2723', 1],
  ['NARDO & SONS', 'AUTO SUPPLY', 'Langis  Baterya  Goma', '#d9d5c6', '#23314f', 1], ['TINAPAYAN NI LOLA', '', 'Ensaymada  •  Spanish Bread', '#e8d3a2', '#6b3118', 2], ['ATE BETH', 'SARI-SARI STORE', 'Load  Kape  Itlog  Asin', '#c9d9c4', '#28502f', 0], ['NGITI', 'DENTAL CLINIC', 'Bunot  Pasta  Pustiso', '#e9eeee', '#23657a', 1],
  ['MANG TONYO', 'WELDING SHOP', 'Gate  Grills  Trusses  Hagdan', '#4a4f52', '#e6e0cc', 3], ['PANCIT HABHAB', '', 'Merienda  •  Halo-Halo', '#b8472f', '#f6e7bd', 0], ['LIWAYWAY', 'FLOWER SHOP', 'Patay  Kasal  Binyag', '#ead7dc', '#6a2f55', 2], ['3 BIBE', 'FEEDS & POULTRY', 'Sisiw  Patuka  Bitamina', '#e2cf8a', '#5a2a1a', 1],
  ['KALYE UNO', 'BIKE & MOTOR PARTS', 'Gulong • Kadena • Preno', '#e6e4dc', '#b0382c', 3], ['DOÑA PILAR', 'PANSITAN AT CATERING', 'Tumatanggap ng Handaan', '#5b2b2a', '#eedcae', 2], ['BUKID FRESH', 'KARNE AT ISDA', 'Baboy  Manok  Bangus', '#f0ece0', '#a82c2a', 1], ['KASULATAN', 'NOTARY PUBLIC', 'Affidavit  Deed  Contract', '#e4e0d2', '#2b2b2b', 2],
  ['SINAG', 'SOLAR & ELECTRONICS', 'TV  Radio  Fan Repair', '#254a73', '#f0e6c8', 1], ['PUTO SEKO', 'PASALUBONG CENTER', 'Broas  •  Yema  •  Hopia', '#d8b978', '#5a2417', 0], ['MAHUSAY', 'PHOTOCOPY CENTER', 'Print  Scan  Laminate  Bind', '#dfe4e6', '#275b8f', 3], ['TINDAHAN NI INTOY', '', 'Bukas 5 AM hanggang 10 PM', '#dcd6c2', '#7a2a22', 0],
  ['GINTONG ARO', 'PAWNSHOP', 'Sangla  •  Padala  •  Bills', '#8c2a26', '#f1d98a', 1], ['HILOT AT GINHAWA', '', 'Masahe  Hilot  Ventosa', '#d5dccb', '#3d5a35', 2], ['ANGKAN', 'LECHON MANOK', 'Buo 280   Kalahati 145', '#d9912f', '#5c1f14', 0], ['R & B', 'GLASS AND ALUMINUM', 'Bintana  Pinto  Screen', '#cfd9dd', '#30435c', 1],
  ['SALINLAHI', 'FUNERAL SERVICES', '24 Oras', '#ece9e0', '#3a3a3a', 2], ['MAKINA', 'SEWING & UPHOLSTERY', 'Sopa  Kurtina  Seat Cover', '#b9c7b0', '#4a2c22', 3], ['PISO WIFI', 'AT COMPUTER RENTAL', 'Hulog Barya Dito', '#2f4038', '#e9e2a8', 3], ['BALAY NIYOG', 'COPRA BUYER', 'Kopra  Bunot  Uling', '#cdbb93', '#3c3420', 0],
  ['YERO AT PINTURA', 'ROOFING CENTER', 'Long Span  Gutter  Turnilyo', '#d6dad6', '#8c3226', 1], ['MILAGROS', 'DRESS SHOP', 'Gown  Uniform  Alterations', '#e7dbe3', '#5b3566', 2], ['BOY LINIS', 'LAUNDRY', 'Laba  Tupi  Plantsa', '#cfe2e6', '#23607d', 3], ['TATLONG BITUIN', 'VIDEOKE & GRILL', 'Ihaw-ihaw gabi-gabi', '#2a2540', '#eeb84e', 0],
  ['MALINAW', 'OPTICAL', 'Salamin  •  Eye Check-up', '#eceff0', '#1d4d63', 1], ['LUPA AT BAHAY', 'REAL ESTATE', 'Bili  Benta  Paupa', '#dfe3d4', '#2c5a3b', 1], ['SUKA NI LOLO', '', 'Sukang Tuba  Bagoong  Patis', '#a98a58', '#38230f', 0], ['SILID ARALAN', 'TUTORIAL CENTER', 'Math  Reading  Filipino', '#e8e2b6', '#2f4f80', 3],
];
const SQUARES = [['OPEN', '#2f6b45', '#f3efdf'], ['LOAD\nDITO', '#e7dfc6', '#a32c25'], ['YELO\nP5', '#d7e6ee', '#1f4f8a'], ['PARKING', '#e2c64a', '#22242a'], ['BAWAL\nTUMAMBAY', '#efece2', '#a32c25'], ['FOR\nSALE', '#e9e5d8', '#22242a'], ['ICE\nCANDY', '#efd9dc', '#8a2b52'], ['CLINIC', '#eef1ee', '#1f6f57']];
const FONTS = ['Impact, "Arial Narrow Bold", sans-serif', '"Arial Black", Arial, Helvetica, sans-serif', 'Georgia, "Times New Roman", serif', '"Trebuchet MS", Verdana, sans-serif'];
function signSheet() {
  const S = Q.low ? .5 : 1, c = document.createElement('canvas'); c.width = c.height = 2048 * S; const g = c.getContext('2d'); g.scale(S, S); g.textAlign = 'center'; g.textBaseline = 'middle'; let n = 1; const R = () => { n = Math.imul(n ^ n >>> 15, 0x2c1b3c6d) + 0x9e3779b9 | 0; return ((n ^ n >>> 13) >>> 0) / 4294967296; };
  const fit = (t, x, y, px, w, font) => { g.font = `${px}px ${font}`; const m = g.measureText(t).width; if (m > w) g.font = `${px * w / m}px ${font}`; g.fillText(t, x, y); };
  const dirt = (x, y, w, h) => { for (let i = 0; i < 70; i++) { const u = x + R() * w, l = h * (.2 + R() * .8); g.fillStyle = `rgba(48,40,30,${.02 + R() * .05})`; g.fillRect(u, y + (R() < .7 ? 0 : h - l), 1 + R() * 7, l); } for (let i = 0; i < 60; i++) { g.fillStyle = `rgba(${R() < .5 ? '235,232,222' : '70,52,36'},${.05 + R() * .16})`; g.beginPath(); g.ellipse(x + R() * w, y + R() * h, 1 + R() * 9, 1 + R() * 4, R() * 3, 0, 7); g.fill(); } };
  const clipped = (x, y, w, h, f) => { g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); f(); dirt(x, y, w, h); g.restore(); };
  BOARDS.forEach(([a, b, t, bg, ink, kind], i) => {
    const x = i % 4 * 512, y = Math.floor(i / 4) * 128; clipped(x, y, 512, 128, () => {
      const f = FONTS[kind], G = g.createLinearGradient(x, y, x + 512, y + 128); G.addColorStop(0, bg); G.addColorStop(1, bg); g.fillStyle = G; g.fillRect(x, y, 512, 128); g.fillStyle = 'rgba(255,250,235,.10)'; g.fillRect(x, y, 512, 40 + R() * 30);
      g.strokeStyle = ink; g.lineWidth = 4; if (kind !== 3) g.strokeRect(x + 9, y + 9, 494, 110); g.fillStyle = ink; if (kind === 1) { g.fillRect(x + 9, y + 88, 494, 31); }
      if (kind === 0) { g.beginPath(); g.arc(x + 60, y + 58, 30, 0, 7); g.lineWidth = 5; g.stroke(); fit(a[0], x + 60, y + 60, 40, 40, FONTS[2]); }
      const cx = kind === 0 ? x + 300 : x + 256, w = kind === 0 ? 390 : 460; if (b) { fit(a, cx, y + 38, 46, w, f); fit(b, cx, y + 72, 27, w, f); } else fit(a, cx, y + 52, 58, w, f);
      g.fillStyle = kind === 1 ? bg : ink; fit(t, cx, y + 104, 20, w, 'Arial, Helvetica, sans-serif');
    });
  });
  SQUARES.forEach(([a, bg, ink], i) => clipped(i * 256, 1792, 256, 256, () => { g.fillStyle = bg; g.fillRect(i * 256, 1792, 256, 256); g.strokeStyle = g.fillStyle = ink; g.lineWidth = 7; g.strokeRect(i * 256 + 14, 1806, 228, 228); const l = a.split('\n'); l.forEach((t, j) => fit(t, i * 256 + 128, 1924 + (j - (l.length - 1) / 2) * 78, 76, 200, FONTS[i % 2])); }));
  const t = new THREE.CanvasTexture(c); t.type = THREE.UnsignedShort5551Type; t.anisotropy = 8; return t;   // 16 bits a dot are enough for dirty paint, so the shader undoes the screen curve itself
}

// ---------- shader
const HEAD = /* glsl */`
  varying vec2 vQ; flat varying vec4 vT; flat varying vec2 vC; flat varying vec4 vM; uniform sampler2D tTone,tBump,tSign; uniform float uWet,uNight;
  vec3 K,GLOW,NT,BASE; float ALPHA=1.,RG,MT,SUNK,AOD,AOS;                                                                             // colour, own light, normal, roughness, metal, sun and sky that reach this point
  float H(uint a,uint b){ uint h=a*374761393u+b*668265263u; h=(h^(h>>13))*1274126177u; return float(h^(h>>16))/4294967296.; }   // the same numbers as hash() in world.js
  float bar(float x,float r,float s){ return clamp((min(x+.5*s,r)-max(x-.5*s,-r))/s,0.,1.); }                             // exact share of a pixel s wide that [-r,r] covers
  float rect(vec2 p,vec2 r,vec2 s){ return bar(p.x,r.x,s.x)*bar(p.y,r.y,s.y); }
  float comb(float x,float P,float w,float s){ vec2 a=(x+vec2(.5,-.5)*s+.5*w)/P, I=floor(a)*w+min(fract(a)*P,vec2(w)); return clamp((I.x-I.y)/s,0.,1.); }   // the same for bars w wide every P
  vec3 lin(vec3 c){ return pow(c,vec3(2.2)); }
  uint iu(float x){ return uint(int(floor(x))+4096); }
  vec2 PN; float PF,PS;                                                                                                     // slope of the photo read last, and how much photos and their slopes count at this distance
#if PHOTO==1
  uniform sampler2DArray uWall,uWallN;
  float lod(vec2 dx,vec2 dy){ return .5*log2(max(dot(dx,dx),dot(dy,dy)))+9.3; }                                             // 896 px a picture, half a level sharper; much cheaper than textureGrad, which only the colours need
  vec2 slope(int l,vec2 p,vec2 dx,vec2 dy){ return PS>0.?(textureLod(uWallN,vec3(p,l),lod(dx,dy)).rg-.5)*4.*PS:vec2(0.); }
  vec4 photo(int l,vec2 p,vec2 dx,vec2 dy){ vec4 c=textureGrad(uWall,vec3(p,l),dx,dy); PN=slope(l,p,dx,dy); return vec4(4.*c.rgb*c.rgb,c.a); }        // colour as a multiple of the photo's mean
  vec4 leak(vec2 p,vec2 dx,vec2 dy){ return PF>0.?textureLod(uWall,vec3(p,7),lod(dx,dy))*PF:vec4(0.); }                        // r g water runs hanging from the top, b rust along the foot, a damp rising from the foot
  // a photo spread over a wall, s pictures a metre: two places of it take turns, so it never lines up with itself, and close by it is laid once more at a finer size
  vec4 spread(int l,vec2 q,vec2 px,vec2 dx,vec2 dy,float s){ if(PF<=0.) return vec4(1.,1.,1.,0.);
    float k=smoothstep(.485,.515,tA.a*.6+tB.r*.4), z=1.-smoothstep(.0016,.0045,px.y); vec2 p=q*s, n=vec2(0.); vec4 c=vec4(0.); dx*=s; dy*=s;
    if(k<1.){ c=photo(l,p,dx,dy)*(1.-k); n=PN*(1.-k); } if(k>0.){ c+=photo(l,p+vec2(.41,.57),dx,dy)*k; n+=PN*k; }
    if(z>0.){ vec2 f=slope(l,p*3.7+.23,dx*3.7,dy*3.7)*z; c.rgb*=1.+(f.x-f.y)*.22; n+=f*.6; } PN=n*PF; return vec4(mix(vec3(1.),c.rgb,PF*c.a),PF*c.a); }
#else
  vec4 photo(int l,vec2 p,vec2 dx,vec2 dy){ return vec4(1.,1.,1.,0.); }
  vec4 leak(vec2 p,vec2 dx,vec2 dy){ return vec4(0.); }
  vec4 spread(int l,vec2 q,vec2 px,vec2 dx,vec2 dy,float s){ return vec4(1.,1.,1.,0.); }
#endif`;
const SKIN = /* glsl */`
  // corrugated sheet: q.x across the ribs, q.y up the slope
  void sheet(vec2 q,vec2 px,vec2 dx,vec2 dy,vec3 col,float age,uint B,bool bare){
    float i=floor(q.x/.82), yy=q.y+H(B+iu(i),73u)*.5, j=floor(yy/2.5), r=H(B+iu(i)*31u,iu(j)), fade=1.-smoothstep(.02,.055,px.x), big=1.-smoothstep(.25,.7,px.x);
    vec4 a=tA, b=tB; float st=tS;
    bool box=H(B,181u)<.38&&age<.62; vec4 F=vec4(1.,1.,1.,0.), W=F; vec2 fn=vec2(0.);                                                                 // box: the wide ribs of newer long sheets
    if(PF>0.){ vec2 k=vec2(box?.4:.8224), o=vec2(0.,r*7.); F=photo(box?6:4,q*k+o,dx*k,dy*k); fn=PN; F.a*=PF; W=photo(5,q*.42+vec2(r*5.,r*3.),dx*.42,dy*.42); } float code=fade*(1.-F.a);
    float ph=q.x*82.67; NT.x+=cos(ph)*.62*code; NT.xy+=fn*vec2(box?.9:1.1,.6)*F.a; vec3 c=col*(1.+(r-.5)*.34*big)*(.90+.20*a.r)*(.94+.12*b.r); c*=1.+(.10*sin(ph)-.03)*code; c*=mix(vec3(1.),F.rgb,F.a*(bare?.8:.9));
    if(H(B,174u)<.35&&H(B+iu(i)*17u,iu(j)+7u)<.06) c=mix(c,vec3(.27,.27,.255)*(.8+.5*r),.6*big);                                          // a sheet that was replaced
    c=mix(c,vec3(.15,.135,.115),(.10+.34*age)*(.5+a.r)); float lap=smoothstep(.30,.0,abs(fract(yy/2.5)-.5)*2.5<1.25?min(fract(yy/2.5),1.-fract(yy/2.5))*2.5:1.);
    float ru=smoothstep(.0,.16,a.r*.34+b.r*.22+st*.44+lap*.12+(r-.5)*.14-(.88-.50*age)); vec3 rust=mix(vec3(.085,.036,.018),vec3(.22,.105,.045),clamp(b.g*.7+a.a*.5,0.,1.)); rust*=mix(vec3(1.),W.rgb,F.a); vec2 lk=vec2(q.x*.7+r*3.,fract(yy/2.5)*4.6); ru=max(ru,lk.y<1.?leak(lk,dx*vec2(.7,1.84),dy*vec2(.7,1.84)).b*smoothstep(.12,.45,age):0.); c=mix(c,rust,ru*.92);
    c=mix(c,vec3(.045,.043,.036),smoothstep(.52,.80,st)*(.18+.38*age)); c*=1.-.45*comb(yy,2.5,.02,px.y)*big; c*=1.-.25*comb(q.x,.82,.012,px.x);
    float sc=comb(q.x,.228,.02,px.x)*comb(yy,.83,.02,px.y)*code; c*=1.-.5*sc;
    K=c; MT=bare?.55*(1.-ru):0.; RG=mix(bare?.42:.50,.92,max(ru,.35*a.r)); RG=mix(min(RG+.22,.9),RG,fade); }
  // m: 0 plaster 1 smooth concrete 2 hollow block 3 boards lying 4 boards standing 5 sheet 6 woven 7 stone
  void skin(vec2 q,vec2 px,vec2 dx,vec2 dy,int m,float age,uint B,bool blank){
    vec3 c=BASE; float v=q.y, fine=1.-smoothstep(.012,.05,px.y), top=vT.a*25.5, d=top>0.?max(top-v,0.):9.; vec4 a=tA, b=tB, bp=tN; RG=.9;
    vec4 F=m==5||m==6||m==3||m==4?vec4(1.,1.,1.,0.):spread(m<2?0:2,q,px,dx,dy,m==7?.8:.42); vec2 fn=PN; if(m<2){ float k=.6+.4*min(age*1.6,1.); F.rgb=mix(vec3(1.),F.rgb,k); fn*=k; } float gr=fine*(1.-F.a);                             // gr: the code-made grain, which the photo takes over
    if(m==5){ sheet(q,px,dx,dy,c,age,B,H(B,105u)<.6); c=K; }
    else if(m==2){
      float row=floor(v/.2), x=q.x+.2*mod(row,2.), cl=floor(x/.4), J=1.-(1.-comb(x,.4,.016,px.x))*(1.-comb(v,.2,.016,px.y)), r=H(B+iu(cl),iu(row)), k=1.-smoothstep(.07,.2,px.y); vec2 f=vec2(fract(x/.4)-.5,fract(v/.2)-.5);
      c*=(.86+.28*a.r)*(1.+(r-.5)*.30*k)*(1.+(b.g-.5)*.20*gr)*F.rgb; c=mix(c,vec3(.36,.345,.31)*(.85+.3*b.r),J*.75); NT.xy+=smoothstep(.44,.5,abs(f))*sign(f)*vec2(.55,.5)*fine+bp.zw*.55*gr+fn*F.a; }
    else if(m==3||m==4){
      vec2 g=m==3?q:vec2(v,q.x), gs=m==3?px:px.yx; float P=m==3?.13+.07*H(B,163u):.10+.08*H(B,163u), n=floor(g.y/P), f=fract(g.y/P), r=H(B+77u,iu(n)), k=1.-smoothstep(P*.35,P*.9,gs.y); vec2 gx=m==3?dx:dx.yx, gy=m==3?dy:dy.yx;
      vec2 u=vec2(1.,.89)/(8.*P); F=PF>0.?photo(3,vec2((f+floor(r*8.))*.125,g.x*u.y+r*5.),gx.yx*u,gy.yx*u):F; fn=m==3?PN.yx:PN; F.a*=PF; gr=fine*(1.-F.a); vec4 w=textureGrad(tTone,vec2(g.y*1.7+r*3.,g.x*.09+r*5.),vec2(gx.y*1.7,gx.x*.09),vec2(gy.y*1.7,gy.x*.09)); float peel=smoothstep(0.,.05,w.b*.55+b.r*.45-(.80-.33*age));
      c*=(1.+(r-.5)*.34*k)*(.90+.20*a.r)*mix(vec3(.84+.32*w.b),mix(vec3(1.),F.rgb,.55),F.a); vec3 wood=vec3(.215,.165,.12)*mix(vec3(.55+.9*w.b),F.rgb*1.05,F.a); c=mix(c,wood,peel*.85); float gap=comb(g.y,P,.009,gs.y); c*=1.-(.72-.3*F.a)*gap; c*=1.-.55*comb(g.x+r*2.7,2.7,.007,gs.x);
      if(m==3){ c*=1.-.34*smoothstep(.80,1.,f)*k; NT.y+=.12*k; } NT.x+=(m==3?0.:(smoothstep(.40,.5,abs(f-.5))*sign(f-.5)*.4)*fine); NT.xy+=(bp.zw*.22+(w.b-.5)*.3)*gr+fn*.8*F.a; RG=.82; }
    else if(m==6){
      vec2 s=vec2(q.x+q.y,q.x-q.y)*.7071/.045, f=fract(s)-.5; float ch=mod(floor(s.x)+floor(s.y),2.), k=1.-smoothstep(.01,.035,px.x); c*=1.+k*((ch-.5)*.35-dot(f,f)*.8+.13); c*=(.80+.4*a.r)*(.9+.2*b.r); NT.xy+=k*(ch>.5?vec2(f.x,f.x):vec2(f.y,-f.y))*.8; c*=1.-.5*comb(q.x,.92,.05,px.x); RG=.8; }
    else if(m==7){
      vec2 w=q+(b.ra-.5)*.035+(a.ra-.5)*.07; float row=floor(w.y/.36), P=.52+.34*H(iu(row),64u), x=w.x+H(iu(row),65u)*7., cl=floor(x/P), r=H(iu(cl),iu(row)), r2=H(iu(cl),iu(row)+99u), k=1.-smoothstep(.12,.4,px.y); vec2 f=vec2((fract(x/P)-.5)*P,(fract(w.y/.36)-.5)*.36), e=vec2(P,.36)*.5-abs(f); float j=1.-smoothstep(.004,.022+px.y,min(e.x,e.y));
      c*=1.+k*((r-.5)*.40); c=mix(c,c*vec3(1.10,.95,.80),r2*.6*k); c*=(.62+.76*a.r)*(.80+.40*b.r)*(1.+(b.g-.5)*.24*(1.-F.a))*F.rgb; c=mix(vec3(dot(c,vec3(.33))),c,.6); c=mix(c,vec3(.13,.125,.105),j*.36*k*(.03/(.03+px.y))+.04*(1.-k)); vec2 rim=smoothstep(.055,.0,e)*sign(f); NT.xy+=k*(rim*.75+bp.xy*1.1+bp.zw*.45*(1.-F.a))+fn*F.a;
      c=mix(c,vec3(.040,.038,.030),clamp(smoothstep(.46,.74,tS*.7+b.r*.3)*.62+smoothstep(.54,.80,a.a*.6+b.a*.4)*.4,0.,.8)); RG=.95; }
    else {
      float s=m==0?1.:.45; c*=(1.+(a.r-.5)*.30*s)*(1.+(b.r-.5)*.16*s)*(1.+(b.g-.5)*.10*gr)*F.rgb; NT.xy+=bp.xy*.15*s*fine+bp.zw*.14*gr+fn*F.a;
      float cr=(1.-smoothstep(.0,.004+px.y*.4,abs(a.a+(b.g-.5)*.05-.5)))*smoothstep(.56,.66,b.r)*smoothstep(.45,.6,a.r)*age*fine; c*=1.-.45*cr;
      float ch=smoothstep(0.,.018+px.y*.6,a.r*.5+b.r*.5+(F.g-1.)*.12+.10*smoothstep(1.1,0.,v)-(.94-.27*age)); ch*=smoothstep(.12,.45,age); c=mix(c,vec3(.235,.225,.20)*(.75+.5*b.g),ch*.9); c*=1.-.5*ch*(1.-ch)*4.*fine; RG=.86; if(m==1) c*=1.-.22*comb(v,1.22,.01,px.y)*fine; }
    // age: black streaks from the eave, grime and moss at the foot, dust
    float run=smoothstep(.46,.74,tS*.6+tR*.4)*exp(-d/(.30+1.5*age))*(1.-.5*F.a); float A=smoothstep(.12,.75,age)*(blank?1.45:1.), hang=.7+1.5*age, damp=0.; bool low=v<.9; vec2 lk=vec2(.45,low?1.11:1./hang);
    if(m<3&&v>0.&&(low||d<hang)){ vec4 l=leak(vec2(q.x*.45+H(B,182u),low?v*1.11:1.-d/hang),dx*lk,dy*lk); if(low) damp=l.a; else run=max(run,mix(l.r,l.g,smoothstep(.45,.55,a.a))*smoothstep(1.,.75,d/hang)*(1.1+.25/(.2+A))); }
    float mo=m<3||m==7?max(A,.22)*clamp((a.r-.42)*2.4+smoothstep(1.3,0.,v)*.5+smoothstep(1.4,0.,d)*.4,0.,1.):0.; mo=max(0.,mo-.07); if(mo>0.&&PF>0.){ vec4 M=photo(1,q*.38+3.1,dx*.38,dy*.38); mo*=PF*M.a; c*=mix(vec3(1.),M.rgb,mo); NT.xy+=PN*mo; }
    c=mix(c,vec3(.042,.042,.033),clamp(run*.62*A,0.,.8)); float foot=smoothstep(.75,0.,v+(a.r-.5)*1.1); c=mix(c,vec3(.060,.060,.038),max(foot*(1.-.4*F.a),damp*.8)*(.26+.44*A)); c=mix(c,mix(vec3(.055,.070,.028),c,.35),smoothstep(.60,.78,a.r*.6+b.a*.4+foot*.20)*max(A,.30*foot)*.70);
    if(v<0.){ c=mix(c,vec3(.17,.165,.14)*(.6+.8*a.r)*(.85+.3*b.r)*F.rgb,.92); c*=1.-.25*comb(v,.6,.012,px.y); NT=vec3(bp.xy*.15*fine+fn*F.a,1.); MT=0.; RG=.9; }                       // the footing below the floor
    if(top>0.) AOD*=1.-.42*smoothstep(1.0,0.,d); AOD*=1.-.22*smoothstep(.5,0.,abs(v)); K=c; }`;
const HOLE = /* glsl */`
  float grid(vec2 b,vec2 h,vec2 s,int k){                                                                                  // steel window grilles
    float in_=rect(b,h+.035,s), e=in_-rect(b,h+.015,s), g; if(k==0) g=max(comb(b.x,.115,.013,s.x),comb(b.y+h.y*.333,h.y*.667,.02,s.y)); else if(k==1) g=max(comb(b.x,.15,.013,s.x),comb(b.y,.15,.013,s.y));
    else if(k==2){ vec2 d=vec2(b.x+b.y,b.x-b.y)*.7071; g=max(comb(d.x,.13,.012,s.x),comb(d.y,.13,.012,s.y)); } else if(k==4) g=comb(b.y+h.y,.12,.02,s.y); else if(k==5) g=max(comb(b.x,.05,.006,s.x),comb(b.y,.05,.006,s.y)); else if(k==6) g=comb(b.x,.13,.07,s.x); else if(k==7) g=1.; else { float u=(fract(b.x/.23)-.5)*.23; g=max(comb(b.x+.0575,.115,.013,s.x),max(bar(length(vec2(u,b.y-h.y*.35))-.075,.007,s.y),comb(b.y+h.y,h.y*.55,.016,s.y))); }
    return max(e,g*in_); }
  // things on a shelf: runs of the same tin or bottle; p.x metres along, p.y 0..1 up the shelf, s size of a pixel
  vec3 goods(vec2 p,float row,float n,float s){ float run=floor(p.x/.43+n*3.+row*.37), P=.05+.16*pow(H(iu(run),iu(row)),2.), i=floor(p.x/P), f=fract(p.x/P)-.5; uint a=iu(run+n*17.),b=iu(row); float r=H(a,b),q=H(a,b+511u),t=(.42+.45*H(a,b+91u))*(1.08-1.6*P);
    vec3 c=r<.16?vec3(.36,.07,.05):r<.30?vec3(.42,.29,.09):r<.42?vec3(.07,.13,.25):r<.54?vec3(.09,.19,.09):r<.8?vec3(.38,.35,.29):vec3(.20,.11,.06); c*=.6+.7*q; c=mix(c,vec3(.42,.40,.36),step(abs(p.y-t*.5),t*.16)*step(.45,q)); c*=(1.25-2.2*f*f)*(.86+.28*H(iu(i),b)); c=mix(vec3(.02),c,step(p.y,t)*step(abs(f),.46)); return mix(c,vec3(.10,.08,.06),smoothstep(.02,.07,s)); }
  // the room behind an opening (shop: 0 home, 1 shelves on every wall, 2 eatery, 3 white shelves, 4 workshop with tyres, 5 tools on a board, 6 clothes on hangers), w = where the view ray points, floor and ceiling measured from the opening's middle
  vec3 room(vec2 g,vec3 w,float x1,float y0,float y1,float D,float r,float s,int shop,float lamp){
    vec3 lo=vec3(-x1,y0,0.),hi=vec3(x1,y1,D),t3=(mix(lo,hi,step(0.,w))-vec3(g,.01))/(w+1e-5*sign(w)); float t=min(t3.x,min(t3.y,t3.z)); vec3 q=vec3(g,.01)+w*t; float n=q.y-y0; bool bk=t==t3.z, fl=t==t3.y; float u=bk?q.x:q.z;
    vec3 c=mix(vec3(.46,.42,.33),vec3(.30,.38,.35),r); if(fl) c=w.y<0.?vec3(.16,.13,.10):vec3(.36);
    else if(shop==4){ c=vec3(.15,.145,.135); vec2 a=(vec2(fract(u/.66+r),fract(n/.66+.1))-.5)*.66; uint i=iu(u/.66+r),j=iu(n/.66+.1); if(H(i+j*7u,33u)<.62&&n>.62&&n<2.3) c=mix(c,vec3(.022)+.03*step(abs(length(a)-.24),.012),step(abs(length(a)-.21),.085)); else if(n<.62) c=mix(vec3(.05,.035,.025),goods(vec2(u,fract(n/.31)),floor(n/.31),r+3.,s)*.6,step(.09,fract(n/.31))); }
    else if(shop==5&&n>1.05){ c=vec3(.34,.27,.17); vec2 a=vec2(fract(u/.17+r)-.5,fract((n-1.05)/.42)-.5)*vec2(.17,.42); float e=H(iu(u/.17+r),iu(n/.42)+40u), q=H(iu(u/.17+r),iu(n/.42)+80u); vec3 t=q<.4?vec3(.30,.31,.32):q<.6?vec3(.34,.05,.03):q<.8?vec3(.05,.10,.22):vec3(.40,.26,.04); c=mix(c,vec3(.10,.06,.03),rect(a,vec2(.011,.15),vec2(s))*step(.15,e)); c=mix(c,t,(e<.5?rect(a-vec2(0.,.13),vec2(.055,.03),vec2(s)):e<.75?step(abs(length(a-vec2(0.,.05))-.05),.014):rect(a+vec2(0.,.06),vec2(.035,.09),vec2(s)))*step(.15,e)); }
    else if(shop==6){ c=mix(vec3(.42,.40,.35),vec3(.33,.37,.36),r); float g=u/.46+r, rw=floor((n-.98)/.68); vec2 a=vec2((fract(g)-.5)*.46,n-1.32-rw*.68); uint i=iu(g)+uint(rw+2.)*37u; float o=H(i,7u); if(rw>=0.&&o<.8) c=mix(c,mix(vec3(.06+.3*H(i,9u)),.16+.14*cos(6.283*(vec3(0.,.33,.62)+H(i,5u))),.4)*(.85+.3*fract(a.x*9.)),step(a.y,.26)*max(step(abs(a.x),.13+.05*o)*step(-.28,a.y),step(abs(a.x),.21)*step(.07,a.y))); }
    else if(shop==1||shop==3||shop==5||shop==2&&bk&&n>.85&&n<2.02&&fract(u*.31+r*7.)<.62){ float sh=n/.36, rw=floor(sh), f=fract(sh); c=mix(vec3(.17,.13,.09),goods(vec2(u,f),rw,r,s),step(.06,f)); if(shop==3) c=mix(vec3(.50,.53,.52),c*1.3+.08,step(.06,f)*.62); }
    else if(bk){ c*=1.-.6*rect(vec2(u-(r-.5)*1.6,n-1.0),vec2(.42,1.0),vec2(.02)); c=mix(c,vec3(.33,.12,.08),rect(vec2(u+(r-.4)*1.8,n-1.55),vec2(.25,.32),vec2(.02))); }
    if(shop==2&&!fl){ c*=n<1.05?.62:1.; vec2 a=vec2(fract(u*1.35+r)-.5,n-1.62); float id=floor(u*1.35+r); if(!bk||n>2.02) c=mix(c,mix(vec3(.42,.38,.30),(.23+.10*cos(6.283*(vec3(0.,.38,.62)+fract(id*.37+r*3.)))),step(abs(a.y),.16)),rect(a,vec2(.17+.10*fract(id*.77+r),.30),vec2(.02))*step(.35,fract(id*.61+r))); }
    vec3 sky=uHz*(shop>0?.19:.15)*exp(-q.z*(shop>0?.36:.62))*(.5+.5*smoothstep(0.,.3,min(n,y1-q.y))); vec3 to=vec3(0.,y1-.25,D*.45)-q, nn=fl?vec3(0.,-sign(w.y),0.):bk?vec3(0.,0.,-1.):vec3(-sign(w.x),0.,0.); float d2=dot(to,to); vec3 L=sky+lamp*mix(vec3(1.,.70,.38),vec3(.86,1.,.95),step(.62,r))*(.13+1.5*max(dot(nn,to),0.)/sqrt(d2)/(1.+.75*d2)); if(fl&&w.y>0.&&lamp>.01) c+=4.*lamp*rect(vec2(q.x,q.z-D*.4),vec2(.55,.05),vec2(.03)); return c*L; }`;
const OPEN = /* glsl */`
  // what a window does to the wall under it: a sill, its shade and the dirt that runs off it
  void sill(vec2 pc,vec2 h,vec2 px,vec2 dx,vec2 dy,vec3 wallc,float age,float r1,float r2,float r3){ vec2 sl=pc+vec2(0.,h.y+.035); K=mix(K,mix(wallc*1.05,vec3(.40,.39,.36),.55),rect(sl,vec2(h.x+.09,.035),px)); float un=rect(sl+vec2(0.,.075),vec2(h.x+.09,.035),px); K*=1.-.45*un; float dr=smoothstep(.45,.8,tR)*exp(-max(0.,-(pc.y+h.y))/.35), dn=-(pc.y+h.y)/1.15; if(dn>0.&&dn<1.){ vec4 l=leak(vec2(pc.x*.7+r1*7.,1.-dn),dx*vec2(.7,.87),dy*vec2(.7,.87)); dr=max(dr*(1.-.5*PF),(r2<.5?l.r:l.g)*(1.-dn)*1.5); } dr*=smoothstep(h.x+.06,h.x-.10,abs(pc.x))*step(pc.y,-h.y); K=mix(K,mix(vec3(.045,.043,.034),vec3(.13,.055,.025),step(.55,r3)*.8),min(dr*.62*smoothstep(-.12,.6,age),.8)); }
  void roller(vec2 g,vec2 q,vec2 h,vec2 px,vec2 dx,vec2 dy,vec2 s,float far,float r1,float r3,float age,vec3 sc,inout vec3 k,inout vec3 nt,inout float rg){ float f=fract(g.y/.083)-.5, kf=1.-smoothstep(.015,.05,s.y), y=(g.y+h.y)*1.1; vec2 dn=textureGrad(tBump,q*.075,vec2(px.x,0.)*.075,vec2(0.,px.y)*.075).rg*2.-1.; k=sc*(.90+.20*tA.r)*(1.-.10*kf*f); k*=1.-.62*comb(g.y+.0415,.083,.007,s.y);                          // curved slats, each hooked under the one above
        nt=vec3(dn*.30*step(.35,r3)*(1.-far)+vec2(0.,f*1.15*kf),1.); float ru=smoothstep(.52,.72,tA.r*.55+tR*.3+.25*smoothstep(-h.y+.7,-h.y,g.y)); if(PF>0.){ vec4 M=photo(2,q*.55+r1*7.,dx*.55,dy*.55); k*=mix(vec3(1.),M.rgb,.6*PF); nt.xy+=PN*.35*PF; if(y<1.) ru=max(ru*(1.-.4*PF),leak(vec2(q.x*.6+r1*7.,y),dx*vec2(.6,1.1),dy*vec2(.6,1.1)).b); }
        k=mix(k,vec3(.13,.06,.03),ru*.75*age); rg=.5; k=mix(k,sc*.6,bar(g.y+h.y-.04,.04,s.y)); k*=1.-.7*bar(abs(g.x)-h.x+.02,.015,s.x); }
  // a shop, by trade: 1 sari-sari, 2 hardware, 3 eatery, 4 fruit and vegetables, 5 clothes, 6 workshop, 7 pharmacy or phones, 8 empty, 9 rice, 10 fish and meat, 11 office or salon, 12 bakery. What stands or hangs before the back wall is flat, each layer at its own depth
  vec3 store(vec2 g,vec3 w,float iz,float R,vec2 h,float up,float bw,float r,float r1,float r2,float r3,uint sid,uint id,vec2 px,vec3 S,vec2 sz,float day,float far,vec3 sc,float lampOn,int tr){
    float D=2.4+1.6*r2, lamp=.035*(1.-uNight)+(tr==8?.3:1.)*lampOn; bool food=tr==3||tr==12, crate=tr==4||tr==9||tr==10; vec3 rm=room(g,w,bw*.5-.08,-up,1.42,D,r3,px.x,tr==1||tr==12?1:tr==2?5:tr==3?2:tr==5?6:tr==6?4:tr==7?3:0,lamp), sun=uSunCol*max(S.z,0.)*.2*day;
    if(tr==3){ vec2 c=g+w.xy*iz*D*.45; float n=c.y+up, u=c.x/1.55+r1, x=(fract(u)-.5)*1.55, q=H(iu(u),sid+3u); vec3 k=q<.35?vec3(.36,.06,.05):q<.6?vec3(.10,.24,.14):vec3(.44,.42,.37); float ch=abs(abs(x)-.60), a=max(step(abs(n-.73),.025)*step(abs(x),.44),step(n,.72)*step(abs(abs(x)-.38),.022)), b=max(step(ch,.17)*step(abs(n-.43),.025),max(step(n,.43)*step(abs(ch-.15),.018),step(abs(abs(x)-.76),.02)*step(n,.86))); rm=mix(rm,vec3(.44,.42,.38)*(uHz*.13+lamp*.6),b); rm=mix(rm,k*(uHz*.15+lamp*.8),a); rm=mix(rm,vec3(.30,.16,.05)*(uHz*.15+lamp),step(abs(x-.1),.035)*step(abs(n-.85),.10)); }
    else if(tr==5){ vec2 c=g+w.xy*iz*.8; float n=c.y+up, i=floor(c.x/.10), f=fract(c.x/.10), q=H(sid+iu(c.x/.10),61u); rm=mix(rm,mix(vec3(.05+.25*fract(q*7.)),.16+.14*cos(6.283*(vec3(0.,.33,.62)+q*1.7)),.35)*(.35+1.3*H(sid+iu(c.x/.10),63u))*(.55+.6*f)*(uHz*.2+lamp*.8+sun*rect(c+sz*(R+.8),h,vec2(.05))),step(n,1.42)*step(.62+.35*H(sid+iu(i*.23),62u),n)*step(.08,f)); rm=mix(rm,vec3(.35)*(uHz*.2+lamp),step(abs(n-1.46),.015)); }
    else if(tr==6){ vec2 c=g+w.xy*iz*.9; float n=c.y+up, x=abs(c.x-(r1-.5)*bw*.55)-.31, y=fract(n/.2)-.5; rm=mix(rm,vec3(.028)*(1.6-3.*y*y)*(uHz*.4+lamp*1.2)+.004,step(x+.10*y*y*4.*.3,0.)*step(n,.6+.2*floor(3.*r2))*step(abs(y),.46)); }
    if(tr==1||tr==2||tr==7||tr==11||food){ vec2 ct=g+w.xy*iz*.55; float n=ct.y+up, cm=step(n,1.02)*step(.18,abs(ct.x-(r1-.5)*bw*.6)-.02); bool gc=n>.44&&n<.92&&tr!=11&&(r2>.25||tr==7||food); float b=fract(n/.24+.17); vec3 in_=goods(vec2(ct.x,b),floor(n/.24+.17),r2,px.x);
      if(food){ vec2 e=vec2((fract(ct.x/.27)-.5)*.27,(b-.32)*.24); float q=H(iu(ct.x/.27),sid+iu(n/.24+.17)); in_=mix(vec3(.10,.09,.08),tr==12||q<.4?vec3(.42,.24,.07)*(.7+.5*q):q<.6?vec3(.30,.07,.03):q<.8?vec3(.13,.19,.05):vec3(.36,.31,.20),step(length(e/vec2(.115,.055)),1.)); in_=mix(in_,vec3(.42),step(abs(e.y+.055),.008)); }
      vec3 cg=n>.96?(tr==7?vec3(.46):vec3(.30,.24,.18)):gc?(tr==7?in_*.6+.16:in_*.95)+.012*uHz*step(.6,fract(ct.x*.9+n*.7)):(tr==7?vec3(.42,.44,.44):r2<.5?vec3(.20,.15,.10):sc*.6)*(.75+.25*step(.03,abs(fract(ct.x/.6)-.5)))*(.8+.4*tA.r);
      if(tr==1||food){ vec2 j=vec2((fract(ct.x/.2)-.5)*.2,n-1.14); float q=H(iu(ct.x/.2),sid+91u); if(cm<.5&&abs(ct.x-(r1-.5)*bw*.6)>.2&&n>1.02&&n<1.27&&q>.35&&abs(j.x)<.07){ cm=1.; cg=j.y>.09?(q<.7?vec3(.34,.05,.04):vec3(.05,.12,.30)):mix(vec3(.30,.32,.30),.22+.18*cos(6.283*(vec3(0.,.3,.6)+q*3.)),step(j.y,.03)*.8)*(.6+.8*step(abs(j.x+.03),.012)); } }      // jars with a coloured lid
      rm=mix(rm,cg*(uHz*.17*smoothstep(-.1,.5,n+.2)+lamp*(n>.96?.9:gc?.65:tr==7?.35:.16)+uSunCol*max(S.z,0.)*.18*rect(ct+sz*(R+.55),h,vec2(.05))*day),cm); }
    if(crate){ for(int i=0;i<3;i++){ float d=1.05-.3*float(i), top=1.0-.22*float(i); vec2 c=g+w.xy*iz*d; float n=c.y+up-top+.24, u=c.x/.46+r1*3.; uint q=iu(u)+uint(i)*31u; float a=H(sid,q), x=(fract(u)-.5)*.46, hp=.12+.09*(1.-x*x*19.); if(n>hp||n<-1.) continue;
        vec2 v=vec2(x,n)/(tr==9?.012:tr==10?.10:.075); v.x+=.5*mod(floor(v.y),2.); v=fract(v)-.5; float ro=1.25-2.2*dot(v,v); vec3 k=tr==9?mix(vec3(.46,.42,.32),vec3(.40,.31,.19),a)*(.85+.3*ro*.5):tr==10?mix(vec3(.38,.11,.10),vec3(.36,.38,.40),step(.5,a))*ro:(a<.22?vec3(.08,.19,.04):a<.38?vec3(.42,.27,.03):a<.54?vec3(.42,.13,.02):a<.68?vec3(.34,.04,.03):a<.80?vec3(.15,.05,.13):a<.9?vec3(.24,.16,.08):vec3(.22,.34,.10))*ro;
        if(n<.02) k=n<-.14?vec3(.05,.045,.04):(tr==9?vec3(.38,.36,.31):tr==10?vec3(.42):a<.5?vec3(.25,.17,.09):vec3(.06,.12,.24))*(.75+.25*step(.05,abs(fract(n/.05)-.5))); if(abs(x)>.215) k*=.35;
        if(abs(x-.05)<.055&&n>.0&&n<.08&&a>.35) k=vec3(.48,.46,.36); rm=k*(uHz*.22+lamp*.8+sun*rect(c+sz*(R+d),h,vec2(.05))); } }
    if(tr==1||tr==2||tr==4||tr==5||tr==12){ float P=tr==1||tr==12?.13:tr==2?.36:tr==4?.5:.62, hd=tr==5?.3:.18; vec2 c=g+w.xy*iz*hd; float hn=h.y-.12-c.y, u=c.x/P, x=(fract(u)-.5)*P, a=H(sid+iu(u),id+9u), q=H(iu(u),iu(r1*70.)), on=0.; vec3 k=q<.22?vec3(.30,.09,.07):q<.42?vec3(.40,.31,.08):q<.6?vec3(.09,.22,.12):q<.75?vec3(.09,.15,.32):vec3(.36,.36,.35);
      if(tr==1||tr==12){ float f=fract(hn/.085); on=step(hn,.30+.55*H(sid+iu(u),id+5u))*step(0.,hn)*step(a,tr==1?.72:.2)*step(abs(x),.052)*step(.10,f); k*=(.6+.6*f)*(1.-.5*step(abs(f-.5),.16)); }          // strips of sachets
      else if(tr==2){ float y=hn-.16; on=a<.55?step(abs(y-.13),.13)*step(abs(x),.15-.22*(y-.05)*.4)*step(0.,y):a<.8?max(step(abs(x),.012)*step(hn,.8)*step(0.,hn),step(abs(hn-.86),.13)*step(abs(x),.07)):step(abs(length(vec2(x,hn-.28))-.12),.03); k=(a<.55?k*1.15:a<.8?vec3(.34,.22,.08):vec3(.05,.10,.05)+.1*q)*(1.1-abs(x)*2.); }          // pails, brooms and coils of hose
      else if(tr==4){ float y=hn-.12; on=step(a,.45)*step(length(vec2(x/.13,(y-.2)/.2)),1.)*step(.25,fract(x/.045+y*2.)); k=q<.6?vec3(.40,.31,.04):vec3(.16,.24,.05); }          // bunches of bananas
      else { float y=hn-.05; on=step(a,.55)*step(0.,y)*max(step(abs(x),.17)*step(y,.62),step(abs(x),.29)*step(y,.20+.1*abs(x))); k*=1.15*(.85+.25*sin(x*40.)); }          // shirts on hangers
      rm=mix(rm,k*(uHz*.24+lamp+sun*1.1*rect(c+sz*(R+hd),h,vec2(.05))),on*(1.-far)); }
    return rm; }
  // the sides of the hole, the grille go metres behind the wall face (its middle gc, half size gh), and all of it onto the wall
  void finish(vec2 pc,vec2 g,vec2 h,vec2 gc,vec2 gh,vec2 px,vec2 s,vec3 w,float iz,vec2 sz,float day,float R,float far,float win,float in2,vec3 wallc,vec3 k,vec3 gl,vec3 nt,float rg,float sk,float ad,float as_,int gk,vec3 bc,float go,float flat_,vec3 kF,vec3 gF){
    vec2 sg=mix(vec2(-1.),vec2(1.),step(0.,w.xy)), tt=(sg*h-pc)/(w.xy+sg*1e-4); float t=min(tt.x,tt.y), dz=t*w.z; if(in2<1.){ vec3 rn=tt.x<tt.y?vec3(-sg.x,0.,.15):vec3(0.,-sg.y,.15); vec2 hp=pc+w.xy*t; float rs=rect(hp+sz*dz,h+.004,vec2(.02))*day; k=mix(mix(wallc,vec3(dot(wallc,vec3(.3,.6,.1))),.45),k,in2); gl*=in2; nt=mix(rn,nt,in2); rg=mix(.9,rg,in2); sk=mix(rs,sk,in2); ad=mix(.8,ad,in2); as_*=in2; }
    if(gk>=0&&far<1.){ vec2 bp=pc-w.xy*iz*go; float bs=1.-.85*grid(g+sz*(R+go)-gc,gh,vec2(.012),gk); sk*=mix(1.,bs,step(.5,win)); gl*=mix(1.,bs,.4); float sw=1.-.75*grid(pc+sz*go-gc,gh,vec2(.014),gk); if(day>0.) SUNK*=sw; float gr=grid(bp-gc,gh,px,gk)*(1.-far)*flat_;
      if(gr>0.){ K=mix(K,bc,gr); k=mix(k,bc,gr); gl*=1.-gr; nt=mix(nt,vec3(0.,.3,1.),gr); rg=mix(rg,.55,gr); as_=mix(as_,.6,gr); NT=mix(NT,vec3(0.,.3,1.),gr); } }
    k=mix(k,kF,far); gl=mix(gl,gF,far); nt=mix(nt,vec3(0.,0.,1.),far); K=mix(K,k,win); GLOW+=gl*win; NT=mix(NT,nt,win); RG=mix(RG,rg,win); MT*=1.-win; SUNK=mix(SUNK,sk,win); AOD=mix(AOD,AOD*ad,win); AOS=mix(AOS,as_,win);
  }
  void openings(int ty,vec2 q,vec2 px,vec2 dx,vec2 dy,vec3 w,vec3 S,int st,int door,float age,uint sid,uint B,vec3 wallc){
    float bw=vM.x*8., Hs=max(vM.w*8.,2.4), bi=floor(vQ.x), fl=floor(q.y/Hs); vec2 p=vec2((fract(vQ.x)-.5)*bw,q.y-fl*Hs); bool ground=fl<.5, front=(st&16)>0, old=(st&32)>0; uint id=uint(int(bi)+int(fl)*64); float r0=H(sid,id),r1=H(sid,id+4096u),r2=H(sid,id+8192u),r3=H(sid,id+12288u), b1=H(B,111u),b2=H(B,112u),b3=H(B,113u); if(q.y>vT.a*25.5-.1&&vT.a>0.) return;
    int op=1; vec2 c,h; float R=old?.05:.12;
    if(ground&&int(bi)==door&&ty!=4){ op=2; h=vec2(.42+.06*b2,1.02); c=vec2(0.,1.04); R=.09; }
    else if(ty==1&&ground&&front&&H(sid,id+99u)<.80){ op=3; h=vec2(bw*.5-.13-.22*b1,1.16+.14*b2); c=vec2(0.,h.y+.02); R=.22; }
    else if(ty==4){ if(!ground||int(bi)!=door) return; op=3; h=vec2(min(bw*.5-.1,1.9),1.55); c=vec2(0.,1.55); R=.1; }
    else if(ty==2){ op=4; h=vec2(min(bw*.17,.85),min(Hs*.21,1.9)); c=vec2(0.,Hs*.56); R=.45; }
    else if(ty==3){ h=vec2(bw*.5-.13,.60); c=vec2(0.,1.62); }
    else { if(r0>((st&64)>0?.96:front?((int(bi)&1)>0?.85:2.):.60)) return; h=old&&!ground?vec2(bw*.5-.16-.25*b1,.52+.12*b2):vec2(min(.42+.42*b1+.16*(r1-.5),bw*.5-.22),.42+.22*b2); c=vec2(old?0.:(b3-.5)*.3,.92+.12*b3+h.y); }
    if(op!=3&&p.y>Hs-.02) return; vec2 pc=p-c;
    if(uNight>.01&&op==2&&r1<.6){ vec2 l=pc-vec2(0.,h.y+.17); float d=dot(l,l); GLOW+=uNight*(wallc*vec3(1.05,.64,.32)/(1.+d*9.)*pow(max(1.-d*4./(bw*bw),0.),2.5)+vec3(5.,3.2,1.6)*.002/(.002+px.x*px.x)*smoothstep(.0022+px.x*px.x,.0012,d)); }                          // a bulb over the door
    float win=rect(pc,h,px), far=DISTANT==1?1.:smoothstep(.05,.11,px.y); if(win<=0.&&(abs(pc.x)>h.x+.16+px.x||pc.y>h.y+.16+px.y||pc.y<-h.y-1.4)) return; float lampOn=uNight>.01?(ty==2?uNight*.30*step(.5,H(B,8u)):uNight*step(op==3?.35:ty==3?.94:.58,r2)*(op==3?1.1:1.3)):0.;
    // frame around the opening and a sill that throws a line of shade
    vec3 paint=b2<.45?vec3(.62,.60,.54):b2<.62?vec3(.13,.075,.045):b2<.8?vec3(.10,.17,.14):wallc*.72; float tw=op==4?.0:old?.085:op==3?.0:.06; if(tw>0.&&(old||b3<.55||op==2)){ float tr=rect(pc,h+tw,px)-win; K=mix(K,paint*(.8+.4*b1),tr); RG=mix(RG,.7,tr); K*=1.-.5*max(0.,rect(pc+vec2(-.012,.02),h+tw+.012,px)-rect(pc,h+tw,px)); }
    if(op==1){ sill(pc,h,px,dx,dy,wallc,age,r1,r2,r3); }
    vec3 sc=r1<.50?vec3(.30,.31,.305):r1<.64?vec3(.15,.21,.27):r1<.78?vec3(.13,.20,.155):r1<.90?vec3(.28,.25,.19):vec3(.19,.095,.07);
    // far off: one average colour, and everything below is skipped
    float shut=op==3?step(.44,ty==4?.9:r0):op==2?1.:0.; vec3 kF=op==3?mix(vec3(.03),sc*.8,shut):op==2?vec3(.13,.10,.075):vec3(.055,.057,.058)+paint*.12, gF=(vec3(.03)*uHz+lampOn*(op==3?vec3(.20,.20,.17):vec3(.22,.15,.08)))*(1.-shut); if(far>=1.){ K=mix(K,kF,win); GLOW+=gF*win; RG=mix(RG,.45,win); AOD=mix(AOD,AOD*.75,win); return; }
#if DISTANT==0
    if(abs(pc.x)>h.x+.12||abs(pc.y)>h.y+.12) return;
    // where the ray lands: on the pane R behind the wall, or on the side of the hole
    float iz=1./max(w.z,.09); vec2 g=pc+w.xy*iz*R, sz=S.xy/max(S.z,.05); float day=step(.02,S.z); vec3 k=vec3(.02),gl=vec3(0.),nt=vec3(0.,0.,1.); float rg=.6,mt=0.,sk=rect(g+sz*R,h,vec2(.03))*day,ad=.75,as_=1.; vec2 s=px*(1.+.5*far);
    int gk=int(H(B,114u)*4.); bool bars=op==1&&ty!=3&&(ground?H(B,115u)<.86:H(B,116u)<.42)&&!old||op==1&&old&&ground;
    if(op==1){
      float wt=H(B,(fl>.5&&old)?118u:117u); int t=ty==3?1:old?(wt<.62?2:wt<.86?3:1):(wt<.42?0:wt<.80?1:wt<.93?2:4); vec3 fc=t==0?(b1<.4?vec3(.55):b1<.75?vec3(.11,.075,.05):vec3(.30,.31,.31)):paint;
      float fr=1.-rect(g,h-.035,s), op1=step(.72,r1); 
      float solid=0.; k=vec3(.012); 
      if(t==0){ fr=max(fr,bar(g.x,.028,s.x)); }
      else if(t==1){ float cols=max(1.,floor(h.x*2./.62+.5)), pw=h.x*2./cols; fr=max(fr,comb(g.x+h.x,pw,.045,s.x)); float P=.098, f=fract((g.y+h.y)/P), nl=floor((g.y+h.y)/P), kf=1.-smoothstep(.02,.05,s.y); float tilt=.35+.5*H(sid+iu(nl),id+iu((g.x+h.x)/pw)*7u)*step(.4,r2); nt=vec3(0.,tilt*kf,1.); bool wd=b1<.22; solid=wd?.95:.50; k=wd?paint*(.75+.4*f):mix(vec3(.12,.15,.14),vec3(.22,.24,.22),f); float gp=smoothstep(.84,.97,f)*kf; solid*=1.-gp; k*=1.-.6*gp; if(!wd) rg=.16; }
      else if(t==2){ float cols=max(2.,floor(h.x*2./.27+.5)), pw=h.x*2./cols, ph=h.y*2./max(2.,floor(h.y*2./.29+.5)), sash=floor((g.x+h.x)/(h.x*.5)); fr=max(fr,max(comb(g.x+h.x,pw,.026,s.x),comb(g.y+h.y,ph,.026,s.y))); fr=max(fr,comb(g.x+h.x,h.x*.5,.07,s.x)); float open_=step(.78,H(sid+iu(sash),id+31u)); if(old&&b3<.65){ solid=1.-open_; float pn=H(sid+iu((g.x+h.x)/pw),id+iu((g.y+h.y)/ph)*13u); k=vec3(.40,.375,.29)*(.72+.45*pn); rg=.45; gl+=lampOn*vec3(.9,.60,.30)*.30*(.6+.6*pn)*solid*(1.-fr); } fr*=1.-open_*(1.-(1.-rect(g,h-.035,s)))*.999; }
      else if(t==3){ float P=.062, f=fract((g.y+h.y)/P), kf=1.-smoothstep(.015,.035,s.y), sash=floor((g.x+h.x)/(h.x*.5)), open_=step(.80,H(sid+iu(sash),id+31u)); fr=max(fr,comb(g.x+h.x,h.x*.5,.085,s.x)); fr=max(fr,bar(g.y,.04,s.y)); solid=1.-open_; k=paint*(.62+.5*f*kf+.25*(1.-kf)); k*=1.-.65*smoothstep(.80,.98,f)*kf; nt=vec3(0.,.7*kf,1.); rg=.75; }
      else { solid=1.; k=(r1<.5?vec3(.17,.125,.085):paint*.8)*(.75+.5*H(sid+iu(g.x/.16),id+40u))*(.8+.4*tR); k*=1.-.7*comb(g.x,.16,.010,s.x); float bt=bar(abs(g.y)-h.y*.62,.045,s.y); k=mix(k,k*1.35,bt); k*=1.-.5*bar(abs(g.y)-h.y*.62+.055,.012,s.y); fr=max(fr,bar(g.x,.012,s.x)); rg=.85; }
      if(solid<1.&&fr<1.&&win>0.){ float cw=h.x*(.18+.75*r1), cu=r2>.30?bar(h.x-abs(g.x)-cw*.5,cw*.5,s.x):0.; vec3 cc=(r3<.3?vec3(.52,.47,.36):r3<.5?vec3(.34,.12,.10):r3<.7?vec3(.16,.24,.34):r3<.85?vec3(.42,.36,.20):vec3(.50,.52,.50))*(.72+.28*sin(g.x*70.+3.*sin(g.x*9.+r1*9.))*(1.-far)); vec3 cl=cc*(uHz*.22+uSunCol*max(S.z,0.)*sk*.20+lampOn*vec3(1.,.72,.40)*.8); gl+=mix(room(g,w,1.7,-c.y,Hs-.12-c.y,3.4,r3,px.x,0,lampOn),cl,cu)*(1.-solid)*(1.-fr); } if(solid>0.) nt=normalize(mix(vec3(0.,0.,1.),nt,step(fr,.5))); k=mix(mix(vec3(.012),k,solid),fc,fr); rg=mix(mix(.07,rg,solid),.55,fr); mt=0.; ad=mix(.75,.6,1.-fr); if(fr<.5&&solid<.6) nt.xy+=vec2(r1-.5,r2-.5)*.03; }
    else if(op==2){
      float t=H(B,119u+uint(int(bi))); vec3 dc=b1<.45?vec3(.17,.085,.045):b1<.62?vec3(.50,.47,.40):b1<.78?vec3(.09,.17,.12):b1<.9?vec3(.10,.17,.27):vec3(.24,.05,.04); k=dc; rg=.55;
      if(t<.46){ vec2 cc=vec2(h.x*.5,h.y*.667), f=mod(g+h,cc)-cc*.5, e=cc*.5-.055-abs(f); float in_=min(e.x,e.y); nt.xy+=(e.x<e.y?vec2(sign(f.x),0.):vec2(0.,sign(f.y)))*(bar(in_-.012,.012,s.x)*1.1-bar(in_-.05,.012,s.x)*.8); k*=1.-.45*bar(in_,.006,s.x); }
      else if(t<.72){ float fr=1.-rect(g,h-.07,s); fr=max(fr,max(bar(g.y+.12,.05,s.y),bar(abs(g.y+.12)-abs(g.x)*1.2-.12,.012,s.y)*step(g.y,-.1))); vec3 rm=room(g,w,1.4,-c.y,1.4,3.,r3,px.x,0,lampOn); gl=rm*.55*(1.-fr); k=mix(vec3(.055,.06,.06),dc,fr); }
      else if(t<.86){ k*=1.-.6*comb(g.x,.14,.01,s.x); nt.x+=.0; k*=.85+.3*H(iu(g.x/.14),B); }
      else { float up=step(.15,g.y); vec3 rm=room(g,w,1.4,-c.y,1.4,3.,r3,px.x,0,lampOn); float b=max(max(comb(g.x,.10,.018,s.x),1.-rect(g,h-.04,s)),bar(g.y-.15,.03,s.y)); gl=rm*up*(1.-b); k=mix(vec3(.02),dc,max(b,1.-up)); nt.x+=(1.-up)*cos(g.x*63.)*.5*(1.-far); }
      float kn=length(g-vec2(h.x-.09,-.02)); k*=1.-.5*smoothstep(.05,.02,kn); k=mix(k,vec3(.50,.42,.22)*(1.2-14.*kn),smoothstep(.024+s.x,.024-s.x,kn)); }
    else if(op==3){
      float r=ty==4?.9:r0; float box=rect(g-vec2(0.,h.y-.13),vec2(h.x,.13),s);
      if(r>.44){ roller(g,q,h,px,dx,dy,s,far,r1,r3,age,sc,k,nt,rg); }
      else { { int u=int(H(sid,17u)*10.); gl=store(g,w,iz,R,h,c.y,bw,r,r1,r2,r3,sid,id,px,S,sz,day,far,sc,lampOn,u<4?1:u<8?u-2:u-1); } k=vec3(.01); rg=1.; as_=.0; 
        if(r>.34){ float fold=max(max(comb((g.x+g.y)*.7071,.17,.018,s.x),comb((g.x-g.y)*.7071,.17,.018,s.x)),comb(g.x,.26,.03,s.x)); k=mix(k,sc,fold); gl*=1.-fold; rg=.6; as_=fold; } }
      k=mix(k,sc*.7,box); gl*=1.-box; nt=mix(nt,vec3(0.,0.,1.),box); }
    else { float y=g.y-h.y+h.x, in_=y>0.?1.-smoothstep(-s.x,s.x,length(vec2(g.x,y))-h.x):1.; vec2 pw=pc-vec2(0.,h.y-h.x); float ow=pw.y>0.?1.-smoothstep(-px.x,px.x,length(pw)-h.x):1.; win*=ow; float fr=max(max(comb(g.x,h.x*.5,.05,s.x),comb(g.y,.42,.04,s.y)),1.-rect(g,h-.05,s)); vec3 wd=vec3(.16,.045,.035); gl=vec3(.012,.012,.014)*uHz*(1.-fr)+lampOn*vec3(.6,.4,.18)*(1.-fr); k=mix(vec3(.012),wd,fr); rg=mix(.12,.7,fr); if(in_<.5){ k=wallc*.55; gl=vec3(0.); rg=.9; ad=.4; as_=0.; } }
    finish(pc,g,h,vec2(0.),h,px,s,w,iz,sz,day,R,far,win,rect(g,h,s),wallc,k,gl,nt,rg,sk,ad,as_,bars?gk:-1,b3<.32?vec3(.42):b3<.70?vec3(.03):b3<.85?vec3(.06,.11,.085):vec3(.10,.05,.03),.02+.03*b1,1.,kF,gF);
#endif
  }`;
const SURVEY = /* glsl */`
  // surveyed walls: js/houses.js wrote down every opening, painted band and sign of a wall, two texels each. cm on the wall, then kind and marks, then colours
  uniform highp usampler2D tHouse; const vec3 INKS[8]=vec3[8](vec3(.80,.77,.67),vec3(.018,.016,.013),vec3(.42,.025,.018),vec3(.80,.58,.05),vec3(.015,.05,.26),vec3(.012,.14,.045),vec3(.55,.42,.24),vec3(.09,.035,.015));
  uvec4 entry(uint i,uint k){ i=i*2u+k; return texelFetch(tHouse,ivec2(int(i&2047u),int(i>>11)),0); }
  vec3 ink(uint c){ return lin(vec3(float(c>>16&255u),float(c>>8&255u),float(c&255u))/255.)*.86; }
  float head(vec2 p,vec2 h,uint f,float s){ if(f==0u) return 1.; float ry=min(f==1u?min(h.x,.6):h.x*1.1,h.y*1.6), y=p.y-h.y+ry; if(y<=0.) return 1.; float x=abs(p.x)/h.x; y/=ry; return 1.-smoothstep(-s,s,((f==1u?length(vec2(x,y)):x+y*y)-1.)*min(h.x,ry)); }   // a round or a pointed top
  vec3 board(vec2 uv,vec2 dx,vec2 dy,vec3 bg,vec3 ik){ vec2 o=floor(uv*vec2(4.,16.))/vec2(4.,16.); vec3 a=lin(textureGrad(tSign,uv,dx,dy).rgb), e=lin(textureLod(tSign,o+.0026,1.).rgb); return mix(bg*(.85+.3*tA.r),ik,smoothstep(.10,.42,distance(a,e))); }   // an invented name in the colours of the real board
  void clad(int m,vec2 q,vec2 px,uint B){ if(m<8) return; float k=1.-smoothstep(.03,.12,px.y);
    if(m==8){ float J=1.-(1.-comb(q.x,.2,.006,px.x))*(1.-comb(q.y,.2,.006,px.y)); K*=.93+.14*H(B+iu(q.x/.2),iu(q.y/.2))*k; K=mix(K,vec3(.20,.19,.17),J*.6); RG=.24; }
    else if(m==9){ float J=1.-(1.-comb(q.x,1.1,.05,px.x))*(1.-comb(q.y,1.25,.05,px.y)); K=mix(vec3(.016,.02,.023)+BASE*.12,vec3(.20),J); RG=mix(.12,.5,J); }
    else if(m==12){ K*=.72+.56*mix(.5,tB.g,k)*(.8+.4*tA.a); RG=.95; }
    else { float hh=m==10?.075:.085, row=floor(q.y/hh), P=m==10?.215:.16+.22*H(iu(row),71u), x=q.x+(m==10?.5*P*mod(row,2.):P*7.*H(iu(row),72u)), r=H(B+iu(x/P),iu(row)), J=1.-(1.-comb(x,P,m==10?.012:.008,px.x))*(1.-comb(q.y,hh,m==10?.012:.008,px.y)); K*=1.+(r-.5)*(m==10?.4:.75)*k; K=mix(K,m==10?vec3(.34,.32,.28):K*.25,J*.8); NT.xy+=vec2(r-.5,.3*r)*.35*k*float(m==11); } }
  // what one opening looks like from far off, and its light at night
  vec3 plain(uvec4 a,uint n,uint kd,vec3 c1,out vec3 g){ float lit_=uNight>.01?uNight*step(H(n,9u),kd==8u||kd==11u?.45:kd>8u||kd==6u?0.:.55):0.; vec3 k; bool two=(a.z>>25&1u)>0u; uvec4 b=two||(a.z>>23&1u)>0u?entry(n,1u):uvec4(0u); vec3 c2=two?ink(b.x&0xffffffu):vec3(.055,.057,.058);
    k=kd==2u?mix(c2,c1,.20):kd==3u?mix(two?c2:vec3(.34,.32,.25),c1,.38):kd==4u?mix(two?c2:vec3(.15,.18,.165),c1,.25):kd==5u?c1*.72:kd==6u?c1*.88:kd==7u?vec3(.022):kd==8u?vec3(.05,.045,.038):kd==9u?c1*.84:kd==10u?c1*((a.z>>26&1u)>0u?.4:.7):kd==11u?mix(vec3(.075,.072,.065),c1,.14):kd==12u?c1*.6:kd==15u?c1*.8:c1;
    if((kd==2u||kd==4u)&&(a.z>>19&1u)>0u) k=mix(k,vec3(.36,.33,.28),.4); g=kd<6u||kd==7u?vec3(kd==2u?.05:.02)*uHz+lit_*vec3(.22,.15,.08):kd==8u||kd==11u?vec3(.035)*uHz+lit_*vec3(.20,.20,.17):kd==13u?c1*uNight*.02:vec3(0.);
    if((a.z>>23&1u)>0u){ int gk=int(a.z>>20&7u); float t=gk==7?1.:gk==6?.55:gk==5?.22:.17, y=(float(b.z>>16)-float(b.z&65535u))/max(float(a.y>>16)-float(a.y&65535u),1.); t*=min(y,1.); k=mix(k,ink(b.y&0xffffffu),t); g*=1.-t; } return k; }
  void survey(uint at,int cnt,int m,vec2 q,vec2 px,vec2 dx,vec2 dy,vec3 w,vec3 S,float age,uint B){
    float far=DISTANT==1?1.:smoothstep(.05,.11,px.y), best=1e3, under=0., oa=0.; vec3 oc=vec3(0.),og=vec3(0.); uvec4 A=uvec4(0u); uint hit=0u; vec2 C=vec2(0.),h=vec2(1.);
    for(int i=0;i<cnt;i++){ uint n=at+uint(i); uvec4 a=entry(n,0u); vec2 lo=vec2(float(a.x&65535u),float(a.y&65535u)-1000.)*.01, hi=vec2(float(a.x>>16),float(a.y>>16)-1000.)*.01, c=(lo+hi)*.5, hh=(hi-lo)*.5, p=q-c, e=abs(p)-hh; float d=max(e.x,e.y); if(d>.2+px.x+px.y) continue; uint kd=a.z&31u, hd=a.z>>17&3u; vec3 c1=ink(a.w&0xffffffu);
      if(kd<2u){ float cv=rect(p,hh,px)*head(p,hh,hd,px.x); if(kd==1u) cv=rect(p,hh+.1,px)*head(p,hh+.1,hd,px.x)-cv; BASE=mix(BASE,c1,cv); if(cv>.5&&kd==0u) m=int(a.z>>5&15u); if((a.z>>28&1u)>0u) under=max(under*(1.-cv),rect(p+vec2(0.,hh.y+.025),vec2(hh.x,.025),px)); }
      else if(far>=1.){ vec3 g, k=plain(a,n,kd,c1,g); float cv=rect(p,hh,px)*head(p,hh,hd,px.x); oc=mix(oc,k,cv); og=mix(og,g,cv); oa=mix(oa,1.,cv); }
      else if(max(d,0.)<=best){ best=max(d,0.); hit=n+1u; A=a; C=c; h=hh; } }
    skin(q,px,dx,dy,m>7?1:m,age,B,cnt==0); clad(m,q,px,B); K*=1.-.45*under; if(!gl_FrontFacing) return;
    if(far>=1.){ K=K*(1.-oa)+oc; GLOW+=og; RG=mix(RG,.45,oa); AOD*=1.-.25*oa; return; }
#if DISTANT==0
    if(hit==0u) return; vec3 wallc=K; uint n=hit-1u, kd=A.z&31u, hd=A.z>>17&3u; uvec4 b=entry(n,1u); vec2 pc=q-C; float l=max(float(A.z>>9&15u),1.), rw=max(float(A.z>>13&15u),1.), R=float(A.w>>24)*.01, r0=H(n,1u),r1=H(n,2u),r2=H(n,3u),r3=H(n,4u), up=float(b.w>>8&255u)*.02+h.y; bool two=(A.z>>25&1u)>0u, see=(A.z>>26&1u)>0u, alt=(A.z>>27&1u)>0u; vec3 c1=ink(A.w&0xffffffu),c2=ink(b.x&0xffffffu),gF,kF=plain(A,n,kd,c1,gF);
    float win=rect(pc,h,px)*head(pc,h,hd,px.x); if(kd<6u&&up-h.y>.35) sill(pc,h,px,dx,dy,wallc,age,r1,r2,r3); if(win<=0.) return;
    if(kd==13u){ float i=float(b.w&255u); vec2 z=vec2(.246,.0600), o=vec2(mod(i,4.)*.25+.002,1.-(floor(i/4.)+1.)/16.+.00125), t=pc/h, dX=dx/h, dY=dy/h, hh=h; if((b.w>>16&1u)>0u){ t=vec2(t.y,-t.x); dX=vec2(dX.y,-dX.x); dY=vec2(dY.y,-dY.x); hh=h.yx; } float sq=max(1.,hh.y*2.2/hh.x); t.y*=sq; dX.y*=sq; dY.y*=sq; if(abs(t.y)<1.) c1=board(o+(t*.5+.5)*z,dX*.5*z,dY*.5*z,c1,INKS[int(b.w>>17&7u)]); c1=mix(c1,vec3(.06,.05,.04),smoothstep(.55,.8,tR)*.4*age)*(.86+.28*tA.r); K=mix(K,c1,win); RG=mix(RG,.6,win); GLOW+=c1*uNight*(r0<.3?.3:.012)*win; return; }
    if(kd==14u){ float f=sin(q.x*21.+3.*sin(q.x*5.+r1*9.)); c1=mix(c1,vec3(.6),alt?.8*step(.5,fract(q.x/.3)):0.)*(.88+.12*f); K=mix(K,c1,win*(see?.55:1.)); NT.x+=f*.35*win*(1.-far); RG=mix(RG,.85,win); return; }
    float iz=1./max(w.z,.09); vec2 g=pc+w.xy*iz*R, sz=S.xy/max(S.z,.05), s=px*(1.+.5*far); float day=step(.02,S.z), lampOn=uNight>.01?uNight*1.3*step(H(n,9u),kd==8u||kd==11u?.45:.55):0.; vec3 k=vec3(.012),gl=vec3(0.),nt=vec3(0.,0.,1.); float rg=.6,sk=rect(g+sz*R,h,vec2(.03))*day,ad=.75,as_=1., in2=rect(g,h,s)*head(g,h,hd,s.x), fr=1.-rect(g,h-.04,s)*head(g,h-.04,hd,s.x), lx=2.*h.x/l; vec3 rm=vec3(0.); int trade=kd==13u?0:int(b.w>>16&15u);
    if(kd==2u||kd==4u||kd==7u&&trade==0||kd==12u||(kd==10u&&see)){ rm=room(g,w,max(1.7,h.x),-up,max(2.7-up,h.y+.05),kd==7u&&h.x>1.2?4.6:3.4,r3,px.x,0,lampOn);
      if(kd==2u||kd==4u){ float cw=h.x*((A.z>>19&1u)>0u?.55+.35*r1:.18+.7*r1), cu=(A.z>>19&1u)>0u||r2>.45?bar(h.x-abs(g.x)-cw*.5,cw*.5,s.x):0.; vec3 cc=(r3<.4?vec3(.52,.47,.38):r3<.55?vec3(.34,.12,.10):r3<.7?vec3(.16,.24,.34):vec3(.50,.52,.50))*(.72+.28*sin(g.x*70.+3.*sin(g.x*9.+r1*9.))*(1.-far)); rm=mix(rm,cc*(uHz*.22+uSunCol*max(S.z,0.)*sk*.20+lampOn*vec3(1.,.72,.40)*.8),cu); } }
    if(kd==2u||kd==11u){ fr=max(fr,max(comb(g.x+h.x,lx,.055,s.x),comb(g.y+h.y,2.*h.y/rw,.035,s.y))); if(kd==11u) rm=store(g,w,iz,R,h,up,2.*h.x+.2,1.,r1,r2,r3,n,n,px,S,sz,day,far,c1,max(lampOn,.02),trade); gl=rm*(two?.3:.85)*(1.-fr); k=mix(two?c2*.45:vec3(.012),c1,fr); rg=mix(.07,.55,fr); nt.xy+=vec2(r1-.5,r2-.5)*.02*(1.-fr); }
    else if(kd==3u){ float gr=max(comb(g.x+h.x,.1,.018,s.x),comb(g.y+h.y,.1,.018,s.y)), pn=H(n+iu((g.x+h.x)/.1),iu((g.y+h.y)/.1)); fr=max(fr,comb(g.x+h.x,lx,.055,s.x)); k=mix(mix((two?c2:vec3(.40,.375,.29))*(.75+.4*pn),c1,max(fr,gr)),c1,fr); rg=mix(.4,.6,fr); gl=lampOn*vec3(.9,.60,.30)*.28*(.6+.6*pn)*(1.-max(fr,gr)); }
    else if(kd==4u){ fr=max(fr,comb(g.x+h.x,lx,.045,s.x)); float P=.098, f=fract((g.y+h.y)/P), nl=floor((g.y+h.y)/P), kf=1.-smoothstep(.02,.05,s.y), so=(two?.95:.5)*(1.-smoothstep(.84,.97,f)*kf), tl=.35+.5*H(n+iu(nl),iu((g.x+h.x)/lx)*7u)*step(.4,r2); k=mix(mix(vec3(.012),two?c2*(.75+.4*f):mix(vec3(.12,.15,.14),vec3(.22,.24,.22),f),so),c1,fr); gl=rm*(1.-so)*(1.-fr); nt=vec3(0.,tl*kf*step(fr,.5),1.); rg=mix(two?.7:.16,.55,fr); }
    else if(kd==5u){ fr=max(fr,max(comb(g.x+h.x,lx,.07,s.x),bar(g.y,.04,s.y))); float P=.062, f=fract((g.y+h.y)/P), kf=1.-smoothstep(.015,.035,s.y); k=c1*mix((.62+.5*f*kf+.25*(1.-kf))*(1.-.65*smoothstep(.80,.98,f)*kf),1.,fr); nt=vec3(0.,.7*kf*step(fr,.5),1.); rg=.75; }
    else if(kd==6u||kd==15u){ vec2 cc=vec2(lx,2.*h.y/rw), f=mod(g+h,cc)-cc*.5, e=cc*.5-.055-abs(f); float in_=min(e.x,e.y); k=c1*(.9+.2*tR);
      if(rw>1.5){ nt.xy+=(e.x<e.y?vec2(sign(f.x),0.):vec2(0.,sign(f.y)))*(bar(in_-.012,.012,s.x)*1.1-bar(in_-.05,.012,s.x)*.8)*(1.-far); k*=1.-.45*bar(in_,.006,s.x); } else { k*=(.88+.24*H(n+iu(g.x/.14),7u))*(1.-.6*comb(g.x,.14,.009,s.x)); k*=1.+.25*max(bar(g.y-h.y*.62,.045,s.y),bar(g.y+h.y*.62,.045,s.y)); }
      k*=1.-.7*comb(g.x+h.x,lx,.014,s.x); fr=0.; rg=.6; if(kd==6u&&up-h.y<.3){ float kn=length(g-vec2(l>1.5?.07:h.x-.09,-.02)); k=mix(k,vec3(.42,.36,.20),smoothstep(.026+s.x,.026-s.x,kn)); } }
    else if(kd==7u&&trade==0){ gl=rm; k=vec3(.01); rg=1.; as_=0.; }
    else if(kd==7u||kd==8u){ gl=store(g,w,iz,R,h,up,2.*h.x+.2,1.,r1,r2,r3,n,n,px,S,sz,day,far,c1,.035*(1.-uNight)+lampOn,trade); k=vec3(.01); rg=1.; as_=0.; }
    else if(kd==9u){ roller(g,q,h,px,dx,dy,s,far,r1,r3,age,c1,k,nt,rg); float bx=rect(g-vec2(0.,h.y-.12),vec2(h.x,.12),s); k=mix(k,c1*.7,bx); nt=mix(nt,vec3(0.,0.,1.),bx); }
    else if(kd==10u){ if(see){ float f=max(max(comb((g.x+g.y)*.7071,.17,.018,s.x),comb((g.x-g.y)*.7071,.17,.018,s.x)),comb(g.x,.26,.03,s.x)); gl=rm*(1.-f); k=mix(vec3(.01),c1,f); as_=f; } else { float f=fract((g.x+h.x)/.12)-.5, kf=1.-smoothstep(.02,.07,s.x); k=c1*(.9+.2*tA.r)*(1.-.5*kf*smoothstep(.36,.5,abs(f)))*(1.-.3*comb(g.y+h.y,h.y*.66,.03,s.y)); nt.x+=(alt?0.:sign(f)*.5)*kf; } }
    else if(kd==12u){ vec2 f=fract((g+h)/.2)-.5; float d=.30-abs(f.x)-abs(f.y), o=1.-smoothstep(-.02,.02,d*.2/max(s.x,.004)*.05); o=mix(1.-smoothstep(-s.x*3.,s.x*3.,d),.64,far); k=c1*o; gl=rm*(1.-o)*.6; rg=.9; as_=o; }
    bool gr=(A.z>>23&1u)>0u; vec2 gy=vec2(float(b.z&65535u)-1000.,float(b.z>>16)-1000.)*.01; float box_=(A.z>>24&1u)>0u?smoothstep(.018,.045,px.y):1.;
    finish(pc,g,h,vec2(0.,(gy.x+gy.y)*.5-C.y),vec2(h.x,(gy.y-gy.x)*.5),px,s,w,iz,sz,day,R,far,win,in2,wallc,k,gl,nt,rg,sk,ad,as_,gr?int(A.z>>20&7u):-1,ink(b.y&0xffffffu),.02,box_,kF,gF);
#endif
  }
`;
const MAIN = /* glsl */`
  { K=BASE=lin(vT.rgb)*.86; GLOW=vec3(0.); NT=vec3(0.,0.,1.); RG=.85; MT=0.; SUNK=1.; AOD=1.; AOS=1.; int code=int(floor(vC.x+.5)), ty=code<0?code:code&15, st=int(vM.y*255.+.5); float age=vM.z; uint sid=uint(vC.y+.5), B=ty==9?uint(vM.x*255.+.5)*256u+uint(vM.w*255.+.5):sid>>2; vec2 q=vQ, dx,dy; if(ty>=0&&ty<5) q.x*=vM.x*8.; dx=dFdx(q); dy=dFdy(q); vec2 px=max(sqrt(dx*dx+dy*dy),vec2(5e-4));
    vec3 N=normalize(vNormal)*(gl_FrontFacing?1.:-1.), up=viewMatrix[1].xyz, T=cross(up,N); float tl=length(T); T=tl<.02?normalize(viewMatrix[0].xyz-N*dot(viewMatrix[0].xyz,N)):T/tl; vec3 Bt=cross(N,T), E=normalize(vViewPosition), SV=(viewMatrix*vec4(uSun,0.)).xyz; vec3 w=vec3(-dot(E,T),-dot(E,Bt),max(dot(E,N),0.)), S=vec3(dot(SV,T),dot(SV,Bt),dot(SV,N)); FACE_T=T; FACE_B=Bt;
    vec2 off=q+vec2(H(B,161u),H(B,162u))*9.; tA=texture2D(tTone,off*.21); tB=texture2D(tTone,off.yx*.97); tN=texture2D(tBump,off*.8)*2.-1.; tS=texture2D(tTone,off*vec2(.37,.045)).b; tR=texture2D(tTone,off*vec2(1.1,.11)+.37).b; PN=vec2(0.); float pm=max(px.x,px.y); PF=PHOTO==1?1.-smoothstep(.022,.05,pm):0.; PS=1.-smoothstep(.010,.018,pm);   // read once here, outside every branch
    if(ty>=0&&ty<5){ int m=st&7; bool blank=(st&8)>0; skin(q,px,dx,dy,m,age,B,blank); vec3 wc=K;
#ifndef STREET
      if(!blank&&q.y>0.&&gl_FrontFacing) openings(ty,q,px,dx,dy,w,S,st,code>>4,age,sid,B,wc);
#endif
    }
#ifndef STREET
    else if(ty==9) survey(sid*2u,code>>4,st&15,q,px,dx,dy,w,S,age,B);
#endif
    else if(ty==-2){ sheet(q,px,dx,dy,K,age,B,(st&1)>0); if(!gl_FrontFacing){ K=mix(K,vec3(.10,.08,.075),.6)*.5; K=mix(K,vec3(.09,.06,.04),comb(q.y,.75,.07,px.y)); NT.x*=.5; MT=0.; AOD=.7; } }
#ifdef STREET
    else if(ty==7){ GLOW=K*uNight*8.; K*=.8; RG=.35; }
    else if(ty==8){                                                                                                     // st: 0 upright bars, 1 bars with rings, 2 wire mesh, 3 crossed bars; age: rust
      float h=vT.a*25.5, a; vec2 g=vec2(q.x-q.y,q.x+q.y)*.7071; if(st==2) a=max(comb(g.x,.052,.005,px.x),comb(g.y,.052,.005,px.y)); else if(st==3) a=max(comb(g.x,.17,.016,px.x),comb(g.y,.17,.016,px.y));
      else { a=max(comb(q.x,.115,.02,px.x),comb(q.y+.06,h*.5-.02,.026,px.y)); if(st==1){ float r=length(vec2((fract(q.x/.23)-.5)*.23,q.y-h+.22)); a=max(a,bar(r-.082,.008,px.x)); } }
      a*=clamp(.9/abs(dot(normalize(vNormal),normalize(vViewPosition))),1.,1.+smoothstep(.003,.03,max(px.x,px.y))*5.); ALPHA=clamp(a*1.1+(fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5)*.24*step(.02,a),0.,1.); K=mix(K,vec3(.15,.062,.028),smoothstep(.5,.75,tA.r*.5+tB.r*.5+age*.25)*age); RG=.6; }
#endif
    else if(ty==-3) skin(q,px,dx,dy,7,.7,3u,false);
    else if(ty==-4){ K=vec3(.018,.022,.025); RG=.07; }
    else if(ty==5){ vec4 sg=texture2D(tSign,vQ); sg.rgb=lin(sg.rgb);
#ifndef STREET
      if(st>7) sg.rgb=board(vQ,dFdx(vQ),dFdy(vQ),K,INKS[st&7]);
#endif
      K=mix(sg.rgb,vec3(dot(sg.rgb,vec3(.3,.6,.1)))*1.05+.02,.12+.35*age)*.80; K*=.86+.28*tA.r; K=mix(K,vec3(.06,.05,.04),smoothstep(.55,.8,tR)*.4*age); RG=.6; GLOW=K*uNight*(H(sid,5u)<.3?.30:.012); }
    else if(ty==6){ vec4 b=tB; K*=.88+.24*b.r; float ru=smoothstep(.62,.74,b.r*.5+tA.r*.5+.12*age); K=mix(K,vec3(.12,.055,.03),ru*.8*age); RG=mix(.52,.9,ru); MT=(st&1)>0?.75*(1.-ru):0.; if((st&2)>0){ vec2 g=q-vec2(.25,.21); float in_=rect(g,vec2(.19,.15),px), o=rect(q-vec2(.555,.21),vec2(.07,.13),px); K=mix(K,vec3(.02,.022,.024),in_*comb(q.y,.032,.017,px.y)); K*=1.-.6*(rect(g,vec2(.205,.165),px)-in_); K=mix(K,vec3(.09,.10,.10),o); } }
    else { vec4 a=tA, b=tB, F=spread(0,q,px,dx,dy,.8); K*=(.93+.14*a.r)*(.94+.12*b.r)*(.97+.06*b.g)*F.rgb; NT.xy+=tN.xy*.10+PN*.6; if(st>0){ K=mix(K,vec3(.05,.048,.038),smoothstep(.50,.80,a.r*.5+b.r*.5)*.6*age); K*=1.-.22*age*smoothstep(.6,.85,tR); } }
    K*=mix(vec3(1.),vec3(.47,.41,.72),smoothstep(-.3,-.9,dot(normalize(T*NT.x+Bt*NT.y+N*NT.z),up)));                                                            // the ground lights an underside less than the open lawn the sky map was made over
    float wet=uWet*(ty==-4?0.:.55+.45*smoothstep(.2,.9,abs(dot(N,up)))); K*=1.-.42*wet*(1.-.5*MT); RG=mix(RG,min(RG,.28),wet*.75);
    diffuseColor=vec4(K,ALPHA); }`;

// near: the small parts, which melt away with distance. distant: walls so far off that a window is one colour; the long shader for openings is left out, which is most of the cost of a view over the roofs
// sheet: the pictures of js/street-parts.js instead of the shop signs. That version has no windows but lamps and iron grilles, which let through what is behind them
export function solidMaterial(near = false, distant = false, sheet = null, limit = gone) {
  const [tone, bump] = maps ??= noiseMaps(); if (!sheet) sheetOfSigns ??= signSheet();
  const sides = { side: distant ? THREE.FrontSide : THREE.DoubleSide, shadowSide: THREE.DoubleSide }, m = Q.low ? new THREE.MeshLambertMaterial(sides) : new THREE.MeshStandardMaterial(sides); m.alphaToCoverage = !!sheet;   // nobody sees the inside of a wall or the underside of a roof from afar
  return lit(m, s => {
    Object.assign(s.uniforms, { tTone: { value: tone }, tBump: { value: bump }, tSign: { value: sheet || sheetOfSigns }, uGone: limit, ...WALL }); if (!sheet) s.uniforms.tHouse = TABLE;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 tint,face,more; varying vec2 vQ; flat varying vec4 vT; flat varying vec2 vC; flat varying vec4 vM;').replace('#include <project_vertex>', '#include <project_vertex>\nvQ=face.xy*(face.z==5.?1./32768.:1./128.); vC=vec2(face.z,face.w+32768.); vT=tint; vM=more;');
    const put = (at, text) => { if (!s.fragmentShader.includes(at)) throw new Error('three.js changed: ' + at); s.fragmentShader = s.fragmentShader.replace(at, text); };
    put('void main() {', `#define DISTANT ${+distant}\n#define PHOTO ${+!(distant || Q.low)}\nvec3 FACE_T,FACE_B; vec4 tA,tB,tN; float tS,tR; ${near ? 'uniform float uGone;' : ''}\n${HEAD}\n${SKIN}${sheet ? '\n#define STREET' : HOLE + OPEN + SURVEY}\nvoid main() {`);
    put('#include <color_fragment>', (near ? 'if(vViewPosition.z>uGone*(.72+.28*fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))))) discard;\n' : '') + MAIN);
    put('#include <normal_fragment_maps>', 'normal=normalize(FACE_T*NT.x+FACE_B*NT.y+normal*NT.z);');
    put('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=GLOW;');
    put('#include <lights_fragment_begin>', THREE.ShaderChunk.lights_fragment_begin.replace('getSunLightInfo( sunLight, directLight );', 'getSunLightInfo( sunLight, directLight ); directLight.color*=SUNK;'));
    put('#include <opaque_fragment>', 'outgoingLight=min(outgoingLight,vec3(6.));\n#include <opaque_fragment>');            // the sun in tiles or glass may glare, not drown the picture
    put('#include <aomap_fragment>', Q.low ? 'reflectedLight.indirectDiffuse*=AOD;' : 'reflectedLight.indirectDiffuse*=AOD; reflectedLight.indirectSpecular*=AOS*AOD;');
    if (!Q.low) { put('#include <roughnessmap_fragment>', 'float roughnessFactor=RG;'); put('#include <metalnessmap_fragment>', 'float metalnessFactor=MT;'); }
  }, 'solid' + near + distant + Q.low + !!sheet);
}
let maps, sheetOfSigns; export const gone = { value: 160 };   // metres at which the small parts are gone
