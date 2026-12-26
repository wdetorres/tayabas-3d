// Draws the other vehicles: the traffic moved by traffic.js and parked ones, one instanced batch per kind and level of detail.
import * as THREE from 'three';
import { Q, AIR, lit } from './light.js';
import { surface, clamp } from './world.js';
import { KINDS, agents, parked } from './traffic.js';
import { shape, drawSheet } from './vehicle-models.js';

export const vehicles = { group: new THREE.Group(), drawn: 0 };
const CAP = 160, NEAR = 60, MID = 150, FAR = 430, rgb = h => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
// per kind: wheel radius, axle distance, half size of the shade on the road, lamps [x, height, z in front, z behind], and paint pairs with a design number (8 more = bare steel)
const LOOK = {
  tricycle: { r: .29, base: 1.24, w: .74, l: 1.0, lamps: [[-.44, .91, -.6, 0], [.0, .72, -.86, 0], [.46, .72, -.86, 0], [-.03, .56, 0, 1.02], [.49, .56, 0, 1.02]], paint: [['#0f7a3d', '#d8d8d2', 0], ['#1650a0', '#c22a20', 1], ['#b3201b', '#e2b32c', 2], ['#c3c7c9', '#b3201b', 11], ['#0c5e33', '#e2b32c', 0], ['#c42a1f', '#e9e9e4', 3], ['#1f6fb8', '#f0c02c', 2], ['#d9dcdd', '#0f7a3d', 9]] },
  motorbike: { r: .29, base: 1.24, w: .24, l: .85, lamps: [[0, .91, -.6, 0], [0, .775, 0, .87]], paint: [['#b81c1c', '#202124', 0], ['#17191c', '#b81c1c', 1], ['#1b4fa3', '#d8dadb', 2], ['#e8e9e7', '#b81c1c', 3], ['#0d6b3a', '#202124', 0], ['#3b3e42', '#e58a1a', 1], ['#d86a14', '#202124', 2]] },
  car: { r: .305, base: 2.58, w: .82, l: 2.05, lamps: [[-.62, .73, -2.0, 0], [.62, .73, -2.0, 0], [-.68, .84, 0, 2.05], [.68, .84, 0, 2.05]], paint: [['#e9eae8', '#202124', 0], ['#a9adb0', '#202124', 0], ['#151618', '#202124', 1], ['#5a5f64', '#202124', 1], ['#8f1a1a', '#202124', 2], ['#1d3557', '#202124', 2], ['#e9eae8', '#202124', 3], ['#6d6455', '#202124', 3], ['#b81818', '#202124', 0]] },
  jeepney: { r: .39, base: 3.75, w: .88, l: 3.1, lamps: [[-.415, 1.03, -3.1, 0], [.415, 1.03, -3.1, 0], [-.68, .86, 0, 3.17], [.68, .86, 0, 3.17]], paint: [['#c4c9cc', '#17539b', 8], ['#f0ede2', '#15653a', 1], ['#d8761c', '#1c2f55', 2], ['#262c74', '#d23a7b', 3]] },
  truck: { r: .37, base: 3.6, w: .92, l: 2.9, lamps: [[-.7, .77, -2.96, 0], [.7, .77, -2.96, 0], [-.72, .74, 0, 3.06], [.72, .74, 0, 3.06]], paint: [['#e9eae6', '#d8dad8', 0], ['#e4e8ea', '#d8dad8', 1], ['#1d57a5', '#e2b32c', 2], ['#17703f', '#e9e4d4', 3], ['#d9dcda', '#c2281f', 2]] },
  auv: { r: .325, base: 2.68, w: .84, l: 2.12, lamps: [[-.68, .76, -2.08, 0], [.68, .76, -2.08, 0], [-.76, .85, 0, 2.17], [.76, .85, 0, 2.17]], paint: [['#eceded', '#202124', 0], ['#b7babc', '#202124', 0], ['#1b1c1e', '#202124', 1], ['#efefec', '#202124', 1], ['#6e2222', '#202124', 2], ['#4a5259', '#202124', 2], ['#8b7f69', '#202124', 3]] },
};
for (const k of Object.values(LOOK)) k.paint = k.paint.map(([a, b, d]) => [...rgb(a), ...rgb(b), d]);
const batches = [];                                          // [kind][level]
let sheet, pools, glows, frame = 0, close = NEAR;

// ---------- one material for all of them; what a surface is comes with the vertices, whose it is with the instance
const CREW = `float hsh(float a){ return fract(sin(a)*43758.5453); }
  bool aboard(){ float v=floor(surf.w/16.), b=surf.w-16.*v, d=mod(iB.w,8.), h=hsh(iA.w*91.7+b*17.3); bool s=b<.5||(b<12.5?b<=iC.w:b<13.5?d<1.5:b<14.5?d>1.5:iC.w<.5); return s&&(v<.5||v>3.5||(v<1.5?h>.3:h<=.3)); }`;
function paintwork() {
  const uSheet = { value: sheet };
  return lit(new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 1, metalness: 1, alphaToCoverage: true }), s => {
    s.uniforms.uSheet = uSheet; const put = (k, a, b) => { if (!s[k].includes(a)) throw new Error('three.js changed: ' + a); s[k] = s[k].replace(a, b); };
    put('vertexShader', '#include <common>', `#include <common>
      attribute vec4 tint,surf,hub,iA,iB,iC; attribute vec2 art; varying vec4 vTint,vSurf; varying vec3 vAt; varying vec3 vLamp; varying vec2 vArt; uniform float uNight,uWet,uTime; ${CREW}
      vec3 roll(vec3 p,bool at){ float m=floor(hub.w*.5), w=hub.w-2.*m; if(m>.5){ float c=cos(iC.x),s=sin(iC.x); if(at) p.yz-=hub.yz; p.yz=vec2(c*p.y+s*p.z,c*p.z-s*p.y); if(at) p.yz+=hub.yz; }
        if(w>.0){ float t=-iC.y*w,c=cos(t),s=sin(t); vec2 q=hub.xz+vec2(0.,m>1.5?.14:m>.5?0.:.14); if(at) p.xz-=q; p.xz=vec2(c*p.x+s*p.z,c*p.z-s*p.x); if(at) p.xz+=q; } return p; }`);
    put('vertexShader', '#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nif(hub.w>0.) objectNormal=roll(objectNormal,false);');
    put('vertexShader', '#include <begin_vertex>', `#include <begin_vertex>
      vAt=position; if(hub.w>0.) transformed=roll(transformed,true); if(!aboard()) transformed=vec3(0.);
      float ty=surf.z, who=mod(surf.w,16.), h=hsh(iA.w*57.3+who*7.7+ty*3.1), pick=floor(h*8.); vec3 c=pow(tint.rgb,vec3(2.2)); vec2 g=surf.xy/255.;
      if(tint.a>.9){ c*=iA.rgb; if(iB.w>7.5) g=vec2(.26,1.); } else if(tint.a>.3) c*=iB.rgb;
      if(ty==5.) c=pick<1.?vec3(.62,.62,.60):pick<2.?vec3(.05,.08,.18):pick<3.?vec3(.42,.05,.05):pick<4.?vec3(.03,.03,.035):pick<5.?vec3(.55,.42,.10):pick<6.?vec3(.06,.22,.14):pick<7.?vec3(.16,.32,.52):vec3(.30,.29,.28);
      else if(ty==6.) c=pick<3.?vec3(.055,.095,.20):pick<5.?vec3(.15,.21,.32):pick<7.?vec3(.23,.175,.11):vec3(.075,.075,.08);
      else if(ty==7.) c=mix(vec3(.36,.19,.115),vec3(.20,.095,.052),hsh(iA.w*13.1+who*5.3));
      else if(ty==8.) c=pick<2.?vec3(.02):pick<4.?vec3(.62):pick<5.?vec3(.5,.03,.02):pick<6.?vec3(.03,.10,.38):pick<7.?vec3(.13):vec3(.6,.34,.02);
      vTint=vec4(c,iA.w); vSurf=vec4(g,ty,-mvDist()); vArt=art; if(art.x>=2.){ bool pub=iC.z>=8.; vArt=vec2(art.x-2.+(pub?5.+floor(iA.w*2.99):floor(iA.w*4.99))*.09375,art.y); } else if(art.x>=1.) vArt=vec2(art.x-1.,art.y+mod(iB.w,4.)*.125);
      float z=mod(iC.z,8.), side=floor(z*.5), on=step(.5,iC.w); vLamp=vec3(on*max(uNight,uWet*.6),mod(z,2.),side>0.&&(side<2.?position.x<0.:position.x>0.)?step(.5,fract(uTime*1.45+iA.w)):0.);`);
    s.vertexShader = s.vertexShader.replace('-mvDist()', '-(modelViewMatrix*instanceMatrix*vec4(0.,1.,0.,1.)).z');
    put('fragmentShader', '#include <common>', '#include <common>\nuniform sampler2D uSheet; uniform float uWet,uNight; varying vec4 vTint,vSurf; varying vec3 vAt,vLamp; varying vec2 vArt; float ty,rough_,metal_,cover_,dust_;');
    put('fragmentShader', '#include <color_fragment>', `
      vec3 k=vTint.rgb; ty=floor(vSurf.z+.5); rough_=vSurf.x; metal_=vSurf.y; cover_=1.; vec4 tx=texture2D(uSheet,vArt); if(!gl_FrontFacing&&ty!=11.) tx=vec4(0.); bool lamp=ty>1.5&&ty<4.5, body=ty>4.5&&ty<8.5;
      if(ty==11.){ cover_=clamp((tx.a-.12)*1.7,0.,1.); k=tx.rgb/max(tx.a,.05); if(cover_<.04) discard; } else { k=k*(1.-tx.a)+tx.rgb; metal_*=1.-tx.a; rough_=mix(rough_,max(rough_*.8,.2),tx.a); }
      if(ty==10.&&!gl_FrontFacing){ k=vec3(.055); rough_=.9; metal_=0.; }
      float n=cn(vec2(vAt.z+vAt.x,vAt.y)*vec2(2.6,5.)+vTint.a*40.)*.6+cn(vAt.xz*9.+vAt.y*7.+vTint.a*70.)*.4, age=.25+.5*fract(vTint.a*7.31);
      dust_=body||lamp?0.:clamp((smoothstep(.9,.12,vAt.y)*.95+.06)*smoothstep(.0,1.,n+.25*smoothstep(.7,.1,vAt.y))*age,0.,.85); if(ty==1.||ty==9.) dust_*=.25;
      k=mix(k,vec3(.235,.185,.125)*mix(1.,.45,uWet),dust_*.72); rough_=mix(rough_,.92,dust_*.85); metal_*=1.-dust_*.8;
      if(body) k*=.86+.28*n; k*=1.-.35*uWet*step(.45,rough_); rough_=mix(rough_,rough_*.5+.02,uWet*.8);
      if(ty==1.) cover_=vSurf.w>60.?1.:.5; if(ty==9.){ cover_=.25; k=vec3(.62,.66,.66); }
      #ifndef USE_ENVMAP
      k*=1.-.4*metal_; metal_*=.25;
      #endif
      diffuseColor.rgb=k;`);
    put('fragmentShader', '#include <roughnessmap_fragment>', 'float roughnessFactor=rough_;'); put('fragmentShader', '#include <metalnessmap_fragment>', 'float metalnessFactor=metal_;');
    put('fragmentShader', '#include <emissivemap_fragment>', `
      if(lamp){ float l=dot(diffuseColor.rgb,vec3(.33)); if(ty==2.) totalEmissiveRadiance=vec3(12.,10.,7.2)*vLamp.x*(.35+l); else if(ty==3.) totalEmissiveRadiance=(vec3(.9,.02,.008)*vLamp.x+vec3(2.6,.05,.02)*vLamp.y)*(.25+1.7*diffuseColor.r); else totalEmissiveRadiance=vec3(7.,2.3,.12)*vLamp.z; }`);
    // the sky picture has no street in it, so shiny sides get a dark line of roofs and trees near the horizon; undersides get less sky
    put('fragmentShader', '#include <lights_fragment_maps>', `#include <lights_fragment_maps>
      #ifdef USE_ENVMAP
      { vec3 r=transformDirectionByInverseViewMatrix(reflect(-geometryViewDir,geometryNormal),viewMatrix), w=transformNormalByInverseViewMatrix(geometryNormal,viewMatrix); float a=atan(r.x,r.z), e=.09+.17*cn(vec2(a*4.,3.))+.09*step(.5,cn(vec2(a*17.,7.))), f=.025+material.roughness*.45;
        float q=smoothstep(e+f,e-f,r.y)*smoothstep(-.30-f,-.02,r.y); radiance=mix(radiance,(uHz*.13+uSunCol*.012)*vec3(.95,.92,.80),q*.88); float under=smoothstep(.25,-.7,w.y)*smoothstep(1.2,.3,vAt.y); radiance*=1.-.8*under; iblIrradiance*=1.-.75*under; }
      #endif`);
    put('fragmentShader', '#include <opaque_fragment>', 'if(ty==1.||ty==9.) outgoingLight=totalDiffuse+min(totalSpecular/cover_,vec3(3.)); if(!lamp) outgoingLight=min(outgoingLight,vec3(mix(4.,1.6,smoothstep(.12,.4,rough_)))); diffuseColor.a=cover_;\n#ifndef USE_ENVMAP\n{ vec3 r=reflect(-geometryViewDir,geometryNormal); r=transformDirectionByInverseViewMatrix(r,viewMatrix); float f=(.04+.96*pow(1.-saturate(dot(geometryNormal,geometryViewDir)),5.)+.35*vSurf.y)*(1.-rough_)*(1.-dust_); outgoingLight+=mix(uHz*.25,mix(uHz,uZen,saturate(r.y*1.6)),smoothstep(-.02,.22,r.y))*f*.8; }\n#endif\n#include <opaque_fragment>');
  }, 'vehicle');
}
function shade() {                                           // the shadow picture also leaves out the people who are not there, and lies a little deeper because it is thrown by a simpler shape
  const m = new THREE.MeshDepthMaterial({ side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 5, polygonOffsetUnits: 4 }); m.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute vec4 surf,iA,iB,iC; ${CREW}`).replace('#include <begin_vertex>', '#include <begin_vertex>\nif(!aboard()) transformed=vec3(0.);').replace('#include <project_vertex>', '#include <project_vertex>\nmvPosition.z-=.09; gl_Position=projectionMatrix*mvPosition;'); }; m.customProgramCacheKey = () => 'vehicle shade'; return m;
}

// ---------- batches
function batch(kind, q, mat, depth) {
  const a = shape(kind, q), extra = q < (Q.low ? 2 : 1) ? (q === 1 ? a : shape(kind, 1)) : null, off = a.pos.length / 3, both = extra && extra !== a, join = n => both ? a[n].concat(extra[n]) : a[n], g = new THREE.BufferGeometry(), set = (n, T, size, norm) => g.setAttribute(n[0], new THREE.BufferAttribute(new T(join(n[1])), size, norm));
  set(['position', 'pos'], Float32Array, 3); set(['normal', 'nor'], Int8Array, 4, true); set(['art', 'uv'], Float32Array, 2); set(['tint', 'tint'], Uint8Array, 4, true); set(['surf', 'surf'], Uint8Array, 4); set(['hub', 'hub'], Float32Array, 4);
  const n = a.idx.length, all = extra ? new Uint16Array(n + extra.solid.length) : new Uint16Array(a.idx); if (extra) { all.set(a.idx); all.set(both ? extra.solid.map(i => i + off) : extra.solid, n); } g.setIndex(new THREE.BufferAttribute(all, 1)); g.setDrawRange(0, n);
  const data = new THREE.InstancedInterleavedBuffer(new Float32Array(CAP * 12), 12); data.setUsage(THREE.DynamicDrawUsage); ['iA', 'iB', 'iC'].forEach((k, i) => g.setAttribute(k, new THREE.InterleavedBufferAttribute(data, 4, i * 4)));
  const m = new THREE.InstancedMesh(g, mat, CAP); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; m.receiveShadow = true; m.matrixAutoUpdate = false; m.count = 0; m.visible = false;
  if (extra) { m.castShadow = true; m.customDepthMaterial = depth; m.onBeforeShadow = () => g.setDrawRange(n, extra.solid.length); m.onAfterShadow = () => g.setDrawRange(0, n); }   // near ones throw the shadow of their simpler shape
  vehicles.group.add(m); return { m, data, tris: a.tris };
}
// soft dark patch where the sky cannot reach, and at night the light of the headlamps on the road, in one flat strip per vehicle
function roadPatches() {
  const g = new THREE.PlaneGeometry(2, 1, 1, 8); g.rotateX(-Math.PI / 2); g.setAttribute('iP', new THREE.InstancedBufferAttribute(new Float32Array(CAP * 4), 4)); g.setAttribute('iR', new THREE.InstancedBufferAttribute(new Float32Array(CAP * 2), 2));
  const m = new THREE.InstancedMesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8, uniforms: AIR,
    vertexShader: `attribute vec4 iP; attribute vec2 iR; uniform float uNight; varying vec2 q; varying vec4 p; varying float d; void main(){ float ahead=iP.z*uNight>.01?14.:.7; float t=position.z+.5; q=vec2(position.x*(ahead>1.?mix(5.,max(iP.x+.55,2.2),t):iP.x+.55),mix(-iP.y-ahead,iP.y+(ahead>1.?3.:.7),t)); p=vec4(iP); float f=max(0.,-q.y-iP.y); vec4 v=modelViewMatrix*instanceMatrix*vec4(q.x,.03+f*(.01*f*iR.x+.1*q.x*iR.y)+f*.012+max(0.,q.y-iP.y)*.03,q.y,1.); d=-v.z; gl_Position=projectionMatrix*v; if(v.z<-1.){ v.z+=min(min(.9,f*.18),(-v.z-1.)*.35); v=projectionMatrix*v; gl_Position.z=v.z/v.w*gl_Position.w; } }   // the light is pulled a little to the front so that no bump of the road cuts it`,
    fragmentShader: `uniform float uNight; varying vec2 q; varying vec4 p; varying float d; void main(){ vec2 e=abs(q)-p.xy+.16; float o=length(max(e,0.))+min(max(e.x,e.y),0.), s=smoothstep(.62,-.42,o)*smoothstep(150.,90.,d)*
      #ifdef TONE_MAPPING
      .7;
      #else
      .94;
      #endif
      vec3 c=vec3(0.); if(uNight>.01){ float f=-q.y-p.y, b=q.y-p.y; float w=.45+f*.13; c+=vec3(1.,.84,.58)*.17*p.z*smoothstep(-.1,2.5,f)*exp(-f*.16)*exp(-pow(max(0.,abs(q.x)-p.x*.6)/w,2.))*smoothstep(14.,6.,f); c+=vec3(.9,.05,.02)*(.03*p.z+.16*p.w)*smoothstep(-.1,.4,b)*exp(-b*1.1)*exp(-q.x*q.x*.9)*smoothstep(2.9,1.6,b)*smoothstep(2.2,1.4,abs(q.x)); } gl_FragColor=vec4(c*uNight,s); 
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` }), CAP);
  Object.assign(m, { frustumCulled: false, count: 0, renderOrder: 5, matrixAutoUpdate: false }); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); return m;
}
function lampGlows() {                                       // a lamp far away is smaller than a pixel but still seen at night
  const n = CAP * 4, g = new THREE.PlaneGeometry(2, 2); g.setAttribute('iP', new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4)); g.setAttribute('iD', new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3));
  const m = new THREE.InstancedMesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: AIR,
    vertexShader: `attribute vec4 iP; attribute vec3 iD; uniform float uNight; varying vec2 q; varying vec3 c; void main(){ q=position.xy; vec3 e=cameraPosition-iP.xyz; float d=length(e), k=dot(e/d,iD), f=max(0.,k); f=(.12+.88*f*f*f)*smoothstep(-.25,.1,k); bool head=iP.w<.5; c=(head?vec3(1.,.86,.62)*1.5:vec3(1.,.07,.03)*(iP.w>1.5?1.6:.5))*f*uNight*exp(-d*.0022); vec4 v=viewMatrix*vec4(iP.xyz,1.); v.xy+=position.xy*(head?.16+.0075*d:.12+.0045*d); gl_Position=projectionMatrix*v; v.z+=.3; v=projectionMatrix*v; gl_Position.z=v.z/v.w*gl_Position.w; }`,
    fragmentShader: `varying vec2 q; varying vec3 c; void main(){ float r=dot(q,q); if(r>1.) discard; float a=1.-r; gl_FragColor=vec4(c*(a*a*a*.35+pow(a,24.)*2.4),1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` }), n);
  Object.assign(m, { frustumCulled: false, count: 0, renderOrder: 60, matrixAutoUpdate: false }); return m;
}
export function initVehicles() {
  sheet = new THREE.CanvasTexture(drawSheet(Q.low ? 1024 : 2048)); Object.assign(sheet, { flipY: false, premultiplyAlpha: true, colorSpace: THREE.SRGBColorSpace, anisotropy: Q.low ? 2 : 8 });
  const mat = paintwork(), depth = shade(); for (const { id } of KINDS) batches[id] = (Q.low ? [1, 2] : [0, 1, 2]).map(q => batch(id, q, mat, depth)); if (Q.low) for (const b of batches) b.unshift(b[0]);
  vehicles.group.add(pools = roadPatches(), glows = lampGlows()); vehicles.group.matrixAutoUpdate = false; return vehicles.group;
}

// ---------- parked ones, in groups a street layer can take away again; keep them off the lanes, traffic does not steer around them
export function addParked(group, kind, x, y, z, h, look = 0) {
  const k = typeof kind === 'string' ? KINDS.find(q => q.name === kind) : KINDS[kind], s = Math.sin(h), c = Math.cos(h), a = k.len * .32, b = k.wide * .42, at = (f, r) => surface(x + s * f + c * r, z - c * f + s * r, y + 1), F = at(a, 0), B = at(-a, 0), R = at(0, b), L = at(0, -b);
  const g = { kind: k, len: k.len, x, z, h, sx: x, sz: z, sh: h, y, look, v: 0, px: 0, pz: 0, spin: 0, stun: 0, pitch: Math.atan2(F - B, a * 2), tilt: Math.atan2(R - L, b * 2) + (k.name === 'motorbike' ? .15 : 0), still: true }; if (!parked.has(group)) parked.set(group, []); parked.get(group).push(g); return g;
}
export const removeParked = group => parked.delete(group);

// ---------- every frame
const M = new THREE.Matrix4(), E = new THREE.Euler(0, 0, 0, 'YXZ'), PV = new THREE.Matrix4(), FR = new THREE.Frustum(), BALL = new THREE.Sphere(), wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
function wear(g) { const L = LOOK[g.kind.name], p = L.paint[Math.floor(g.look * L.paint.length * .9999)], id = g.kind.id, crew = g.still ? 0 : id === 0 ? 1 + (g.look * 37 % 1 > .35) : id === 1 ? 1 + (g.look * 53 % 1 > .7) : id === 3 ? 2 + Math.floor((g.look * 29 % 1) * 8.99) : 1 + (g.look * 41 % 1 > .5); return g.dress = { L, p, seed: g.look * 9.7 % 1, crew, pub: id === 0 || id === 3 ? 8 : 0, spin: 0, steer: 0, yaw: 0, acc: 0, h: g.sh, v: g.v, tilt: 0, side: 0, level: 9 }; }
function motion(g, d, dt, n) {                                // body movement from what the traffic does
  const yaw = dt > 0 ? wrap(g.sh - d.h) / dt : 0, k = 1 - Math.exp(-6 * dt); d.h = g.sh; d.yaw += (clamp(yaw, -1.6, 1.6) - d.yaw) * k; if (dt > 0) d.acc += (clamp((g.v - d.v) / dt, -6, 3) - d.acc) * k; d.v = g.v; d.spin = (d.spin + g.v * dt / d.L.r) % 6.28318; d.steer += (clamp(Math.atan(d.L.base * d.yaw / Math.max(g.v, 1)), -.55, .55) - d.steer) * k;
  if ((n + frame) % 8 === 0) { const c = Math.cos(g.sh), s = Math.sin(g.sh), b = g.kind.wide * .42; d.cross = Math.atan2(surface(g.sx + c * b, g.sz + s * b, g.y + 1) - surface(g.sx - c * b, g.sz - s * b, g.y + 1), b * 2); } const pull = clamp(g.v * d.yaw, -5, 5); d.tilt += ((d.cross || 0) + (g.kind.id === 1 ? -Math.atan(pull / 9.8) : pull * .007) - d.tilt) * k;
  if (Math.abs(d.steer) > .16) d.side = d.steer < 0 ? 1 : 2; else if (Math.abs(d.steer) < .05) d.side = 0;
}
function put(b, g, d) { const n = b.m.count; if (n >= CAP) return; b.m.count++; M.toArray(b.m.instanceMatrix.array, n * 16); const a = b.data.array, o = n * 12, p = d.p; a[o] = p[0]; a[o + 1] = p[1]; a[o + 2] = p[2]; a[o + 3] = d.seed; a[o + 4] = p[3]; a[o + 5] = p[4]; a[o + 6] = p[5]; a[o + 7] = p[6]; a[o + 8] = d.spin; a[o + 9] = d.steer; a[o + 10] = (g.brake ? 1 : 0) + d.side * 2 + d.pub; a[o + 11] = d.crew; }
const send = (attr, n, size) => { attr.clearUpdateRanges(); attr.addUpdateRange(0, n * size); attr.needsUpdate = true; };
// a car that the chase camera floats over or touches would fill the bottom of the picture as a dark shape, so it is left out until the camera is clear of it
const under = (g, c) => { const X = c.x - g.sx, Z = c.z - g.sz, S = Math.sin(g.sh), C = Math.cos(g.sh); return Math.abs(X * S - Z * C) < g.len / 2 + .7 && Math.abs(X * C + Z * S) < g.kind.wide / 2 + .5; };
export function updateVehicles(camera, dt) {
  const G = vehicles.group, night = AIR.uNight.value, c = camera.position; if (!G.visible) return; frame++; for (const k of batches) for (const b of k) b.m.count = 0; pools.count = glows.count = 0; vehicles.drawn = 0; FR.setFromProjectionMatrix(PV.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
  const P = pools.geometry.attributes, S = glows.geometry.attributes, one = (g, n) => {
    const far = Math.hypot(g.sx - c.x, g.y - c.y, g.sz - c.z); if (far > FAR) { if (g.dress) g.dress.h = g.sh; return; } if (far < 6 && under(g, c)) return; const d = g.dress || wear(g); if (!g.still) motion(g, d, dt, n); BALL.center.set(g.sx, g.y + 1, g.sz); BALL.radius = g.len * .6 + 1; const seen = FR.intersectsSphere(BALL);
    const lim = (v, l) => far > v * (d.level > l ? .96 : 1.04), q = d.level = lim(MID, 1) ? 2 : lim(close, 0) ? 1 : 0; if (!seen && q) return; const t = performance.now() * .001, bob = g.still ? 0 : Math.sin(t * 7.3 + d.seed * 40) * .0016 + Math.sin(t * (9 + g.v) + d.seed * 90) * Math.min(g.v, 9) * .0007;
    E.set(g.pitch + (g.still ? 0 : d.acc * .006), -g.sh, g.still ? g.tilt : d.tilt); M.makeRotationFromEuler(E); M.setPosition(g.sx, g.y + .012 + bob, g.sz); put(batches[g.kind.id][q], g, d); vehicles.drawn++; const m = M.elements;
    if (night > .02 && !g.still && seen) for (const [x, y, f, b] of d.L.lamps) { const i = glows.count, z = f || b; if (i >= CAP * 4) break; glows.count++; S.iP.array.set([m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14], f ? 0 : g.brake ? 2 : 1], i * 4); const e = f ? -1 : 1; S.iD.array.set([m[8] * e, m[9] * e, m[10] * e], i * 3); }
    if (far < 150 && seen && pools.count < CAP) { const i = pools.count++; const lean = g.still ? g.kind.id === 1 ? 0 : g.tilt : d.cross || 0; E.z = lean; E.x = g.pitch; M.makeRotationFromEuler(E); M.setPosition(g.sx, g.y, g.sz); M.toArray(pools.instanceMatrix.array, i * 16); P.iP.array.set([d.L.w, d.L.l, g.still ? 0 : 1, g.brake ? 1 : 0], i * 4); let rise = 0, twist = 0; if (night > .02 && !g.still && far < 70) { const u = d.L.l + 10, s = Math.sin(g.sh), k = Math.cos(g.sh), at = r => surface(g.sx + s * u + k * r, g.sz - k * u + s * r, g.y + 2), a = at(2.5), b = at(-2.5); rise = clamp((a + b) / 2 - g.y - Math.tan(g.pitch) * u, -1.5, 1.5); twist = clamp((a - b) / 5 - Math.tan(lean), -.3, .3); } P.iR.array[i * 2] = rise; P.iR.array[i * 2 + 1] = twist; }
  };
  agents.forEach(one); for (const l of parked.values()) l.forEach(one);
  let tris = 0; for (const k of batches) for (const b of k) { const n = b.m.count; tris += n * b.tris; b.m.visible = n > 0; if (n) { send(b.m.instanceMatrix, n, 16); send(b.data, n, 12); } }
  close = clamp(close * (tris > 1.6e5 ? .97 : tris < 1.2e5 ? 1.01 : 1), 12, NEAR);   // in a crowd the full models end nearer to the eye
  pools.visible = pools.count > 0; if (pools.count) { send(pools.instanceMatrix, pools.count, 16); send(P.iP, pools.count, 4); send(P.iR, pools.count, 2); } glows.visible = glows.count > 0; if (glows.count) { send(S.iP, glows.count, 4); send(S.iD, glows.count, 3); }
}
