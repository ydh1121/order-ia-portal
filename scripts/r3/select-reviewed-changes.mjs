// Select previously readable pins that would disappear or change before sealing a release.
import {createHash} from 'node:crypto';
import {readFile,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

const [baseline,candidate,feedbackFile,output]=process.argv.slice(2);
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
    return {status:response.status,valid:await isR3ReviewTarget(target,release),sha:digest(await response.text())};
  }};
}
const old=await open(baseline),next=await open(candidate);
const inputs=JSON.parse(await readFile(feedbackFile,'utf8')).targets;
const retain=new Map();
function add(target,release){
  const {screen,state,variant,viewport,artifactHash,mode}=target;
  retain.set([release,screen,state,variant,viewport,mode||'simple',artifactHash].join('|'),{target,release});
}
for(const {target,release} of inputs)add(target,release);
for(const row of old.inventory.items){
  if(!['common','component-library','price-workspace','q2'].includes(row.screen))continue;
  for(const [width,raw] of Object.entries(row.contentHashes)){
    const {screen,state,variant}=row,viewport=Number(width),owner=old.rows.get(row.id);
    for(const artifactHash of new Set([raw,await old.qaReviewHash(owner,raw)]))add({screen,state,variant,viewport,artifactHash},old.inventory.release);
  }
}
const targets=[];let retained=0,missing=0;
for(const {target,release} of retain.values()){
  const before=await old.check(target,release);
  const after=await next.check(target,release);
  if(!before.valid||before.status!==200){
    if(before.status!==404||before.valid!==false||before.status!==after.status||before.valid!==after.valid)throw Error('Unexpected baseline or changed unavailable target: '+JSON.stringify(target));
    missing++;continue;
  }
  if(before.status===after.status&&before.valid===after.valid&&before.sha===after.sha){retained++;continue;}
  if(target.mode==='detailed')throw Error('Restore this mode-bound research release with its original sealed bundle: '+JSON.stringify(target));
  targets.push({target,release,baseline:{status:before.status,valid:before.valid},sourceResponseSha256:before.sha});
}
await writeFile(output,JSON.stringify({targets},null,2)+'\n');
console.log(JSON.stringify({checked:retain.size,unchanged:retained,previouslyUnavailable:missing,capture:targets.length}));
