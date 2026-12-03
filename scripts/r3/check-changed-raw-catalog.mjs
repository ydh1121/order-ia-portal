import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {gunzipSync} from 'node:zlib';

const [beforeRoot,afterRoot,output] = process.argv.slice(2);
const from=(root,path)=>import(pathToFileURL(resolve(root,path)));
async function catalogue(root) {
  const [{serveR3Artifact},{qaReviewHash},{catalog},{getQaSupplemental},{createPrivateResearchAssets}]=await Promise.all([
    from(root,'src/server/r3-qa-page.mjs'),from(root,'src/server/r3-qa-review-runtime.mjs'),
    from(root,'src/server/r3-ui/catalog.gen.mjs'),from(root,'src/server/r3-qa-assets.mjs'),
    from(root,'tests/helpers/private-research-assets.mjs')]);
  const env={ASSETS:createPrivateResearchAssets()};
  const owners=new Map([...catalog,...(await getQaSupplemental()).rows].map(r=>[r.id,r]));
  return {owners,qaReviewHash,async read(mode){
    const response=await serveR3Artifact(new Request('https://order-ia-portal.pages.dev/api/ia/r3-qa/artifact?mode='+mode),env);
    assert.equal(response.status,200);
    const {items,release}=await response.json(); assert.ok(items.length>0); return {items,release};
  }};
}
const old=await catalogue(beforeRoot),next=await catalogue(afterRoot);
const covered=JSON.parse(gunzipSync(readFileSync(resolve(afterRoot,'tests/fixtures/reviewed-pr39-e98ff006.capture.json.gz')))).targetChecks;
assert.equal(covered.length,5420);
const key=(target,release)=>[release,target.screen,target.state,target.variant,target.viewport,target.mode||'simple',target.artifactHash].join('|');
const archived=new Set(covered.map(x=>key(x.target,x.release)));
const targets=new Map(),stats={};
for(const mode of ['simple','detailed']) {
  const prior=await old.read(mode),current=await next.read(mode);
  const updated=new Map(current.items.map(r=>[r.id,r]));
  let compared=0,changed=0;const changedRows=new Set(),changedWidths=new Set();
  for(const row of prior.items){
    const newRow=updated.get(row.id),owner=old.owners.get(row.id);
    for(const [width,raw] of Object.entries(row.contentHashes??{})){
      compared++;
      if(newRow?.contentHashes?.[width]===raw)continue;
      changed++;changedRows.add(row.id);changedWidths.add(width);
      const hashes=new Set([raw,row.hashes?.[width]]);
      if(owner?.hashes)hashes.add(await old.qaReviewHash(owner,raw));
      for(const artifactHash of hashes){
        if(!artifactHash)continue;
        const target={screen:row.screen,state:row.state,variant:row.variant,viewport:Number(width),mode,artifactHash};
        targets.set(key(target,prior.release),{target,release:prior.release});
      }
    }
  }
  stats[mode]={compared,changed,rows:changedRows.size,widths:[...changedWidths]};
}
const summary={modes:stats,targets:targets.size,alreadyArchived:[...targets.keys()].filter(k=>archived.has(k)).length};
console.log(JSON.stringify(summary));writeFileSync(output,JSON.stringify({coverage:summary,targets:[...targets.values()]}));
