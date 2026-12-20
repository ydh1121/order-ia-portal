import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {serveR3Artifact,isR3ReviewTarget} from '../src/server/r3-qa-page.mjs';
import {qaReviewRuntimeDigest} from '../src/server/r3-qa-review-runtime.mjs';

test('PR59 pins resolve the original login and profile frames after shared control changes',async()=>{
  // Pin the wire responses returned by the published revision, not just the
  // review hashes. Changing the CSS or script would invalidate those responses.
  const runtime='0e2a0c405bd756f8c869660c30173706dbc88bdbf0dc068651a99999422a0e04';
  assert.notEqual(qaReviewRuntimeDigest,runtime);
  for(const [id,artifactHash,expected]of [
    ['login/empty/email','9c6644d7d7ad9efbef2fcc6dc8ceda697bd0ed49bb651fbca9a81871d9057b43','b90c77e0d10066ceb7cadcacef83d0ab0c2c6723a6b621ceef869d7a737c6489'],
    ['profile/menu/email','2a0170de3261534df972cd41bf9ccb74d5326e6b1004c0dcc9dfae192f587143','c0bb41191a155fac1e5b431a358d2f5354c8bc38311e665098d02cba1da219e5']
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
