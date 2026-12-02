import test from 'node:test';
import assert from 'node:assert/strict';
import {openHandoff,persistBatch,readPages} from '../scripts/r3/read-open-feedback.mjs';

test('audit handoff advances only after complete pages and preserves a recoverable receipt',async t=>{
  const db=openHandoff(':memory:');t.after(()=>db.close());
  const source='research/QA',release='MSG0585-R3',row={origin:'current',id:'new',state:'unresolved',original:'new'};
  const pages=[{release,initial:false,since:724,until:729,items:[],offset:0,scanned:1,hasMore:true,nextOffset:1},
    {release,initial:false,since:724,until:729,items:[row],offset:1,scanned:1,hasMore:false,nextOffset:null}];
  const broken=async p=>{if(p.has('offset'))throw Error('offline');return pages[0];};
  await assert.rejects(readPages(broken,{since:724}),/offline/);
  assert.equal(db.prepare('SELECT count(*) n FROM qa_cursor').get().n,0);
  const query=[];const batch=await readPages(async q=>{query.push(q);return pages[query.length-1];},{since:724});
  assert.equal(query[1].get('until'),'729');assert.equal(query[1].get('offset'),'1');
  persistBatch(db,source,null,batch);assert.equal(JSON.parse(db.prepare('SELECT content FROM qa_batch').get().content).items[0].original,'new');
  assert.throws(()=>persistBatch(db,source,null,batch),/advanced elsewhere/);
  persistBatch(db,source,729,{...batch,since:729,items:[]});assert.equal(db.prepare('SELECT count(*) n FROM qa_batch').get().n,1);
  await assert.rejects(readPages(async q=>q.has('offset')?pages[1]:{...pages[0],items:[row]},{since:724}),/Duplicate/);
  await assert.rejects(readPages(async q=>q.has('offset')?{...pages[1],until:730}:pages[0],{since:724}),/Invalid/);
  await assert.rejects(readPages(async()=>({...pages[0],nextOffset:0}),{since:724}),/Missing/);
  await assert.rejects(readPages(async()=>({...pages[0],nextOffset:3}),{since:724}),/Missing/);
});
