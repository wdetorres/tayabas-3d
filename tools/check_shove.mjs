// Drives into the vehicles of the real streets from many sides (no browser): they must turn when hit off centre and never end up in a wall.  node tools/check_shove.mjs [tricycle|motorcycle|jeepney]
import fs from 'fs'; import { asked } from './sizes.mjs';
const M=await import('../js/world.js'),T=await import('../js/traffic.js'); const D={}; for(const f of ['terrain','roads','rivers','buildings','footprints','barangays','grid-barangay','grid-cover']) D[f]=JSON.parse(fs.readFileSync(new URL('../data/'+f+'.json',import.meta.url))); M.build(D); T.initTraffic();
const corner=g=>{const s=Math.sin(g.h),c=Math.cos(g.h);let d=9;for(const e of [-.5,.5])for(const f of [-.5,.5])d=Math.min(d,M.wall(g.x+s*e*g.len+c*f*g.kind.wide,g.z-c*e*g.len+s*f*g.kind.wide).d);return d;};
const size=asked(); let n=0,deep=0,turnSum=0,maxTurn=0,bad=0;
for(let t=0;t<({jeepney:300,motorcycle:520}[process.argv[2]]||400);t++){
  const car={x:(M.hash(t,1)-.5)*1600,z:(M.hash(t,2)-.5)*1600,h:0,vx:0,vz:0,speed:0,w:0,size}; T.fillTraffic(car,30); for(let i=0;i<60;i++)T.updateTraffic(1/60,car,30);
  const g=T.agents.slice().sort((a,b)=>Math.hypot(a.x-car.x,a.z-car.z)-Math.hypot(b.x-car.x,b.z-car.z))[0]; if(!g)continue; const a=g.h+[0,Math.PI,.5,-.5,Math.PI/2,2.5][t%6],v=[5,8,12,16][t&3],off=(M.hash(t,7)-.5)*3; const s=Math.sin(a),c=Math.cos(a);
  Object.assign(car,{x:g.x-s*7+c*off,z:g.z+c*7+s*off,h:a,vx:s*v,vz:-c*v,speed:v}); const before=corner(g),h0=g.h; let hit=false,most=0;
  for(let i=0;i<60*14;i++){ car.x+=car.vx/60;car.z+=car.vz/60; const m=Math.hypot(car.vx,car.vz),k=Math.max(0,1-3/60/(m||1)); car.vx*=k;car.vz*=k; car.speed=car.vx*s-car.vz*c; if(T.updateTraffic(1/60,car,30)>0)hit=true; if(!T.agents.includes(g))break; if(!Number.isFinite(g.x+g.z+g.h+g.sx+g.sh))bad++; if(hit){ const d=corner(g); if(d<Math.min(before,0)-.05){deep=Math.max(deep,-d);} most=Math.max(most,Math.abs(Math.atan2(Math.sin(g.h-h0),Math.cos(g.h-h0)))); }
    if(i>240){car.x=1e4;} }
  if(hit){n++;maxTurn=Math.max(maxTurn,most);turnSum+=most; }
}
const turn=turnSum/n*57.3,ok=n>100&&!bad&&deep<.15&&turn>10; console.log(`${n} hits, turned ${turn.toFixed(0)} degrees on average, at most ${(maxTurn*57.3).toFixed(0)}, deepest in a wall ${deep.toFixed(2)} m${bad?', '+bad+' broken positions':''}: ${ok?'ok':'WRONG'}`); process.exit(ok?0:1);
