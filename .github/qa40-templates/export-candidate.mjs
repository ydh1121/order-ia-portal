import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {execFileSync,spawnSync} from 'node:child_process';
import {appendFileSync,readFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {checkGeneratedPaths} from './final-gates.mjs';

const repository='ydh1121/order-ia-portal';
const stagePath='.github/workflows/qa40-final-publish.yml';
const gatesPath='.github/qa40-templates/final-gates.mjs';
const stageBlob='caf9ac07f88c9224847248a37ff29adb855f9be7';
const gatesBlob='3e734d441cca00aacc5f3483a6c663bfef024628';
const hash=file=>createHash('sha256').update(readFileSync(file)).digest('hex');
const git=(...args)=>execFileSync('git',args,{encoding:'utf8'}).trim();
const api=path=>JSON.parse(execFileSync('gh',['api','repos/'+repository+'/'+path],{encoding:'utf8'}));
const read=path=>JSON.parse(readFileSync(path,'utf8'));
const oid=v=>{assert.match(v,/^[0-9a-f]{40}$/);return v;};
const digest=v=>{assert.match(v,/^[0-9a-f]{64}$/);return v;};
const runId=v=>{assert.match(v,/^[1-9][0-9]{0,19}$/);return v;};
const emit=(name,value)=>appendFileSync(process.env.GITHUB_OUTPUT,name+'='+value+'\n');
const refName=(source,tree)=>'candidate/qa40-'+oid(source).slice(0,12)+'-'+oid(tree).slice(0,12);
function input(){
  const i=read(process.env.QA40_EXPORT_INPUT);oid(i.sourceSha);oid(i.sealedTree);oid(i.stageWorkflowSha);
  runId(i.stageRunId);runId(i.stageRunAttempt);digest(i.receiptSha256);return i;
}
function attest(){
  const i=input(),run=api('actions/runs/'+i.stageRunId);
  assert.equal(run.head_repository.full_name,repository);assert.equal(run.path,stagePath);assert.equal(run.name,'Prepare and verify the exact QA40 generated candidate');
  assert.equal(run.event,'push');assert.equal(run.head_branch,'verify/qa40-final-publish');
  assert.equal(run.head_sha,i.stageWorkflowSha);assert.equal(String(run.run_attempt),i.stageRunAttempt);
  assert.equal(run.status,'completed');assert.equal(run.conclusion,'success');
  assert.equal(api('contents/'+stagePath+'?ref='+i.stageWorkflowSha).sha,stageBlob);
  assert.equal(api('contents/'+gatesPath+'?ref='+i.stageWorkflowSha).sha,gatesBlob);
  const definition=api('contents/.github/qa40-final-input.json?ref='+i.stageWorkflowSha);
  const stage=JSON.parse(Buffer.from(definition.content,'base64'));
  assert.equal(stage.mode,'stage');assert.equal(stage.sourceSha,i.sourceSha);
  const rows=api('actions/runs/'+i.stageRunId+'/attempts/'+i.stageRunAttempt+'/jobs?per_page=100').jobs;
  const state=(name,status)=>{
    const jobs=rows.filter(j=>j.name===name);assert.equal(jobs.length,1,name);
    assert.equal(jobs[0].status,'completed');assert.equal(jobs[0].conclusion,status,name);
  };
  for(const name of ['bind','build','transactions',...Array.from({length:12},(_,n)=>'history ('+(n+1)+')')])state(name,'success');
  state('official','skipped');state('save','skipped');
  const dir=process.env.QA40_STAGE_ARTIFACT,receipt=join(dir,'qa40-tree.json'),r=read(receipt);
  assert.equal(hash(receipt),i.receiptSha256);
  assert.equal(r.format,'order-qa40-generated/v1');assert.equal(r.mode,'stage');
  for(const k of ['stageRunId','stageRunAttempt','stageWorkflowSha','sourceSha','sealedTree'])assert.equal(r[k],i[k]);
  assert.equal(r.selectionRunId,stage.selectionRunId);assert.equal(r.captureRunId,stage.captureRunId);
  assert.equal(hash(join(dir,'qa40-final.patch')),digest(r.patchSha256));
  assert.ok(Number.isSafeInteger(r.changed)&&r.changed>=0);
  assert.equal(api('git/ref/heads/work/qa40').object.sha,i.sourceSha);
  const pr=api('pulls/39');assert.equal(pr.merged,true);assert.equal(pr.base.repo.full_name,repository);assert.equal(pr.base.ref,'main');
  assert.equal(pr.merge_commit_sha,oid(r.baselineSha));assert.equal(api('git/commits/'+r.baselineSha).tree.sha,oid(r.baselineTree));
  return {i,r};
}
export function materialize(i,r,patch){
  assert.equal(git('rev-parse','HEAD'),oid(i.sourceSha));
  assert.equal(git('status','--porcelain','--untracked-files=no'),'');
  assert.equal(hash(patch),digest(r.patchSha256));
  if(readFileSync(patch).length)git('apply','--cached','--binary',patch);
  assert.equal(checkGeneratedPaths(),r.changed);
  assert.equal(git('write-tree'),oid(i.sealedTree));
  if(!r.changed){assert.equal(git('rev-parse','HEAD^{tree}'),i.sealedTree);return i.sourceSha;}
  const timestamp=git('show','-s','--format=%ct',i.sourceSha)+' +0000';
  const identity={GIT_AUTHOR_NAME:'QA candidate export',GIT_AUTHOR_EMAIL:'41898282+github-actions[bot]@users.noreply.github.com',
    GIT_COMMITTER_NAME:'QA candidate export',GIT_COMMITTER_EMAIL:'41898282+github-actions[bot]@users.noreply.github.com',GIT_AUTHOR_DATE:timestamp,GIT_COMMITTER_DATE:timestamp};
  return oid(execFileSync('git',['commit-tree',i.sealedTree,'-p',i.sourceSha,'-m','Preserve verified QA40 generated tree '+i.sealedTree],{encoding:'utf8',env:{...process.env,...identity}}).trim());
}
export function createCandidateOnly(i,commit){
  const ref='refs/heads/'+refName(i.sourceSha,i.sealedTree);
  const remote=()=>git('ls-remote','--refs','origin',ref).split(/\s/)[0];
  const verify=h=>{
    oid(h);git('fetch','--quiet','--no-tags','--depth=2','origin',ref);
    assert.equal(git('rev-parse','FETCH_HEAD'),h);assert.equal(git('rev-parse',h+'^{tree}'),i.sealedTree);
    if(h!==i.sourceSha)assert.equal(git('show','-s','--format=%P',h),i.sourceSha);
    return h;
  };
  const existing=remote();if(existing)return verify(existing);
  // An empty expected ref is an atomic create-only operation. An existing ref
  // cannot move, even if it appeared after ls-remote and would fast-forward.
  const created=spawnSync('git',['push','--force-with-lease='+ref+':','origin',oid(commit)+':'+ref],{stdio:'inherit'});
  const saved=remote();if(!saved)throw Error('Candidate entry absent after create attempt, git status '+created.status);
  return verify(saved);
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
  const {i,r}=attest(),local=materialize(i,r,join(process.env.QA40_STAGE_ARTIFACT,'qa40-final.patch'));
  const command=process.argv[2];assert.ok(['check','create'].includes(command));
  const result=command==='create'?createCandidateOnly(i,local):local,name=refName(i.sourceSha,i.sealedTree);
  emit('candidateSha',result);emit('candidateRef',name);
  if(process.env.GITHUB_STEP_SUMMARY)appendFileSync(process.env.GITHUB_STEP_SUMMARY,
    'QA40 candidate `'+name+'`\n\nCommit `'+result+'`\n\nVerified tree `'+i.sealedTree+'`\n\nStage run '+i.stageRunId+', attempt '+i.stageRunAttempt+'.\n');
}
