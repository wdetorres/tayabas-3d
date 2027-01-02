// Sun, sky, clouds, haze and the final picture. Every lit material goes through lit(), so all of them share one air.
// Colours here are linear light, not screen colours; the tone curve at the end turns them into a photo-like picture.
import * as THREE from 'three';
import { SunLight } from 'three/addons/lights/SunLight.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';

const deg = Math.PI / 180, v3 = (r = 0, g = 0, b = 0) => ({ value: new THREE.Vector3(r, g, b) });
export const Q = { built: false, low: false, smooth: true, ao: true, shadow: 2048, reach: 300, sky: [4096, 1024], pixels: 2.8e6 };         // picture quality, set once at the start. built: everything stands, so the near versions of the landmarks may be made; before that the plants would take them for solid ground
// low: when the graphics chip has a shape, the page lets go of its own copy; js/main.js then opens the page again after a lost picture. keep: the order of the corners still changes or is shared
export const shed = (g, keep) => { if (!Q.low) return g; if (!g.boundingSphere) g.computeBoundingSphere(); for (const a of [!keep && g.index, ...Object.values(g.attributes)]) if (a) (a.data || a).onUpload(function () { const gl = R.getContext(); this.chip = [gl.getParameter(a === g.index ? gl.ELEMENT_ARRAY_BUFFER_BINDING : gl.ARRAY_BUFFER_BINDING), this.array.constructor, this.array.length]; this.array = null; }); return g; };
// shapes a ray may touch come back from the graphics chip while `look` needs them
export function unshed(roots, ray, look) {
  const gl = R.getContext(), back = [], ball = new THREE.Sphere(); for (const o of roots) o.traverse(m => { const g = m.geometry; if (!g?.boundingSphere || !ray.intersectsSphere(ball.copy(g.boundingSphere).applyMatrix4(m.matrixWorld))) return;
    for (const q of [g.index, ...Object.values(g.attributes)]) { const a = q?.data || q; if (!a || a.array || !a.chip) continue; const [b, T, n] = a.chip; a.array = new T(n); gl.bindBuffer(gl.COPY_READ_BUFFER, b); gl.getBufferSubData(gl.COPY_READ_BUFFER, 0, a.array); back.push(a); } });
  try { return look(); } finally { for (const a of back) a.array = null; }
}
export const AIR = { uSun: v3(0, 1, 0), uSunCol: v3(), uZen: v3(), uHz: v3(), uHzSun: v3(), uAir: { value: new THREE.Vector4(2.6e-4, 700, 198, 0) }, uTime: { value: 0 }, uWet: { value: 0 }, uNight: { value: 0 }, uClear: { value: 0 }, uRich: { value: 0 },                          // uClear: haze this thin is not seen at all; only the map uses it, like uRich, its contrast
  uLamp: { value: Array.from({ length: 14 }, () => new THREE.Vector4()) }, uBeam: { value: new THREE.Vector4() }, uBeamDir: v3(0, 0, -1), uPair: { value: 1 } };      // street lamps near the player: place and strength; the headlights: place and strength, direction, and whether there are two side by side
export const NOW = { el: 24, az: 238, cover: .52, haze: 2.6e-4, hazeH: 700, gloom: 0, wet: 0, falling: 0 };      // the weather and hour being shown
export const DAYS = {
  dawn: { el: 21, az: 82, cover: .46, haze: 2.4e-4, hazeH: 700, gloom: 0, wet: 0 },                                // early morning: the front of the church faces the sun
  morning: { el: 38, az: 118, cover: .46, haze: 2.2e-4, hazeH: 700, gloom: 0, wet: 0 }, noon: { el: 66, az: 172, cover: .50, haze: 1.8e-4, hazeH: 800, gloom: 0, wet: 0 },
  // late afternoon is the hour the page opens with. gain opens the lens, fill lifts the shade: the fronts that look away from a low sun, as that of the church, must stay readable
  afternoon: { el: 11, az: 246, cover: .42, haze: 3.2e-4, hazeH: 650, gloom: 0, wet: 0, gain: 1.55, fill: 1.4 }, golden: { el: 5, az: 250, cover: .50, haze: 3.4e-4, hazeH: 650, gloom: 0, wet: 0, gain: 1.55, fill: 1.4 },
  overcast: { el: 34, az: 200, cover: .95, haze: 4.5e-4, hazeH: 450, gloom: .85, wet: 0 }, rain: { el: 30, az: 210, cover: 1, haze: 9e-4, hazeH: 500, gloom: 1, wet: 1, falling: 1 }, after: { el: 13, az: 242, cover: .60, haze: 4.2e-4, hazeH: 420, gloom: .12, wet: .85 }, night: { el: -12, az: 250, cover: .42, haze: 2.4e-4, hazeH: 500, gloom: 0, wet: 0 },
};
// what a clear sky looks like at each sun height: sun colour, sun strength, sky overhead, sky at the horizon, horizon on the sun's side, exposure
const HOURS = [
  [-12, [.50, .66, 1], .34, [.006, .011, .028], [.020, .028, .050], [.026, .030, .046], 2.5], [-5, [.75, .55, .6], .30, [.035, .062, .16], [.20, .17, .21], [.70, .32, .16], 1.7], [0, [1, .36, .13], 1.3, [.10, .17, .36], [.52, .42, .42], [2.0, .86, .30], 1.2],
  [7, [1, .57, .28], 5.6, [.19, .33, .66], [.95, .86, .80], [2.4, 1.42, .72], 1], [15, [1, .71, .45], 8, [.21, .42, .92], [1.14, 1.16, 1.18], [2.2, 1.72, 1.15], .95], [24, [1, .82, .62], 11.8, [.26, .50, .98], [1.27, 1.36, 1.42], [2.0, 1.80, 1.46], .99],
  [40, [1, .92, .81], 12.4, [.28, .55, 1.05], [1.34, 1.47, 1.56], [1.8, 1.78, 1.66], .98], [90, [1, .97, .92], 13, [.27, .55, 1.07], [1.34, 1.48, 1.58], [1.6, 1.64, 1.62], .97],
];
const mix = (a, b, t) => Array.isArray(a) ? a.map((v, i) => v + (b[i] - v) * t) : a + (b - a) * t;
function hour(el) { let i = 0; while (i < HOURS.length - 2 && el > HOURS[i + 1][0]) i++; const a = HOURS[i], b = HOURS[i + 1], t = Math.min(1, Math.max(0, (el - a[0]) / (b[0] - a[0]))); return a.map((v, k) => mix(v, b[k], t)); }

// ---------- shader text shared by the sky and by everything seen through the air
const LAMPS = 14, AIRGL = `
#define LAMPS ${LAMPS}
uniform vec4 uLamp[LAMPS],uBeam; uniform vec3 uBeamDir,uSun,uSunCol,uZen,uHz,uHzSun; uniform vec4 uAir; uniform float uTime,uPair,uClear,uRich;
vec3 rich(vec3 c){ return uRich>0.?c*pow(max(dot(c,vec3(.3,.6,.1))*3.4,.004),uRich):c; }                  // the map seen from the air: more contrast than at street level
vec3 skyLight(vec3 d){ float h=max(d.y,0.), m=max(dot(d,uSun),0.), a=max(dot(normalize(d.xz+1e-5),normalize(uSun.xz+1e-5)),0.);
  vec3 hz=mix(uHz,uHzSun,.75*a*a*a*exp(-h*3.)); vec3 c=mix(uZen,hz,.82*exp(-h*7.)+.18*exp(-h*1.7));
  return c+uSunCol*(.022*pow(m,6.)+.05*pow(m,60.)); }
float cn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); vec4 q=fract(sin(vec4(dot(i,vec2(12.9,78.2)),dot(i+vec2(1,0),vec2(12.9,78.2)),dot(i+vec2(0,1),vec2(12.9,78.2)),dot(i+1.,vec2(12.9,78.2))))*43758.5); return mix(mix(q.x,q.y,f.x),mix(q.z,q.w,f.x),f.y); }`;
const HAZE = `{ vec3 e=-vAir, r=normalize((vec4(-e,0.)*viewMatrix).xyz); float d=length(e), k=d*r.y/uAir.y, t=uAir.x*exp(-max(cameraPosition.y-uAir.z,-200.)/uAir.y)*d*(abs(k)<1e-3?1.:(1.-exp(-clamp(k,-30.,60.)))/clamp(k,-30.,60.)); t*=t/(t+uClear+1e-6);
  gl_FragColor.rgb=mix(skyLight(vec3(r.x,max(r.y,0.),r.z)),max(gl_FragColor.rgb,0.),exp(-t)); }`;
const C = THREE.ShaderChunk;
C.fog_pars_vertex = '#ifdef USE_FOG\n varying vec3 vAir;\n#endif'; C.fog_vertex = '#ifdef USE_FOG\n vAir=mvPosition.xyz;\n#endif';
C.fog_pars_fragment = `#ifdef USE_FOG\n uniform vec3 fogColor; varying vec3 vAir;\n${AIRGL}\n#endif`; C.fog_fragment = '';
C.opaque_fragment += `\n#ifdef USE_FOG\n gl_FragColor.rgb=rich(gl_FragColor.rgb);\n#endif\n#ifdef USE_FOG\n${HAZE}\n#endif`;                                                          // before the tone curve, so phones without the HDR picture get the same haze
C.lights_fragment_begin = C.lights_fragment_begin.replace('RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );\n\t}\n\t#pragma unroll_loop_end\n#endif\n#if ( NUM_DIR_LIGHTS', `
  #ifdef USE_FOG
    if(uAir.w>0.&&dot(geometryPosition,geometryPosition)>160000.){ vec3 w=((vec4(geometryPosition,1.)-viewMatrix[3])*viewMatrix).xyz; vec2 q=(w.xz-uSun.xz/max(uSun.y,.15)*w.y)/1500.+uTime*.004; directLight.color*=1.-uAir.w*smoothstep(400.,1800.,length(geometryPosition))*smoothstep(.50,.66,cn(q)*.62+cn(q*2.7+9.)*.38); }      // the shade of clouds begins 400 m away
  #endif
    RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );\n\t}\n\t#pragma unroll_loop_end\n#endif
#if defined( USE_FOG ) && defined( RE_Direct )
  if(uLamp[0].w>0.){ vec3 w=((vec4(geometryPosition,1.)-viewMatrix[3])*viewMatrix).xyz; IncidentLight lampLight; lampLight.visible=true;
    for(int i=0;i<LAMPS;i++){ vec3 v=uLamp[i].xyz-w; float d=dot(v,v); if(uLamp[i].w<=0.) break; if(d>784.) continue; float k=1.-d*d/614656.; lampLight.direction=normalize((viewMatrix*vec4(v,0.)).xyz); lampLight.color=vec3(1.,.74,.44)*uLamp[i].w*k*k*(.05+.95*smoothstep(.1,.95,v.y*inversesqrt(d)))/(d+2.); RE_Direct( lampLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight ); }
  }
  if(uBeam.w>0.){ IncidentLight lampLight; lampLight.visible=true; vec3 q=((vec4(geometryPosition,1.)-viewMatrix[3])*viewMatrix).xyz-uBeam.xyz; float f=dot(q,uBeamDir); if(f>.4){ vec3 s=normalize(vec3(-uBeamDir.z,0.,uBeamDir.x)); float a=dot(q,s), y=(q.y-uBeamDir.y*f)/f, g=f+1.2;
    float o=(.66+f*.05)*uPair, two=(exp(-pow(abs(a-o)/(.32*g),2.))+exp(-pow(abs(a+o)/(.32*g),2.)))*(.5+.5*uPair); lampLight.color=vec3(1.,.83,.60)*uBeam.w*smoothstep(.4,5.,f)*(two*smoothstep(.045,-.02,y)*smoothstep(-1.1,-.35,y)*34./(1.+f*.16+f*f*.006)+.5*exp(-f*.1)*smoothstep(.5,.0,y));
    lampLight.direction=normalize((viewMatrix*vec4(vec3(0.,1.+f*.22,0.)-q,0.)).xyz); lampLight.visible=true; RE_Direct( lampLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight ); } }
#endif
#if ( NUM_DIR_LIGHTS`).replace('( directLight.visible && receiveShadow ) ? getSunShadow(', '( directLight.visible && receiveShadow && SUNLIT ) ? getSunShadow(');
C.shadowmap_pars_fragment += '\n#ifndef SUNLIT\n#define SUNLIT dot(geometryNormal,directLight.direction)>-.02\n#endif';      // what faces away from the sun is dark anyway: no look at the shadow map. Leaves let light through
C.tonemapping_pars_fragment = C.tonemapping_pars_fragment.replace('vec3 CustomToneMapping( vec3 color ) { return color; }', `
vec3 CustomToneMapping(vec3 c){
  #ifdef CUSTOM_TONE_MAPPING
    vec2 q=vUv-.5; c*=1.-.55*dot(q,q);
  #endif
  c=pow(AgXToneMapping(max(c,0.)),vec3(1.36)); float y=dot(c,vec3(.2126,.7152,.0722)); c=clamp(mix(vec3(y),c,1.2),0.,1.);
  return c+(fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5)*(.0012+.012*sqrt(y))*.55; }`);
for (const [k, t] of [['lights_fragment_begin', 'uAir.w'], ['lights_fragment_begin', 'uBeamDir'], ['lights_fragment_begin', 'SUNLIT'], ['tonemapping_pars_fragment', '.06711056']]) if (!C[k].includes(t)) throw new Error('three.js changed: ' + k);
// all materials pass here: adds the air, then the material's own shader edits
export function lit(m, edit, key = '') { m.onBeforeCompile = s => { Object.assign(s.uniforms, AIR); edit?.(s); }; m.customProgramCacheKey = () => key + (edit || ''); return m; }

// ---------- the picture: HDR frame, contact shade in corners, glow, tone curve
class HalfAO extends GTAOPass { setSize(w, h) { super.setSize(w >> 1, h >> 1); } }
class HalfBloom extends UnrealBloomPass { setSize(w, h) { super.setSize(w >> 1, h >> 1); } }
let R, S, gtao, bloom, sun, hemi, pm, env, skyMat, skyMesh, envScene, clouds;
export function makeRenderer(canvas, context = canvas.getContext('webgl2', { antialias: Q.low && Q.smooth, alpha: false, powerPreference: 'high-performance' })) {
  if (!context) throw new Error('no WebGL2');
  R = new THREE.WebGLRenderer({ canvas, context, antialias: Q.smooth, alpha: false, outputBufferType: Q.low ? THREE.UnsignedByteType : THREE.HalfFloatType });
  R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFShadowMap; R.toneMapping = THREE.CustomToneMapping; return R;
}
// a light version draws what throws shade once and not twice: one picture of it instead of a near and a far one
function oneShadow(s) {
  const a = '#define SUN_LIGHT_CASCADES 2'; if (!C.shadowmap_pars_fragment.includes(a) || !s._cascadeData || !s._frameExtents) throw new Error('three.js changed: sun shadow');
  C.shadowmap_pars_fragment = C.shadowmap_pars_fragment.replace(a, a.replace('2', '1')); s._viewportCount = 1; s._frameExtents.set(1, 1); const make = s.updateMatrices;
  s.updateMatrices = function (light, view) { const far = this.camera.far, n = view.near; this.camera.far = (2 * Math.sqrt(far) - Math.sqrt(n)) ** 2; make.call(this, light, view); this.camera.far = far; };      // three.js ends the first of its two pictures there: solved so that it is at `far`
}
export function initLight(scene, camera) {
  S = scene; scene.fog = new THREE.FogExp2(0xffffff, 1); sun = new SunLight(0xffffff, 1); sun.castShadow = true; sun.shadow.mapSize.setScalar(Q.shadow); Object.assign(sun.shadow, { bias: -.00025, normalBias: .16, radius: 1.6 }); if (Q.low) { sun.shadow.bias = -.0001; oneShadow(sun.shadow); } scene.add(sun);
  if (Q.low) { hemi = new THREE.HemisphereLight(); scene.add(hemi); } else pm = new THREE.PMREMGenerator(R);
  // Desktop uses the eight skies drawn by tools/bake_start.cjs. The left half
  // holds the square root of cloud light, the right half the fraction of sky seen.
  if (!Q.prepared) clouds = new THREE.WebGLRenderTarget(Q.sky[0], Q.sky[1], { type: THREE.HalfFloatType, depthBuffer: false, wrapS: THREE.RepeatWrapping, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
  skyMat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { ...AIR, uSky: { value: Q.prepared?.sky || clouds.texture }, uBand: { value: 0 }, uEnv: { value: 0 }, uDown: v3(), uNight: AIR.uNight }, vertexShader: 'varying vec3 d; void main(){ d=position; vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.); gl_Position=vec4(p.xy,p.w*.999999,p.w); }',
    fragmentShader: `varying vec3 d; uniform sampler2D uSky; uniform float uEnv,uNight,uBand; uniform vec3 uDown; ${AIRGL}
      void main(){ vec3 v=normalize(d); vec3 c=skyLight(v); float e=asin(clamp(v.y,-1.,1.))/1.5707963;
        if(uNight>0.&&v.y>0.){ vec3 g=v*230., i=floor(g); float s=fract(sin(dot(i,vec3(12.9,78.2,37.7)))*43758.5); c+=uNight*smoothstep(.9965,1.,s)*smoothstep(.45,.0,length(fract(g)-.5))*smoothstep(.05,.3,v.y)*.8; }
        float m=dot(v,uSun); if(uEnv<.5) c+=uSunCol*mix(9.*smoothstep(.99995,.99997,m),1.6*smoothstep(.99990,.99993,m),uNight);
        if(v.y>0.){ vec2 uv=vec2(atan(v.x,-v.z)/6.2831853+.5,sqrt(e));
          ${Q.prepared ? `uv=clamp(uv,vec2(.5/1024.,.5/256.),vec2(1.-.5/1024.,1.-.5/256.));
          uv=vec2(uv.x*.5,(uv.y+uBand)/8.);
          vec3 light=texture2D(uSky,uv).rgb;
          c=c*texture2D(uSky,uv+vec2(.5,0.)).r+4.*light*light;`
          : 'vec4 k=texture2D(uSky,uv); c=c*k.a+k.rgb;'} } else if(uEnv>.5) c=mix(c,uDown,smoothstep(0.,-.12,v.y)); else c*=1.-.35*smoothstep(0.,-.7,v.y);
        gl_FragColor=vec4(min(c,vec3(60.)),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` });
  skyMesh = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), skyMat); skyMesh.frustumCulled = false; skyMesh.renderOrder = 50; scene.add(skyMesh);
  envScene = new THREE.Scene(); const e = new THREE.Mesh(skyMesh.geometry, skyMat); e.frustumCulled = false; envScene.add(e);
  if (!Q.low) {
    gtao = new HalfAO(scene, camera, 4, 4); gtao.needsDepthTexture = true; gtao.setDepthTexture = t => gtao.setGBuffer(t); gtao.blendIntensity = .85; gtao.enabled = Q.ao; gtao.updateGtaoMaterial({ radius: 1.1, thickness: 1.2, samples: 16, distanceExponent: 1.4 }); gtao.updatePdMaterial({ radius: 6, samples: 12 });
    const m = gtao.gtaoMaterial; m.fragmentShader = m.fragmentShader.replace('vec3 viewNormal =', 'if(viewPos.z<-600.) discard; vec3 viewNormal =').replace('ao = pow(ao, scale);', 'ao=mix(ao,1.,smoothstep(200.,600.,-viewPos.z));');   // far away the depth is too coarse for it
    if (!m.fragmentShader.includes('600.) discard')) throw new Error('three.js changed: GTAO');
    bloom = new HalfBloom(new THREE.Vector2(256, 256), .16, .55, 3.4); R.setEffects([gtao, bloom]);
  }
}

// ---------- clouds: marched once through a 3D cloud field into one picture of the upper sky, in strips so no frame stalls
const cam = new THREE.Camera(), box = new THREE.Scene(); let job = -1;
const cloudMat = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { ...AIR, uCover: { value: .5 }, uGloom: { value: 0 }, uSteps: { value: 56 } }, vertexShader: 'varying vec2 q; void main(){ q=uv; gl_Position=vec4(position.xy,0.,1.); }',
  fragmentShader: `precision highp float; varying vec2 q; uniform float uCover,uGloom,uSteps; ${AIRGL}
    float h3(vec3 p){ p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yxz+33.33); return fract((p.x+p.y)*p.z); }
    float n3(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*f*(f*(f*6.-15.)+10.); return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }
    float puff(vec3 p){ return 1.-abs(n3(p)*2.-1.); }
    const float B=.95, T=1.75;                                                                                         // cloud base and depth, km
    const mat3 M=mat3(0.,.8,.6,-.8,.36,-.48,-.6,-.48,.64);                                                            // turning each layer hides the noise grid
    float dens(vec3 p,bool fine){ float h=(p.y-B)/T; if(h<0.||h>1.) return 0.; vec2 w=mat2(.8,.6,-.6,.8)*p.xz; w+=.5*vec2(n3(vec3(w*1.1,21.)),n3(vec3(w*1.1,27.)));   // bent, or the outlines run along the noise grid
      float c=n3(vec3(w*.33,3.))*.55+n3(vec3(w*.83,8.))*.30+n3(vec3(w*2.1,1.))*.15; c=smoothstep(.70-uCover*.42,.98-uCover*.42,c);
      if(c<=0.) return 0.; float top=mix(.25,1.,c)*mix(1.,.5,uGloom), s=c*smoothstep(0.,.05,h)*(1.-smoothstep(top*.45,top,h)); if(s<=.02) return 0.;
      vec3 a=M*p; float e=n3(a*2.3)*.48+puff(M*a*4.9+3.)*.25; if(fine){ a=M*(M*a); e+=puff(a*10.7)*.13+puff(M*a*22.)*.085+puff(M*(M*a)*47.)*.055; } else e+=.135; return clamp((s*1.25-e*mix(.92,.7,h)+.10)*2.6,0.,1.); }
    float hg(float c,float g){ return .0795775*(1.-g*g)/pow(1.+g*g-2.*g*c,1.5); }
    void main(){ float az=(q.x-.5)*6.2831853, el=q.y*q.y*1.5707963; vec3 d=vec3(sin(az)*cos(el),sin(el),-cos(az)*cos(el)); float sy=max(d.y,.0025), RE=6371.;
      float b=RE*sy, t0=sqrt(b*b+2.*RE*B)-b, t1=sqrt(b*b+2.*RE*(B+T))-b; t1=min(t1,t0+14.); float n=clamp((t1-t0)/.045,uSteps,uSteps*4.), ds=(t1-t0)/n, t=t0+ds*h3(vec3(gl_FragCoord.xy,7.)); vec3 L=vec3(0.); float A=1., mu=dot(d,uSun), ph=min(mix(hg(mu,.72),hg(mu,-.18),.42)*3.2+.045,.85); float seen=0., sw=0.;
      vec3 sunL=uSunCol*mix(1.,.05,uGloom); vec3 up=mix(uZen,uHz,.45);
      if(t0<90.) for(float i=0.;i<n;i++,t+=ds){ vec3 p=vec3(d.x*t,d.y*t+t*t*(1.-d.y*d.y)/(2.*RE),d.z*t); float r=dens(p,true); if(r<=0.) continue;
        float l=0., s=.05; for(int j=0;j<6;j++){ l+=dens(p+uSun*s*1.4,j<2)*s; s*=1.75; } float h=(p.y-B)/T, od=l*15.; float beam=exp(-od)*.75+exp(-od*.22)*.25;
        vec3 c=sunL*ph*beam*(1.-.6*exp(-r*7.))*1.35+up*mix(.42,1.05,h)*mix(1.,.9,uGloom)+uHz*.10*(1.-h); float a=1.-exp(-r*ds*15.); L+=c*a*A; seen+=t*a*A; sw+=a*A; A*=1.-a; if(A<.012) break; }
      if(sw>0.){ float far=seen/sw, f=exp(-far*.034); L=L*f+skyLight(d)*(1.-f)*(1.-A); }
      float ci=0.; { vec2 u=d.xz/(sy+.05)*.9; float w=n3(vec3(u*vec2(1.1,3.2)+n3(vec3(u*2.,1.))*1.4,5.))*.6+n3(vec3(u*vec2(3.,9.),9.))*.28+n3(vec3(u*vec2(8.,20.),2.))*.12; ci=smoothstep(.48,.86,w)*.34*smoothstep(.06,.4,sy)*(1.-uGloom); }
      L+=A*ci*(uSunCol*.055+uHz*.55); A*=1.-ci; float edge=smoothstep(.004,.05,d.y); gl_FragColor=vec4(L*edge,mix(1.,A,edge)); }` });
box.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), cloudMat)); box.children[0].frustumCulled = false;
const STRIPS = 32;
function strip(i) { const w = Q.sky[0] / STRIPS, old = R.getRenderTarget(); clouds.scissorTest = true; clouds.scissor.set(i * w, 0, w, Q.sky[1]); R.setRenderTarget(clouds); R.render(box, cam); R.setRenderTarget(old); }
function bakeEnv() {
  if (!pm) return; skyMat.uniforms.uEnv.value = 1; const t = pm.fromScene(envScene, 0, .1, 10, { size: 128 }); skyMat.uniforms.uEnv.value = 0; env?.dispose(); env = t; S.environment = t.texture;
}
export const SKY_HOURS = ['dawn', 'morning', 'noon', 'afternoon', 'golden', 'night', 'overcast', 'rain'];
// set the hour and the weather: a name from DAYS, or any of its values
export function day(p) {
  Object.assign(NOW, typeof p === 'string' ? { falling: 0, gain: 1, fill: 1, ...DAYS[p] } : p); const g = NOW.gloom, [, col, power, zen, hz, hzs, ex] = hour(NOW.el), night = Math.min(1, Math.max(0, -NOW.el / 8)), el = Math.max(NOW.el < -4 ? 42 : NOW.el, 2.5) * deg, az = (NOW.el < -4 ? NOW.az - 150 : NOW.az) * deg;   // after dusk the moon takes over
  AIR.uSun.value.set(Math.cos(el) * Math.sin(az), Math.sin(el), -Math.cos(el) * Math.cos(az)); const lum = power * (1 - .9 * g), grey = a => { const y = (a[0] * .2 + a[1] * .7 + a[2] * .1) * (1 - .12 * g); return mix(a, [y * .95, y, y * 1.05], g); };
  AIR.uSunCol.value.set(...col).multiplyScalar(power); AIR.uZen.value.set(...mix(grey(zen), grey(hz).map(v => v * .72), g)); { const low = grey(hz).map(v => v * (1 - .42 * g)); AIR.uHz.value.set(...low); AIR.uHzSun.value.set(...mix(hzs, low, g)); }       // under a closed cover the air far away is as grey as the cloud behind it
  AIR.uNight.value = night; AIR.uWet.value = NOW.wet;
  sun.color.setRGB(...mix(col, [.92, .96, 1], g)); sun.intensity = lum; sun.position.copy(AIR.uSun.value); R.toneMappingExposure = ex * (1 + .15 * g) * (NOW.gain || 1);
  const bounce = [.145, .132, .085], sky = AIR.uHz.value, down = bounce.map((b, i) => b * (sun.color.toArray()[i] * lum * Math.sin(el) / Math.PI + sky.getComponent(i) * .8)); skyMat.uniforms.uDown.value.set(...down);
  if (hemi) { const s = AIR.uZen.value.clone().lerp(sky, .4).multiplyScalar(Math.PI); hemi.color.setRGB(s.x, s.y, s.z); hemi.groundColor.setRGB(...down.map(v => v * Math.PI)); hemi.intensity = .9 * (NOW.fill || 1); } S.environmentIntensity = 1 + ((NOW.fill || 1) - 1) * .3;
  if (Q.prepared) {
    const band = SKY_HOURS.indexOf(p);
    if (band >= 0) skyMat.uniforms.uBand.value = band;
    bakeEnv();
    return;
  }
  const u = cloudMat.uniforms; u.uCover.value = NOW.cover; u.uGloom.value = g; u.uSteps.value = Q.low ? 30 : 60; job = 0;
}
export const bakeSky = () => { while (job >= 0) skyStep(4); return clouds; }, skyBusy = () => job >= 0 ? 1 : 0;
function skyStep(n) { for (let i = 0; i < n && job >= 0; i++) { strip(job); if (++job === STRIPS) { job = -1; bakeEnv(); } } }
// once per frame, before drawing: d = how far the map camera is, low = metres above the ground
export function updateLight(driving, d, low, time) {
  if (job >= 0) skyStep(Q.low || driving ? 1 : 3); const a = AIR.uAir.value, up = Math.min(1, Math.max(0, (low - 15) / 110)), k = up * up * (3 - 2 * up); a.x = NOW.haze * (1 - k * (.9 - .15 * Math.min(1, d / 25000))); AIR.uClear.value = driving ? 0 : k * .22; AIR.uRich.value = AIR.uClear.value * Math.min(1, Math.max(0, NOW.el / 20)); a.y = NOW.hazeH * (1 + k * .6); a.w = (1 - NOW.gloom) * (.62 - .34 * k); AIR.uTime.value = time; if (!driving) AIR.uBeam.value.w = 0;
  const far = driving ? Q.reach : Math.min(4200, Math.max(Q.reach, d * 2.1)), show = driving || d < 3600; sun.shadow.camera.far = far; sun.shadow.intensity = show ? 1 : 0; sun.shadow.autoUpdate = show && (driving || !!(turn ^= 1));      // on the map every other frame: from the air nobody sees a shadow one frame late
}
let turn = 0;
// lamps: heads as [x, y, z]; the nearest ones light the street, and the farthest of those fade so none pops on
export function lampLight(list, x, z) {
  const on = AIR.uNight.value, L = AIR.uLamp.value;
  if (!on) { L[0].w = 0; return; } const near = list.map(p => [(p[0] - x) ** 2 + (p[2] - z) ** 2, p]).sort((a, b) => a[0] - b[0]), end = near.length > LAMPS ? Math.sqrt(near[LAMPS][0]) : 1e4;
  L.forEach((v, i) => { const n = near[i]; if (n) v.set(...n[1], 62 * on * Math.min(1, Math.max(0, (end - Math.sqrt(n[0])) / 14))); else v.w = 0; });
}
export function lostContext() {
  env = null;
  if (Q.prepared) bakeEnv();
  else { clouds.dispose(); job = 0; }
}                                                 // redraw what only lived on the graphics card
export const parts = () => ({ gtao, bloom, sun });
export const setAO = on => { if (gtao) gtao.enabled = on; };
