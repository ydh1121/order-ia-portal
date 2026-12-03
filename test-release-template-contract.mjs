import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {execFileSync,spawnSync} from 'node:child_process';
import {mkdirSync,mkdtempSync,writeFileSync,readFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {tmpdir} from 'node:os';
const gate=resolve('.github/qa40-templates/final-gates.mjs'),tmp=mkdtempSync(join(tmpdir(),'qa40-receipts-'));
const root='ydh1121/order-ia-portal',repo='repos/'+root+'/',fixture={},path=join(tmp,'gh');
writeFileSync(path,'#!/usr/bin/env node\nconst fs=require("node:fs"),db=JSON.parse(fs.readFileSync(process.env.MOCK_DB));const k=process.argv[3];if(process.argv[2]!=="api"||!Object.hasOwn(db,k))process.exit(13);console.log(JSON.stringify(db[k]));',{mode:0o755});
const write=(p,o)=>writeFileSync(p,JSON.stringify(o)),hash=d=>createHash('sha256').update(d).digest('hex');
const env={...process.env,PATH:tmp+':'+process.env.PATH,MOCK_DB:join(tmp,'api.json'),QA40_INPUT:join(tmp,'input.json'),GITHUB_OUTPUT:join(tmp,'outputs'),RUNNER_TEMP:tmp,SELECT:join(tmp,'s'),CAPTURE:join(tmp,'c')};
for(const p of [env.SELECT,env.CAPTURE])mkdirSync(p);
function run(command,wanted){write(env.MOCK_DB,fixture);const r=spawnSync(process.execPath,[gate,command],{encoding:'utf8',env});assert.equal(r.status===0,wanted,r.stderr); }
const base='1'.repeat(40),tree='2'.repeat(40),pre='3'.repeat(40),source='4'.repeat(40),sealed='5'.repeat(40),workflow='6'.repeat(40),blob='7'.repeat(40);
write(env.QA40_INPUT,{sourceSha:source,sealedSha:sealed,mode:'verified',selectionRunId:'11',captureRunId:'12',officialRunId:'13'});
const targets=join(env.SELECT,'qa40-targets.json');write(targets,[]);writeFileSync(join(env.CAPTURE,'qa40-capture.patch'),'');const sp=join(env.SELECT,'qa40-selection-receipt.json'),cp=join(env.CAPTURE,'qa40-capture-receipt.json');
const s={format:'order-qa40-selection/v1',baselineSha:base,baselineTree:tree,candidateSha:pre,scopeCount:21,scopeSha256:'8'.repeat(64),captureCount:0,targetsSha256:hash(readFileSync(targets)),selectionRunId:'11',workflowSha:workflow,workflowBlobSha:blob,shards:12};
write(sp,s);const c={...s,format:'order-qa40-capture/v1',selectionReceiptSha256:hash(readFileSync(sp)),captureRunId:'12',patchSha256:hash(''),moduleSha256:null,modulePath:null,manifestSha256:null,manifestPath:null};write(cp,c);
const put=(p,v)=>fixture[repo+p]=v;
put('pulls/39',{merged:true,base:{ref:'main',repo:{full_name:root}},merge_commit_sha:base});
put('git/commits/'+base,{tree:{sha:tree}});put('git/commits/'+sealed,{parents:[{sha:source}]});put('git/ref/heads/main',{object:{sha:base}});put('git/ref/heads/work/qa40',{object:{sha:source}});
put('compare/'+base+'...'+pre,{status:'ahead'});put('compare/'+pre+'...'+source,{status:'ahead'});
for(const [key,kind,part,name] of [['11','selection','select','Select QA40 original responses'],['12','capture','capture','Capture QA39 original responses for QA40']]){
 const file='.github/workflows/qa40-'+part+'-original.yml';put('contents/'+file+'?ref='+workflow,{sha:blob});
 put('actions/runs/'+key,{event:'push',head_branch:'verify/qa40-original-'+kind,path:file,name,head_repository:{full_name:root},status:'completed',conclusion:'success',head_sha:workflow});
}
run('bind',true);assert.match(readFileSync(env.GITHUB_OUTPUT,'utf8'),new RegExp(source));
writeFileSync(join(env.CAPTURE,'qa40-capture.patch'),'bad');run('bind',false);writeFileSync(join(env.CAPTURE,'qa40-capture.patch'),'');
fixture[repo+'actions/runs/12'].head_branch='not-the-capture';run('bind',false);fixture[repo+'actions/runs/12'].head_branch='verify/qa40-original-capture';
put('git/ref/heads/work/qa40',{object:{sha:sealed}});run('bind',false);put('git/ref/heads/work/qa40',{object:{sha:source}});
write(join(tmp,'qa40-scope.json'),{coverage:{keySetSha256:s.scopeSha256},targets:Array(s.scopeCount).fill({})});run('scope-and-capture',true);
write(join(tmp,'qa40-scope.json'),{coverage:{keySetSha256:'9'.repeat(64)},targets:[]});run('scope-and-capture',false);
const names=['ia','Onboarding, auth returns and source art','Standalone research app and R1 integration','R1 actual workspace and controlled states','Product logo and account motion','Motion 21 and Gooey browser frames','Product forms, navigation and admin workflows'];
put('actions/workflows/ia-r3-checks.yml',{id:31});put('actions/runs/13',{workflow_id:31,event:'workflow_dispatch',path:'.github/workflows/ia-r3-checks.yml',head_repository:{full_name:root},head_sha:sealed,status:'completed',conclusion:'success',id:13,run_attempt:2});
const jobs=names.map(name=>({name,status:'completed',conclusion:'success'}));
put('actions/runs/13/attempts/2/jobs?per_page=100',{jobs});run('official',true);
jobs[2].conclusion='skipped';run('official',false);jobs[2].conclusion='success';
fixture[repo+'actions/runs/13'].head_sha=source;run('official',false);fixture[repo+'actions/runs/13'].head_sha=sealed;
console.log('PASS synthetic valid receipt, independent scope and seven checks. Rejected tampered patch, foreign workflow ref, changed work head, false scope, skipped check and mismatched candidate.');
