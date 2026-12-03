// Empacota monstros do Quaternius "Ultimate Monsters" (CC0) — um GLB por monstro com suas
// animações (só as usadas), malha quantizada — e regrava assets/models.js com todos os GLB.
// Uso: node tools/pack_monsters.mjs <pasta com os .gltf escolhidos>
import { NodeIO } from '@gltf-transform/core';
import { dedup, prune, resample, quantize } from '@gltf-transform/functions';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import fs from 'node:fs'; import path from 'node:path';
const [SRC] = process.argv.slice(2);
const OUT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../assets/models');
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
fs.mkdirSync(OUT, { recursive: true });
for (const f of fs.readdirSync(SRC).filter(f => f.endsWith('.gltf'))) {
  const doc = await io.read(path.join(SRC, f));
  const name = f.replace('.gltf', '');
  for (const s of doc.getRoot().listScenes()) s.setName('q_' + name);
  for (const a of doc.getRoot().listAnimations()) a.setName(a.getName().replace(/^.*\|/, ''));
  const KEEP = /^(Idle|Walk|Run|Punch|Weapon|HitReact|Death|Flying_Idle|Fast_Flying|Headbutt)$/;
  for (const a of doc.getRoot().listAnimations()) if (!KEEP.test(a.getName())) a.dispose();
  await doc.transform(resample(), dedup(), prune(), quantize({ quantizePosition: 14, quantizeNormal: 8, quantizeTexcoord: 12 }));
  const bin = await io.writeBinary(doc);
  fs.writeFileSync(path.join(OUT, 'q_' + name + '.glb'), bin);
  console.log(name, (bin.length / 1024 | 0) + 'KB');
}

// models.js = todos os GLB de assets/models em base64
let js = '// gerado por tools/pack_models.mjs / pack_monsters.mjs — KayKit (Kay Lousberg) e Quaternius, CC0; w_icesword: Ice Sword por veransi7\nwindow.MODELS = {\n';
for (const f of fs.readdirSync(OUT).filter((f) => f.endsWith('.glb')).sort()) js += ` ${f.replace('.glb', '')}: '${fs.readFileSync(path.join(OUT, f)).toString('base64')}',\n`;
js += '};\n';
fs.writeFileSync(path.join(OUT, '..', 'models.js'), js);
console.log('models.js', (js.length / 1024).toFixed(0) + ' KB');
