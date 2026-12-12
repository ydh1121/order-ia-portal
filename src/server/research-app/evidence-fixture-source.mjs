import {browserFunction} from '../browser-source.mjs';

// An explicit QA example may be opened after the demo case has been signed.
// Keep its new draft outside the case list until the user submits it. The
// original case, evidence and the regular read-only workflow remain intact.
function reviewEvidence(data,controls,packets){
  const previews=new Map();
  return {
    create(signal){
      if(signal.aborted||!controls.authenticated||controls.persona!=='buyer'||controls.scenario!=='normal')return null;
      const original=data.cases.find(c=>c.id==='qa-reprice-case'&&c.kind==='reprice');
      if(original?.state!=='REVIEW'||!original.evidenceId)return null;
      const id='qa-preview-'+crypto.randomUUID();
      const draft={id,kind:'reprice',org_id:original.org_id,site_id:original.site_id,quote_id:original.quote_id,
        state:'DRAFT',revision:1,evidenceId:null,actions:['attach','cancel']};
      previews.set(id,draft);
      signal.addEventListener('abort',()=>{
        if(!previews.delete(id))return;
        for(const [key,packet] of packets)if(packet.caseId===id)packets.delete(key);
      },{once:true});
      return {...draft};
    },
    find:id=>previews.get(id),
    attached(item){if(previews.delete(item.id))data.cases.push(item);},
    available:(caseId,id)=>packets.get(id)?.caseId===caseId
  };
}

// Extend only the live research fixture. Older recorded pages depend on the
// byte identity of the shared installer, including its evidence transport.
export function researchEvidenceFixtureSource(source){
  function once(marker,replacement){
    if(source.split(marker).length!==2)throw Error('RESEARCH_EVIDENCE_FIXTURE_SOURCE_CHANGED: '+marker);
    source=source.replace(marker,()=>replacement);
  }
  once(' applyData(initial.data);',` applyData(initial.data);
    const reviewEvidenceCases=(${browserFunction(reviewEvidence)})(data,controls,evidencePackets);`);
  once(' const fixture={source,configure,',` const fixture={source,configure,
    createEvidencePreview:reviewEvidenceCases.create,hasEvidencePacket:reviewEvidenceCases.available,`);
  once('const old=data.cases.find(c=>c.id===body.caseId);',`const old=data.cases.find(c=>c.id===body.caseId)||
    (body.action==='attach'?reviewEvidenceCases.find(body.caseId):undefined);`);
  once('old.evidenceId=body.evidenceId;', 'old.evidenceId=body.evidenceId;reviewEvidenceCases.attached(old);');
  once('item=data.cases.find(c=>c.id===caseId);','item=data.cases.find(c=>c.id===caseId)||reviewEvidenceCases.find(caseId);');
  once("const evidenceId=nextId('qa-evidence-');",`check(signal);
    if(!data.cases.includes(item)&&!reviewEvidenceCases.find(caseId))throw aborted();
    let evidenceId;
    do{evidenceId=nextId('qa-evidence-');}while(data.cases.some(c=>c.evidenceId===evidenceId));`);
  return source;
}
