import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {appendFileSync, readFileSync, writeFileSync} from 'node:fs';
import {join, resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {gunzipSync} from 'node:zlib';

const repository = 'ydh1121/order-ia-portal';
const sha = value => createHash('sha256').update(value).digest('hex');
const read = path => JSON.parse(readFileSync(path, 'utf8'));
const hex = (value, size) => {
  assert.equal(typeof value, 'string'); assert.match(value, new RegExp('^[0-9a-f]{'+size+'}$')); return value;
};
const id = value => {assert.match(value, /^[1-9][0-9]{0,19}$/); return String(value);};
const api = path => JSON.parse(execFileSync('gh', ['api','repos/'+repository+'/'+path], {encoding:'utf8'}));
const git = (...args) => execFileSync('git', args, {encoding:'utf8',maxBuffer:64*1024*1024}).trimEnd();
const compatible = (older,newer) => {
  if(older===newer)return;
  assert.equal(api('compare/'+hex(older,40)+'...'+hex(newer,40)).status,'ahead','commit must descend from the bound mark');
};
const config = () => {
  const input=read(process.env.QA40_INPUT);
  assert.ok(['stage','verified','save'].includes(input.mode));
  hex(input.sourceSha,40);id(input.selectionRunId);id(input.captureRunId);
  if(input.mode!=='stage'){hex(input.sealedSha,40);id(input.officialRunId);}
  return input;
};
function sourceRun(runId,kind,receipt) {
  const run=api('actions/runs/'+id(runId));
  const select=kind==='selection';
  const expectedPath='.github/workflows/qa40-'+(select?'select':'capture')+'-original.yml';
  assert.equal(run.event,'push');assert.equal(run.head_branch,'verify/qa40-original-'+kind);
  assert.equal(run.path,expectedPath);assert.equal(run.name,select?'Select QA40 original responses':'Capture QA39 original responses for QA40');
  assert.equal(run.head_repository.full_name,repository);
  assert.equal(run.status,'completed');assert.equal(run.conclusion,'success');
  assert.equal(run.head_sha,hex(receipt.workflowSha,40));
  assert.equal(api('contents/'+expectedPath+'?ref='+run.head_sha).sha,hex(receipt.workflowBlobSha,40));
  // These exact two reviewed workflows can emit a receipt for this template.
  assert.equal(receipt.workflowBlobSha,select?'ce7da3c9d7b0710ed5b450c7031e3dd745161ea0':'68f70e7c9f871e4b9099bea42ebf4a42633c0654');
}
const scopePath = () => join(process.env.RUNNER_TEMP,'qa40-scope.json');
const receipt = () => read(join(process.env.CAPTURE,'qa40-capture-receipt.json'));
const names = ['r1-e8e12588-history','r3-af5ece3e-history'].flatMap(n=>['index','fragments'].map(s=>n+'-'+s+'.bin'));
function bind() {
  const c=config(),selectPath=join(process.env.SELECT,'qa40-selection-receipt.json');
  const s=read(selectPath),r=receipt(),pr=api('pulls/39');
  assert.equal(pr.merged,true);assert.equal(pr.base.ref,'main');assert.equal(pr.base.repo.full_name,repository);
  const base=hex(pr.merge_commit_sha,40),tree=hex(api('git/commits/'+base).tree.sha,40);
  assert.equal(s.format,'order-qa40-selection/v1');assert.equal(r.format,'order-qa40-capture/v1');
  assert.equal(s.baselineSha,base);assert.equal(s.baselineTree,tree);assert.equal(s.shards?.length,12);
  let classified=s.captureCount;
  for(const key of ['unchanged','previouslyUnavailable','verifiedArchivedApplications']){assert.ok(Number.isSafeInteger(s[key])&&s[key]>=0);classified+=s[key];}
  assert.equal(classified,s.scopeCount);
  s.shards.forEach((part,index)=>{
    assert.equal(part.part,index+1);assert.equal(part.count,Math.floor((index+1)*s.scopeCount/12)-Math.floor(index*s.scopeCount/12));
    for(const key of ['sliceSha256','summarySha256','changesSha256'])hex(part[key],64);
  });
  assert.equal(s.selectionRunId,String(c.selectionRunId));assert.equal(r.captureRunId,String(c.captureRunId));
  for(const key of ['baselineSha','baselineTree','candidateSha','scopeCount','scopeSha256','captureCount','targetsSha256','selectionRunId'])assert.equal(r[key],s[key]);
  assert.ok(Number.isSafeInteger(s.scopeCount)&&s.scopeCount>0&&Number.isSafeInteger(s.captureCount)&&s.captureCount>=0&&s.captureCount<=s.scopeCount);
  assert.equal(hex(r.selectionReceiptSha256,64),sha(readFileSync(selectPath)));
  assert.equal(hex(s.targetsSha256,64),sha(readFileSync(join(process.env.SELECT,'qa40-targets.json'))));
  assert.equal(hex(r.patchSha256,64),sha(readFileSync(join(process.env.CAPTURE,'qa40-capture.patch'))));
  hex(s.scopeSha256,64);hex(s.candidateSha,40);
  sourceRun(c.selectionRunId,'selection',s);sourceRun(c.captureRunId,'capture',r);
  assert.equal(api('git/ref/heads/work/qa40').object.sha,c.sourceSha,'work head changed; renew the binding');
  compatible(base,s.candidateSha);compatible(s.candidateSha,c.sourceSha);
  compatible(base,api('git/ref/heads/main').object.sha);
  if(r.captureCount){
    assert.equal(r.modulePath,'src/server/r3-ui/r3-reviewed-pr40-history.gen.mjs');
    assert.equal(r.manifestPath,'tests/fixtures/reviewed-pr40-'+base.slice(0,8)+'.capture.json.gz');
    hex(r.moduleSha256,64);hex(r.manifestSha256,64);
  }else{
    assert.equal(readFileSync(join(process.env.CAPTURE,'qa40-capture.patch')).length,0);
    for(const k of ['modulePath','manifestPath','moduleSha256','manifestSha256'])assert.equal(r[k],null);
  }
  const archive=api('git/commits/'+hex(r.archiveCommit,40));assert.equal(archive.tree.sha,hex(r.archiveTree,40));
  if(r.captureCount){
    assert.equal(archive.parents.length,1);assert.equal(archive.parents[0].sha,s.candidateSha);
    const change=api('compare/'+s.candidateSha+'...'+r.archiveCommit);
    assert.equal(change.status,'ahead');assert.equal(change.ahead_by,1);
    assert.deepEqual(change.files.map(f=>[f.status,f.filename]).sort(),[['added',r.modulePath],['added',r.manifestPath]].sort());
  }else assert.equal(r.archiveCommit,s.candidateSha);
  compatible(r.archiveCommit,c.sourceSha);
  if(c.mode!=='stage') {
    const check=api('git/commits/'+c.sealedSha);
    if(c.sourceSha!==c.sealedSha){assert.equal(check.parents.length,1);assert.equal(check.parents[0].sha,c.sourceSha);}
  }
  for(const [k,v] of Object.entries({base,source:c.sourceSha,mode:c.mode,sealed:c.sealedSha||'',selection:c.selectionRunId,capture:c.captureRunId}))appendFileSync(process.env.GITHUB_OUTPUT,k+'='+v+'\n');
}
async function sources() {
  const r=receipt();
  if(r.captureCount){
    assert.equal(sha(readFileSync(r.modulePath)),r.moduleSha256);assert.equal(sha(readFileSync(r.manifestPath)),r.manifestSha256);
    const m=JSON.parse(gunzipSync(readFileSync(r.manifestPath)));
    assert.equal(m.commit,r.baselineSha);assert.equal(m.tree,r.baselineTree);assert.equal(m.targetChecks.length,r.captureCount);
  }
  const scopes=read(scopePath()),baseline=read(join(process.env.RUNNER_TEMP,'qa40-base-scope.json'));
  const key=({release,target:t})=>JSON.stringify([release,t.screen,t.state,t.variant,t.viewport,t.mode??'simple',t.artifactHash]);
  const set=new Set(baseline.targets.map(key));
  assert.equal(set.size,baseline.targets.length);assert.equal(sha([...set].sort().join('\n')),baseline.coverage.keySetSha256);
  const load=path=>import(pathToFileURL(resolve(process.env.BASELINE_DIR||'../baseline',path)));
  const [{catalog,release},{getQaSupplemental},{approvedHash},{approvedWidths},{qaReviewHash}]=await Promise.all([
    load('src/server/r3-ui/catalog.gen.mjs'),load('src/server/r3-qa-assets.mjs'),load('src/server/r3-ui/approved-width.mjs'),
    load('src/server/r3-ui/approved-width-list.mjs'),load('src/server/r3-qa-review-runtime.mjs')]);
  const supplemental=await getQaSupplemental();
  for(const [rows,extra] of [[catalog,false],[supplemental.rows,true]])for(const row of rows)for(const viewport of approvedWidths){
    const raw=extra?supplemental.documents.get(row.id)?.hashes?.[viewport]:await approvedHash(row,viewport,'current');
    if(!raw)continue;
    for(const artifactHash of [raw,await qaReviewHash(row,raw)])set.add(key({release,target:{...row,viewport,artifactHash:hex(artifactHash,64)}}));
  }
  const ids=scopes.targets.map(key),complete=[...set].sort();
  assert.deepEqual(ids,complete);assert.equal(sha(complete.join('\n')),r.scopeSha256);
  assert.equal(scopes.coverage.keySetSha256,r.scopeSha256);assert.equal(ids.length,r.scopeCount);
}
function oldFiles() {
  const baseline=process.env.BASE,src=process.env.SOURCE;
  const entries=ref=>new Map(git('ls-tree','-r','-z',ref,'--','public/ia/research-releases','tests/fixtures').split('\0').filter(Boolean).map(s=>{
    const x=s.indexOf('\t');return [s.slice(x+1),s.slice(0,x)];
  }).filter(([name])=>name.startsWith('public/')||name.endsWith('.capture.json.gz')));
  const candidate=entries(src);
  for(const [name,descriptor] of entries(baseline))assert.equal(candidate.get(name),descriptor,'changed immutable '+name);
}
export function checkGeneratedPaths() {
  const paths=git('diff','--cached','--name-status','-z','--no-renames').split('\0');if(paths.at(-1)==='')paths.pop();
  for(let i=0;i<paths.length;i+=2){
    const [status,name]=paths.slice(i,i+2);
    const code=/^src\/server\/(?:[\w-]+\/)*[\w-]+\.gen\.mjs$/.test(name);
    const immutable=/^public\/ia\/research-releases\/(?:[a-f0-9]{64}\.json\.gz|[a-f0-9]{64}\/(?:index|shell|\d+)\.bin|qa-catalog\/[a-f0-9]{64}\.json|(?:qa-shell|r1-recorded|reviewed-recorded)\/[a-f0-9]{64}\.json\.gz)$/.test(name);
    const privateBin=names.some(n=>name==='src/server/r3-ui/epoch-binary/'+n);
    assert.ok(code&&['M','A'].includes(status)||(immutable||privateBin)&&status==='A','unexpected generated change '+status+' '+name);
  }
  const index=new Map(git('ls-files','--stage','-z').split('\0').filter(Boolean).map(row=>{const i=row.indexOf('\t');return [row.slice(i+1),row.slice(0,i).split(' ')[0]];}));
  for(let n=1;n<paths.length;n+=2)assert.equal(index.get(paths[n]),'100644','expected a regular generated file: '+paths[n]);
  return paths.length/2;
}
function generated() {
  const changed=checkGeneratedPaths();
  const tree=git('write-tree'),c=config();
  if(c.mode!=='stage')assert.equal(tree,git('rev-parse',c.sealedSha+'^{tree}'),'official candidate is not the independently rebuilt tree');
  const r=receipt();
  writeFileSync(join(process.env.RUNNER_TEMP,'qa40-tree.json'),JSON.stringify({format:'order-qa40-generated/v1',mode:c.mode,sourceSha:c.sourceSha,sealedTree:tree,baselineSha:r.baselineSha,baselineTree:r.baselineTree,scopeCount:r.scopeCount,scopeSha256:r.scopeSha256,captureCount:r.captureCount,selectionRunId:r.selectionRunId,captureRunId:r.captureRunId,stageRunId:process.env.GITHUB_RUN_ID,stageRunAttempt:process.env.GITHUB_RUN_ATTEMPT,stageWorkflowSha:process.env.GITHUB_SHA,patchSha256:sha(readFileSync(join(process.env.RUNNER_TEMP,'qa40-final.patch'))),changed})+'\n');
}
async function multipart(file) {
  const bytes=readFileSync(file),first=bytes.indexOf('\r\n'),boundary=bytes.toString('ascii',2,first);
  assert.ok(first>2&&first<200&&bytes.toString('ascii',0,2)==='--');
  const parts=await new Response(bytes,{headers:{'Content-Type':'multipart/form-data; boundary='+boundary}}).formData();
  const uploaded=new Map();
  for(const [,part] of parts)if(typeof part!=='string')uploaded.set(sha(Buffer.from(await part.arrayBuffer())),part.name);
  for(const name of names)assert.ok(uploaded.has(sha(readFileSync('src/server/r3-ui/epoch-binary/'+name))),'missing private Worker part '+name);
  console.log('Verified raw multipart and four private binary bodies',bytes.length);
}
async function originals(shard) {
  const r=receipt();
  const fixtures=['tests/fixtures/reviewed-pr39-e98ff006.capture.json.gz','tests/fixtures/reviewed-pr39-authored-e98ff006.capture.json.gz',
    ...(r.captureCount?[r.manifestPath]:[])];
  const get=path=>import(pathToFileURL(resolve(path)));
  const {serveDeliveredQaArtifact,isDeliveredReviewTarget}=await get('src/server/r3-qa-delivery.mjs');
  const {createPrivateResearchAssets}=await get('tests/helpers/private-research-assets.mjs');
  const env={ASSETS:createPrivateResearchAssets()},origin='https://order-ia-portal.pages.dev';
  for(const file of fixtures){
    const {targetChecks}=JSON.parse(gunzipSync(readFileSync(file)));
    const rows=targetChecks.slice(Math.floor((shard-1)*targetChecks.length/12),Math.floor(shard*targetChecks.length/12));
    for(const {target,release,sourceResponseSha256} of rows){
      const url=new URL('/api/ia/r3-qa/artifact',origin);url.search=new URLSearchParams({id:[target.screen,target.state,target.variant].join('/'),width:String(target.viewport),version:'recorded',artifactHash:target.artifactHash,...(target.mode?{mode:target.mode}:{})});
      const response=await serveDeliveredQaArtifact(new Request(url),env);
      assert.equal(response.status,200);assert.equal(sha(await response.text()),sourceResponseSha256);
      assert.equal(await isDeliveredReviewTarget(target,release,env,origin),true);
    }
    console.log('Private replay bodies verified',file,rows.length);
  }
}
function official() {
  const c=config(),run=api('actions/runs/'+id(c.officialRunId));
  assert.equal(run.workflow_id,api('actions/workflows/ia-r3-checks.yml').id);
  assert.equal(run.head_repository.full_name,repository);assert.equal(run.path,'.github/workflows/ia-r3-checks.yml');
  assert.equal(run.head_sha,c.sealedSha);assert.equal(run.status,'completed');assert.equal(run.conclusion,'success');
  assert.ok(['workflow_dispatch','pull_request','push'].includes(run.event));
  if(run.event==='pull_request')assert.ok(run.pull_requests.some(p=>p.base.ref==='main'&&p.head.sha===c.sealedSha));
  const jobs=api('actions/runs/'+run.id+'/attempts/'+run.run_attempt+'/jobs?per_page=100');
  const required=['ia','Onboarding, auth returns and source art','Standalone research app and R1 integration','R1 actual workspace and controlled states','Product logo and account motion','Motion 21 and Gooey browser frames','Product forms, navigation and admin workflows'];
  for(const name of required){const m=jobs.jobs.filter(j=>j.name===name);assert.equal(m.length,1,name);assert.equal(m[0].status,'completed');assert.equal(m[0].conclusion,'success',name);}
  console.log('Seven official gates passed for',run.head_sha,'run',run.id,'attempt',run.run_attempt);
}
const [command,arg]=process.argv.slice(2);
if(process.argv[1] && import.meta.url===pathToFileURL(resolve(process.argv[1])).href)switch(command){
case 'bind':bind();break;
case 'scope-and-capture':await sources();break;
case 'immutable':oldFiles();break;
case 'generated':generated();break;
case 'multipart':await multipart(arg);break;
case 'originals':assert.ok(+arg>=1&&+arg<=12&&Number.isInteger(+arg));await originals(+arg);break;
case 'official':official();break;
default:throw Error('Unrecognized release gate');
}
