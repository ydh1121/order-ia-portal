// Wrangler accepts data modules as ArrayBuffers. The original epochs remain the authored
// archive for Node tooling. Copy their existing gzip bytes, without recompression.
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {Buffer} from 'node:buffer';
const check=process.argv[2]==='--check';
if(process.argv.length!==(check?3:2))throw Error('Usage: node scripts/r3/build-epoch-binaries.mjs [--check]');
const root=new URL('../../src/server/r3-ui/',import.meta.url);
const directory=new URL('epoch-binary/',root);
const inputs=[{"binding":"r1Epoch","name":"r1-e8e12588-history"},{"binding":"rework09Epoch","name":"r3-af5ece3e-history"},{"binding":"release11Epoch","name":"r3-a36b41e2-history"}];
async function emit(path,content){
  const want=Buffer.from(content);
  if(check){
    const actual=await readFile(path);
    if(!actual.equals(want))throw Error('Reviewed data module is stale: '+path.pathname);
  }else await writeFile(path,want);
}
function renderer(epochs){
  const imports=[],exports=[];
  for(const {binding,name,metadata} of epochs){
    imports.push(`import ${binding}Index from './epoch-binary/${name}-index.bin';`);
    imports.push(`import ${binding}Fragments from './epoch-binary/${name}-fragments.bin';`);
    exports.push(`export const ${binding} = {epochMetadata: ${JSON.stringify(metadata)}, epochIndexGzip: ${binding}Index, epochFragmentsGzip: ${binding}Fragments};`);
  }
  return '// Generated from the immutable reviewed snapshots by scripts/r3/build-epoch-binaries.mjs.\n'+imports.join('\n')+'\n\n'+exports.join('\n')+'\n';
}
if(!check)await mkdir(directory,{recursive:true});
const metadata=[];
for(const {binding,name} of inputs){
  const original=await import(new URL(name+'.gen.mjs',root));
  await emit(new URL(name+'-index.bin',directory),Buffer.from(original.epochIndexGzip,'base64'));
  await emit(new URL(name+'-fragments.bin',directory),Buffer.from(original.epochFragmentsGzip,'base64'));
  metadata.push({binding,name,metadata:original.epochMetadata});
}
await emit(new URL('review-epoch-worker.gen.mjs',root),renderer(metadata));
console.log('Verified '+inputs.length+' immutable epoch indices and fragment streams.');
