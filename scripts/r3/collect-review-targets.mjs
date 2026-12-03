// Enumerate only review identifiers. This command never reads feedback event bodies.
import {createHash} from 'node:crypto';
import {readdir,readFile,writeFile} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {gunzipSync} from 'node:zlib';

const [baseline,output,activeFile]=process.argv.slice(2);
if(!baseline||!output)throw Error('Usage: collect-review-targets.mjs BASELINE OUTPUT [ACTIVE_TARGET_METADATA.json]');
const fromBaseline=path=>import(pathToFileURL(resolve(baseline,path)));
const [{serveR3Artifact},{catalog},{getQaSupplemental},{qaReviewHash},{createPrivateResearchAssets}]=await Promise.all([
  fromBaseline('src/server/r3-qa-page.mjs'),fromBaseline('src/server/r3-ui/catalog.gen.mjs'),
  fromBaseline('src/server/r3-qa-assets.mjs'),fromBaseline('src/server/r3-qa-review-runtime.mjs'),
  fromBaseline('tests/helpers/private-research-assets.mjs')
]);
const origin='https://order-ia-portal.pages.dev/api/ia/r3-qa/artifact';
const env={ASSETS:createPrivateResearchAssets()};
const supplemental=await getQaSupplemental();
const owners=new Map([...catalog,...supplemental.rows].map(row=>[row.id,row]));
const records=new Map(),sources={};
async function collect(label,callback){
  const sourceKeys=new Set();
  function add(release,raw){
    const {screen,state,variant,artifactHash}=raw,viewport=Number(raw.viewport),mode=raw.mode??'simple';
    if(!release||![screen,state,variant].every(value=>typeof value==='string'&&value.length>0)||
        !Number.isInteger(viewport)||viewport<=0||!['simple','detailed'].includes(mode)||!/^[a-f0-9]{64}$/.test(artifactHash))throw Error('Invalid review identifier in '+label+' '+JSON.stringify([release,screen,state,variant,viewport,mode,String(artifactHash).slice(0,70)]));
    const key=JSON.stringify([release,screen,state,variant,viewport,mode,artifactHash]);
    sourceKeys.add(key);
    if(!records.has(key))records.set(key,{release,target:{screen,state,variant,viewport,artifactHash,...(mode==='detailed'?{mode}:{})}});
  }
  await callback(add);
  sources[label]=sourceKeys.size;
}
for(const mode of ['simple','detailed']){
  const response=await serveR3Artifact(new Request(origin+'?mode='+mode),env);
  if(!response.ok)throw Error('Cannot open baseline '+mode+' catalogue');
  const {items,release}=await response.json();
  await collect('catalogue/'+mode,async add=>{
    for(const row of items){
      const owner=owners.get(row.id);
      for(const [key,artifactHash] of Object.entries(row.hashes)){
        const viewport=Number(key);
        const target={screen:row.screen,state:row.state,variant:row.variant,viewport,mode};
        add(release,{...target,artifactHash});
        const raw=row.contentHashes?.[key];
        if(raw){
          add(release,{...target,artifactHash:raw});
          if(owner?.hashes)add(release,{...target,artifactHash:await qaReviewHash(owner,raw)});
        }
      }
    }
  });
}
const fixtures=resolve(baseline,'tests/fixtures');
for(const name of (await readdir(fixtures)).sort()){
  if(!name.endsWith('.capture.json.gz')&&!/review-targets.*\.json$/.test(name))continue;
  const bytes=await readFile(join(fixtures,name));
  const file=JSON.parse(name.endsWith('.gz')?gunzipSync(bytes):bytes);
  let release=file.release;
  if(!release&&file.captures){
    if(!/^r3-reviewed-[0-9a-f]+$/.test(file.epoch))throw Error('No release metadata for '+name);
    const {epochMetadata}=await fromBaseline('src/server/r3-ui/'+file.epoch+'-history.gen.mjs');
    if(epochMetadata.commit!==file.commit||epochMetadata.tree!==file.tree||epochMetadata.epoch!==file.epoch)throw Error('Mismatched source identity for '+name);
    release=epochMetadata.release;
  }
  await collect(name,add=>{
    for(const key of Object.keys(file.captures??{})){
      const [id,viewport,artifactHash]=key.split('|'),[screen,state,variant]=id.split('/');
      add(release,{screen,state,variant,viewport,artifactHash});
    }
    for(const group of ['targetChecks','unavailableTargets','targets']){
      for(const item of file[group]??[])add(item.release??release,item.target);
    }
  });
}
if(activeFile){
  const active=JSON.parse(await readFile(activeFile));
  if(!Array.isArray(active.targets))throw Error('Active metadata must contain a targets array');
  await collect('active-target-metadata',add=>{for(const row of active.targets)add(row.release,row.target);});
}
const keys=[...records.keys()].sort();
const keySetSha256=createHash('sha256').update(keys.join('\n')).digest('hex');
const coverage={unique:keys.length,keySetSha256,sources,activeMetadata:activeFile?'supplied':'unavailable'};
await writeFile(output,JSON.stringify({coverage,targets:keys.map(key=>records.get(key))})+'\n');
console.log(JSON.stringify(coverage));
