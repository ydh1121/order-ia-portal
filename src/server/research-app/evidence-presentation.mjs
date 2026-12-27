// Long form fields share one gauge, grapheme limits and composition behavior.
// Whitespace is preserved without counting against the allowance.
export function bindLongMemo(input,{max=500,signal,meter}={}){
  const doc=input.ownerDocument,win=doc.defaultView;
  if(!meter){
    meter=doc.createElement('div');meter.className='memo-meter';
    meter.append(doc.createElement('progress'),doc.createElement('output'));
    (input.closest('label.field,.wf-field,label')||input).after(meter);
  }
  const gauge=meter.querySelector('progress'),remaining=meter.querySelector('output');
  input.removeAttribute('maxlength');gauge.max=max;gauge.setAttribute('aria-label','입력한 글자 수');
  remaining.setAttribute('aria-live','polite');
  const segmenter=win.Intl.Segmenter&&new win.Intl.Segmenter('ko',{granularity:'grapheme'});
  const sync=event=>{
    if(event?.isComposing)return;
    const value=input.value;
    let count=0,end=0;
    for(const part of segmenter?segmenter.segment(value):value){
      const text=segmenter?part.segment:part;
      if(!/^\s+$/u.test(text)){
        if(count===max)break;
        count++;
      }
      end+=text.length;
    }
    if(end<value.length)input.value=value.slice(0,end);
    gauge.value=count;remaining.textContent=(max-count)+'자 남음';
  };
  const hint=input.placeholder;
  input.addEventListener('focus',()=>{input.placeholder='';},{signal});
  input.addEventListener('blur',()=>{input.placeholder=hint;},{signal});
  input.addEventListener('input',sync,{signal});input.addEventListener('compositionend',sync,{signal});
  sync();return meter;
}

/*! File Up • lucide-static v1.96.0
ISC License

Copyright (c) 2026 Lucide Icons and Contributors

Permission to use, copy, modify, and/or distribute this software for any
purpose with or without fee is hereby granted, provided that the above
copyright notice and this permission notice appear in all copies.

THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES
WITH REGARD TO THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF
MERCHANTABILITY AND FITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR
ANY SPECIAL, DIRECT, INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES
WHATSOEVER RESULTING FROM LOSS OF USE, DATA OR PROFITS, WHETHER IN AN
ACTION OF CONTRACT, NEGLIGENCE OR OTHER TORTIOUS ACTION, ARISING OUT OF
OR IN CONNECTION WITH THE USE OR PERFORMANCE OF THIS SOFTWARE.
*/
export const fileUpIcon='<svg aria-hidden="true" class="lucide lucide-file-up" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" > <path d="M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z" /> <path d="M14 2v5a1 1 0 0 0 1 1h5" /> <path d="M12 12v6" /> <path d="m15 15-3-3-3 3" /> </svg>';

export const evidencePresentationCss=String.raw`
.research-evidence-page,.research-evidence-editor,.research-evidence-settings,.research-signature-documents{min-width:0;box-sizing:border-box}
.ds .research-workflow .research-evidence-page.business-page>h2{margin-bottom:8px}
.ds .research-evidence-page .research-document-site{margin:0 0 22px;display:flex;align-items:center;gap:10px;font-size:18px;font-weight:650;line-height:1.4;color:#333d4b}
.research-evidence-page .research-document-site>svg{width:22px;height:22px;color:var(--blue,#315de6)}
.ds .research-workflow .research-evidence-page .research-file-drop{display:grid;grid-template-columns:48px 1fr;gap:4px 14px;text-align:left;align-items:center;padding:18px 16px;background:#f5f8ff;border:1.5px dashed #9db5f6;border-radius:18px;transition:background .2s,color .2s}
.ds .research-evidence-page .research-file-drop .file-illustration{grid-column:1;grid-row:1/4;display:grid;place-items:center;align-self:center;width:48px;height:52px;border-radius:16px;background:#e1ebff;color:var(--blue,#315de6)}
.research-evidence-page .file-illustration>svg{width:28px;height:28px;stroke-width:1.8}
.ds .research-evidence-page .research-file-drop>strong,.ds .research-evidence-page .research-file-drop>small{grid-column:2;text-align:left;margin:0;line-height:1.45;word-break:keep-all}
.ds .research-evidence-page .research-file-drop>strong{color:var(--blue,#315de6);font-size:17px;font-weight:650}
.ds .research-evidence-page .research-file-drop>small{color:#536580;font-size:13px}
.ds .research-evidence-page .research-file-drop:is(:hover,[data-drag=true]){background:#e9f0ff;border-color:var(--blue,#315de6)}
.ds .research-evidence-page .research-file-drop:has([aria-invalid=true]){border-color:var(--danger,#d33443);background:#fff5f6}
@keyframes order-file-lift{50%{transform:translateY(-2.6px)}}
@media(prefers-reduced-motion:no-preference){.research-file-drop:is(:hover,[data-drag=true]) .lucide-file-up path:nth-child(n+3){animation:order-file-lift .66s ease-in-out 2}}
.ds .research-evidence-page .research-evidence-settings{display:flex;flex-direction:column;gap:16px}
.ds .research-evidence-page .research-evidence-settings>p{margin:0;line-height:1.55}
.ds .research-evidence-page .research-evidence-settings>p.research-file-guide{font-size:14px;color:#586577}
.ds .research-evidence-page .proof-purpose ul{padding:0;list-style:none;display:grid;gap:8px}
.ds .research-evidence-page .proof-purpose li{display:flex;gap:8px;align-items:flex-start;word-break:keep-all;line-height:1.55}
.ds .research-evidence-page .proof-purpose li:before{content:none}
.ds .research-evidence-page .proof-purpose li>svg{width:17px;height:17px;flex:0 0 auto;margin-top:2px;color:var(--blue,#315de6)}
.ds .research-evidence-page .research-evidence-pages,.ds .signature-page .research-signature-documents>.research-evidence-pages{box-sizing:border-box;min-width:0;width:100%;max-width:100%;display:flex;gap:12px;margin:0;padding:0 0 2px;flex-flow:row nowrap;overflow-x:auto;overscroll-behavior-x:contain;scrollbar-width:none;touch-action:pan-x pan-y}
.ds .research-evidence-page .research-evidence-pages:empty{display:none}
.research-evidence-pages::-webkit-scrollbar{display:none}
.ds .research-evidence-page .research-evidence-pages>section,.ds .signature-page .research-signature-documents .research-evidence-pages>section{box-sizing:border-box;flex:0 0 116px;width:116px;padding:0;border:0;background:transparent;display:flex;gap:7px;align-items:stretch;flex-direction:column}
.ds .research-evidence-page .research-evidence-pages canvas,.ds .signature-page .research-signature-documents .research-evidence-pages canvas{display:block;box-sizing:border-box;padding:4px;width:100%;height:124px!important;object-fit:contain;border:1px solid #dce2ed!important;border-radius:12px;background:white;touch-action:pan-x pan-y!important;cursor:pointer}
.ds .research-evidence-page .research-evidence-pages canvas:hover{border-color:#315de6!important}
.ds .research-evidence-page .research-evidence-pages>section>small{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;line-height:18px;font-size:12px;color:#566476}
.ds .research-evidence-page .research-evidence-pages[data-dragging],.ds .research-evidence-page .research-evidence-pages[data-dragging] canvas{user-select:none;cursor:grabbing}
.ds .research-evidence-page .research-evidence-pages[data-locked]{opacity:.6;pointer-events:none}
.ds .research-evidence-page .research-evidence-pages .site-match{display:flex;align-items:center;gap:4px;padding:7px 8px;min-height:36px;line-height:1.4;border:1px solid #d5e2fa;border-radius:10px;background:#edf3ff;color:#224fb5;cursor:pointer;margin:0;font-size:13px;font-weight:550;text-align:left}
.ds .research-evidence-page .research-evidence-pages .site-match::after{content:'';width:6px;height:6px;border:solid currentColor;border-width:0 1.5px 1.5px 0;transform:rotate(45deg);margin-left:auto;margin-right:3px}
.ds .research-evidence-page .research-evidence-pages .site-match[data-missing]{color:#62330e;border-color:#f4cf94;background:#fff8e8}
.ds .research-workflow .research-site-choice,.ds .research-site-choice{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));align-content:start;gap:12px;box-sizing:border-box;padding:24px;max-width:520px}
.research-site-choice>h2,.research-site-choice>p,.research-site-choice>button.site-batch{grid-column:1/-1}
.ds .research-site-choice>p{margin:0 0 8px;color:#586577}
.ds .research-site-choice button.site-card{padding:18px 10px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;background:#fff;border:1px solid #e2e6ec;border-radius:18px;color:#191f28;font-size:16px;font-weight:650}
.ds .research-site-choice button.site-card:is(:hover,[aria-pressed=true]){border-color:#315de6;background:#f3f7ff}
.ds .site-card .site-identity{display:grid;place-items:center;color:#315de6;background:#e5edff;border-radius:18px;height:64px;width:64px}
.ds .site-card:nth-of-type(2) .site-identity{color:#167a65;background:#e2f8f0}
.ds .site-card .site-identity>svg{width:36px;height:36px}
.ds .site-card .site-identity>.site-wordmark{font-weight:900;letter-spacing:-.7px;color:#191f28;font-size:17px}
.ds .research-evidence-viewer::backdrop{background:rgba(22,31,48,.42);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px)}
html:has(.research-evidence-viewer[open],dialog.research-site-choice[open]){overflow:hidden}
.ds .research-evidence-page .research-evidence-settings .research-evidence-viewer .research-viewer-toolbar{flex-wrap:wrap}
.ds .research-evidence-viewer[data-single=true] .research-viewer-toolbar{flex-wrap:wrap}
@media(max-width:420px){.ds .research-evidence-viewer .research-viewer-toolbar button{padding-inline:8px;font-size:14px}}

.ds .research-site-choice .site-batch{margin-top:8px;background:var(--blue,#315de6);color:white}
.ds dialog.research-site-choice:not([open]){display:none}
.ds dialog.research-site-choice{width:min(370px,95vw);border:0;border-radius:22px;box-shadow:0 10px 30px #002b6414}
.ds dialog.research-site-choice::backdrop{background:#111a2e60;backdrop-filter:blur(6px)}
.ds .research-evidence-page.signature-page .research-evidence-settings{gap:0;padding-bottom:80px}
.ds .research-evidence-page.signature-page .research-signature-summary{box-sizing:border-box;display:grid;grid-template-columns:minmax(0,1fr);padding:16px;gap:12px;margin:0 0 12px;border-radius:18px;background:#f4f6f9}
.ds .research-evidence-page.signature-page .research-signature-documents{display:block}
.ds .research-signature-summary .row{display:flex;align-items:center;justify-content:space-between;font-size:15px;line-height:1.5;gap:10px}
.ds .research-signature-summary .row>strong{overflow-wrap:anywhere;text-align:right}
.ds .research-evidence-page.signature-page .research-evidence-pages>section{flex-basis:92px;width:92px}
.ds .research-evidence-page.signature-page .research-evidence-pages canvas{height:102px!important}
.ds .research-evidence-page.signature-page .research-evidence-pages small{display:none}
.ds .research-evidence-page.signature-page .signature-label>h3{font-size:18px;line-height:1.5}
.ds .research-evidence-page.signature-page .research-signature-pad>.wf-sign-placeholder{font-size:15px;white-space:nowrap;word-break:keep-all}
.ds .research-evidence-page.signature-page .research-signature[disabled]{opacity:.6;pointer-events:none}
.ds .research-evidence-page .research-evidence-settings>label.check-row,.ds .product-auth-sheet .auth-sheet .terms-page>.check-row,.ds .product-auth-sheet .auth-sheet .consent-block .check-row{display:flex;align-items:center;gap:8px;font-size:16px;line-height:1.5;letter-spacing:-.3px}
.ds .research-evidence-page .research-evidence-settings>label.check-row{padding:6px 0;min-height:44px;margin:8px 0 0;word-break:keep-all}
.ds .research-evidence-page .research-review-trigger{display:flex;justify-content:center;margin:12px 0 0;min-height:44px;width:100%;background:#edf3ff;color:#244dbb;font-size:15px;font-weight:600}
.ds .research-evidence-page .research-review-result{padding:8px;margin:0;color:#4e5968}
.ds .research-evidence-page .research-review-result:empty{display:none}
.ds .research-evidence-page .research-review-result[data-error=true]{color:var(--danger,#d33443)}
.ds .research-evidence-page .wf-status{overflow-wrap:anywhere;white-space:pre-line}
.ds .memo-meter{display:flex;justify-content:flex-end;align-items:center;gap:12px;font-size:13px;color:#6b7684}
.ds .memo-meter progress{width:80px;height:6px;accent-color:var(--blue,#315de6)}
.ds .memo-meter:empty{display:none}
`;

export function enablePageRail(pages,on){
  let drag,preventClick=false;
  on(pages,'pointerdown',event=>{
    preventClick=false;
    if(event.button!==0||event.pointerType==='touch'||pages.scrollWidth<=pages.clientWidth||pages.inert)return;
    drag={x:event.clientX,left:pages.scrollLeft,id:event.pointerId};
  },{capture:true});
  on(pages,'pointermove',event=>{
    if(!drag||drag.id!==event.pointerId)return;
    const dx=event.clientX-drag.x;
    if(!preventClick&&Math.abs(dx)<5)return;
    if(!preventClick){pages.setPointerCapture?.(drag.id);pages.dataset.dragging='';preventClick=true;}
    event.preventDefault();pages.scrollLeft=drag.left-dx;
  });
  const reset=()=>{drag=null;delete pages.dataset.dragging;};
  for(const type of ['pointerup','pointercancel','lostpointercapture'])on(pages,type,reset,{capture:true});
  on(pages,'pointerleave',()=>{if(!preventClick)reset();});
  on(pages,'click',event=>{
    if((preventClick&&event.detail!==0)||pages.inert){event.preventDefault();event.stopImmediatePropagation();}
    preventClick=false;
  },{capture:true});
}

// All previews use the same canvas as the encoder. Matching is explicit for
// additional pages so neither PDF order nor file names silently choose a site.
export function pickSite({win,el,icon,sites,pick,current,signal}){
  const dialog=el('dialog',undefined,'research-site-choice');
  dialog.setAttribute('aria-label','등록증과 사업장 연결');
  const close=()=>{dialog.close();dialog.remove();};
  dialog.append(el('h2','어느 사업장의 등록증인가요?'));
  for(const site of sites){
    const card=siteCard(el,icon,site);
    card.setAttribute('aria-pressed',String(site.site_id===current));
    card.onclick=()=>{pick(site);close();};dialog.append(card);
  }
  const cancel=el('button','닫기','btn text');cancel.type='button';cancel.onclick=close;
  dialog.append(cancel);dialog.addEventListener('cancel',event=>{event.preventDefault();close();});
  dialog.addEventListener('click',event=>{if(event.target===dialog)close();});
  signal?.addEventListener('abort',()=>dialog.remove(),{once:true});
  win.document.body.append(dialog);dialog.showModal();
}
export function siteCard(el,icon,site){
  const card=el('button',undefined,'site-card'),logo=el('span',undefined,'site-identity');
  card.type='button';logo.setAttribute('aria-hidden','true');
  const word=card.ownerDocument.querySelector('.order-product-brand .brand-word');
  if(word&&site.context.businessName.startsWith('오더 '))logo.append(el('span',word.textContent,'site-wordmark'));
  else logo.append(icon('store'));
  card.append(logo,el('span',site.context.businessName));
  return card;
}

// This adapter is used only for the isolated review cases created by the
// business/site example. Never derive a new operational case from a DOM id.
export function isolatedSiteEditor(win,options,review,signal){
  if(!review?.sites?.length||review.api?.adapter?.fixture?.source?.kind!=='dummy'||!review.api.reviewScenario||options.kind!=='business'||options.readOnly)return options;
  const groups=()=>review.assignments,receipts=new Map(),keys=new Map();
  let primary,transaction;
  return {...options,
    async fetcher(url,settings={}){
      if(settings.method!=='POST')return options.fetcher(url,settings);
      const request=settings.headers['Idempotency-Key'];
      if(!transaction||request!==transaction){transaction=request;receipts.clear();keys.clear();}
      const bytes=settings.body,view=new win.DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
      const selected=groups(),pages=[],sites=review.sites.filter(site=>selected.includes(site));
      if(bytes[5]!==selected.length||!sites.length||selected.some(site=>!sites.includes(site)))throw Error('모든 자료의 사업장을 골라 주세요.');
      let offset=6;
      for(const site of selected){
        const size=4+view.getUint16(offset)*view.getUint16(offset+2);
        pages.push([site,bytes.subarray(offset,offset+size)]);offset+=size;
      }
      if(offset!==bytes.length)throw Error('자료를 다시 선택해 주세요.');
      primary=sites[0];let first;
      for(const site of sites){
        if(signal.aborted)throw new win.DOMException('Cancelled','AbortError');
        const chunks=pages.filter(([owner])=>owner===site).map(([,chunk])=>chunk);
        const packet=new win.Uint8Array(chunks.reduce((size,c)=>size+c.length,6));packet.set(bytes.subarray(0,6));packet[5]=chunks.length;
        let cursor=6;for(const chunk of chunks){packet.set(chunk,cursor);cursor+=chunk.length;}
        if(!keys.has(site))keys.set(site,win.crypto.randomUUID());
        const endpoint=new win.URL(url,win.location.href);endpoint.searchParams.set('caseId',site.id);
        const response=await options.fetcher(endpoint.pathname+endpoint.search,{...settings,body:packet,headers:{...settings.headers,'Idempotency-Key':keys.get(site)}});
        if(!response.ok)return response;
        const result=await response.json();
        if(!result.evidenceId)throw Error('등록증을 접수하지 못했어요.');
        receipts.set(site,result.evidenceId);if(site===primary)first=result;
      }
      return {ok:true,json:async()=>first};
    },
    async onReceipt(id,button){
      for(const [site,evidenceId] of receipts){
        if(site.id===options.caseId)continue;
        await review.api.adapter.workflows.transition(site,'attach',{evidenceId},signal);
        receipts.delete(site);
      }
      const original=review.sites.find(site=>site.id===options.caseId);
      if(original&&receipts.has(original))return options.onReceipt(receipts.get(original),button);
      const panel=options.container.closest('.research-evidence-page');
      if(!panel||signal.aborted)return false;
      panel.dataset.success='true';
      return true;
    }};
}

export function mountReviewTrigger({win,el,on,settings,options,review,signal,file,pages,save,consent}){
  if(!review?.api?.adapter?.fixture||review.api.adapter.fixture.source?.kind!=='dummy'||!win.ORDER_EVIDENCE_REVIEW||options.readOnly)return;
  const request=el('button','AI 검토 요청','btn research-review-trigger'),status=el('p','','research-review-result');
  request.type='button';request.hidden=true;status.setAttribute('role','status');consent.after(request,status);
  let pending=false;
  on(file,'change',()=>{request.hidden=true;status.textContent='';},{capture:true});
  on(settings,'research-evidence-ready',event=>{request.hidden=event.detail.example;});
  on(settings,'research-evidence-edited',()=>{status.textContent='';});
  on(request,'click',async()=>{
    if(pending||request.hidden||file.disabled||save.disabled||signal.aborted)return;
    status.textContent='';delete status.dataset.error;
    const canvases=[...pages.querySelectorAll('canvas')];
    const sites=review.sites?.map(site=>({name:site.context.businessName,siteId:site.site_id,pages:review.assignments.flatMap((owner,i)=>owner===site?[i+1]:[])})).filter(site=>site.pages.length);
    if(!canvases.length||canvases.length>6){status.textContent='자동 확인은 한 번에 1~6장까지 가능해요.';return;}
    if(sites&&review.assignments.some(owner=>!owner)){status.textContent='등록증마다 사업장을 골라 주세요.';return;}
    pending=true;request.disabled=true;request.setAttribute('aria-busy','true');
    const prior=settings.inert;settings.inert=true;
    try{
      // Only the masked rasters are exported. Original files, names, signature,
      // memo and PDF metadata never enter the review request.
      const files=[];
      for(const canvas of canvases){
        const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
        if(signal.aborted)return;
        if(!blob||blob.size>3*1024*1024)throw Error('자동 확인은 장당 3MB 이하의 자료만 가능해요.');
        files.push(new win.File([blob],'page-'+(files.length+1)+'.png',{type:'image/png'}));
      }
      if(files.reduce((n,item)=>n+item.size,0)>12*1024*1024)throw Error('자동 확인은 총 12MB 이하의 자료만 가능해요.');
      const result=await win.ORDER_EVIDENCE_REVIEW({kind:options.kind==='business'?'business':'proof',files,
        ...(review.business?{business:review.business}:{}),caseId:options.caseId,...(sites?{sites}:{})});
      if(signal.aborted||result?.status==='cancelled')return;
      if(result?.status==='submitted'){status.textContent='자동 확인을 요청했어요.';return;}
      throw Error(result?.status==='unavailable'?'현재 자동 확인을 이용할 수 없어요.':result?.message||'자동 확인을 요청하지 못했어요.');
    }catch(error){if(!signal.aborted){status.dataset.error='true';status.textContent=error.message;}}
    finally{pending=false;request.disabled=false;request.removeAttribute('aria-busy');settings.inert=prior;}
  });
}
