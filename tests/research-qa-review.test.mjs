import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {crc32,deflateSync} from 'node:zlib';
import {installReview} from '../src/server/research-app/review-workspace.mjs';
import {checkReviewImage,handleReview} from '../src/server/qa-review.mjs';

// Synthetic raster only. Give malformed test chunks valid checksums so the
// parser has to inspect their structure, not merely reject them by checksum.
const signature=Buffer.from([137,80,78,71,13,10,26,10]);
function chunk(type,bytes=Buffer.alloc(0)){
  const packet=Buffer.alloc(12+bytes.length);
  packet.writeUInt32BE(bytes.length);packet.write(type,4);bytes.copy(packet,8);
  packet.writeUInt32BE(crc32(packet.subarray(4,-4)),packet.length-4);
  return packet;
}
function image({width=3,height=2,color=6,pixel=175,interlace=0,filter=0,extra=[],payload,end=true}={}){
  const header=Buffer.alloc(13);
  header.writeUInt32BE(width);header.writeUInt32BE(height,4);header[8]=8;header[9]=color;header[12]=interlace;
  const row=Buffer.alloc(width*(color===6?4:3)+1,pixel);row[0]=filter;
  const data=deflateSync(payload??Buffer.concat(Array.from({length:height},()=>row)));
  return Buffer.concat([signature,chunk('IHDR',header),...extra,chunk('IDAT',data.subarray(0,4)),chunk('IDAT',data.subarray(4)),...(end?[chunk('IEND')]:[])]);
}
const example={supplier:'오더 예시 농장',supplierNumber:'000-00-00001',buyer:'오더 종로점',buyerNumber:'000-00-00002',
  openedAt:'20200101',representative:'예시',summary:'시험 거래 명세서'};
const business={name:example.supplier,registrationNumber:'0000000001',openedAt:'2020-01-01',representative:'예시'};
const asJson=(data,status=200)=>Response.json(data,{status});
const now=Date.parse('2026-11-30T15:00:00Z');
function harness(t,{budget=50000,extract,nts,naver}={}){
  const sqlite=new DatabaseSync(':memory:');
  sqlite.exec(readFileSync(new URL('../migrations/lab/0003_qa_review.sql',import.meta.url),'utf8'));
  t.after(()=>sqlite.close());
  let queries=0;
  const db={prepare(sql){
    queries++;
    const statement=sqlite.prepare(sql);
    return {bind(...args){return {
      async first(){return statement.get(...args)??null;},
      async all(){return {results:statement.all(...args)};},
      async run(){return statement.run(...args);}
    };}};
  }};
  const files=new Map(),calls=[];
  const bucket={
    async put(key,data,{httpMetadata}){assert.equal(httpMetadata.contentType,'image/png');files.set(key,Buffer.from(data));},
    async get(key){return files.has(key)?{body:files.get(key)}:null;},
    async delete(keys){for(const key of keys)files.delete(key);}
  };
  const env={ORDER_LAB_EVIDENCE:bucket,ORDER_REVIEW_MONTHLY_TOKENS:budget,OPENAI_API_KEY:'local-fake',NTS_SERVICE_KEY:'local-fake',
    ...(naver?{NAVER_LOCAL_CLIENT_ID:'fake-client',NAVER_LOCAL_CLIENT_SECRET:'fake-secret'}:{})};
  // The fetcher is injected on every call. There is no network fallback.
  const fetcher=async(address,options)=>{
    const url=new URL(address),body=options.body?JSON.parse(options.body):null;
    calls.push({url,body,options});
    assert.equal(options.redirect,'error');
    if(url.hostname==='api.openai.com'){
      const result=extract?await extract(body):example;
      if(result instanceof Response)return result;
      return asJson({status:'completed',usage:{total_tokens:275},output:[{content:[{type:'output_text',text:JSON.stringify(result)}]}]});
    }
    if(url.hostname==='api.odcloud.kr'){
      const action=url.pathname.split('/').at(-1);
      if(nts)return nts(action,body);
      return asJson({data:action==='status'?body.b_no.map((b_no,i)=>({b_no,b_stt_cd:i?'03':'01'})):[{b_no:body.businesses[0].b_no,valid:'01'}]});
    }
    if(naver&&url.hostname==='openapi.naver.com')return naver(url);
    throw Error('Unexpected local provider target');
  };
  async function run(body,{subject='reviewer-A',clock=now,length}={}){
    const request=new Request('https://example.invalid/qa/review',{method:'POST',
      ...(body instanceof FormData?{body}:{body:JSON.stringify(body),headers:{'Content-Type':'application/json'}})});
    request.headers.set('content-length',String(length??(await request.clone().arrayBuffer()).byteLength));
    return handleReview({request,db,env,subject,now:clock,asJson,fetcher});
  }
  const get=async(action,parameters={},options)=>{const response=await run({action,...parameters},options);assert.equal(response.status,200);return response.json();};
  const upload=(metadata={},pages=[image()],options)=>{
    const form=new FormData();
    form.append('metadata',JSON.stringify({consent:true,kind:'proof',...metadata}));
    for(const bytes of pages)form.append('page',new Blob([bytes],{type:'image/png'}),'private-source.png');
    return run(form,options);
  };
  async function route(request){
    request.headers.set('content-length',String((await request.clone().arrayBuffer()).byteLength));
    return handleReview({request,db,env,subject:'reviewer-A',now,asJson,fetcher});
  }
  return {env,bucket,files,calls,run,get,upload,route,queries:()=>queries};
}

test('review accepts RGB/RGBA canvases and rejects non-image, embedded, damaged, oversized and invalid scanline payloads',async()=>{
  await checkReviewImage(image({color:2,extra:[chunk('sRGB',Buffer.of(0))]}));
  await checkReviewImage(image({color:6,filter:4}));
  const corrupt=image();corrupt[21]^=1;
  for(const bytes of [
    Buffer.from('not a PNG'),corrupt,image({color:3}),image({interlace:1}),image({filter:5}),
    image({width:4097}),image({extra:[chunk('tEXt',Buffer.from('synthetic text'))]}),
    image({extra:[chunk('acTL',Buffer.alloc(8))]}),image({end:false}),Buffer.concat([image(),Buffer.of(1)]),
    image({payload:Buffer.alloc(512*1024)}),image({payload:Buffer.alloc(5)})
  ])await assert.rejects(()=>checkReviewImage(bytes));
});

test('business verification compares typed values, NTS and public merchant name without automatically approving a case',async t=>{
  const h=harness(t,{naver:()=>asJson({items:[{title:'<b>오더</b>예시농장'}]})});
  const response=await h.upload({business,kind:'business',caseId:'local-case'});
  assert.equal(response.status,200);
  const result=await response.json(),record=await h.get('list');
  assert.equal(result.status,'submitted');assert.equal(record.items[0].id,result.caseId);
  assert.equal(record.period,'2026-12');assert.equal(record.used,275);assert.equal(record.requests,1);assert.equal(record.pending,0);
  const item=record.items[0],facts=item.details.records[0].facts;
  assert.equal(item.state,'pending');assert.equal(item.details.caseId,'local-case');assert.equal(item.tokens,275);
  for(const field of ['company','registration','opened','representative','official'])assert.equal(facts[field],'일치',field);
  assert.deepEqual(facts.status,[{id:'0000000001',label:'계속사업자'}]);assert.equal(facts.publicMatch,'동일 상호 있음');
  const [model,status,validate,directory]=h.calls;
  assert.equal(model.body.store,false);assert.equal(model.body.tools,undefined);assert.equal(model.body.text.format.strict,true);
  assert.equal(model.body.input[0].content[1].image_url,'data:image/png;base64,'+image().toString('base64'));
  assert.doesNotMatch(model.options.body,/private-source|local-case|0000000001/);
  assert.deepEqual(status.body,{b_no:['0000000001']});
  assert.deepEqual(validate.body,{businesses:[{b_no:'0000000001',start_dt:'20200101',p_nm:'예시',b_nm:'오더 예시 농장'}]});
  assert.equal(directory.url.searchParams.get('query'),example.supplier);assert.equal(directory.body,null);
});

test('proof looks up both counterparties and isolates page groups, image reads and revisions per reviewer',async t=>{
  const h=harness(t),pages=[image({pixel:10}),image({pixel:120}),image({pixel:235})];
  const sites=[{siteId:'S1',name:'첫 매장',pages:[1,3]},{siteId:'S2',name:'둘째 매장',pages:[2]}];
  const {caseId:id}=await (await h.upload({sites,business:{registrationNumber:'0000000002'}},pages)).json();
  const {items,used,requests}=await h.get('list');assert.equal(used,550);assert.equal(requests,1);assert.equal(items.length,1);
  const [first,second]=items[0].details.records;
  assert.deepEqual(first.pages,[1,3]);assert.deepEqual(second.pages,[2]);assert.equal(first.facts.registration,'일치');
  assert.deepEqual(first.facts.status.map(item=>item.label),['계속사업자','폐업']);
  const calls=h.calls.filter(c=>c.url.hostname==='api.openai.com');
  assert.deepEqual(calls.map(c=>c.body.input[0].content.slice(1).map(i=>i.image_url)),[[0,2],[1]].map(indices=>indices.map(i=>'data:image/png;base64,'+pages[i].toString('base64'))));
  assert.deepEqual(h.calls[1].body.b_no,['0000000001','0000000002']);
  const imageRead={action:'image',id,index:1},other={subject:'reviewer-B'};
  const view=await h.run(imageRead);
  assert.equal(view.headers.get('content-type'),'image/png');assert.match(view.headers.get('cache-control'),/no-store/);
  assert.deepEqual(Buffer.from(await view.arrayBuffer()),pages[1]);
  assert.equal((await h.run(imageRead,other)).status,404);assert.equal((await h.run({...imageRead,index:3})).status,404);
  assert.deepEqual((await h.get('list',{},other)).items,[]);
  const decision={action:'decide',id,state:'supplement',memo:'검토 메모',revision:1};
  assert.equal((await h.run(decision,other)).status,409);
  const writes=await Promise.all([h.run(decision),h.run(decision)]);
  assert.deepEqual(writes.map(r=>r.status).sort(),[200,409]);
  const current=(await h.get('list')).items[0];assert.equal(current.revision,2);assert.equal(current.memo,'검토 메모');assert.equal(current.state,'supplement');
  assert.equal((await h.run({...decision,state:'approved',revision:1})).status,409);
  assert.deepEqual(await h.get('decide',{...decision,state:'approved',revision:2}),{revision:3});
});

test('unavailable or mismatched NTS evidence stays unresolved and malformed names are never searched',async t=>{
  const h=harness(t,{extract:()=>({...example,supplier:'https://example.invalid',summary:'비공개 000-0000-0000 local@example.invalid'}),nts:action=>action==='status'?asJson({},503):asJson({data:[{b_no:'0000000001',valid:'02'}]}),naver:()=>asJson({items:[]})});
  assert.equal((await h.upload({kind:'business',business:{...business,registrationNumber:'0000000009'}})).status,200);
  const entry=(await h.get('list')).items[0],facts=entry.details.records[0].facts;
  assert.equal(entry.state,'pending');assert.equal(facts.official,'불일치');assert.equal(facts.registration,'불일치');assert.equal(facts.company,'불일치');
  assert.doesNotMatch(facts.summary,/000|example\.invalid/);
  assert.equal(facts.status[0].label,'조회 실패');assert.equal(facts.publicMatch,'미조회');assert.equal(h.calls.length,3);
});

test('malformed, unconsented, duplicate and missing-page inputs stop before storage or provider calls',async t=>{
  const h=harness(t);
  assert.equal((await h.upload({consent:false})).status,400);
  assert.equal((await h.upload({sites:{length:0}},[image()],{subject:'invalid-sites'})).status,400);
  assert.equal((await h.upload({},[Buffer.from('wrong type')])).status,400);
  assert.equal((await h.upload({sites:[{name:'중복',pages:[1,1]}]})).status,400);
  assert.equal((await h.upload({sites:[{name:'일부',pages:[1]}]},[image(),image()])).status,400);
  assert.equal((await h.upload()).status,429);
  assert.equal((await h.upload({},[image()],{length:13*1048576+1})).status,413);
  assert.equal(h.calls.length,0);assert.equal(h.files.size,0);assert.equal((await h.get('status')).used,0);
  assert.equal((await h.upload({},[image()],{clock:now+60001})).status,200);
});

test('unconfigured, shared storage and insufficient budget all fail closed',async t=>{
  for(const field of ['NTS_SERVICE_KEY','OPENAI_API_KEY','ORDER_REVIEW_MONTHLY_TOKENS','ORDER_LAB_EVIDENCE']){
    const h=harness(t);delete h.env[field];
    assert.equal((await h.get('status')).ready,false);assert.equal((await h.upload()).status,503);assert.equal(h.calls.length,0);
  }
  const shared=harness(t);shared.env.ORDER_PRIVATE_EVIDENCE=shared.bucket;assert.equal((await shared.upload()).status,503);
  const low=harness(t,{budget:4399});assert.equal((await low.upload()).status,429);assert.equal(low.calls.length,0);assert.equal(low.files.size,0);
});

test('concurrent tabs cannot spend the same monthly token reservation twice',async t=>{
  const gate=Promise.withResolvers(),entered=Promise.withResolvers();
  const h=harness(t,{budget:4400,extract:async()=>{entered.resolve();await gate.promise;return example;}});
  const first=h.upload();await entered.promise;
  try{
    const status=await h.get('status');assert.equal(status.pending,4400);assert.equal(status.used,0);
    assert.equal((await h.upload()).status,429);assert.equal(h.calls.length,1);
  }finally{gate.resolve();}
  assert.equal((await first).status,200);
  const status=await h.get('status');assert.equal(status.pending,0);assert.equal(status.used,275);
  assert.equal((await h.upload()).status,429);
});

test('provider failure cleans provisional pages, preserves known usage and reserves uncertain billing',async t=>{
  let n=0;
  const h=harness(t,{extract:()=>++n===1?example:asJson({},502)});
  const sites=[{name:'A',pages:[1]},{name:'B',pages:[2]}];
  assert.equal((await h.upload({sites},[image(),image()])).status,502);
  assert.equal(h.files.size,0);
  const status=await h.get('list');assert.equal(status.used,275);assert.equal(status.pending,8800-275);assert.deepEqual(status.items,[]);
  const storage=harness(t);storage.bucket.put=async()=>{throw Error('Local write failed');};
  assert.equal((await storage.upload()).status,502);assert.equal(storage.calls.length,0);assert.equal((await storage.get('status')).pending,0);
});

test('the QA consent action sends masked multipart pages, retains the browser boundary and never uploads after cancellation',async t=>{
  const h=harness(t),controller=new AbortController(),requests=[];
  t.after(()=>controller.abort());
  let choice='cancel';
  const win={
    ORDER_QA_DEVICE:()=>({}),FormData,
    document:{body:{append(){}},createElement:()=>({
      showModal(){this.close(choice);},close(result){this.returnValue=result;this.onclose?.();},remove(){}
    })},
    async fetch(path,options){
      if(path==='/api/ia/qa-device/status')return asJson({csrf:'local-csrf'});
      const request=new Request('https://example.invalid'+path,options);
      requests.push(request);
      return h.route(request);
    }
  };
  installReview(win,controller.signal);
  const input={kind:'business',files:[new File([image()],'source-name.png',{type:'image/png'})],business,caseId:'S1'};
  const cancellation=await win.ORDER_EVIDENCE_REVIEW(input);
  assert.equal(cancellation.status,'cancelled');assert.equal(h.files.size,0);assert.equal(h.calls.length,0);
  choice='accept';
  const acknowledged=await win.ORDER_EVIDENCE_REVIEW(input);
  assert.equal(requests.length,3);
  for(const req of requests)assert.equal(req.headers.get('x-ia-csrf'),'local-csrf');
  assert.match(requests[0].headers.get('content-type'),/^application\/json/);
  assert.match(requests[2].headers.get('content-type'),/^multipart\/form-data; boundary=/);
  assert.equal(acknowledged.status,'submitted');assert.equal(h.files.size,1);
  assert.equal((await h.get('list')).items[0].details.caseId,input.caseId);
});

test('proof compares both parties against this reviewer’s currently approved NTS-matched registrations only',async t=>{
  let extracted=example,valid='01',clock=now;
  const h=harness(t,{extract:()=>extracted,nts:(action,body)=>asJson({data:action==='status'?
    body.b_no.map(b_no=>({b_no,b_stt_cd:'01'})):[{b_no:body.businesses[0].b_no,valid}]})});
  const upload=async(kind,fields={},subject='reviewer-A')=>{
    extracted={...example,...fields};
    const r=await h.upload({kind},undefined,{subject,clock:clock+=60001});
    assert.equal(r.status,200);return (await r.json()).caseId;
  };
  const decide=(id,subject='reviewer-A',state='approved',revision=1)=>
    h.get('decide',{id,state,memo:'',revision},{subject});
  const proof=await upload('proof');
  const read=async()=>(await h.get('list')).items.find(item=>item.id===proof).details.records[0].facts.counterparty;
  const buyer={supplier:example.buyer,supplierNumber:example.buyerNumber};
  await decide(await upload('business',{supplier:'타인의 비공개 상호'},'reviewer-B'),'reviewer-B');
  valid='02';await decide(await upload('business',buyer));valid='01';
  const sellerId=await upload('business',{supplier:'오더예시농장'});
  const missing=await read();
  assert.equal(missing.match(/승인 등록증 없음/g)?.length,2);
  assert.doesNotMatch(JSON.stringify((await h.get('list')).items),/타인의 비공개 상호/);
  await decide(sellerId);
  await decide(await upload('business',buyer));
  const matched=await read();
  assert.match(matched,/공급자 번호·상호 일치/);assert.match(matched,/공급받는 자 번호·상호 일치/);
  assert.match(matched,/실거래 여부는 별도 확인/);
  const latest=await upload('business',{supplier:'새 상호'});
  await decide(latest);assert.match(await read(),/공급자 번호 일치, 상호 불일치/);
  await decide(latest,'reviewer-A','declined',2);
  assert.equal(await read(),matched);
  await decide(sellerId,'reviewer-A','supplement',2);
  assert.match(await read(),/공급자 번호와 일치하는 승인 등록증 없음/);
  const same=await upload('proof',{supplierNumber:example.buyerNumber,supplier:''});
  const absent=await upload('proof',{buyerNumber:'',supplierNumber:'000'});
  const {items}=await h.get('list');
  const message=id=>items.find(row=>row.id===id).details.records[0].facts.counterparty;
  assert.match(message(same),/두 사업자번호가 같아요/);assert.match(message(same),/공급자 번호 일치, 상호 미확인/);
  assert.equal(message(absent).match(/사업자번호 미확인/g)?.length,2);
  assert.ok(items.filter(item=>item.kind==='business').every(row=>!('counterparty' in row.details.records[0].facts)));
});

test('listing a full proof page performs a single bounded registration query, including registrations outside the page',async t=>{
  let id=0;
  const h=harness(t,{budget:1000000,extract:()=>({
    ...example,supplierNumber:String(++id).padStart(10,'0'),buyerNumber:String(1000+id).padStart(10,'0')
  })});
  const registration=await h.upload({kind:'business'});const {caseId}=await registration.json();
  await h.get('decide',{id:caseId,state:'approved',memo:'',revision:1});
  const pages=Array.from({length:6},()=>image()),sites=pages.map((_,i)=>({name:'매장 '+(i+1),pages:[i+1]}));
  for(let index=1;index<=21;index++){
    if(index===21)id=0;
    const result=await h.upload({sites},pages,{clock:now+index*60001});assert.equal(result.status,200);
  }
  const before=h.queries(),listed=await h.get('list');
  assert.ok(h.queries()-before<=4,'meter, completed count, case page and registration lookup');
  assert.equal(listed.items.length,21);assert.ok(listed.items.every(item=>item.kind==='proof'));
  assert.equal(listed.items.flatMap(item=>item.details.records).length,126);
  assert.match(listed.items[0].details.records[0].facts.counterparty,/공급자 번호·상호 일치/);
  assert.match(listed.items[0].details.records[1].facts.counterparty,/공급자 번호와 일치하는 승인 등록증 없음/);
  assert.equal(listed.completed,22);
});

test('completed counts persisted cases across the shared KST month, independent of human decisions, partial failures and site count',async t=>{
  let fail=false;
  const h=harness(t,{extract:()=>fail?asJson({},503):example});
  const rollover=Date.parse('2026-12-31T15:00:00Z');
  await h.upload({},undefined,{clock:now-1});
  const sites=[{name:'첫 매장',pages:[1]},{name:'다음 매장',pages:[2]}];
  const {caseId}=await (await h.upload({sites},[image(),image()],{clock:now})).json();
  await h.get('decide',{id:caseId,state:'declined',revision:1,memo:''});
  fail=true;assert.equal((await h.upload({},undefined,{clock:now+1})).status,502);fail=false;
  await h.upload({kind:'business'},undefined,{subject:'reviewer-B',clock:rollover-1});
  await h.upload({},undefined,{clock:rollover});
  const december=await h.get('list',{}, {clock:rollover-1});
  assert.equal(december.period,'2026-12');assert.equal(december.requests,3);
  assert.equal(december.used,825);assert.equal(december.completed,2);
  assert.ok(december.items.every(item=>item.kind==='proof'));
  const january=await h.get('list',{}, {clock:rollover});
  assert.equal(january.period,'2027-01');assert.equal(january.completed,1);assert.equal(january.requests,1);
  assert.equal((await h.get('list',{}, {clock:now-1})).completed,1);
});
