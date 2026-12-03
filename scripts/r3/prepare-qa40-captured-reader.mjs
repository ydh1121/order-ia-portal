// Run from a candidate checkout using the downloaded capture receipt.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {lstatSync,readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {gunzipSync} from 'node:zlib';
const args=process.argv.slice(2);
if(args.length<3||args.length>4||args.length===4&&args[3]!=='--apply')
  throw Error('Usage: node prepare-qa40-captured-reader.mjs checkout capture-receipt.json receipt-sha256 [--apply]');
const [root,receiptFile,receiptDigest,operation]=args;
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const receiptBytes=readFileSync(receiptFile);
assert.equal(sha(receiptBytes),receiptDigest,'Capture receipt hash differs');
const r=JSON.parse(receiptBytes);
assert.equal(r.format,'order-qa40-capture/v1');
for(const key of ['baselineSha','baselineTree','candidateSha','archiveCommit','archiveTree'])assert.match(r[key],/^[a-f0-9]{40}$/);
assert.ok(Number.isSafeInteger(r.captureCount)&&r.captureCount>=0);
const git=(...args)=>execFileSync('git',args,{cwd:root,encoding:'utf8'}).trim();
assert.equal(git('rev-parse','HEAD'),r.archiveCommit);
assert.equal(git('rev-parse','HEAD^{tree}'),r.archiveTree);
assert.equal(git('rev-parse',r.baselineSha+'^{tree}'),r.baselineTree);
git('merge-base','--is-ancestor',r.baselineSha,r.candidateSha);
if(r.captureCount===0){
  assert.equal(r.archiveCommit,r.candidateSha);
  for(const key of ['modulePath','moduleSha256','manifestPath','manifestSha256'])assert.equal(r[key],null);
  console.log('No capture: no reader, private delivery parts, or source edits are required.');
  process.exit(0);
}
assert.equal(git('rev-parse','HEAD^'),r.candidateSha);
const paths=['src/server/r3-ui/r3-reviewed-pr40-history.gen.mjs','tests/fixtures/reviewed-pr40-'+r.baselineSha.slice(0,8)+'.capture.json.gz'];
assert.deepEqual(git('diff','--name-status',r.candidateSha,r.archiveCommit).split('\n'),paths.map(path=>'A\t'+path));
const files=paths.map((path,i)=>{
  const kind=i?'manifest':'module';assert.equal(r[kind+'Path'],path);
  const src=resolve(root,path);assert.ok(lstatSync(src).isFile());
  const bytes=readFileSync(src);assert.equal(sha(bytes),r[kind+'Sha256']);
  return bytes;
});
const m=JSON.parse(gunzipSync(files[1]));
const header=files[0].toString('utf8').match(/^export const epochMetadata=(.+);$/m);
assert.ok(header,'Missing compact epoch metadata');
const metadata=JSON.parse(header[1]);
const delta=metadata.delta,basePath='src/server/r3-ui/r3-reviewed-pr34-history.gen.mjs';
const baseHeader=readFileSync(resolve(root,basePath),'utf8').match(/^export const epochMetadata=(.+);$/m);
const base=JSON.parse(baseHeader[1]);
const compact={...metadata};delete compact.delta;
for(const [field,value] of Object.entries(compact))assert.deepEqual(m[field],value,'Compact and captured fields differ: '+field);
assert.equal(m.commit,r.baselineSha);assert.equal(m.tree,r.baselineTree);assert.equal(m.recordCount,r.captureCount);
assert.equal(m.epoch,'pr40-'+r.baselineSha.slice(0,8));assert.equal(m.release,base.release);assert.deepEqual(m.widths,base.widths);
assert.equal(m.bodyCount,0,'Capture needs an explicit, validated private body delivery path');assert.equal(m.scope,'explicit-review-targets');
assert.equal(m.format,'order-reviewed-epoch/v1');assert.equal(delta.format,'order-reviewed-epoch-key-delta/v1');
assert.equal(delta.recordReference,'previous-key-table/v1');assert.equal(delta.baseEpoch,base.epoch);assert.equal(delta.baseIndexSha256,base.delta.indexSha256);
assert.equal(delta.indexPack.format,'order-reviewed-index-digests/v1');assert.equal(delta.fragmentPack.format,'order-reviewed-fragment-slices/v1');
assert.equal(m.unavailableTargets.length,0);assert.equal(m.targetChecks.length,r.captureCount);
const seen=new Set();
for(const {release,target:t,sha256,sourceResponseSha256} of m.targetChecks){
  const key=[[t.screen,t.state,t.variant].join('/'),t.viewport,t.artifactHash].join('|');
  assert.equal(release,m.release);assert.ok((t.mode??'simple')==='simple'&&m.widths.includes(t.viewport));
  assert.ok(!seen.has(key));seen.add(key);
  assert.match(sha256,/^[a-f0-9]{64}$/);assert.equal(sha256,sourceResponseSha256);assert.equal(m.captures[key],sha256);
}
assert.equal(Object.keys(m.captures).length,seen.size);
const patch=fileURLToPath(new URL('./qa40-positive-capture-reader.patch',import.meta.url));
git('apply','--check',patch);
if(operation==='--apply')git('apply',patch);
console.log('Validated '+seen.size+' exact origination receipts against '+m.commit+'; '+(operation?'applied':'ready to apply')+' the four source changes.');
