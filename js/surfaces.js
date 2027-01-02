// Ground surfaces, drawn on the graphics card at load: ten tiling pictures of colour + height and of slope.
// Each one is built from the things it is made of (stones, blades, leaves), so it holds up at arm's length.
import * as THREE from 'three';
import { Q } from './light.js';
import { makeStack, preparedGround, initPhotos, clearPhotos, loadPhotos, photos } from './photos.js';

export const LAYERS = ['asphalt', 'concrete', 'gravel', 'dry', 'lush', 'soil', 'paddy', 'forest', 'river', 'stone', 'marks', 'damage'];    // damage: broken asphalt, empty until its photo comes
export const TILE = [2, 2.4, 2, 1.8, 2, 2.4, 2, 2, 4, 2, 16, 2.4];                                       // metres one picture covers
const DEEP = [.010, .006, .030, .035, .060, .035, .045, .040, .160, .030, 0, 0];                          // metres from the lowest point to the highest
export const SURF = { uCol: { value: null }, uSlope: { value: null } };

const HEAD = `precision highp float; precision highp int; varying vec2 vUv; uniform int uL; uniform float T,px;
  uvec4 pcg(uvec4 v){ v=v*1664525u+1013904223u; v.x+=v.y*v.w; v.y+=v.z*v.x; v.z+=v.x*v.y; v.w+=v.y*v.z; v^=v>>16u; v.x+=v.y*v.w; v.y+=v.z*v.x; v.z+=v.x*v.y; v.w+=v.y*v.z; return v; }
  vec4 rnd(ivec2 c,int n,int k){ c=((c%n)+n)%n; return vec4(pcg(uvec4(c.x,c.y,k,uL*131+n)))*2.3283064e-10; }
  float no(vec2 u,int n,int k){ vec2 g=u*float(n),f=fract(g); ivec2 c=ivec2(floor(g)); f=f*f*f*(f*(f*6.-15.)+10.); return mix(mix(rnd(c,n,k).x,rnd(c+ivec2(1,0),n,k).x,f.x),mix(rnd(c+ivec2(0,1),n,k).x,rnd(c+ivec2(1,1),n,k).x,f.x),f.y); }
  float fb(vec2 u,int n,int k){ float s=0.,a=.5; for(int i=0;i<5;i++){ s+=a*no(u,n,k+i); n*=2; a*=.5; } return s/.96875; }
  vec4 vo(vec2 u,int n,int k,float jit,out vec2 near){                                                     // cells: distance to the middle, to the border, two random numbers
    vec2 g=u*float(n),f=fract(g); ivec2 c=ivec2(floor(g)),m=ivec2(0); float b=9.,e=9.; vec2 r=vec2(0.); vec4 h=vec4(0.);
    for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec4 q=rnd(c+ivec2(x,y),n,k); vec2 d=vec2(x,y)+.5+(q.xy-.5)*jit-f; float l=dot(d,d); if(l<b){ b=l; r=d; m=ivec2(x,y); h=q; } }
    for(int y=-2;y<=2;y++)for(int x=-2;x<=2;x++){ if(x==0&&y==0) continue; ivec2 a=m+ivec2(x,y); vec2 d=vec2(a)+.5+(rnd(c+a,n,k).xy-.5)*jit-f; e=min(e,dot(.5*(r+d),normalize(d-r))); }
    near=r; return vec4(sqrt(b),e,h.zw); }
  vec3 C(float r,float g,float b){ return pow(vec3(r,g,b)/255.,vec3(2.2)); }
  vec3 col; float h;
  void put(vec3 c,float z,float a){ if(z>h-.004){ col=mix(col,c,a); h=mix(h,max(z,h),a); } }              // higher things cover lower ones, whatever order they come in
  vec2 turn(vec2 q,float a){ float c=cos(a),s=sin(a); return vec2(c*q.x+s*q.y,c*q.y-s*q.x); }
  // a blade from its root: cover, how far along it, place across it
  vec3 blade(vec2 q,float a,float L,float w,float bend){ q=turn(q,a); float t=clamp(q.y/L,0.,1.),x=q.x-bend*t*t*L,W=w*(1.-t*t*t)*(.6+.4*smoothstep(0.,.2,t)); return vec3(smoothstep(px*.8,-px*.5,abs(x)-W)*step(0.,q.y)*step(q.y,L),t,x/max(W,px)); }
  vec3 leaf(vec2 q,float a,float L,float w,float bend){ q=turn(q,a); float t=clamp(q.y/L,0.,1.),x=q.x-bend*t*t*L,W=w*pow(max(sin(3.1416*pow(t,.75)),0.),.8); return vec3(smoothstep(px*.8,-px*.5,abs(x)-W)*step(0.,q.y)*step(q.y,L),t,x/max(W,px)); }
  // a stone: cover and how high its back is there
  vec2 stone(vec2 q,float r,vec4 s){ float a=atan(q.y,q.x),k=r*(.80+.12*sin(a*2.+s.x*6.3)+.08*sin(a*3.+s.y*6.3)+.05*sin(a*5.+s.z*6.3)),l=length(q*vec2(1.,.8+.45*s.w)); return vec2(smoothstep(px*.7,-px*.7,l-k),sqrt(max(1.-l*l/(k*k),0.))); }
  #define EACH(K,N,S) for(int k=0;k<K;k++){ vec2 g=vUv*float(N); ivec2 c=ivec2(floor(g)); float cell=T/float(N); for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ ivec2 b=c+ivec2(x,y); vec4 r=rnd(b,N,k+S),s=rnd(b,N,k+S+500); vec2 q=(g-vec2(b)-r.xy)*cell; float a=r.z*6.2832;
  #define DONE }}
  void grass(int K,int N,int S,float len,float w,vec3 lo,vec3 hi,vec3 dead,float die,float lift,float patchy){
    float m=smoothstep(patchy-.12,patchy+.12,fb(vUv,5,S+60)); EACH(24,N,S) if(k>=K) break; float L=min(len*(.55+.6*s.x),cell*.98); vec3 e=blade(q,a,L,w*(.6+.7*s.y),(s.z-.5)*.9); if(e.x>.01&&r.w<m+.12){ vec3 c=mix(lo,hi,clamp(e.y*.75+(s.w-.5)*.6+.15,0.,1.)); if(fract(s.w*7.3)<die) c=dead*(.7+.6*s.x); else c=mix(c,dead,.55*smoothstep(.7,1.,e.y)*step(.5,fract(s.x*9.))); c*=1.-.22*smoothstep(.35,0.,abs(e.z))+.10*e.z; put(c,.12+lift*(r.w*.45+.55*e.y*(1.35-e.y)),e.x); } DONE }
  void litter(int K,int N,int S,float len,vec3 A,vec3 B,float share,float z0){
    EACH(8,N,S) if(k>=K) break; if(r.w>share) continue; float L=min(len*(.5+.7*s.x),cell*.98); vec3 e=leaf(q,a,L,L*(.16+.16*s.y),(s.z-.5)*.7); if(e.x>.01){ vec3 c=mix(A,B,s.w)*(.75+.5*fract(s.z*5.)); float vein=smoothstep(.14,.0,abs(e.z))+.35*smoothstep(.75,1.,sin((e.y*L*260.+abs(e.z)*3.)*1.)); c*=1.-.25*vein*sign(s.y-.4); c*=.85+.3*fract(s.y*13.+floor(e.y*5.)*.31); put(c,z0+.22*r.w+.12*abs(e.z)*s.x+.10*e.y*s.z,e.x); } DONE }
  void stones(int K,int N,int S,float R,vec3 A,vec3 B,float share,float up){
    EACH(8,N,S) if(k>=K) break; if(r.w>share) continue; float R1=min(R*(.45+.75*s.w*s.w),cell*.45); vec2 e=stone(turn(q,a),R1,s); if(e.x>.01){ float n=no(vUv,512,9); vec3 c=mix(A,B,fract(s.x*7.7))*(.78+.30*e.y)*(.82+.36*n); put(c,h*.35+up*(R1/R)*(.25+.75*e.y)+.008*n,e.x); } DONE }`;

const MAKE = HEAD + `
  void main(){ vec2 n1,n2; float g=no(vUv,512,1),f=fb(vUv,4,20); col=vec3(0.); h=0.;
    if(uL==0){                                                                                             // asphalt: polished chips in dark binder, some torn out
      vec4 a=vo(vUv,190,1,.85,n1),b=vo(vUv,360,2,.9,n2); float wear=smoothstep(.30,.72,fb(vUv,6,31)*.75+no(vUv,40,4)*.25);
      col=mix(C(71.,68.,63.),C(89.,85.,78.),f); h=.42+.10*(g-.5); vec3 fine=mix(C(77.,75.,72.),C(116.,112.,106.),b.z*b.z); col=mix(col,fine,smoothstep(.05,.16,b.y)*.7); h+=.10*smoothstep(.02,.2,b.y);
      float chip=smoothstep(.05,.16,a.y)*smoothstep(.62,.42,a.x)*step(a.w,.30+.45*wear); vec3 st=mix(C(90.,88.,84.),C(140.,135.,127.),a.z*a.z)*(.9+.2*no(vUv,700,7)); st=mix(st,C(128.,108.,92.),step(.94,a.z)*.6); col=mix(col,st,chip*(.38+.45*wear)); h=mix(h,.58+.18*a.z+.06*wear,chip);
      float pit=step(.975,a.w)*smoothstep(.0,.2,a.y); col*=1.-.30*pit; h-=.28*pit; col*=.88+.24*fb(vUv,3,40); }
    else if(uL==1){                                                                                        // concrete: cement skin, worn through to the stones in places
      float w=smoothstep(.44,.74,fb(vUv,5,30)*.7+no(vUv,60,3)*.3),br=no(vec2(vUv.x*.12,vUv.y),420,8); col=mix(C(146.,140.,125.),C(163.,156.,139.),f)*(.90+.20*g)*(.95+.10*br); h=.62+.10*(g-.5)+.05*br+.08*f;
      vec4 a=vo(vUv,170,1,.95,n1),b=vo(vUv,420,2,.95,n2); float e=smoothstep(.06,.15,a.y)*step(a.w,.78); vec3 st=mix(C(120.,115.,107.),C(166.,158.,145.),a.z); st=mix(st,C(140.,120.,102.),step(.88,a.z)*.6); vec3 mort=C(130.,124.,113.)*(.85+.3*b.z);
      col=mix(col,mix(mort,st,e),w*.62); h=mix(h,mix(.34,.52+.16*a.z,e),w); float hole=step(.86,b.w)*smoothstep(.36,.2,b.x)*(1.-w); col*=1.-.55*hole; h-=.35*hole;
      vec4 k=vo(vUv+.012*(vec2(no(vUv,24,50),no(vUv,24,51))-.5),4,60,.9,n2); float cr=smoothstep(.0045,.0012,k.y)*smoothstep(.45,.6,no(vUv,6,61)); col*=1.-.5*cr; h-=.3*cr; col*=mix(vec3(1.),vec3(.80,.78,.72),smoothstep(.5,.75,fb(vUv,3,70))); }
    else if(uL==2){                                                                                        // gravel shoulder: dust, stones of three sizes
      col=mix(C(112.,98.,80.),C(140.,125.,103.),f)*(.82+.36*g); h=.18+.14*f+.05*g; stones(5,56,100,.011,C(104.,99.,92.),C(158.,150.,137.),.85,.18); stones(3,26,140,.024,C(98.,95.,90.),C(150.,142.,128.),.6,.36); stones(2,12,170,.046,C(92.,89.,84.),C(140.,133.,121.),.35,.70); litter(1,11,190,.09,C(112.,84.,54.),C(150.,122.,82.),.3,.3); }
    else if(uL==3){                                                                                        // dry trodden grass
      col=mix(C(98.,82.,60.),C(128.,110.,82.),f)*(.8+.4*g); h=.10+.12*f; stones(2,60,100,.007,C(110.,104.,94.),C(150.,142.,128.),.35,.12);
      grass(16,26,200,.075,.0016,C(112.,102.,62.),C(176.,162.,112.),C(160.,142.,102.),.35,.55,.30); grass(9,20,300,.095,.0019,C(72.,82.,38.),C(128.,134.,70.),C(168.,150.,104.),.25,.80,.52); litter(1,12,400,.075,C(118.,88.,56.),C(158.,128.,84.),.28,.45); }
    else if(uL==4){                                                                                        // verge: thick grass, broad weeds, fallen leaves
      col=mix(C(44.,38.,24.),C(62.,54.,34.),f)*(.8+.4*g); h=.03+.06*f; litter(3,10,120,.13,C(98.,72.,44.),C(142.,112.,70.),.55,.03);
      grass(18,20,200,.10,.0022,C(40.,50.,20.),C(86.,102.,44.),C(132.,116.,72.),.12,.55,.22); grass(12,14,300,.15,.0030,C(50.,64.,24.),C(108.,124.,58.),C(148.,132.,84.),.10,.78,.40);
      { float m=smoothstep(.50,.62,fb(vUv,4,400)); EACH(5,13,420) if(r.w>m*.8) continue; int kn=3+int(s.w*4.); for(int i=0;i<kn;i++){ vec4 o=rnd(b,13,k*8+i+900); float L=min(.060*(.45+.55*s.x)*(.55+.6*o.x),cell*.95); vec3 e=leaf(q,a+(float(i)+.7*o.y)*6.2832/float(kn),L,L*(.24+.16*s.y),(o.z-.5)*.6); if(e.x>.01){ vec3 v=mix(C(46.,64.,26.),C(100.,120.,56.),s.z*.6+.25*e.y+.2*o.w)*(1.-.24*smoothstep(.16,.0,abs(e.z)))*(.9+.2*e.z); put(v,.62+.30*r.w+.08*e.y-.05*abs(e.z),e.x); } } DONE } litter(1,9,460,.12,C(120.,88.,50.),C(172.,140.,84.),.16,.72); }
    else if(uL==5){                                                                                        // bare soil: clods, dried cracks, straw
      vec2 w=vUv+.05*(vec2(fb(vUv,9,50),fb(vUv,9,56))-.5); vec4 a=vo(w,22,60,1.,n2),b=vo(w,46,61,1.,n1),b2=vo(w,120,63,1.,n1); float dry=smoothstep(.56,.76,fb(vUv,4,62)); col=mix(C(82.,64.,46.),C(116.,96.,72.),f*.6+.4*dry)*(.78+.44*g); h=.45+.20*f+.05*g; float cl=max((1.-smoothstep(.1,.55,b.x))*step(.55,b.z)*b.z,(1.-smoothstep(.1,.55,b2.x))*step(.6,b2.z)*.55)*(1.-.8*dry); h+=.30*cl; col*=1.+.16*cl;
      float cr=smoothstep(.030,.008,a.y)*dry*smoothstep(.3,.6,no(vUv,14,64)); h-=.22*cr; col*=1.-.22*cr; h+=.05*smoothstep(.0,.3,a.y)*dry; stones(2,40,100,.010,C(96.,86.,74.),C(140.,128.,112.),.25,.2); grass(5,16,200,.10,.0018,C(136.,118.,80.),C(178.,160.,114.),C(150.,130.,92.),.3,.35,.55); }
    else if(uL==6){                                                                                        // flooded paddy: smooth mud, seedlings in rows
      col=mix(C(74.,57.,40.),C(98.,78.,56.),f)*(.92+.16*no(vUv,64,2)); h=.16+.10*fb(vUv,6,5);
      vec2 q0=vUv*vec2(9.,11.); for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ ivec2 b=ivec2(floor(q0))+ivec2(x,y); ivec2 w=ivec2((b.x+9)%9,(b.y+11)%11); vec4 r=rnd(w,64,7); if(r.w<.10) continue; vec2 q=(q0-vec2(b)-.5-(r.xy-.5)*.35)*T/vec2(9.,11.); for(int i=0;i<9;i++){ vec4 s=rnd(w,64,20+i); vec3 e=blade(q-.012*(s.xy-.5),s.z*6.2832,.055+.075*s.w,.0024,(s.x-.5)*.8); if(e.x>.01) put(mix(C(66.,92.,28.),C(140.,166.,70.),e.y*.8+.2*s.y)*(1.-.2*smoothstep(.4,0.,abs(e.z))),.45+.5*e.y*(1.3-e.y)+.05*s.y,e.x); } } }
    else if(uL==7){                                                                                        // under the trees: layers of dead leaves, twigs, seedlings
      col=mix(C(52.,40.,27.),C(74.,58.,40.),f)*(.75+.5*g); h=.05+.10*f; litter(8,13,100,.12,C(57.,48.,36.),C(102.,86.,63.),.85,.06); litter(6,10,140,.15,C(66.,55.,40.),C(126.,106.,76.),.60,.30); litter(2,18,160,.07,C(96.,80.,44.),C(134.,116.,72.),.4,.42);
      { EACH(3,7,200) if(r.w>.55) continue; vec3 e=blade(q,a,cell*.95*(.5+.5*s.x),.0035+.003*s.y,(s.z-.5)*.25); if(e.x>.01) put(C(88.,72.,54.)*(.7+.5*s.w)*(1.-.35*e.z*e.z),.55+.3*r.w+.10*(1.-e.z*e.z),e.x); DONE } grass(6,13,300,.13,.0028,C(40.,58.,20.),C(96.,122.,48.),C(130.,110.,66.),.15,.85,.60); }
    else if(uL==8){                                                                                        // river stones: big rounded ones, small ones and grit between
      col=mix(C(80.,70.,54.),C(102.,90.,70.),f)*(.8+.4*g); h=.05+.05*f; stones(6,60,100,.030,C(88.,81.,69.),C(136.,127.,110.),.9,.10); stones(5,22,140,.085,C(74.,69.,60.),C(126.,117.,101.),.75,.26); stones(4,10,170,.19,C(60.,57.,50.),C(112.,104.,90.),.62,.56); stones(2,5,190,.40,C(54.,51.,45.),C(94.,88.,76.),.50,.95); }
    else if(uL==9){                                                                                        // old volcanic stone: pitted, stained, with moss in the hollows
      float big=fb(vUv,7,8); col=mix(C(90.,87.,77.),C(134.,127.,111.),f*.5+.5*big)*(.72+.56*g); h=.62+.30*(big-.5)+.10*g; float p=smoothstep(.60,.74,no(vUv+.004*vec2(g,f),150,60)*.6+no(vUv,310,61)*.4),q=smoothstep(.60,.78,fb(vUv,26,62)); h-=.12*p+.22*q; col*=1.-.16*p-.24*q; col=mix(col,C(52.,51.,46.),.70*smoothstep(.50,.70,fb(vUv,5,30))); float mo=smoothstep(.54,.66,fb(vUv,6,40)*.8+no(vUv,90,6)*.2); col=mix(col,mix(C(56.,63.,34.),C(92.,99.,56.),no(vUv,200,3)),mo*.6); h+=.10*mo; }
    gl_FragColor=vec4(col,h); }`;
// cracks, patches and soft noise, 16 m wide: read by the road and ground shader at several sizes
const MARKS = HEAD + `
  void main(){ vec2 n; vec2 w=vUv+.018*(vec2(fb(vUv,9,1),fb(vUv,9,9))-.5)+.004*(vec2(no(vUv,90,3),no(vUv,90,4))-.5); vec4 a=vo(w,6,20,1.,n),b=vo(w,64,30,.9,n);
    gl_FragColor=vec4(clamp(a.y*16./6.*4.,0.,1.),clamp(b.y*16./64.*16.,0.,1.),fb(vUv,6,40),fb(vUv,24,50)*1.7-.35); }`;
// second pass: shade the hollows and turn height into slope
const BAKE = `layout(location=0) out vec4 oC; layout(location=1) out vec4 oN; in vec2 vUv; uniform sampler2D uT; uniform float uDeep,T,uRaw,px;
  void main(){ vec4 c=texture(uT,vUv); vec2 e=vec2(1.)/vec2(textureSize(uT,0)); if(uRaw>.5){ vec2 s=vec2(0.); float bend=(c.b-.5)*5.; for(int i=0;i<44;i++){ float f=float(i), a=(fract(f*.7548)-.5)*3.6, m=4.+44.*pow(fract(f*.6180),1.6); vec2 k=floor(m*vec2(cos(a),sin(a))+.5); float p=6.28318*(dot(k,vUv)+f*.569)+bend; s+=normalize(k+1e-4)*(cos(p)+.35*cos(2.*p+1.)); } oC=c; oN=vec4(clamp(s*.042+.5,0.,1.),0.,1.); return; }   // slope of the ripples on water
    float ao=0.; for(float i=2.;i<6.5;i+=1.) ao+=clamp((textureLod(uT,vUv,i).a-c.a)*(1.4-.12*i),0.,.35); c.rgb*=mix(1.,.28,clamp(ao*1.5,0.,1.))*(1.+.18*clamp(c.a-textureLod(uT,vUv,5.).a,0.,.5));
    float x=texture(uT,vUv+vec2(e.x,0.)).a-texture(uT,vUv-vec2(e.x,0.)).a, y=texture(uT,vUv+vec2(0.,e.y)).a-texture(uT,vUv-vec2(0.,e.y)).a; vec2 g=-vec2(x,y)*uDeep/(2.*px); g/=1.+.35*length(g);
    oC=vec4(sqrt(clamp(c.rgb,0.,1.)),clamp(c.a,0.,1.)); oN=vec4(g*.25+.5,0.,1.); }`;

let arr, R;
export function makeSurfaces(renderer) {
  R = renderer; if (Q.low) LAYERS.pop(); arr = makeStack(Q.low ? 512 : 768, LAYERS.length, { anisotropy: Q.low ? 2 : 8 }); SURF.uCol.value = arr.textures[0]; SURF.uSlope.value = arr.textures[1];
  initPhotos(renderer, arr, LAYERS); redrawSurfaces(); return arr;
}
export function redrawSurfaces() {
  if (Q.prepared) {
    preparedGround(R, arr, Q.prepared.ground, LAYERS.indexOf('marks') + 1);
    clearPhotos();
    if (photos.begun) loadPhotos();
    return;
  }
  const n = arr.width, u = { uL: { value: 0 }, T: { value: 1 }, px: { value: 1 }, uT: { value: null }, uDeep: { value: 0 }, uRaw: { value: 0 } }, old = R.getRenderTarget();
  const tmp = new THREE.WebGLRenderTarget(n, n, { type: THREE.HalfFloatType, depthBuffer: false, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: true }); u.uT.value = tmp.texture;
  const mat = (vs, fs, v) => new THREE.ShaderMaterial({ uniforms: u, depthTest: false, depthWrite: false, ...v, vertexShader: vs, fragmentShader: fs }), VS = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }';
  const make = mat(VS, MAKE), marks = mat(VS, MARKS), bake = mat(VS.replace('varying', 'out'), 'precision highp float;' + BAKE, { glslVersion: THREE.GLSL3 }), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), make), scene = new THREE.Scene(), cam = new THREE.Camera(); quad.frustumCulled = false; scene.add(quad);
  LAYERS.forEach((_, i) => {
    u.uL.value = i; u.T.value = TILE[i]; u.px.value = TILE[i] / n; u.uDeep.value = DEEP[i]; const raw = LAYERS[i] === 'marks'; u.uRaw.value = raw ? 1 : 0;
    quad.material = raw ? marks : make; R.setRenderTarget(tmp); R.render(scene, cam); quad.material = bake; for (const t of arr.textures) t.mipmapsAutoUpdate = i === LAYERS.length - 1; R.setRenderTarget(arr, i); R.render(scene, cam);
  });
  R.setRenderTarget(old); tmp.dispose(); make.dispose(); marks.dispose(); bake.dispose(); quad.geometry.dispose(); clearPhotos(); if (photos.begun) loadPhotos();
}
