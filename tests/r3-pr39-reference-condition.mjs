// Exercise the raw Node reference and the Worker condition in separate processes.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {gunzipSync} from 'node:zlib';
import {createPrivateResearchAssets} from './helpers/private-research-assets.mjs';
import {createReviewedEpochReader,isReviewedEpochTarget,readReviewedEpochArtifact} from '../src/server/r3-qa-epoch-history.mjs';
import {isR3ReviewTarget,serveR3Artifact} from '../src/server/r3-qa-page.mjs';
import * as previous from '../src/server/r3-ui/r3-af5ece3e-history.gen.mjs';
import * as publishedPr34 from '../src/server/r3-ui/r3-reviewed-pr34-history.gen.mjs';
import * as publishedPr39 from '../src/server/r3-ui/r3-reviewed-pr39-history.gen.mjs';
import * as authoredPr39 from '../src/server/r3-ui/r3-reviewed-pr39-authored-history.gen.mjs';
import {createPr39Archives} from '#reviewed-pr39';

const branch=process.argv[2];
if(!['node','worker'].includes(branch))throw Error('Pass node or worker (node --conditions=workerd).');
assert.ok(import.meta.resolve('#reviewed-pr39').endsWith('/reviewed-pr39-'+branch+'.mjs'));
const base=createReviewedEpochReader(publishedPr34,createReviewedEpochReader(previous));
const sources=[
  {archive:publishedPr39,file:'reviewed-pr39-e98ff006.capture.json.gz'},
  {archive:authoredPr39,file:'reviewed-pr39-authored-e98ff006.capture.json.gz'}
];
const readers=createPr39Archives(createReviewedEpochReader,base);
const origin='https://order-ia-portal.pages.dev';
const env=branch==='worker'?{ASSETS:createPrivateResearchAssets()}:undefined;
for(const group of sources){
  const capture=JSON.parse(gunzipSync(await readFile(new URL('./fixtures/'+group.file,import.meta.url))));
  group.rows=capture.targetChecks;
  assert.equal(group.rows.length,group.archive.epochMetadata.recordCount);
  assert.equal(capture.commit,group.archive.epochMetadata.commit);
  assert.equal(capture.tree,group.archive.epochMetadata.tree);
  if(branch==='worker'){
    const {target}=group.rows[0],id=[target.screen,target.state,target.variant].join('/');
    const invalid={ASSETS:{fetch:async()=>new Response('wrong bytes')}};
    await assert.rejects(readReviewedEpochArtifact(id,target.viewport,target.artifactHash,invalid,origin));
  }
}
let verified=0;
for(const [index,{archive,rows}] of sources.entries()){
  const reader=createReviewedEpochReader(archive,base);
  for(const i of [0,Math.floor(rows.length/2),rows.length-1]){
    const {target,release,sourceResponseSha256}=rows[i];
    const id=[target.screen,target.state,target.variant].join('/'),width=target.viewport,hash=target.artifactHash;
    const expected=await reader.artifact(id,width,hash);
    assert.equal(createHash('sha256').update(JSON.stringify(expected.artifact)).digest('hex'),sourceResponseSha256);
    assert.equal(await readers[index].target(target,release,env,origin),true);
    assert.equal(await readers[1-index].target(target,release,env,origin),false);
    assert.equal(await isReviewedEpochTarget(target,release,env,origin),true);
    assert.equal(await isR3ReviewTarget(target,release,env,origin),true);
    const got=await readReviewedEpochArtifact(id,width,hash,env,origin);
    assert.deepEqual(got,{...expected,exactResponse:true});
    const url=new URL('/api/ia/r3-qa/artifact',origin);
    url.search=new URLSearchParams({id,width:String(width),artifactHash:hash,version:'recorded'});
    const response=await serveR3Artifact(new Request(url),env);
    assert.equal(response.status,200);
    assert.equal(createHash('sha256').update(await response.text()).digest('hex'),sourceResponseSha256);
    verified++;
  }
}
console.log(JSON.stringify({branch,sourceCounts:sources.map(s=>s.rows.length),verified}));
