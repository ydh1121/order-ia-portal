import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {execFileSync,spawnSync} from 'node:child_process';
import {mkdtempSync,writeFileSync,readFileSync,mkdirSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {tmpdir} from 'node:os';
const root=mkdtempSync(join(tmpdir(),'qa40-export-')),work=join(root,'wc'),remote=join(root,'local-only.git'),stage=join(root,'stage');
mkdirSync(work);mkdirSync(stage);
const command=resolve('.github/qa40-templates/export-candidate.mjs');
const shell=(args,cwd=work)=>execFileSync('git',args,{cwd,encoding:'utf8'}).trim();
const sha=bytes=>createHash('sha256').update(bytes).digest('hex'),json=(p,v)=>writeFileSync(p,JSON.stringify(v));
const env={...process.env,QA40_EXPORT_INPUT:join(root,'export.json'),QA40_STAGE_ARTIFACT:stage,GITHUB_OUTPUT:join(root,'output'),PATH:root+':'+process.env.PATH,STUB:join(root,'api.json')};
delete env.GH_TOKEN;delete env.GITHUB_TOKEN;
writeFileSync(join(root,'gh'),'#!/usr/bin/env node\nconst db=JSON.parse(require("node:fs").readFileSync(process.env.STUB));if(process.argv[2]!=="api"||!db[process.argv[3]])process.exit(3);console.log(JSON.stringify(db[process.argv[3]]));',{mode:0o755});
shell(['init','-q','-b','main']);shell(['config','user.email','test@example.invalid']);shell(['config','user.name','synthetic']);
writeFileSync(join(work,'initial'),'seed');shell(['add','initial']);shell(['commit','-qm','synthetic baseline']);
const source=shell(['rev-parse','HEAD']),baselineTree=shell(['rev-parse','HEAD^{tree}']);shell(['branch','work/qa40',source]);
shell(['clone','--bare','-q',work,remote],root);shell(['remote','add','origin',remote]);
const stageConfig={mode:'stage',sourceSha:source,selectionRunId:'10',captureRunId:'11'};
const inp={stageRunId:'19',stageRunAttempt:'2',stageWorkflowSha:'d'.repeat(40),sourceSha:source};
const db={},repo='ydh1121/order-ia-portal',put=(p,v)=>db['repos/'+repo+'/'+p]=v;
const targetFile='.github/workflows/qa40-final-publish.yml',gateFile='.github/qa40-templates/final-gates.mjs';
const targetBlob=shell(['hash-object',resolve('.github/qa40-templates/final-publish.yml')]);
const gateBlob=shell(['hash-object',resolve(gateFile)]);
put('contents/'+targetFile+'?ref='+inp.stageWorkflowSha,{sha:targetBlob});put('contents/'+gateFile+'?ref='+inp.stageWorkflowSha,{sha:gateBlob});
function stageMode(v){put('contents/.github/qa40-final-input.json?ref='+inp.stageWorkflowSha,{content:Buffer.from(JSON.stringify({...stageConfig,mode:v})).toString('base64')});}
stageMode('stage');
const run={head_repository:{full_name:repo},name:'Prepare and verify the exact QA40 generated candidate',path:targetFile,event:'push',head_branch:'verify/qa40-final-publish',head_sha:inp.stageWorkflowSha,run_attempt:2,status:'completed',conclusion:'success'};
put('actions/runs/19',run);
const jobs=['bind','build','transactions',...Array.from({length:12},(_,i)=>'history ('+(i+1)+')'),'official','save'].map(name=>({name,status:'completed',conclusion:['official','save'].includes(name)?'skipped':'success'}));
put('actions/runs/19/attempts/2/jobs?per_page=100',{jobs});put('git/ref/heads/work/qa40',{object:{sha:source}});put('pulls/39',{merged:true,base:{repo:{full_name:repo},ref:'main'},merge_commit_sha:source});put('git/commits/'+source,{tree:{sha:baselineTree}});
function bindReceipt(){
 const tree=shell(['write-tree']),patch=execFileSync('git',['diff','--cached','--binary','--full-index'],{cwd:work});
 writeFileSync(join(stage,'qa40-final.patch'),patch);
 const rec={format:'order-qa40-generated/v1',mode:'stage',...inp,receiptSha256:undefined,selectionRunId:'10',captureRunId:'11',changed:shell(['diff','--cached','--name-only']).split('\n').filter(Boolean).length,sealedTree:tree,patchSha256:sha(patch),baselineSha:source,baselineTree};
 const fp=join(stage,'qa40-tree.json');json(fp,rec);Object.assign(inp,{sealedTree:tree,receiptSha256:sha(readFileSync(fp))});
 json(env.QA40_EXPORT_INPUT,inp);shell(['reset','--hard',source]);
 return 'refs/heads/candidate/qa40-'+source.slice(0,12)+'-'+tree.slice(0,12);
}
function commandResult(mode,expectSuccess){
 json(env.STUB,db);
 const r=spawnSync(process.execPath,[command,mode],{cwd:work,env,encoding:'utf8'});
 assert.equal(r.status===0,expectSuccess,r.stderr);shell(['reset','--hard',source]);
}
function remoteSha(ref){return shell(['ls-remote','--refs','origin',ref]).split(/\s/)[0];}
mkdirSync(join(work,'src/server'),{recursive:true});
writeFileSync(join(work,'src/server/report.gen.mjs'),'export const report=42;\n');shell(['add','.']);const ref=bindReceipt();
commandResult('check',true);assert.equal(remoteSha(ref),'');
stageMode('verified');commandResult('create',false);assert.equal(remoteSha(ref),'');stageMode('stage');
jobs[5].conclusion='skipped';commandResult('create',false);jobs[5].conclusion='success';
put('contents/'+gateFile+'?ref='+inp.stageWorkflowSha,{sha:'e'.repeat(40)});commandResult('create',false);put('contents/'+gateFile+'?ref='+inp.stageWorkflowSha,{sha:gateBlob});
const hold=readFileSync(join(stage,'qa40-final.patch'));writeFileSync(join(stage,'qa40-final.patch'),'wrong');commandResult('create',false);writeFileSync(join(stage,'qa40-final.patch'),hold);
commandResult('create',true);const first=remoteSha(ref);assert.match(first,/^[a-f0-9]{40}$/);assert.notEqual(first,source);
commandResult('create',true);assert.equal(remoteSha(ref),first);
shell(['--git-dir='+remote,'update-ref',ref,source],root);commandResult('create',false);assert.equal(remoteSha(ref),source);
const zero=bindReceipt();commandResult('create',true);assert.equal(remoteSha(zero),source);commandResult('create',true);assert.equal(remoteSha(zero),source);
writeFileSync(join(work,'forbidden.yml'),'not a generated path');shell(['add','.']);const forbidden=bindReceipt();commandResult('create',false);assert.equal(remoteSha(forbidden),'');
assert.equal(remoteSha('refs/heads/work/qa40'),source);assert.equal(remoteSha('refs/heads/main'),source);
console.log('PASS local bare Git creation, direct parent, deterministic reuse, collision refusal, zero-change reuse, generated-only mode, tampered receipt, altered gate, skipped shard and mistaken stage. Main and work refs keep their original object.');
