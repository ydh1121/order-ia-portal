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
  // Node and the bundled Worker serialize the same installer with different
  // spacing, quotes and arrow parameters. Reject missing or duplicate sites.
  function once(marker,replacement){
    if((source.match(marker)||[]).length!==1)throw Error('RESEARCH_EVIDENCE_FIXTURE_SOURCE_CHANGED: '+marker);
    source=source.replace(marker,()=>replacement);
  }
  once(/\bapplyData\(\s*initial\.data\s*\);/g,`applyData(initial.data);
    const reviewEvidenceCases=(${browserFunction(reviewEvidence)})(data,controls,evidencePackets);`);
  once(/\bconst\s+fixture\s*=\s*\{\s*source\s*,\s*configure\s*,/g,`const fixture={source,configure,
    createEvidencePreview:reviewEvidenceCases.create,hasEvidencePacket:reviewEvidenceCases.available,`);
  once(/\bconst\s+old\s*=\s*data\.cases\.find\(\s*(?:c|\(c\))\s*=>\s*c\.id\s*===\s*body\.caseId\s*\);/g,`const old=data.cases.find(c=>c.id===body.caseId)||
    (body.action==='attach'?reviewEvidenceCases.find(body.caseId):undefined);`);
  once(/\bold\.evidenceId\s*=\s*body\.evidenceId;/g, 'old.evidenceId=body.evidenceId;reviewEvidenceCases.attached(old);');
  once(/\bitem\s*=\s*data\.cases\.find\(\s*(?:c|\(c\))\s*=>\s*c\.id\s*===\s*caseId\s*\);/g,'item=data.cases.find(c=>c.id===caseId)||reviewEvidenceCases.find(caseId);');
  once(/\bconst\s+evidenceId\s*=\s*nextId\(\s*(['"])qa-evidence-\1\s*\);/g,`check(signal);
    if(!data.cases.includes(item)&&!reviewEvidenceCases.find(caseId))throw aborted();
    let evidenceId;
    do{evidenceId=nextId('qa-evidence-');}while(data.cases.some(c=>c.evidenceId===evidenceId));`);
  return source;
}
