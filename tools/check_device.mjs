// Real names of graphics chips and the quality each must get.   node tools/check_device.mjs
import { strict as assert } from 'node:assert'; import { tier } from '../js/device.js';
const pc = { cores: 12, memory: 8 }, phone = { touch: true, cores: 8, memory: 4 }, D = s => `ANGLE (X, ${s} Direct3D11 vs_5_0 ps_5_0, D3D11)`;
for (const [gpu, to, on = pc] of [
  [D('Intel(R) UHD Graphics 620 (0x00003EA0)'), 2], [D('Intel(R) HD Graphics 4000'), 2], [D('Intel(R) Iris(R) Plus Graphics'), 2], [D('Intel(R) Iris(R) Xe Graphics (0x00009A49)'), 1], [D('Intel(R) Arc(TM) Graphics'), 1], ['Mesa Intel(R) UHD Graphics 620 (KBL GT2)', 2], ['Intel(R) HD Graphics 400', 2],
  [D('AMD Radeon(TM) Graphics (0x00001638)'), 2], [D('AMD Radeon(TM) Vega 8 Graphics'), 2], [D('AMD Radeon(TM) R5 Graphics'), 2], [D('AMD Radeon 780M Graphics'), 1], [D('AMD Radeon RX 6700 XT'), 0], [D('NVIDIA GeForce MX250'), 2], [D('NVIDIA GeForce GT 730'), 2], [D('NVIDIA GeForce 940MX'), 2], [D('NVIDIA GeForce GTX 1050 Ti'), 1], [D('NVIDIA GeForce RTX 3060'), 0], [D('NVIDIA GeForce GTX 1660'), 0], ['NVIDIA GeForce GTX 980, or similar', 0],
  ['ANGLE (Apple, ANGLE Metal Renderer: Apple M4 Pro, Unspecified Version)', 0], ['Apple GPU', 0], ['', 0], ['ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero)), SwiftShader driver)', 3], [D('Microsoft Basic Render Driver'), 3], ['', 2, { cores: 4 }],
  ['Adreno 610', 3, phone], ['Adreno(TM) 610', 3, phone], ['Mali-G57MC2', 3, phone], ['Mali G57 MC2', 3, phone], ['Adreno 620', 2, phone], ['Mali-G510', 2, phone],
  ['Mali-G52 MC2', 3, phone], ['ANGLE (ARM, Mali-G57, OpenGL ES 3.2)', 3, phone], ['Mali-G715', 2, phone], ['Adreno (TM) 610', 3, phone], ['Adreno (TM) 740', 2, phone], ['PowerVR Rogue GE8320', 3, phone], ['Apple GPU', 2, { touch: true, cores: 4 }], ['Mali-G715', 3, { touch: true, memory: 2 }],
]) assert.equal(tier({ gpu, ...on }), to, gpu + ' ' + JSON.stringify(on));
assert.equal(tier({ least: 1 }), 1); assert.equal(tier({ least: 3 }), 3); assert.equal(tier({ want: 'full', touch: true, least: 3 }), 0); assert.equal(tier({ want: 'low', least: 3 }), 3); assert.equal(tier({ want: 'med' }), 1); console.log('ok');
