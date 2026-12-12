import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {resolve,join} from 'node:path';
import {pathToFileURL} from 'node:url';
const [baseline,input,output]=process.argv.slice(2);
const previous=JSON.parse(readFileSync(input));
const key=({target:t,release})=>JSON.stringify([release,t.screen,t.state,t.variant,t.viewport,t.mode??'simple',t.artifactHash]);
const records=new Map(previous.targets.map(t=>[key(t),t]));
const load=p=>import(pathToFileURL(join(resolve(baseline),p)));
const [{catalog,release},{getQaSupplemental},{approvedHash},{approvedWidths},{qaReviewHash}]=await Promise.all(['src/server/r3-ui/catalog.gen.mjs','src/server/r3-qa-assets.mjs','src/server/r3-ui/approved-width.mjs','src/server/r3-ui/approved-width-list.mjs','src/server/r3-qa-review-runtime.mjs'].map(load));
const extra=await getQaSupplemental();
for(const [rows,supplemental] of [[catalog,false],[extra.rows,true]])for(const row of rows)for(const viewport of approvedWidths){
 const raw=supplemental?extra.documents.get(row.id)?.hashes?.[viewport]:await approvedHash(row,viewport,'current');if(!raw)continue;
 for(const artifactHash of [raw,await qaReviewHash(row,raw)]){ const {screen,state,variant}=row;const t={release,target:{screen,state,variant,viewport,artifactHash}};records.set(key(t),t);}
}
const keys=[...records.keys()].sort();const coverage={...previous.coverage,unique:keys.length,keySetSha256:createHash('sha256').update(keys.join('\n')).digest('hex')};
writeFileSync(output,JSON.stringify({coverage,targets:keys.map(k=>records.get(k))}));console.log(keys.length,coverage.keySetSha256);
