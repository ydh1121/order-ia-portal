// Run with both checkouts after the candidate research release is sealed.
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {verifyRecordedTransition} from '../scripts/r3/verify-recorded-transition.mjs';

const [baseline,candidate]=process.argv.slice(2);
if(!baseline||!candidate)throw Error('Usage: node tests/r3-recorded-transition-proof.mjs BASELINE CANDIDATE');
const origin='https://order-ia-portal.pages.dev/api/ia/r3-artifact';
async function open(dir){
  const load=path=>import(pathToFileURL(resolve(dir,path)).href);
  const [{serveR3Artifact},{createPrivateResearchAssets}]=await Promise.all([
    load('src/server/r3-qa-page.mjs'),load('tests/helpers/private-research-assets.mjs')
  ]);
  const env={ASSETS:createPrivateResearchAssets()};
  return async query=>{
    const response=await serveR3Artifact(new Request(origin+'?'+new URLSearchParams(query)),env);
    assert.equal(response.status,200);
    return response.json();
  };
}
const [old,next]=await Promise.all([open(baseline),open(candidate)]);
let approved=0,rejected=0;
for(const [id,width,mode] of [['account-settings/closed/email','1024','detailed'],['account-settings/closed/email','390','simple'],['q2/empty/email','390','detailed']]){
  const live=await old({id,width,mode,version:'current'});
  assert.equal(live.source.kind,'research-application');
  const query={id,width,mode,version:'recorded',artifactHash:live.hash};
  const [before,after]=await Promise.all([old(query),next(query)]);
  const [screen,state,variant]=id.split('/');
  const target={screen,state,variant,viewport:Number(width),artifactHash:live.hash,mode};
  const input={before,after,target,baseline,candidate};
  await verifyRecordedTransition(input);approved++;
  for(const modify of [
    value=>{value.after.html=value.after.html.replace('</head>','<style>body{display:none}</style></head>');},
    value=>{value.after.editable+=' ';},
    value=>{value.after.source.productSource={};},
    value=>{value.after.application.url+='&screen=other';},
    value=>{value.before.file+='changed';},
    value=>{value.after.exportHash=value.before.exportHash;},
    value=>{value.target.mode=mode==='simple'?'detailed':'simple';},
    value=>{value.after.unknown='extra';}
  ]){
    const trial=structuredClone(input);
    modify(trial);
    await assert.rejects(verifyRecordedTransition(trial),/Recorded research transition failed/);rejected++;
  }
}
console.log(JSON.stringify({approvedTransitions:approved,rejectedMutations:rejected}));
