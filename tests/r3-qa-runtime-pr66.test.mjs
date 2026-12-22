import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {serveR3Artifact,isR3ReviewTarget} from '../src/server/r3-qa-page.mjs';
import {qaReviewRuntimeDigest} from '../src/server/r3-qa-review-runtime.mjs';

test('PR66 pins resolve the original login and profile frames after device registration changes',async()=>{
  // Pin the wire responses returned by the published revision, not just the
  // review hashes. Changing the CSS or script would invalidate those responses.
  const runtime='3ed1cb7f5e53b93e4eae06f9d0a524a9b7cf8be4ff4c3878fb78398650a7f6b4';
  assert.notEqual(qaReviewRuntimeDigest,runtime);
  for(const [id,artifactHash,expected]of [
    ['login/empty/email', '152dfd5fe61baaab5ad37538316c9227c6e693e34cd1e95cede78497a6193664', '270e24395109ace09ddb87e0228f4fc9ac1b1b4471b1630856159e9c179e56dc'],
    ['profile/menu/email', '913c9ea529f26e7e000aef1223ed23ec46c58b35bf269c521f588c1af229e2f1', 'b396c79184f3c5ad52ac843440d7b70151525ed21a8474ede9ef445bb441d681']
  ]){
    const [screen,state,variant]=id.split('/');
    assert.ok(await isR3ReviewTarget({screen,state,variant,viewport:390,artifactHash}));
    assert.equal(await isR3ReviewTarget({screen,state,variant,viewport:320,artifactHash}),false);
    const query=new URLSearchParams({id,width:'390',version:'recorded',artifactHash});
    const res=await serveR3Artifact(new Request('https://qa.example/api/ia/r3-qa/artifact?'+query));
    assert.equal(res.status,200);
    const text=await res.text(),body=JSON.parse(text);
    assert.equal(body.source.runtimeDigest,runtime);
    assert.equal(body.hash,artifactHash);
    assert.equal(createHash('sha256').update(text).digest('hex'),expected);
  }
});
