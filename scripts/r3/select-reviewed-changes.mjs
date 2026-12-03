// Select previously readable pins that would disappear or change before sealing a release.
import {createHash} from 'node:crypto';
import {verifyRecordedTransition} from './verify-recorded-transition.mjs';
import {readFile,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

const [baseline,candidate,feedbackFile,output,partition,policy]=process.argv.slice(2);
if(policy&&policy!=='--require-preserved')throw Error('Unknown verification policy');
const match=partition&&/^(\d+)\/(\d+)$/.exec(partition);
const part=match?Number(match[1]):1,total=match?Number(match[2]):1;
if(partition&&(!match||part<1||total<part||total>256))throw Error('Partition must be N/TOTAL between 1 and 256');
if(!baseline||!candidate||!feedbackFile||!output)throw Error('Usage: select-reviewed-changes.mjs baseline-checkout candidate-checkout feedback-targets.json output.json');
const origin='https://order-ia-portal.pages.dev/api/ia/r3-artifact';
const digest=value=>createHash('sha256').update(value).digest('hex');
async function open(root){
  const load=file=>import(pathToFileURL(resolve(root,file)));
  const [{serveR3Artifact,isR3ReviewTarget},{catalog},{getQaSupplemental},{qaReviewHash},{createPrivateResearchAssets}]=await Promise.all([
    load('src/server/r3-qa-page.mjs'),load('src/server/r3-ui/catalog.gen.mjs'),load('src/server/r3-qa-assets.mjs'),
    load('src/server/r3-qa-review-runtime.mjs'),load('tests/helpers/private-research-assets.mjs')]);
  const env={ASSETS:createPrivateResearchAssets()};
  const inventory=await (await serveR3Artifact(new Request(origin),env)).json();
  const extra=await getQaSupplemental(),rows=new Map([...catalog,...extra.rows].map(row=>[row.id,row]));
  return {inventory,rows,qaReviewHash,async check(target,release){
    const {screen,state,variant,viewport,artifactHash,mode}=target;
    const query=new URLSearchParams({id:[screen,state,variant].join('/'),width:viewport,artifactHash,version:'recorded',...(mode?{mode}:{})});
    const response=await serveR3Artifact(new Request(origin+'?'+query),env);
    const body=await response.text();
    return {status:response.status,valid:await isR3ReviewTarget(target,release),sha:digest(body),body};
  }};
}
const old=await open(baseline),next=await open(candidate);
const {targets:inputs,coverage}=JSON.parse(await readFile(feedbackFile,'utf8'));
const retain=new Map();
function add(target,release){
  const {screen,state,variant,viewport,artifactHash,mode}=target;
  retain.set([release,screen,state,variant,viewport,mode||'simple',artifactHash].join('|'),{target,release});
}
for(const {target,release} of inputs)add(target,release);
for(const row of coverage?[]:old.inventory.items){
  if(!['common','component-library','price-workspace','q2'].includes(row.screen))continue;
  for(const [width,raw] of Object.entries(row.contentHashes)){
    const {screen,state,variant}=row,viewport=Number(width),owner=old.rows.get(row.id);
    for(const artifactHash of new Set([raw,await old.qaReviewHash(owner,raw)]))add({screen,state,variant,viewport,artifactHash},old.inventory.release);
  }
}
const targets=[],transitions=[];let retained=0,missing=0;
const ordered=[...retain.values()];
const selection=ordered.slice(Math.floor(ordered.length*(part-1)/total),Math.floor(ordered.length*part/total));
for(const {target,release} of selection){
  const before=await old.check(target,release);
  const after=await next.check(target,release);
  if(!before.valid||before.status!==200){
    if(before.status!==404||before.valid!==false||before.status!==after.status||before.valid!==after.valid)throw Error('Unexpected baseline or changed unavailable target: '+JSON.stringify(target));
    missing++;continue;
  }
  if(before.status===after.status&&before.valid===after.valid&&before.sha===after.sha){retained++;continue;}
  const original=JSON.parse(before.body);
  if(original.application && original.source?.kind==='research-application'){
    const recorded=after.status===200&&after.valid?JSON.parse(after.body):null;
    if(original.version!=='current'||recorded?.version!=='recorded'||recorded.source?.archived!==true||
       original.hash!==target.artifactHash||recorded.hash!==target.artifactHash||
       original.application.build!==recorded.application?.build||original.source.build!==recorded.source?.build||
       original.viewport!==target.viewport||recorded.viewport!==target.viewport||
       (original.mode??'simple')!==(target.mode??'simple')||(recorded.mode??'simple')!==(target.mode??'simple')){
      throw Error('Sealed research response changed outside the live-to-recorded path: '+JSON.stringify(target));
    }
    await verifyRecordedTransition({before:original,after:recorded,target,baseline,candidate});
    transitions.push({target,release,sourceResponseSha256:before.sha,recordedResponseSha256:after.sha});
    continue;
  }
  if(original.archivedSource)throw Error('Previously recorded response changed: '+JSON.stringify(target));
  if(target.mode==='detailed')throw Error('Restore this mode-bound research release with its original sealed bundle: '+JSON.stringify(target));
  targets.push({target,release,baseline:{status:before.status,valid:before.valid},sourceResponseSha256:before.sha});
}
await writeFile(output,JSON.stringify({targets,transitions},null,2)+'\n');
console.log(JSON.stringify({part,total,scope:retain.size,checked:selection.length,unchanged:retained,previouslyUnavailable:missing,verifiedArchivedApplications:transitions.length,capture:targets.length}));
if(policy==='--require-preserved'&&targets.length)throw Error('Unpreserved readable responses: '+targets.length);
