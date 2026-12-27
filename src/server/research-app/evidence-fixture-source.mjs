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

// Adapt only the live research bootstrap. Keep the product decoder and
// previously sealed releases unchanged.
export function researchEvidencePageSource(source){
  const replace=(before,after)=>{
    if(source.split(before).length!==2)throw Error('RESEARCH_EVIDENCE_PAGE_SOURCE_CHANGED');
    source=source.replace(before,after);
  };
  replace('async function addFile(f,gen){',`const unsafePdf=new Error('PDF 주석으로 가린 내용이 드러날 수 있어요. 각 페이지를 JPG 또는 PNG로 저장하고 가림 상태를 확인한 뒤 다시 올려 주세요.');
  async function addFile(f,gen,fileIndex){const offset=working.length;`);
  // The renderer omits annotations. Inspect the whole document before the
  // first raster: a later page may carry a covering shape, ink or redaction.
  // Plain links have no visual layer to lose.
  const renderPages='for(let i=1;i<=doc.numPages&&alive(gen);i++){const page=await doc.getPage(i);';
  replace(renderPages,`for(let n=1;n<=doc.numPages&&alive(gen);n++){
      const candidate=await doc.getPage(n);
      if(!alive(gen))return;
      const notes=await candidate.getAnnotations({intent:'any'});
      if(notes.some(note=>note?.subtype!=='Link'||note.hasAppearance))throw unsafePdf;
    }`+renderPages);
  replace("clear();onError('파일을 열 수 없습니다. 파일 형식과 크기를 확인해 주세요.');",
    "clear();onError(e===unsafePdf?unsafePdf.message:'파일을 열 수 없습니다. 파일 형식과 크기를 확인해 주세요.');");
  replace('await addFile(f,gen);',`try{await addFile(f,gen,files.indexOf(f));}
      catch(error){if(alive(gen))file.dataset.failedFile=String(files.indexOf(f));throw error;}`);
  const preview='showCanvas(c,working.length+1,true);';
  if(source.split(preview).length!==3)throw Error('RESEARCH_EVIDENCE_PREVIEW_SOURCE_CHANGED');
  return source.replaceAll(preview,"{c.dataset.fileIndex=String(fileIndex);c.dataset.pageIndex=String(working.length-offset);c.dataset.pageCount=String(f.type==='application/pdf'?doc.numPages:1);"+preview+"}");
}
