// Empacota os modelos KayKit (CC0) em 4 arquivos GLB e gera assets/models.js
// (base64) para o jogo abrir direto em file://, sem servidor.
// Uso: npm i @gltf-transform/core@4 @gltf-transform/functions@4
//      node tools/pack_models.mjs <pasta_skeletons> <pasta_forest>
import { NodeIO } from '@gltf-transform/core';
import { mergeDocuments, dedup, prune, unpartition } from '@gltf-transform/functions';
import fs from 'node:fs';
import path from 'node:path';

const [SK, FO] = process.argv.slice(2);
const OUT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../assets');
const io = new NodeIO();

async function pack(name, files, opts = {}) {
  let doc = null;
  for (const f of files) {
    const d = await io.read(f);
    // cada arquivo vira uma cena com o nome do arquivo
    const base = path.basename(f).replace(/\.(glb|gltf)$/, '').replace('_Color1', '');
    for (const s of d.getRoot().listScenes()) s.setName(base);
    if (opts.stripMeshes) {
      for (const n of d.getRoot().listNodes()) { n.setMesh(null); n.setSkin(null); }
    }
    if (!doc) doc = d; else mergeDocuments(doc, d);
  }
  await doc.transform(dedup(), prune({ keepLeaves: true }), unpartition());
  const glb = await io.writeBinary(doc);
  fs.writeFileSync(path.join(OUT, 'models', name + '.glb'), glb);
  console.log(name, (glb.length / 1024).toFixed(0) + ' KB', doc.getRoot().listScenes().map((s) => s.getName()).join(','));
  return glb;
}

const sk = (p) => path.join(SK, p);
const fo = (p) => path.join(FO, 'Assets/gltf', p + '_Color1.gltf');
const packs = {};
// personagens com esqueleto: um arquivo cada (nomes de ossos precisam ser únicos)
for (const n of ['Minion', 'Warrior', 'Rogue', 'Mage']) packs['sk_' + n.toLowerCase()] = await pack('sk_' + n.toLowerCase(), [sk(`characters/gltf/Skeleton_${n}.glb`)]);
packs.anim_general = await pack('anim_general', [sk('Animations/gltf/Rig_Medium/Rig_Medium_General.glb')], { stripMeshes: true });
packs.anim_move = await pack('anim_move', [sk('Animations/gltf/Rig_Medium/Rig_Medium_MovementBasic.glb')], { stripMeshes: true });
packs.weapons = await pack('weapons', ['Blade', 'Axe', 'Staff', 'Shield_Small_A', 'Shield_Large_B', 'Crossbow'].map((n) => sk(`assets/gltf/Skeleton_${n}.gltf`)));
packs.forest = await pack('forest', ['Tree_1_A', 'Tree_1_B', 'Tree_2_A', 'Tree_2_C', 'Tree_3_A', 'Tree_4_A', 'Tree_4_B', 'Tree_Bare_1_A', 'Tree_Bare_2_A',
  'Bush_1_A', 'Bush_2_A', 'Bush_3_A', 'Bush_4_A', 'Rock_1_A', 'Rock_1_D', 'Rock_2_A', 'Rock_3_A', 'Rock_3_E', 'Grass_1_A', 'Grass_2_A'].map(fo));
// models.js = todos os GLB de assets/models (inclui os monstros de pack_monsters.mjs)
let js = '// gerado por tools/pack_models.mjs / pack_monsters.mjs — KayKit (Kay Lousberg) e Quaternius, CC0; w_icesword: Ice Sword por veransi7\nwindow.MODELS = {\n';
for (const f of fs.readdirSync(path.join(OUT, 'models')).filter((f) => f.endsWith('.glb')).sort()) js += ` ${f.replace('.glb', '')}: '${fs.readFileSync(path.join(OUT, 'models', f)).toString('base64')}',\n`;
js += '};\n';
fs.writeFileSync(path.join(OUT, 'models.js'), js);
console.log('models.js', (js.length / 1024).toFixed(0) + ' KB');
