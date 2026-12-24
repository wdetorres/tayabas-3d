// Falling rain: one batch of thin streaks in a box that travels with the camera, wrapped so it never runs out.
import * as THREE from 'three';
import { AIR, NOW } from './light.js';
let mesh; const cam = { value: new THREE.Vector3() }, go = { value: new THREE.Vector3() };
export function initRain(scene, low) {
  const n = low ? 1800 : 11000, g = new THREE.InstancedBufferGeometry(), seed = new Float32Array(n * 4); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.instanceCount = n;
  for (let i = 0; i < n * 4; i++) seed[i] = (Math.sin(i * 127.1 + 3.7) * 43758.5453 % 1 + 1) % 1; g.setAttribute('seed', new THREE.InstancedBufferAttribute(seed, 4));
  mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uCam: cam, uGo: go, uTime: AIR.uTime, uHz: AIR.uHz, uSunCol: AIR.uSunCol, uNight: AIR.uNight },
    vertexShader: `attribute vec4 seed; uniform vec3 uCam,uGo; uniform float uTime; varying vec2 q; varying float a;
      void main(){ vec3 B=vec3(26.,16.,26.), v=vec3(.9,-8.2-2.*seed.w,.35); vec3 p=mod(seed.xyz*B+v*uTime-uCam,B)-B*.5+uCam; vec3 along=normalize(v-uGo)*(.16+.016*length(v-uGo))*(.8+seed.w*.7), to=p-uCam; float d=length(to);
        vec3 side=normalize(cross(along,to))*max(.0022,d*.00075); q=position.xy; a=smoothstep(.6,2.2,d)*(1.-smoothstep(7.,13.,d)); gl_Position=projectionMatrix*viewMatrix*vec4(p+along*position.y+side*position.x,1.); }`,
    fragmentShader: 'varying vec2 q; varying float a; uniform vec3 uHz; uniform float uNight; void main(){ float k=max(0.,1.-q.x*q.x)*smoothstep(0.,.3,q.y)*(1.-smoothstep(.6,1.,q.y)); gl_FragColor=vec4(uHz*1.2+uNight*.12,clamp(k*a*.42,0.,1.)); }' }));
  mesh.frustumCulled = false; mesh.renderOrder = 60; mesh.visible = false; scene.add(mesh);
}
export function updateRain(camera, vx, vz) { mesh.visible = NOW.falling > 0; cam.value.copy(camera.position); go.value.set(vx, 0, vz); }
