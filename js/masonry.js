// Old stone, lime, wood and sheet iron for every heritage landmark: one material, and a builder that shapes it.
//   const m = new Mason(); m.at(x, y, z, yaw); m.ground = 202; m.age = .5; m.wall(...); scene.add(m.mesh());
// Local axes after at(): X = the viewer's right when facing the front, Y = up, Z = out of the wall towards the viewer.
// yaw is the direction of Z on the map: Z points to (cos yaw, sin yaw) in world x,z. Sizes are metres, colours are sRGB [r,g,b] (hex()).
// new Mason(true) builds the far version from the same calls: columns become posts, openings become dark shapes, small things vanish.
// Set before drawing: m.age 0..1, m.ground = height of the soil and m.damp = metres of moss above it, m.flood = floodlights that wash the walls at night.
import * as THREE from 'three';
import { Q, lit, shed } from './light.js';

// Surfaces, the `type` of every shape. LIME flakes to stone and BLOCK gets darker joints as m.age goes 0 to 1; GLOW and CAPIZ shine at night when age > 0.
export const LIME = 0, BLOCK = 1, TRIM = 2, WOOD = 3, SHEET = 4, CAPIZ = 5, DARK = 6, PAVE = 7, PAINT = 8, GLOW = 9, BOND = 10, LAWN = 11, GLASS = 12, RUBBLE = 13, COAT = 14, ADOBE = 15, STONES = 16, PLASTER = 17;   // BOND: interlocking pavers in herringbone; LAWN: short dry grass; RUBBLE: rounded river stones, wear 0 to 1 = 14 to 44 cm, age = darker joints; COAT: chalky paint on concrete, algae from m.ground up over m.damp and where wear says; GLASS: a dark pane that mirrors the sky, lit from inside at night when age > 0; ADOBE: the squared blocks of the old bridges, colour = bare stone, wear = how much black growth covers it; STONES: river stones in mortar; PLASTER: ADOBE under an old coat of lime plaster, blocks show where it fell

const MAP = { uBlk: { value: null }, uGrn: { value: null }, uCob: { value: null } };
const MAPGL = `varying vec2 v; uniform float uWhat;
  float h2(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
  float vn(vec2 p,vec2 w){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(mod(i,w)),h2(mod(i+vec2(1,0),w)),f.x),mix(h2(mod(i+vec2(0,1),w)),h2(mod(i+vec2(1,1),w)),f.x),f.y); }
  float fb(vec2 u,vec2 w){ float s=0.,a=.5; for(int i=0;i<5;i++){ s+=a*vn(u*w,w); w*=2.; a*=.5; } return s/.97; }
  float edge(float i,float n,float k){ return i+.42*(h2(vec2(mod(i,n),k))-.5); }
  // courses of squared blocks, none the same size: x = height, y = tone of the block
  vec2 blk(vec2 u){ const float R=14.; u+=(vec2(vn(u*40.,vec2(40.)),vn(u*40.+7.,vec2(40.)))-.5)*.004; float y=u.y*R,i=floor(y); if(y<edge(i,R,1.)) i-=1.; else if(y>edge(i+1.,R,1.)) i+=1.; float b=edge(i,R,1.),t=edge(i+1.,R,1.),r=mod(i,R);
    float n=8.+floor(4.*h2(vec2(r,5.))),x=fract(u.x+h2(vec2(r,9.)))*n,j=floor(x); if(x<edge(j,n,r+20.)) j-=1.; else if(x>edge(j+1.,n,r+20.)) j+=1.; float l=edge(j,n,r+20.),g=edge(j+1.,n,r+20.); j=mod(j,n);
    vec2 d=vec2(min(x-l,g-x)/n,min(y-b,t-y)/R)*5.2, c=max(.07-d,0.); float e=.07-length(c), id=h2(vec2(r*3.+1.,j)); e+=(vn(u*90.,vec2(90.))-.5)*.035; return vec2(smoothstep(.005,.05,e)*(.72+.28*id)+.22*vn(u*70.,vec2(70.))+.1*vn(u*200.,vec2(200.)),id); }
  float run(vec2 u,vec2 w){ float s=0.,a=.5; for(int i=0;i<4;i++){ s+=a*vn(u*w,w); w=vec2(w.x*2.,w.y+1.); a*=.5; } return s/.94; }                          // drips: fine across, long downwards
  float grain(vec2 u){ float a=fb(u,vec2(20.)),p=vn(u*46.+1.8*vec2(vn(u*31.,vec2(31.)),vn(u*31.+.27,vec2(31.))),vec2(46.)); return a-.2*smoothstep(.8,.97,p); }
  // river stones laid by hand in loose rows: x = height, y = tone of the stone, z = where stone and not mortar
  vec3 cob(vec2 u){ const vec2 N=vec2(14.,20.); vec2 p=u*N+(vec2(vn(u*31.,vec2(31.)),vn(u*31.+9.,vec2(31.)))-.5)*.42, i=floor(p); float h=0.,id=0.; for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 c=i+vec2(x,y), w=mod(c,N); vec2 o=c+vec2(.5*mod(w.y,2.),0.)+.5+.38*(vec2(h2(w+3.),h2(w+17.))-.5)-p, r=vec2(.44,.42)+vec2(.24,.20)*vec2(h2(w+31.),h2(w+5.)); o=abs(o/r); float d=1.-pow(pow(o.x,2.5)+pow(o.y,2.5),.8); if(d>h){ h=d; id=h2(w+47.); } }
    h=sqrt(h); return vec3(h*(.7+.3*id)+.07*vn(u*90.,vec2(90.))+.04*vn(u*210.,vec2(210.)),id,smoothstep(.10,.48,h)); }
  void main(){ const float e=1./1024.; if(uWhat>1.5){ vec3 c=cob(v); gl_FragColor=vec4(.5+vec2(cob(v+vec2(e,0.)).x-c.x,cob(v+vec2(0.,e)).x-c.x)*5.,c.z*(.35+.65*c.x),c.y); } else if(uWhat<.5){ vec2 c=blk(v); float x=blk(v+vec2(e,0.)).x-c.x,y=blk(v+vec2(0.,e)).x-c.x; gl_FragColor=vec4(.5+vec2(x,y)*1.6,smoothstep(.3,.75,c.x),c.y); }
    else { float c=grain(v); gl_FragColor=vec4(.5+vec2(grain(v+vec2(e,0.))-c,grain(v+vec2(0.,e))-c)*5.,smoothstep(.22,.78,fb(v,vec2(5.))),smoothstep(.24,.76,.5*run(v,vec2(38.,2.))+.5*run(v+.31,vec2(11.,2.)))); } }`;
// The desktop atlas has one row per material, with its four channels side by side.
const unpackStone = `varying vec2 v; uniform sampler2D uStone; uniform float uWhat;
  void main(){
    vec2 p=vec2(v.x*.25,(v.y+uWhat)/3.);
    gl_FragColor=vec4(texture2D(uStone,p).r,texture2D(uStone,p+vec2(.25,0.)).r,
      texture2D(uStone,p+vec2(.5,0.)).r,texture2D(uStone,p+vec2(.75,0.)).r);
  }`;
export function drawMasonry(renderer) {
  const n = Q.low || Q.prepared ? 512 : 1024, quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: { uWhat: { value: 0 }, uStone: { value: Q.prepared?.stone } }, vertexShader: 'varying vec2 v; void main(){ v=uv; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: Q.prepared ? unpackStone : MAPGL, depthTest: false, depthWrite: false })), was = renderer.getRenderTarget();
  quad.frustumCulled = false; const scene = new THREE.Scene(), cam = new THREE.Camera(); scene.add(quad);
  for (const [i, u] of [MAP.uBlk, MAP.uGrn, MAP.uCob].entries()) {
    u.value?.renderTarget?.dispose(); const rt = new THREE.WebGLRenderTarget(n, n, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, anisotropy: Q.low ? 2 : 8 });
    quad.material.uniforms.uWhat.value = i; renderer.setRenderTarget(rt); renderer.render(scene, cam); u.value = rt.texture;
  }
  renderer.setRenderTarget(was); quad.geometry.dispose(); quad.material.dispose();
  Q.prepared?.stone.dispose();
  return [MAP.uBlk, MAP.uGrn, MAP.uCob].map(u => u.value.renderTarget);
}

let shared;
// The one material behind every Mason mesh, so all heritage landmarks together cost one shader program.
export function masonryMaterial() {
  if (shared) return shared; const M = Q.low ? THREE.MeshLambertMaterial : THREE.MeshStandardMaterial;
  return shared = lit(new M({ shadowSide: THREE.DoubleSide }), s => {
    Object.assign(s.uniforms, MAP);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 tint, face; attribute float flood; varying vec4 vC, vFc; varying vec3 vWn; varying float vFl;').replace('#include <project_vertex>', '#include <project_vertex>\nvC=tint; vFc=face; vWn=normal; vFl=flood;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec4 vC, vFc; varying vec3 vWn; varying float vFl; uniform sampler2D uBlk, uGrn, uCob; uniform float uWet, uNight; vec2 bump=vec2(0.); float ruf=.93; vec3 glow=vec3(0.);
      float bar(float x,float p,float w){ float f=fwidth(x)/p, d=abs(fract(x/p)-.5)*p; return (1.-smoothstep(w,w+fwidth(x)+.002,d))*(1.-smoothstep(.25,.7,f)); }`)
      .replace('#include <color_fragment>', `{
        float ty=floor(vFc.z+.02), age=clamp((fract(vFc.z+.02)-.02)/.9,0.,1.), wear=vC.a, moss=vFc.w, up=smoothstep(.4,.85,vWn.y); vec2 q=vFc.xy; vec3 k=vC.rgb;
        vec4 g1=texture2D(uGrn,q*.42), g2=texture2D(uGrn,q.yx*.061+.37), g3=texture2D(uGrn,vec2(q.x*.31+.016*g1.b,q.y*.083)), g4=texture2D(uGrn,q*1.9+.21); float blo=g2.b, fin=g4.b, mid=g1.b*.72+fin*.28, st=mix(g3.a,g1.a*.4+mid*.6,max(up,.2*step(1.5,ty)*step(ty,2.5)));
        vec4 b=texture2D(uBlk,q/5.2); vec2 gb=(b.rg-.5)*2., gg=(g1.rg-.5)*1.3+(g4.rg-.5)*1.1;
        vec3 rock=mix(vec3(.47,.45,.41),vec3(.63,.60,.54),b.a); rock=mix(rock,vec3(.55,.46,.37),step(.86,b.a)*.45); rock=mix(rock,vec3(.40,.39,.37),step(b.a,.14)*.7);
        bool old=ty<2.5||ty>6.5&&ty<7.5||ty>9.5&&ty<10.5;
        if(ty>14.5){ bool cb=ty>15.5&&ty<16.5; float sh=ty>16.5?smoothstep(.20,.34,g2.a*.5+blo*.35+mid*.15):0.; b=cb?texture2D(uCob,q/2.8):texture2D(uBlk,q/5.9); gb=(b.rg-.5)*2.; float r1=texture2D(uGrn,vec2(q.x*.083+.02*g2.b,q.y*.019)+.6).a, r2=texture2D(uGrn,vec2(q.x*.19+.05*mid,q.y*.017)+.17).a, side=1.-up, own=smoothstep(.12,.01,fwidth(b.a)), odd=mix(.5,fract(b.a*7.31),own), od2=mix(.5,fract(b.a*23.7),own), jo=(1.-b.b)*(1.-.93*sh); b.a=mix(b.a,.5,sh); gb*=1.-.9*sh; odd=mix(odd,.5,sh); od2=mix(od2,.5,sh);      // between two blocks the tone runs through all values: no lots drawn there
          vec3 bare=k*mix(.66,1.26,b.a)*(.76+.46*mid)*(.86+.28*blo); bare*=mix(vec3(1.),vec3(1.10,.95,.78),smoothstep(.74,.95,odd)*.45); bare=mix(bare,vec3(dot(bare,vec3(.33)))*vec3(1.,1.,.98),.28+.45*smoothstep(.40,.75,g2.a*.6+od2*.4));
          float cv=blo*.40+mix(r1,mid,up)*.20+mid*.32+(od2-.5)*.20+.05, t=mix(.92,.12,wear); cv=mix(cv,r1*.30+blo*.32+mid*.30+fin*.10,sh*(1.-up)); float e=mix(.13,.30,sh); cv=smoothstep(t-e,t+e,cv); vec3 blk=vec3(.142,.144,.132)*(.62+.62*fin)*(.62+.72*odd);
          vec3 mor=cb?mix(bare*.34,vec3(.42,.40,.36)*(.6+.6*fin),.35):mix(vec3(.70,.67,.60)*(.66+.5*fin),bare,.3); k=mix(bare,blk,cv*(cb?.70:.93)); k=mix(k,mix(mor,cb?blk*.5:mix(blk*1.15,vec3(.34,.335,.31)*(.4+.85*mid),smoothstep(.40,.74,g1.b*.6+blo*.4)),cv),jo*(cb?1.:.92)); if(cb) k*=.72+.42*b.b;
          float li=smoothstep(.60,.86,r2*.66+mid*.30)*side*smoothstep(.2,.6,blo+.15)*mix(1.,.30,age); k=mix(k,vec3(.70,.69,.665)*(.70+.45*fin),li*(cb?.25:mix(.62,.34,sh)));
          float ms=smoothstep(.62,.98,moss*.50+blo*.34+mid*.26+up*.20*wear-.06); k=mix(k,mix(vec3(.12,.14,.05),vec3(.33,.37,.15),mid*mid),ms*.8); bump=gb*(cb?1.:.42)*(1.-.35*ms)+gg*.9; }
        else if(ty<.5){ k*=.93+.11*mid; k=mix(k,vec3(dot(k,vec3(.33)))*vec3(.94,.90,.82),.7*smoothstep(.40,.75,blo*.8+mid*.2)); k*=.94+.12*fin; k*=.88+.2*smoothstep(.2,.7,g3.b);
          float f=blo*.55+st*.07+mid*.50+wear*.10-1.+age*.62, fl=smoothstep(.0,.035,f), rim=smoothstep(-.05,.0,f)*(1.-fl); vec3 bare=mix(vec3(.70,.68,.63)*(.75+.35*mid),mix(vec3(.60,.585,.55),rock,.45)*(.62+.5*mid),b.b);
          k*=1.-.42*smoothstep(.35,.8,age); k=mix(k,bare,fl); k=mix(k,k*1.12+.03,rim*.6); bump=gg*.35+gb*.9*fl; }
        else if(ty<1.5){ k=mix(mix(vec3(.70,.68,.62),vec3(.24,.23,.21),age)*(.8+.3*mid),k*(rock/vec3(.55,.52,.47))*(.78+.34*mid),b.b); k*=.9+.2*blo; k=mix(k,vec3(.74,.73,.66),.35*smoothstep(.72,.85,mid*.6+st*.5)); bump=gb*1.15+gg*.45; }
        else if(ty<2.5){ k*=.80+.34*mid; k=mix(k,k*vec3(.86,.88,.90),smoothstep(.4,.7,blo)); bump=gg*.55; }
        else if(ty<3.5){ float p=.17, e=fract(q.x/p); k*=(.84+.26*st)*(.92+.14*fract(sin(floor(q.x/p)*91.7)*437.5)); k=mix(k,k*.35,bar(q.x+p*.5,p,.006)); k=mix(k,mix(k,vec3(.42,.36,.30),.5),smoothstep(.62,.8,mid*.6+st*.4)*wear); bump=vec2((g3.r-.5)*.6,0.); ruf=.62; }
        else if(ty<4.5){ float w=q.x*6.2831853/.09, f=1.-smoothstep(.8,2.4,fwidth(w)); bump=vec2(-cos(w)*.55*f,0.)+gg*.08; k*=.92+.12*sin(w)*f; float seam=bar(q.x,.82,.008)+bar(q.y,2.35,.012); k*=1.-.2*min(seam,1.); k*=.93+.12*fract(sin(floor(q.x/.82)*17.3+floor(q.y/2.35)*51.7)*437.5);
          float r=smoothstep(.58,.95,blo*.45+st*.3+mid*.25+age*.4-.14+.06*seam); k=mix(k,mix(vec3(.33,.21,.15),vec3(.46,.33,.24),mid),r*.85); ruf=mix(.55,.92,r); }
        else if(ty<5.5){ vec2 c=floor(q/.095); float t=fract(sin(dot(c,vec2(12.9,78.2)))*437.5), fr=max(bar(q.x,.095,.009),bar(q.y,.095,.009)); k=mix(vec3(.80,.78,.70)*(.72+.3*t),k,fr); glow=vec3(1.,.62,.26)*(1.-fr)*(.7+.5*t)*step(.01,age); ruf=.45; }
        else if(ty<6.5){ k*=.35+.3*mid; glow=vec3(1.,.55,.22)*.6*age*(.25+.55*blo+.45*mid); }
        else if(ty<7.5){ k=mix(k*.5,k*(rock/vec3(.55,.52,.47))*(.75+.4*mid),b.b); bump=gb*.8+gg*.35; }
        else if(ty<8.5){ k*=.93+.10*mid; bump=gg*.12; ruf=.7; }
        else if(ty<9.5) glow=vec3(1.,.74,.42)*4.*age;
        else if(ty<10.5){ vec2 p=q/.11, i=floor(p), f=p-i; float h=mod(i.x-i.y,4.), px=length(fwidth(q)); bool H=h<1.5; if(H) f.x+=h; else f.y+=3.-h; vec2 a=H?min(f,vec2(2.,1.)-f):min(f,vec2(1.,2.)-f), id=H?vec2(i.x-h,i.y):vec2(i.x,i.y-3.+h);
          float t=fract(sin(dot(id,vec2(12.9,78.2)))*437.5), j=(1.-smoothstep(.006,.010+px,min(a.x,a.y)*.11))*(1.-smoothstep(.04,.14,px)); k*=(.80+.34*mid)*(.84+.32*t)*(.88+.24*blo); k=mix(k,vec3(dot(k,vec3(.33)))*.55,j*.7); k=mix(k,k*vec3(.60,.57,.48),.8*smoothstep(.42,.72,blo*.62+mid*.38)); bump=gg*.4*(1.-j); }
        else if(ty>13.5){ float al=smoothstep(.62,.94,moss*.62+wear*.55+blo*.34+mid*.22+st*.10-.10); k=mix(k,vec3(dot(k,vec3(.33)))*.55+k*.62+.05,.55*smoothstep(.42,.74,blo*.55+mid*.45)); k*=.90+.20*mid; k=mix(k,k*.55+vec3(.05,.055,.03),.6*smoothstep(.40,.72,moss*.6+wear*.4+mid*.35-.12)); k=mix(k,vec3(.085,.080,.058)*(.6+.9*fin),al*.93); bump=gg*(.22+.4*al); ruf=.86; }
        else if(ty>12.5&&vWn.y>.3){ float px=length(fwidth(q)); vec3 o=k*vec3(.60,.53,.43)*(.55+.55*mid+.30*fin); o=mix(o,o*1.28,smoothstep(.45,.7,blo)); vec2 bp=gg*.7;      // lying: a river bed, grit with small and large round stones in it
          for(int s=0;s<3;s++){ float R=s==0?.062:s==1?.14:.33, dens=s==0?.97:s==1?.90:.30+.62*blo, n=9.; vec2 p=q/R, c0=floor(p), at=vec2(0.); vec3 id=vec3(0.);
            for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 c=c0+vec2(x,y); vec3 r=fract(sin(vec3(dot(c,vec2(127.1,311.7)),dot(c,vec2(269.5,183.3)),dot(c,vec2(419.2,371.9)))+float(s)*3.1)*43758.5453); if(r.z>dens) continue; vec2 e=p-(c+.5+(r.xy-.5)*.62); float a=r.x*37., C=cos(a), D=sin(a); vec2 f=vec2(C*e.x+D*e.y,(C*e.y-D*e.x)*(1.15+.5*r.y)); float l=length(f)/(.42+.24*fract(r.z*7.3)); if(l<n){ n=l; at=e; id=vec3(r.xy,fract(r.z*23.7)); } }
            float far=smoothstep(.22,.75,px/R), m=1.-smoothstep(.88,1.,n); vec3 w=k*mix(vec3(.90,.95,1.02),vec3(1.08,1.,.86),id.x)*(.60+.50*id.z)*(.84+.30*mid)*(1.08-.46*n*n*n); o*=mix(1.,mix(.60,1.,smoothstep(.95,1.35,n)),1.-far); o=mix(mix(o,w,m),mix(o,k*.74,s==2?dens*.45:.6),far); bp=mix(bp,-at*(s==2?2.4:1.6)+gg*.35,m*(1.-far)); }
          k=o; bump=bp; }
        else if(ty>12.5){ float R=.14+.30*wear, px=length(fwidth(q))/R, n1=9., n2=9.; vec2 p=q/vec2(R*1.18,R*.86), c0=floor(p), at=vec2(0.); vec3 id=vec3(0.); p+=(g1.rg-.5)*.35;
          for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 c=c0+vec2(x,y); vec3 r=fract(sin(vec3(dot(c,vec2(127.1,311.7)),dot(c,vec2(269.5,183.3)),dot(c,vec2(419.2,371.9))))*43758.5453); vec2 o=c+vec2(.5*mod(c.y,2.),0.)+.5+(r.xy-.5)*.55-p; o.x*=.82+.36*r.z; float l=length(o)*(.74+.55*r.x); if(l<n1){ n2=n1; n1=l; at=o; id=r; } else n2=min(n2,l); }
          float e=n2-n1, st1=mix(smoothstep(.03,.15,e)*(1.-smoothstep(.44,.60,n1)),.8,smoothstep(.12,.5,px)), dome=1.-smoothstep(.0,.55,n1); k*=mix(vec3(.96,.98,1.),vec3(1.12,1.,.86),id.y)*(.60+.62*id.z)*(.84+.32*mid)*(.86+.22*dome); k=mix(vec3(.46,.44,.39)*(1.-.72*age)*(.7+.5*mid),k,st1); float ms=smoothstep(.62,1.02,moss*.60+blo*.40+mid*.30+(1.-st1)*.16-.06); k=mix(k,mix(vec3(.13,.15,.065),vec3(.31,.35,.14),mid*mid),ms*.82); bump=at*1.1*st1*(1.-smoothstep(.12,.4,px))*1.5+gg*.4; }
        else if(ty>11.5){ vec2 e=q/vec2(.13,.42),c=floor(e); float t=fract(sin(dot(c,vec2(12.9,78.2)))*437.5),s=smoothstep(.02,.14,fract(e.y))*step(fract(e.y),.35+.5*t); k*=.7+.5*blo; ruf=.07; glow=vec3(1.,.84,.62)*mix(vec3(1.),.12+.5*vec3(fract(t*7.),fract(t*13.),fract(t*29.)),.75*s)*age*(.1+.16*blo);
          #ifndef STANDARD
            k=mix(k,vec3(.50,.58,.64),.12+.3*blo);
          #endif
        }
        else { vec4 b1=texture2D(uGrn,q*.93), b2=texture2D(uGrn,q.yx*vec2(1.71,1.37)+.3); float px=length(fwidth(q)), h=mix(.5,b1.b*.55+b2.b*.45,1.-smoothstep(.02,.12,px)); k=mix(k,vec3(.33,.40,.16),.75*smoothstep(.40,.72,blo*.75+mid*.25)); k=mix(k,vec3(.47,.40,.29),.7*smoothstep(.70,.86,g1.b*.6+g2.a*.4)); k*=.62+.76*h; float s1=texture2D(uGrn,vec2(q.x*4.6+q.y*2.,q.y*3.8-q.x*1.1)+g1.rg*.22).a, s2=texture2D(uGrn,vec2(q.y*5.+q.x*1.1,q.y*1.2-q.x*3.6+.3)-g1.rg*.22).a; k*=mix(1.,.55+.95*max(s1,s2)*(.45+.8*h),1.-smoothstep(.003,.022,px)); bump=(b1.rg-.5)*2.4; ruf=1.; }
        if(old||ty>7.5&&ty<8.5||ty>2.5&&ty<3.5){ float d=smoothstep(.93-.66*wear,1.30-.70*wear,st*.50+blo*.54+fin*.05+(ty>6.5&&ty<7.5?0.:up*.30*wear)); k=mix(k,vec3(.118,.107,.092)*(.6+.8*fin),min(d*1.1,1.)*(.42+.26*mid));
          float ms=old?smoothstep(.66,1.05,moss*.70+blo*.36+mid*.26+up*wear*.22-.08):0.; k=mix(k,mix(vec3(.15,.165,.08),vec3(.35,.37,.17),mid*mid),ms*.75); bump*=1.-.4*ms; }
        #ifdef STANDARD
          float wet=uWet*(ty>10.5&&ty<12.5?.25:ty>3.5&&ty<4.5?1.:.55+.45*up); ruf=mix(ruf,mix(.5,.62-.44*smoothstep(.48,.80,blo*.7+mid*.3),up),wet);   // water stands in patches
        #endif
        k*=mix(vec3(1.),vec3(.97,.97,1.14),smoothstep(.3,.9,-vWn.y));        // the light thrown up from the ground is green-gold; here it comes off grey paving
        k*=1.-.32*uWet*(ty<8.5||ty>9.5?1.:0.)*(ty>3.5&&ty<4.5?.3:1.);
        diffuseColor.rgb=pow(max(k,0.),vec3(2.2))*.82; glow=uNight*(glow+diffuseColor.rgb*vFl*step(.5,abs(ty-6.))*(1.+.8*bump.y)*vec3(1.,.70,.40)*.9); }`);
    if (!Q.low) s.fragmentShader = s.fragmentShader.replace('#include <roughnessmap_fragment>', 'float roughnessFactor=ruf;')
      .replace('#include <normal_fragment_maps>', `{ vec3 n=normalize(vWn), t=abs(n.y)>.75?vec3(1.,0.,0.):normalize(vec3(n.z,0.,-n.x)), u=cross(n,t); if(abs(n.y)>.75) u=vec3(0.,0.,1.); normal=normalize((viewMatrix*vec4(normalize(n-t*bump.x-u*bump.y),0.)).xyz)*(gl_FrontFacing?1.:-1.); }`);
    s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=glow;');
  }, 'masonry');
}

const curve = (h, a) => typeof h === 'function' ? h : () => h, lerp = (a, b, t) => a + (b - a) * t;
// An opening for wall(): x = middle, y = sill, w wide, h high to the crown, d deep. rise = height of the arch: w/2 round (default), less = segmental, 0 = square.
// fill = [type, colour, age] of the plane at the back; jamb = [type, colour] of the reveal (default: like the wall).
export function opening(x, y, w, h, d = .5, { rise = w / 2, n = 12, fill = [DARK, [26, 21, 17], 0], jamb } = {}) {
  const o = { x: [], b: [], t: [], d, fill, jamb }, R = rise && (w * w / 4 + rise * rise) / (2 * rise), a = rise && Math.asin(Math.min(w / 2 / R, 1)) ;
  if (!rise) { o.x = [x - w / 2, x + w / 2]; o.b = [y, y]; o.t = [y + h, y + h]; return o; }
  for (let i = 0; i <= n; i++) { const e = -a + 2 * a * i / n; o.x.push(x + Math.sin(e) * R); o.b.push(y); o.t.push(y + h - R + Math.cos(e) * R); } return o;
}
// Any opening from its outline: pts = [[x, bottom, top], ...] from left to right (octagons, trefoil doors).
export const cutout = (pts, d = .5, { fill = [DARK, [26, 21, 17], 0], jamb } = {}) => ({ x: pts.map(p => p[0]), b: pts.map(p => p[1]), t: pts.map(p => p[2]), d, fill, jamb });
// The edge of an opening as a path from the left foot over the crown to the right foot, for sweep() and stones().
export const rim = o => [[o.x[0], o.b[0]], ...o.x.map((x, i) => [x, o.t[i]]), [o.x.at(-1), o.b.at(-1)]].filter((p, i, a) => !i || Math.hypot(p[0] - a[i - 1][0], p[1] - a[i - 1][1]) > .01);
// Points along a plan line that steps forward by d over each group [x0, x1] of columns, for cornices.
export const breaks = (x0, x1, z, d, groups) => [[x0, z], ...groups.flatMap(([a, b]) => [[a, z], [a, z + d], [b, z + d], [b, z]]), [x1, z]];

// Rounds a plan or wall path [[a, b], ...] through its points with k pieces between each pair.
export const bend = (P, k = 3) => P.flatMap((p, i) => { if (i === P.length - 1) return [p]; const a = P[Math.max(i - 1, 0)], b = p, c = P[i + 1], d = P[Math.min(i + 2, P.length - 1)]; return Array.from({ length: k }, (_, j) => { const t = j / k, f = q => .5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t * t * t); return [f(0), f(1)]; }); });
// Rectangle in plan with its corners cut by c, going round with the outside on the right hand, for along(), closed sweeps and hip().
export const chamfer = (x0, x1, z0, z1, c) => [[x0 + c, z1], [x1 - c, z1], [x1, z1 - c], [x1, z0 + c], [x1 - c, z0], [x0 + c, z0], [x0, z0 + c], [x0, z1 - c]].filter((p, i, a) => c || i % 2 === 0);
// Cornice profile for sweep(): h high, standing o proud, with a sloping top that catches moss.
export const cornice = (h, o) => [[0, 0], [.2, .06], [.24, .24], [.62, .42], [.88, .5], [.88, .74], [1, .8], [1, .92], [0, 1.12]].map(p => [p[0] * o, p[1] * h]);

export class Mason {
  constructor(lo = false) { this.lo = lo; this.nv = this.ni = 0; this.F = new Float32Array(1 << 15); this.B = new Uint8Array(1 << 16); this.I = new Uint32Array(1 << 13); this.age = 0; this.ground = -1e9; this.damp = 4; this.flood = null; this.at(0, 0, 0, 0); }
  // moves the local axes; at() with a parent frame: m.in(x, y, z, turn) places a child frame inside the present one, m.out() goes back
  at(x, y, z, yaw) { this.o = [x, y, z, yaw]; this.c = Math.cos(yaw); this.s = Math.sin(yaw); this.stack ??= []; return this; }
  in(x, y, z, turn = 0) { this.stack.push(this.o); return this.at(...this.world(x, y, z), this.o[3] + turn); }
  out() { return this.at(...this.stack.pop()); }
  world(x, y, z) { return [this.o[0] + x * this.s + z * this.c, this.o[1] + y, this.o[2] - x * this.c + z * this.s]; }
  // works in the frame of a wall running from plan point p to q ([x, z], outside on the right when standing in front: p is the viewer's left); fn(length)
  along(p, q, fn, y = 0) { const l = Math.hypot(q[0] - p[0], q[1] - p[1]), nx = -(q[1] - p[1]) / l, nz = (q[0] - p[0]) / l; this.in(p[0], y, p[1], Math.atan2(-nx, nz)); fn(l); this.out(); }
  // light on a world point from the floodlights m.flood = [[x, y, z, reach], ...] (world metres), 0..127; the shader adds it at night
  wash(x, y, z, nx, ny, nz) { let s = 0; for (const [a, b, c, r] of this.flood) { const dx = a - x, dy = b - y, dz = c - z, d = Math.hypot(dx, dy, dz); s += Math.max(0, (dx * nx + dy * ny + dz * nz) / d) / (1 + (d / r) ** 4); } return Math.min(1, s * .7) * 127; }
  // what fn draws can be seen from behind as well (leaves, cloth, open ends, walls seen from within); all else shows its outside only, which saves a quarter of the cost
  twice(fn) { const was = this.both; this.both = !this.lo; fn(); this.both = was; }
  // four corners anticlockwise seen from outside. wear 0..1 = black streaks (one number or one per corner); N = normals per corner for round things; uv in metres, else taken from the place
  quad(a, b, c, d, col, type = LIME, wear = 0, N = null, uv = null) {
    if (this.nv * 7 + 28 > this.F.length) { const f = new Float32Array(this.F.length * 2), e = new Uint8Array(this.B.length * 2); f.set(this.F); e.set(this.B); this.F = f; this.B = e; } if (this.ni + 6 > this.I.length) { const i = new Uint32Array(this.I.length * 2); i.set(this.I); this.I = i; }
    let n; { const ux = c[0] - a[0], uy = c[1] - a[1], uz = c[2] - a[2], vx = d[0] - b[0], vy = d[1] - b[1], vz = d[2] - b[2]; n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx]; const l = Math.hypot(...n); if (l < 1e-7) return; n[0] /= l; n[1] /= l; n[2] /= l; }
    const P = [a, b, c, d], tri = c.every((v, i) => v === d[i]), k = this.nv, tag = type + this.age * .9, { F, B, I, s, c: C, o } = this, wx = n[0] * s + n[2] * C, wz = -n[0] * C + n[2] * s, wl = Math.hypot(wx, wz) || 1, tx = wz / wl, tz = -wx / wl, flat = Math.abs(n[1]) > .75;
    for (let j = 0; j < (tri ? 3 : 4); j++) {
      const p = P[j], m = N ? N[j] : n, x = o[0] + p[0] * s + p[2] * C, y = o[1] + p[1], z = o[2] - p[0] * C + p[2] * s, nx = m[0] * s + m[2] * C, ny = m[1], nz = -m[0] * C + m[2] * s, i = (k + j) * 7, e = (k + j) * 8;
      F[i] = x; F[i + 1] = y; F[i + 2] = z; if (uv) { F[i + 3] = uv[j][0]; F[i + 4] = uv[j][1]; } else if (flat) { F[i + 3] = x; F[i + 4] = z; } else { F[i + 3] = x * tx + z * tz; F[i + 4] = y; }
      F[i + 5] = tag; F[i + 6] = Math.min(1, Math.max(0, 1 - (y - this.ground) / this.damp));
      B[e] = nx * 127; B[e + 1] = ny * 127; B[e + 2] = nz * 127; B[e + 3] = this.flood ? this.wash(x, y, z, nx, ny, nz) : 0; B[e + 4] = col[0]; B[e + 5] = col[1]; B[e + 6] = col[2]; B[e + 7] = Math.min(1, Array.isArray(wear) ? wear[j] : wear) * 255;
    }
    this.nv += tri ? 3 : 4; this.I.set(tri ? [k, k + 1, k + 2] : [k, k + 1, k + 2, k, k + 2, k + 3], this.ni); this.ni += tri ? 3 : 6;
    if (this.both) { this.both = false; const t = v => v && [v[1], v[0], v[3], v[2]]; this.quad(b, a, d === c ? c : d, c, col, type, Array.isArray(wear) ? t(wear) : wear, N && t(N).map(v => v.map(q => -q)), t(uv)); this.both = true; }
  }
  // box between two corners; faces: f front, b back, l left, r right, t top, u under
  box(x0, x1, y0, y1, z0, z1, col, type = TRIM, wear = .3, faces = 'flrt') {
    for (const f of faces) f === 'f' ? this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], col, type, wear) : f === 'b' ? this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], col, type, wear)
      : f === 'l' ? this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], col, type, wear) : f === 'r' ? this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], col, type, wear)
      : f === 't' ? this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], col, type, wear) : this.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], col, type, wear);
  }
  // upright wall in the plane z with real openings cut through it, side by side; for windows above each other build one wall on another. y0 and y1 may be functions of x (curved pediment, sloping ground). Streaks run down from the top by `wear`. N0, N1 = normals at its ends and u0 = metres so far, for walls made of short pieces round a curve.
  wall(x0, x1, y0, y1, z, col, type = LIME, { holes = [], wear = .5, N0 = null, N1 = null, u0 = 0 } = {}) {
    const lo = curve(y0), hi = curve(y1), bent = typeof y1 === 'function' || typeof y0 === 'function', L = x1 - x0, W = (x, y) => type === RUBBLE ? wear : wear * lerp(.22, 1, Math.max(0, Math.min(1, (y - lo(x)) / (hi(x) - lo(x) || 1)))), nn = x => { const t = (x - x0) / L, n = [lerp(N0[0], N1[0], t), 0, lerp(N0[2], N1[2], t)]; return n; };
    const f = (xa, xb, ya, yb, yc, yd) => { if (yc - yb > 1e-4 || yd - ya > 1e-4) this.quad([xa, ya, z], [xb, yb, z], [xb, yc, z], [xa, yd, z], col, type, [W(xa, ya), W(xb, yb), W(xb, yc), W(xa, yd)], N0 && [nn(xa), nn(xb), nn(xb), nn(xa)], N0 && [[xa, ya], [xb, yb], [xb, yc], [xa, yd]].map(p => [u0 + p[0], this.o[1] + p[1]])); };
    const strip = (a, b) => { if (b - a < 1e-4) return; const n = bent ? Math.ceil((b - a) / (this.lo ? 1.6 : .4)) : 1; for (let i = 0; i < n; i++) { const p = lerp(a, b, i / n), q = lerp(a, b, (i + 1) / n); f(p, q, lo(p), lo(q), hi(q), hi(p)); } };
    if (this.lo) { strip(x0, x1); for (const h of holes) this.pane(h, z + .04, h.fill, 3); return; }
    let x = x0; for (const h of [...holes].sort((a, b) => a.x[0] - b.x[0])) {
      strip(x, h.x[0]); const [jt, jc] = h.jamb || [type, col], n = h.x.length, zb = z - h.d;
      for (let i = 0; i < n - 1; i++) { const p = h.x[i], q = h.x[i + 1]; f(p, q, lo(p), lo(q), h.b[i + 1], h.b[i]); f(p, q, h.t[i], h.t[i + 1], hi(q), hi(p)); this.quad([p, h.t[i], zb], [q, h.t[i + 1], zb], [q, h.t[i + 1], z], [p, h.t[i], z], jc, jt, .25); this.quad([p, h.b[i], z], [q, h.b[i + 1], z], [q, h.b[i + 1], zb], [p, h.b[i], zb], jc, jt, .5); }
      this.quad([h.x[0], h.b[0], z], [h.x[0], h.b[0], zb], [h.x[0], h.t[0], zb], [h.x[0], h.t[0], z], jc, jt, .35); this.quad([h.x[n - 1], h.b[n - 1], zb], [h.x[n - 1], h.b[n - 1], z], [h.x[n - 1], h.t[n - 1], z], [h.x[n - 1], h.t[n - 1], zb], jc, jt, .35);
      if (h.fill) this.pane(h, zb, h.fill); x = h.x[n - 1];
    } strip(x, x1);
  }
  // fills the outline of an opening at depth z: glass, a door, the dark inside
  pane(h, z, fill, step = 1) { const [type, col, age = 0] = fill || [DARK, [26, 21, 17]]; const was = this.age; this.age = age; for (let i = 0; i < h.x.length - 1; i += step) { const j = Math.min(i + step, h.x.length - 1); this.quad([h.x[i], h.b[i], z], [h.x[j], h.b[j], z], [h.x[j], h.t[j], z], [h.x[i], h.t[i], z], col, type, .1); } this.age = was; }
  // runs a moulding along a path. plan (default): path [x, z, lift] seen from above, from the viewer's left to right; profile [out, up] from bottom to top.
  // face: path [x, y] in the wall plane, left foot to right foot; profile [outward, towards the viewer] from the inside edge outwards. base = height (plan) or depth z (face).
  sweep(path, prof, base, col, type = TRIM, { face = false, wear = .7, closed = false } = {}) {
    if (this.lo) { if (Math.max(...prof.map(p => Math.abs(p[0] - prof[0][0]) + Math.abs(p[1] - prof[0][1]))) < .3) return; const o = face ? 1 : 0; let k = 1; prof.forEach((p, i) => { if (p[o] > prof[k][o]) k = i; }); if (prof.length > 3) prof = [prof[0], prof[k], prof.at(-1)]; if (path.length > 9) path = path.filter((p, i) => !(i % 3) || i === path.length - 1); }
    const n = path.length, seg = [], m = closed ? n : n - 1; for (let i = 0; i < m; i++) { const a = path[i], b = path[(i + 1) % n], x = b[0] - a[0], y = b[1] - a[1], l = Math.hypot(x, y) || 1; seg.push([-y / l, x / l]); }
    const end = (i, k) => { const j = k ? (closed ? (i + 1) % m : Math.min(i + 1, m - 1)) : (closed ? (i + m - 1) % m : Math.max(i - 1, 0)), a = seg[i], b = seg[j], x = a[0] + b[0], y = a[1] + b[1], l = Math.hypot(x, y) || 1, cs = Math.max(l / 2, .35); return { m: [x / l / cs, y / l / cs], n: cs > .93 ? [x / l, y / l] : a }; };
    const P = (p, e, q) => face ? [p[0] + e.m[0] * q[0], p[1] + e.m[1] * q[0], base + q[1]] : [p[0] + e.m[0] * q[0], base + (p[2] || 0) + q[1], p[1] + e.m[1] * q[0]];
    for (let i = 0; i < m; i++) { const a = path[i], b = path[(i + 1) % n], ea = end(i, 0), eb = end(i, 1);
      for (let j = 0; j < prof.length - 1; j++) { const p = prof[j], q = prof[j + 1], u = q[0] - p[0], v = q[1] - p[1], l = Math.hypot(u, v) || 1, [o, h] = face ? [-v / l, u / l] : [v / l, -u / l], N = e => face ? [e.n[0] * o, e.n[1] * o, h] : [e.n[0] * o, h, e.n[1] * o]; this.quad(P(a, ea, p), P(b, eb, p), P(b, eb, q), P(a, ea, q), col, type, wear, [N(ea), N(eb), N(eb), N(ea)]); } }
  }
  // turned round thing on the axis x,z: prof [[radius, y], ...] from bottom to top (columns, balusters, urns, balls, bells); fold(angle, y) may vary the radius (cloth, lions), angle 0 = towards the viewer
  lathe(x, y, z, prof, col, type = TRIM, n = 10, wear = .4, fold = null) {
    if (this.lo) { const r = Math.max(...prof.map(p => p[0])), h = prof.at(-1)[1] - prof[0][1]; if (h < 1.4 && r < .9) return; n = r > .8 ? 8 : 4; if (r < .8) prof = [[r * .9, prof[0][1]], [r * .9, prof.at(-1)[1]]]; }
    const K = prof.length - 1, S = []; for (let j = 0; j < K; j++) { const u = prof[j + 1][0] - prof[j][0], v = prof[j + 1][1] - prof[j][1], l = Math.hypot(u, v) || 1; S.push([v / l, -u / l]); }
    const soft = (j, k) => { const a = S[j], b = S[k]; if (!b || a[0] * b[0] + a[1] * b[1] < .55) return a; const l = Math.hypot(a[0] + b[0], a[1] + b[1]); return [(a[0] + b[0]) / l, (a[1] + b[1]) / l]; }, C = [], D = []; for (let i = 0; i <= n; i++) { C.push(-Math.sin(i / n * 6.28319)); D.push(-Math.cos(i / n * 6.28319)); }
    for (let j = 0; j < K; j++) { const [r0, y0] = prof[j], [r1, y1] = prof[j + 1], a = soft(j, j - 1), b = soft(j, j + 1); for (let i = 0; i < n; i++) { const e = i + 1, P = (k, r, h) => { if (fold) r *= fold(k / n * 6.28319 + 3.14159, h); return [x + C[k] * r, y + h, z + D[k] * r]; }, N = (k, m, h) => { if (!fold) return [C[k] * m[0], m[1], D[k] * m[0]]; const a = k / n * 6.28319 + 3.14159, t = (fold(a - .06, h) - fold(a + .06, h)) / .12 / fold(a, h) * m[0], l = Math.hypot(1, t); return [(C[k] * m[0] + D[k] * t) / l, m[1] / l, (D[k] * m[0] - C[k] * t) / l]; }, u = (k, h) => [(k / n * 6.28 + x + z) * Math.max(r0, r1), this.o[1] + y + h]; this.quad(P(i, r0, y0), P(e, r0, y0), P(e, r1, y1), P(i, r1, y1), col, type, wear, [N(i, a, y0), N(e, a, y0), N(e, b, y1), N(i, b, y1)], [u(i, y0), u(e, y0), u(e, y1), u(i, y1)]); } }
  }
  // flat outline [[x, y], ...] (anticlockwise) given thickness from z0 to z1: crosses, shields, volutes, letters
  slab(pts, z0, z1, col, type = TRIM, wear = .3, back = false) {
    const n = pts.length, v = pts.map(p => new THREE.Vector2(p[0], p[1])); if (THREE.ShapeUtils.area(v) < 0) { v.reverse(); pts = [...pts].reverse(); }
    for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(v, [])) { const q = [pts[a], pts[b], pts[c]], t = z => q.map(p => [p[0], p[1], z]), f = t(z1); this.quad(f[0], f[1], f[2], f[2], col, type, wear); if (back) { const g = t(z0); this.quad(g[2], g[1], g[0], g[0], col, type, wear); } }
    for (let i = 0; i < n; i++) { const a = pts[i], b = pts[(i + 1) % n]; this.quad([a[0], a[1], z1], [a[0], a[1], z0], [b[0], b[1], z0], [b[0], b[1], z1], col, type, wear); }
  }
  // slim round column with a moulded base and a leafy capital; r = shaft radius
  column(x, y0, y1, z, r, col, wear = .5) {
    if (this.lo) { this.quad([x - r, y0, z + r], [x + r, y0, z + r], [x + r, y1, z + r], [x - r, y1, z + r], col, TRIM, wear); return; } const h = y1 - y0, c = h - r * 3.1;
    this.box(x - r * 1.55, x + r * 1.55, y0, y0 + r * .7, z - r * 1.55, z + r * 1.55, col, TRIM, wear);
    this.lathe(x, y0, z, [[r * 1.5, r * .7], [r * 1.55, r * .95], [r * 1.35, r * 1.2], [r * 1.12, r * 1.35], [r * 1.25, r * 1.6], [r * 1.02, r * 1.85], [r, h * .4], [r * .9, c - r * .3], [r * 1.12, c - r * .15], [r * 1.12, c], [r * .92, c + r * .1], [r * 1.0, c + r * 1.2], [r * 1.45, c + r * 2.4]], col, TRIM, 10, wear);
    this.twice(() => { for (let k = 0; k < 2; k++) for (let i = 0; i < 6; i++) { const a = (i + k * .5) * 1.0472, S = Math.sin(a), C = Math.cos(a), w = r * .42, P = (o, u, y) => [x + S * o + C * u, y0 + c + y, z + C * o - S * u], b = r * (.15 + k * .95), t = b + r * 1.1; this.quad(P(r * .98, -w, b), P(r * .98, w, b), P(r * 1.2, w * .9, t), P(r * 1.2, -w * .9, t), col, TRIM, wear); this.quad(P(r * 1.52, -w * .3, t - r * .12), P(r * 1.52, w * .3, t - r * .12), P(r * 1.2, w * .9, t), P(r * 1.2, -w * .9, t), col, TRIM, .1); } });
    this.box(x - r * 1.6, x + r * 1.6, y1 - r * .7, y1, z - r * 1.6, z + r * 1.6, col, TRIM, wear, 'flrtu');
  }
  // turned baluster of height h and greatest radius r
  baluster(x, y, z, h, r, col, type = PAINT, n = 6) { if (!this.lo) this.lathe(x, y, z, r < .07 ? [[r * .8, 0], [r * .45, h * .13], [r, h * .34], [r * .42, h * .64], [r * .5, h * .84], [r * .8, h]] : [[r * .8, 0], [r * .8, h * .1], [r * .45, h * .14], [r, h * .34], [r * .75, h * .5], [r * .42, h * .62], [r * .55, h * .76], [r * .4, h * .84], [r * .8, h * .9], [r * .8, h]], col, type, r < .07 ? Math.min(n, 5) : n, .15); }
  // balusters between two rails from x0 to x1; far away it is one panel
  railing(x0, x1, y, z, h, n, col, r = .05, type = PAINT) {
    if (this.lo) { this.quad([x0, y, z], [x1, y, z], [x1, y + h, z], [x0, y + h, z], col.map(v => v * .8), type); return; } const e = r * .9; this.box(x0, x1, y, y + r * 1.4, z - e, z + e, col, type, .15, 'fbt'); this.box(x0, x1, y + h - r * 1.6, y + h, z - e * 1.2, z + e * 1.2, col, type, .15, 'fbtu');
    for (let i = 0; i < n; i++) this.baluster(lerp(x0, x1, (i + .5) / n), y + r * 1.4, z, h - r * 3, r, col, type);
  }
  // sunburst fanlight: half hub, spokes and rim in a round arch of radius r whose spring line is at y
  fan(x, y, z, r, col, n = 7) {
    if (this.lo) return; const arc = (R, k) => Array.from({ length: k + 1 }, (_, i) => [x - Math.cos(i / k * Math.PI) * R, y + Math.sin(i / k * Math.PI) * R]);
    this.sweep(arc(r * .93, 12), [[0, 0], [0, .05], [r * .07, .05]], z, col, PAINT, { face: true, wear: .1 }); this.sweep(arc(r * .24, 8), [[0, 0], [0, .05], [r * .1, .05], [r * .1, 0]], z, col, PAINT, { face: true, wear: .1 }); this.box(x - r, x + r, y - .06, y + .05, z, z + .07, col, PAINT, .1, 'ftu');
    for (let i = 0; i < n; i++) { const a = (i + .5) / n * Math.PI, S = Math.sin(a), C = Math.cos(a), P = (R, w, d) => [x - C * R - S * w, y + S * R - C * w, z + d]; for (const [R, w, T, v] of [[.32, .025, .62, .05], [.62, .05, .8, .06], [.8, .06, .94, .03]]) { const q = [P(R * r, -w * r, .045), P(R * r, w * r, .045), P(T * r, v * r, .045), P(T * r, -v * r, .045)]; this.quad(q[1], q[0], q[3], q[2], col, PAINT, .1); } }
  }
  // separate stones following a path in the wall plane (voussoirs, quoins round an arch): each `len` long, w wide outwards, standing d proud, every second one a little less
  stones(path, z, len, w, d, col, gap = .035, wear = .3) {
    if (this.lo) { this.sweep(path, [[0, 0], [0, d], [w, d]], z, col, TRIM, { face: true, wear }); return; }
    const S = [0]; for (let i = 1; i < path.length; i++) S.push(S[i - 1] + Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1])); const T = S.at(-1), n = Math.max(1, Math.round(T / len) | 1);
    const at = s => { let i = 1; while (i < S.length - 1 && S[i] < s) i++; const a = path[i - 1], b = path[i], l = S[i] - S[i - 1] || 1, t = (s - S[i - 1]) / l; return [lerp(a[0], b[0], t), lerp(a[1], b[1], t)]; };
    const nr = s => { const a = at(Math.max(0, s - .06)), b = at(Math.min(T, s + .06)), l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; };
    for (let i = 0; i < n; i++) { const a = i / n * T + gap / 2, b = (i + 1) / n * T - gap / 2, odd = i % 2, W = w * (odd ? .86 : 1), D = d * (odd ? .7 : 1), A = at(a), C = at(b), M = at((a + b) / 2), na = nr(a), nb = nr(b), nm = nr((a + b) / 2), o = (p, q, r) => [p[0] + q[0] * r, p[1] + q[1] * r]; this.slab([o(A, na, W), A, M, C, o(C, nb, W), o(M, nm, W)], z, z + D, col, TRIM, wear); }
  }
  // volute: a roll of radius r lying along Z from z0 to z1 with its spiral on the front; dir -1 curls the other way
  volute(x, y, r, z0, z1, col, dir = 1, wear = .6) {
    if (this.lo) { this.slab(Array.from({ length: 6 }, (_, i) => [x + Math.cos(i * 1.047) * r, y + Math.sin(i * 1.047) * r]), z0, z1, col, TRIM, wear); return; }
    const big = r > .35, k = big ? 18 : 10, n = big ? 34 : 15, P = Array.from({ length: n }, (_, i) => { const a = i * 12.24 / n, R = r * (1 - i / n * .9); return [x + dir * Math.cos(a) * R, y - Math.sin(a) * R]; });
    this.slab(Array.from({ length: k }, (_, i) => [x + Math.cos(i * 6.2832 / k) * r, y + Math.sin(i * 6.2832 / k) * r]), z0, z1, col, TRIM, wear, big); this.sweep(dir < 0 ? P.reverse() : P, [[-.07 * r, 0], [-.05 * r, .13 * r], [.05 * r, .13 * r], [.07 * r, 0]], z1, col, TRIM, { face: true, wear });
  }
  // straight flight descending towards the viewer: top edge at z, n steps of rise dy and run dz
  steps(x0, x1, y, z, n, dy, dz, col, type = PAVE, wear = .3) { for (let i = 0; i <= n; i++) this.box(x0, x1, y - n * dy - .4, y - i * dy, z + (i - 1) * dz, z + i * dz, col, type, wear, !i ? 'f' : this.lo ? 'ft' : 'flrt'); }
  // four-sided spire: half = half width at the foot, top = half width under the cap; ribs with knobs up the edges
  spire(x, y, z, half, h, top, col, rib, knobs = 12) {
    const e = [[-1, 1], [1, 1], [1, -1], [-1, -1]], P = (i, t) => { const w = lerp(half, top, t); return [x + e[i % 4][0] * w, y + h * t, z + e[i % 4][1] * w]; }; for (let i = 0; i < 4; i++) this.quad(P(i, 0), P(i + 1, 0), P(i + 1, 1), P(i, 1), col, TRIM, [.55, .55, .2, .2]);
    for (let i = 0; i < 4; i++) { if (this.lo) continue; for (let k = 0; k < knobs; k++) { const a = P(i, k / knobs), b = P(i, (k + 1) / knobs), w = .15, o = [e[i][0], e[i][1]]; this.box(a[0] - w, a[0] + w, a[1] - .04, b[1] + .03, a[2] - w, a[2] + w, rib, TRIM, .8, 'fblrt'); this.box(a[0] + o[0] * .1 - w * .7, a[0] + o[0] * .1 + w * .7, a[1] + .04, a[1] + .26, a[2] + o[1] * .1 - w * .7, a[2] + o[1] * .1 + w * .7, rib, TRIM, .8, 'fblrt'); } }
  }
  // cross standing at y, h high and w wide, bars of thickness t; bars 2 = the double cross of Tayabas
  cross(x, y, z, h, w, t, col, bars = 1, type = PAINT) { this.box(x - t / 2, x + t / 2, y, y + h, z - t / 2, z + t / 2, col, type, .1, 'fblrt'); for (let i = 0; i < bars; i++) { const k = w * (i ? .72 : 1), v = y + h * (bars > 1 ? .5 + i * .26 : .62); this.box(x - k / 2, x + k / 2, v, v + t, z - t / 2, z + t / 2, col, type, .1, 'fblrtu'); } }
  // sloping buttress against a wall whose face is z: w wide, d deep at the foot, h high
  buttress(x, y, z, w, h, d, col, type = BLOCK, wear = .5) { const a = x - w / 2, b = x + w / 2, k = y + h * .72; this.quad([a, y, z + d], [b, y, z + d], [b, k, z + d * .7], [a, k, z + d * .7], col, type, wear); this.quad([a, k, z + d * .7], [b, k, z + d * .7], [b, y + h, z], [a, y + h, z], col, type, .9); for (const [q, s] of [[a, -1], [b, 1]]) { const f = [[q, y, z], [q, y, z + d], [q, k, z + d * .7], [q, y + h, z]]; s < 0 ? this.quad(...f, col, type, wear) : this.quad(f[1], f[0], f[3], f[2], col, type, wear); } }
  // sheet roof over an eave line: ring [[x, z], ...] in the order chamfer() gives; each edge climbs to the nearest point of the ridge a-b. fascia = [depth, colour], soffit colour under the overhang
  hip(ring, y, a, b, top, col, { over = .9, closed = true, fascia = [.28, [70, 48, 40]], soffit = [160, 153, 140] } = {}) {
    const n = ring.length, dx = b[0] - a[0], dz = b[1] - a[1], L2 = dx * dx + dz * dz || 1, R = p => { const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / L2)); return [a[0] + dx * t, top, a[1] + dz * t]; }, nrm = i => { const p = ring[(i + n) % n], q = ring[(i + 1) % n], l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; return [-(q[1] - p[1]) / l, (q[0] - p[0]) / l]; };
    const O = i => { const p = ring[(i + n) % n], u = closed || i > 0 ? nrm(i - 1) : nrm(i), v = closed || i < n - 1 ? nrm(i) : nrm(i - 1), mx = u[0] + v[0], mz = u[1] + v[1], l = Math.hypot(mx, mz) || 1, k = over / l / Math.max(l / 2, .4); return [p[0] + mx * k, p[1] + mz * k]; };
    let run = 0; for (let i = 0; i < (closed ? n : n - 1); i++) { const p = O(i), q = O(i + 1), P = R(p), Q2 = R(q), w = Math.hypot(q[0] - p[0], q[1] - p[1]), H = [Math.hypot(P[0] - p[0], P[1] - y, P[2] - p[1]), Math.hypot(Q2[0] - q[0], Q2[1] - y, Q2[2] - q[1])], ux = (q[0] - p[0]) / (w || 1), uz = (q[1] - p[1]) / (w || 1), g = v => run + (v[0] - p[0]) * ux + (v[2] - p[1]) * uz;
      this.quad([p[0], y, p[1]], [q[0], y, q[1]], Q2, P, col, SHEET, .2, null, [[run, 0], [run + w, 0], [g(Q2), H[1]], [g(P), H[0]]]); run += w; const r = ring[i], s = ring[(i + 1) % n], f = fascia[0];
      if (fascia) this.quad([p[0], y - f, p[1]], [q[0], y - f, q[1]], [q[0], y + .02, q[1]], [p[0], y + .02, p[1]], fascia[1], PAINT, .3); if (!this.lo) this.quad([r[0], y - f, r[1]], [s[0], y - f, s[1]], [q[0], y - f, q[1]], [p[0], y - f, p[1]], soffit, TRIM, .25); }
  }
  // little fern or weed rooted on a ledge, leaning towards +Z
  fern(x, y, z, s = .4, seed = 1) { if (this.lo) return; const r = k => { const v = Math.sin(seed * 12.9 + k * 78.2) * 43758.5; return v - Math.floor(v); }, L = s < .6 ? 7 : 9; this.twice(() => { for (let i = 0; i < L; i++) { const a = (i / L - .5) * 3.6 + r(i) - .5, l = s * (.45 + .6 * r(i + 9)), S = Math.sin(a), C = Math.cos(a) * .7 + .3, w = l * .1, g = [62 + 50 * r(i + 20), 88 + 46 * r(i + 30), 34 + 20 * r(i + 40)], P = (t, h, k) => [x + S * l * t + C * w * k, y + l * h, z + C * l * t - S * w * k]; this.quad(P(0, 0, -.3), P(0, 0, .3), P(.55, .62, 1), P(.55, .62, -1), g, PAINT); this.quad(P(.55, .62, -1), P(.55, .62, 1), P(1.05, .45, .1), P(1.05, .45, -.1), g.map(v => v * 1.12), PAINT); } }); }
  // robed figure of height h (saints, archangels): robe and skin colours, wings if given a colour; open = arms held wide
  figure(x, y, z, h, robe, skin = robe, wings = null, wear = .3, open = false) {
    const u = h / 1.8; if (this.lo) { if (h > 1.2) this.box(x - .24 * u, x + .24 * u, y, y + h, z - .15 * u, z + .15 * u, robe, PAINT, wear); return; }
    const S = p => p.map(q => [q[0] * u, q[1] * u]), f = (a, h) => (1 - .24 * Math.abs(Math.cos(a))) * (1 + Math.max(0, 1 - h / u) * .13 * Math.cos(a * 7 + h / u * 1.5) + .03 * Math.cos(a * 11 + h / u * 9));
    this.lathe(x, y, z, S([[.36, 0], [.37, .04], [.32, .3], [.27, .65], [.24, .95], [.27, 1.18], [.29, 1.34], [.22, 1.45], [.1, 1.5], [.085, 1.56]]), robe, PAINT, 22, wear, f);
    this.lathe(x, y + 1.53 * u, z + .02 * u, S([[.05, 0], [.085, .04], [.1, .11], [.1, .17], [.075, .24], [.01, .27]]), skin, PAINT, 10, wear); this.lathe(x, y + 1.6 * u, z - .015 * u, S([[.11, 0], [.115, .1], [.085, .2], [.01, .225]]), robe.map(v => v * .7), PAINT, 9, wear, a => Math.cos(a) > .3 ? .8 : 1);
    for (const e of [-1, 1]) { const j = open ? [[.2, 1.36, 0, .1], [.42, 1.24, .1, .13], [.62, 1.36, .2, .1], [.76, 1.5, .26, .045]] : [[.24, 1.36, 0, .085], [.33, 1.1, .05, .095], [.2, 1.02, .24, .075], [.07, 1.1, .33, .05]]; this.twice(() => { for (let k = 0; k < 3; k++) for (let i = 0; i < 6; i++) { const P = (q, a) => [x + e * (q[0] + Math.cos(a) * q[3] * .8) * u, y + (q[1] + Math.sin(a) * q[3]) * u, z + (q[2] + (k ? Math.cos(a) * q[3] * .6 : Math.sin(a) * q[3] * .3)) * u], a = i * 1.0472, b = a + 1.0472, c = [P(j[k], a), P(j[k], b), P(j[k + 1], b), P(j[k + 1], a)]; this.quad(...c, robe, PAINT, wear); } });
      if (open) this.lathe(x + e * .77 * u, y + 1.47 * u, z + .27 * u, S([[.03, 0], [.05, .06], [.045, .13], [.01, .2]]), skin, PAINT, 6, wear);
      if (wings) this.slab([[.05, 1.28], [.2, 1.62], [.42, 1.72], [.54, 1.5], [.5, 1.1], [.38, .72], [.24, .45], [.14, .85]].map(p => [x + e * p[0] * u, y + p[1] * u]), z - .2 * u, z - .12 * u, wings, PAINT, wear, true); }
  }
  geometry() {
    const g = new THREE.BufferGeometry(), a = new THREE.InterleavedBuffer(this.F.slice(0, this.nv * 7), 7), b = new Uint32Array(this.B.buffer, this.B.byteOffset, this.nv * 2), half = (T, o) => { const q = new Uint32Array(this.nv); for (let i = 0; i < q.length; i++) q[i] = b[i * 2 + o]; return new THREE.InterleavedBuffer(new T(q.buffer), 4); }, A = (n, s, i, o, z) => g.setAttribute(n, new THREE.InterleavedBufferAttribute(i, s, o, z));
    A('position', 3, a, 0, false); A('face', 4, a, 3, false); A('tint', 4, half(Uint8Array, 1), 0, true); const s = half(Int8Array, 0); A('normal', 3, s, 0, true); A('flood', 1, s, 3, true); g.setIndex(new THREE.BufferAttribute(this.nv > 65535 ? this.I.slice(0, this.ni) : Uint16Array.from(this.I.subarray(0, this.ni)), 1)); return shed(g);
  }
  mesh() { const m = new THREE.Mesh(this.geometry(), masonryMaterial()); m.castShadow = m.receiveShadow = true; m.matrixAutoUpdate = false; return m; }
}
