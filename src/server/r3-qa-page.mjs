import {signatureLibraryRuntime,signatureLibraryCss} from './signature-library.mjs';
import {frameStyle,authoredFrameDocuments} from './r3-authored-frame.mjs';
import {catalog, cssHash, cssGzip, previousCssGzip, previousCssHash, frames, release} from './r3-ui/catalog.gen.mjs';
import {runtimes} from './r3-ui/runtime.gen.mjs';

import {archivedRows,archivedBodies,archivedScripts} from './r3-ui/reviewed-r3.gen.mjs';
import * as beforeRework from './r3-ui/pre-rework.gen.mjs';
import * as beforeMotion from './r3-ui/motion-history.gen.mjs';
import * as beforeInteraction from './r3-ui/interaction-history.gen.mjs';
import * as beforeBrand from './r3-ui/brand-history.gen.mjs';
import * as beforeLogoCorrection from './r3-ui/logo-correction-history.gen.mjs';
import {approvedHash,reviewHashes,approvedWidths} from './r3-ui/approved-width.mjs';
import {approvedRegistry} from './r3-ui/approved-registry.mjs';
import {readPublication} from './r3-qa-publication.mjs';
import {qaMvpRuntimeCode} from './r3-ui/qa-assets.gen.mjs';
import {getQaSupplemental,qaMvpCss} from './r3-qa-assets.mjs';
import {defaultQaNavigation} from './r3-qa-navigation.mjs';
import * as supplementalHistory from './r3-ui/supplemental-history.gen.mjs';
import {isProductLiveTarget} from './product-lab-page.mjs';
import {qaReviewHash,qaReviewHashes,priorReviewRuntime,withQaReviewRuntime} from './r3-qa-review-runtime.mjs';
import {isReviewedEpochTarget,readReviewedEpochArtifact,readReviewedEpochBody,readReviewedSignatures,readRecordedShowcase} from './r3-qa-epoch-history.mjs';
import {isResearchRow,isRetiredResearchRow,researchNativeRows,researchArtifactHash,researchArtifact,archivedResearchTarget,archivedResearchArtifact} from './research-app/page.mjs';

const utf8=new TextEncoder();
const js=v=>JSON.stringify(v).replaceAll('<','\\u003c');
const esc=s=>s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const cached=new Map();
async function sha(s){const b=await crypto.subtle.digest('SHA-256',utf8.encode(s));return [...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('');}
async function inflate(data){const bytes=Uint8Array.from(atob(data),c=>c.charCodeAt(0));return new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).text();}
let historicalBodyIndex,publishedBootstrap,interactionBootstrap,brandBootstrap,logoCorrectionBootstrap;
export async function resolveR3HistoricalBody(digest){
  const reviewed=await readReviewedEpochBody(digest);
  if(reviewed!==null)return reviewed;
  historicalBodyIndex??=inflate(beforeMotion.archivedBodyPack).then(JSON.parse);
  const {fragments,paths}=await historicalBodyIndex;
  return paths[digest].map(index=>fragments[index]).join('');
}
let stylesheet,oldStylesheet;
const styles=version=>version==='previous'?(oldStylesheet??=inflate(previousCssGzip)):(stylesheet??=inflate(cssGzip));
async function pinnedSignature(row,width,pin){
  if(!pin||!['common/default/email','component-library/components/email'].includes(row?.id))return;
  for(const saved of await readReviewedSignatures()){
    const hashes=saved.hashes[row.id],content=hashes[width];
    if(content&&(pin===content||pin===await qaReviewHash(row,content)||await priorReviewRuntime(row,content,pin))){
      return {...saved,hashes};
    }
  }
}
async function pinnedBoard(doc,width,pin){
  if(!pin||doc?.row.screen!=='component-library'||!approvedWidths.includes(width))return;
  const saved=await pinnedSignature(doc.row,width,pin);
  if(saved)doc={...doc,...(await getQaSupplemental()).signatureBoard(saved.css,saved.runtime)};
  const recorded=await readRecordedShowcase();
  const mount=doc.mount.replace(qaMvpRuntimeCode,()=>recorded);
  const content=await sha([doc.row.id,width,doc.body,cssHash,doc.css,mount].join('|'));
  if(saved&&content!==saved.hashes[width])return;
  if(pin===content||pin===await qaReviewHash(doc.row,content)||await priorReviewRuntime(doc.row,content,pin)){
    return {...doc,mount,hashes:{[width]:content}};
  }
}
export async function isR3ReviewTarget(target,revision=release,env,origin){
  if(revision!==release||!target||!approvedWidths.includes(target.viewport))return false;
  if(Object.hasOwn(target,'mode')&&!['simple','detailed'].includes(target.mode))return false;
  const mode=target.mode??'simple';
  if(mode==='simple'&&isProductLiveTarget(target))return true;
  const researchRow=catalog.find(row=>row.id===[target.screen,target.state,target.variant].join('/'))||(await getQaSupplemental()).rows.find(row=>row.id===[target.screen,target.state,target.variant].join('/'))||researchNativeRows.find(row=>row.id===[target.screen,target.state,target.variant].join('/'));
  if(isResearchRow(researchRow)&&await researchArtifactHash(researchRow,target.viewport,mode)===target.artifactHash)return true;
  if(await archivedResearchTarget(target))return true;
  if(mode==='detailed')return false;
  if(await isReviewedEpochTarget(target,revision,env,origin))return true;
  if(target.screen==='common'&&await pinnedSignature(researchRow,target.viewport,target.artifactHash))return true;
  const preserved=supplementalHistory.supplementalHistoryRows[[target.screen,target.state,target.variant].join('/')];
  if(preserved?.hashes[target.viewport]===target.artifactHash)return true;
  const additional=(await getQaSupplemental()).documents.get([target.screen,target.state,target.variant].join('/'));
  if(additional?.hashes[target.viewport]===target.artifactHash)return true;
  if(additional&&target.artifactHash&&(await qaReviewHash(additional.row,additional.hashes[target.viewport])===target.artifactHash||
      await priorReviewRuntime(additional.row,additional.hashes[target.viewport],target.artifactHash)))return true;
  if(await pinnedBoard(additional,target.viewport,target.artifactHash))return true;
  const row=catalog.find(f=>f.screen===target.screen&&f.state===target.state&&f.variant===target.variant);
  if(!row)return false;
  const [current,previous]=await Promise.all(['current','previous'].map(version=>approvedHash(row,target.viewport,version)));
  if(target.artifactHash&&(await qaReviewHash(row,current)===target.artifactHash||await priorReviewRuntime(row,current,target.artifactHash)))return true;
  if(current===target.artifactHash||previous===target.artifactHash)return true;
  for(const archive of [beforeLogoCorrection.archivedRows,beforeBrand.archivedRows,beforeInteraction.archivedRows,beforeMotion.publishedRows,archivedRows,beforeRework.archivedRows,beforeMotion.archivedRows,beforeMotion.stageRows]){
    const preserved=archive[row.id];if(preserved&&await approvedHash(preserved,target.viewport,'current')===target.artifactHash)return true;
  }
  return false;
}
const apiHeaders={'Cache-Control':'private, no-store, max-age=0','Vary':'Cookie, Cf-Access-Jwt-Assertion','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Content-Security-Policy':"default-src 'none';frame-ancestors 'none';sandbox",'X-Robots-Tag':'noindex'};
const json=(j,status=200)=>Response.json(j,{status,headers:apiHeaders});
export async function serveR3Artifact(request,env){
  if(request.method!=='GET')return json({error:'METHOD_NOT_ALLOWED'},405);
  const q=new URL(request.url).searchParams;
  const mode=q.get('mode')??'simple';
  if(!['simple','detailed'].includes(mode)||q.getAll('mode').length>1)return json({error:'INVALID_REVIEW_MODE'},400);
  if(!q.has('id')){
    if(q.size&&!(q.size===1&&q.has('mode')))return json({error:'INVALID_CATALOG_REQUEST'},400);
    // Reference metadata belongs to the outer review tool. Rendered product documents keep their release identities.
    const additions=await getQaSupplemental(),byId=new Map(additions.rows.map(row=>[row.id,row]));
    const supplemental=additions.rows.filter(row=>row.supplemental),sales=supplemental.filter(row=>row.screen==='admin-analytics');
    let salesInserted=false;
    const authoredInventory=[...catalog.flatMap(row=>{
      const selected=byId.get(row.id)||row;
      if(row.screen==='admin-analytics'&&!salesInserted){salesInserted=true;return [...sales,selected];}
      return [selected];
    }),...supplemental.filter(row=>row.screen!=='admin-analytics')];
    const authoredIds=new Set(authoredInventory.map(row=>row.id));
    const inventory=[...authoredInventory,...researchNativeRows.filter(row=>!authoredIds.has(row.id))];
    // Keep superseded account IDs in the review index for their original
    // threads. The active menu only offers one owner for each action.
    const inactiveAccountExamples=new Set(['store-settings/detail','profile/recovery-register-pending','profile/recovery-register-unavailable','profile/restricted','profile/connections','profile/device','profile/personal',
      'account-settings/normal','account-settings/edit','account-settings/notifications',
      'session-access/denied','session-access/unverified','session-access/draft']);
    const accountLabels={'proof/checking':'업로드 중','proof/ready':'업로드 완료 · 서명',
      'store-settings/edit':'사업장 정보 입력됨','store-settings/detail':'사업장 목록','store-settings/add':'사업장 추가','profile/menu':'기본','profile/default':'개인정보','profile/profile-menu':'프로필 메뉴',
      'profile/notification':'알림','profile/notification-detail':'알림 게시물','account-settings/sessions':'연결된 기기',
      'account-settings/withdraw':'회원탈퇴'};
    const currentInventory=inventory.filter(row=>!isRetiredResearchRow(row)).map(row=>{
      const name=accountLabels[row.screen+'/'+row.state];
      return name||row.screen==='profile'?{...row,stateLabel:name||row.stateLabel,
        ...(row.screen==='profile'?{label:'프로필·알림 설정'}:{})}:row;
    });
    const first=currentInventory.findIndex(r=>r.screen==='profile');
    const menu=currentInventory.findIndex(r=>r.screen==='profile'&&r.state==='menu');
    if(menu>first&&first!==-1)currentInventory.splice(first,0,...currentInventory.splice(menu,1));
    const items=await Promise.all((mode==='detailed'?currentInventory.filter(isResearchRow):currentInventory).map(async row=>{
      const {id,screen,state,variant,group,label,stateLabel,defaultWidth,phase,role,authoredChange,supplemental}=row;
      const reference=approvedRegistry[screen];
      let contentHashes=row.hashes?await reviewHashes(row):null;
      const application=isResearchRow(row),hashes=application?Object.fromEntries(await Promise.all(approvedWidths.map(async width=>[width,await researchArtifactHash(row,width,mode)]))):await qaReviewHashes(row,contentHashes);
      // Native app pages have no earlier authored-document identity. Their
      // review identity is the sealed application build at this route/width.
      contentHashes??=hashes;
      // The catalog carries both modes so an existing pinned review remains
      // addressable even when its example is no longer offered in that mode.
      const simpleOnly=screen==='q2'&&state==='unknown'||['q1','q3'].includes(screen)&&state==='guest';
      const detailedOnly=screen==='q2'&&['single','mixed'].includes(state)
        ||screen==='q3'&&['new-site-save','duplicate-site','no-sites'].includes(state)
        ||screen==='q4'&&['mixed','missing-dialog'].includes(state);
      const qaModes=inactiveAccountExamples.has(screen+'/'+state)?[]:simpleOnly?['simple']:detailedOnly?['detailed']:null;
      return {hashes,contentHashes,application,id,screen,state,variant,group,label:screen==='admin-analytics'?'매출 현황':screen==='q2'?'Q2 구매량·현재 가격':label,stateLabel:screen==='signup'&&state==='mismatch'?'비밀번호 길이 오류':screen==='login'&&state==='error'?'비밀번호 오류':screen==='login'&&state==='email-error'?'이메일 형식 오류':screen==='password'&&state==='sent'?'재설정 링크 발송 안내':screen==='otp'&&state==='sending'?'재전송 대기':stateLabel,defaultWidth,phase,role,...(qaModes?{qaModes}:{}),
        description:screen==='login'?'이메일과 비밀번호 입력, 간편 로그인, 오류와 시도 제한을 확인합니다.':row.description||reference?.description||'',
        routeIds:reference?.routeIds||[],variantLabel:reference?.variants?.[variant]||variant,
        authoredChange:Boolean(authoredChange),supplemental:Boolean(supplemental),...(['q1','q2'].includes(screen)?{reviewHold:'hi-fi-simple-and-detailed'}:{})};
    }));
    return json({release,items,navigationDefaults:defaultQaNavigation(items.map(row=>row.screen)),publication:await readPublication(env?.ORDER_QA_DB,new URL(request.url).hostname),...(mode==='detailed'?{mode}:{})});
  }
  // An explicitly requested simple mode has the exact historical wire shape.
  // Detailed mode may only resolve a mode-bound research artifact below.
  if(mode==='simple')q.delete('mode');
  if(['current','recorded'].includes(q.get('version'))&&approvedWidths.includes(Number(q.get('width')))&&[...q.keys()].every(key=>['id','width','version','artifactHash','mode'].includes(key))){
    const row=(await getQaSupplemental()).rows.find(row=>row.id===q.get('id'))||catalog.find(row=>row.id===q.get('id'))||researchNativeRows.find(row=>row.id===q.get('id'));
    if(q.get('version')==='current'&&!q.has('artifactHash')&&isRetiredResearchRow(row))return json({error:'RETIRED_REVIEW_TARGET'},404);
    if(isResearchRow(row)){
      const hash=await researchArtifactHash(row,Number(q.get('width')),mode),pinned=q.get('artifactHash');
      if(pinned===hash||!pinned&&q.get('version')==='current')return json(await researchArtifact(row,Number(q.get('width')),env,new URL(request.url).origin,mode));
    }
    if(q.has('artifactHash')){const saved=await archivedResearchArtifact(q.get('id'),Number(q.get('width')),q.get('artifactHash'),env,new URL(request.url).origin,mode);if(saved)return json(saved);}
  }
  if(mode==='detailed')return json({error:'UNKNOWN_REVIEW_TARGET'},404);
  // An explicit pinned identity belongs to the captured release, even after
  // the current HTML, shared QA fixture runtime or source catalogue changes.
  if(['recorded','current'].includes(q.get('version'))&&q.has('artifactHash')&&[...q.keys()].every(k=>['id','width','version','artifactHash'].includes(k))){
    const saved=await readReviewedEpochArtifact(q.get('id'),Number(q.get('width')),q.get('artifactHash'),env,new URL(request.url).origin);
    if(saved)return json(saved.exactResponse?saved.artifact:{...saved.artifact,replayFrame:saved.replayFrame,archivedSource:saved.archivedSource});
  }
  const savedSupplement=supplementalHistory.supplementalHistoryRows[q.get('id')];
  if(savedSupplement&&['recorded','current','prior-r3'].includes(q.get('version'))&&approvedWidths.includes(Number(q.get('width')))&&q.get('artifactHash')===savedSupplement.hashes[Number(q.get('width'))]&&[...q.keys()].every(k=>['id','width','version','artifactHash'].includes(k))){
    const width=Number(q.get('width')),artifactHash=savedSupplement.hashes[width],body=await inflate(supplementalHistory.supplementalHistoryBodies[savedSupplement.body]);
    const css=await inflate(supplementalHistory.supplementalHistoryCssGzip)+supplementalHistory.supplementalHistoryExtraCss;
    const mount=await inflate(supplementalHistory.supplementalHistoryScripts[savedSupplement.script]);
    const common='<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>'+esc(savedSupplement.row.label)+'</title>';
    const html=common+'<!--R3-POLICY--><style>'+css+frameStyle+'</style></head><body>'+body+'<!--R3-FRAME--></body></html>';
    const editable=common+'<meta http-equiv="Content-Security-Policy" content="default-src \'none\';style-src \'unsafe-inline\';img-src data:;form-action \'none\';base-uri \'none\'"><style>'+css+'\nbody{max-width:'+width+'px}</style></head><body>'+body+'</body></html>';
    return json({release,version:'prior-r3',hash:artifactHash,html,editable,exportHash:await sha(editable),mount,file:release+'_'+q.get('id').replaceAll('/','_')+'_'+width+'.html'});
  }
  // A previous-version pin is an immutable authored page. Supplemental documents
  // can only serve current/recorded requests and are expensive to compose cold.
  let supplement=['current','recorded'].includes(q.get('version'))?(await getQaSupplemental()).documents.get(q.get('id')):null;
  if(supplement&&approvedWidths.includes(Number(q.get('width')))&&['current','recorded'].includes(q.get('version'))&&[...q.keys()].every(k=>['id','width','version','artifactHash'].includes(k))){
    const width=Number(q.get('width')),pinned=q.get('artifactHash');
    supplement=await pinnedBoard(supplement,width,pinned)??supplement;
    const artifactHash=supplement.hashes[width];
    const reviewHash=await qaReviewHash(supplement.row,artifactHash);
    const prior=await priorReviewRuntime(supplement.row,artifactHash,pinned);
    if((q.get('version')==='current'&&!pinned)||pinned===artifactHash||pinned===reviewHash||prior){
      const css=await styles('current'),extraCss=supplement.css||qaMvpCss,title=esc(supplement.row.label+' · '+supplement.row.stateLabel),body=supplement.body;
      const common='<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>'+title+'</title>';
      const meta=js({release,artifactHash,version:'current',screen:supplement.row.screen,state:supplement.row.state,variant:'email',viewport:width,bodySha256:await sha(body),cssSha256:await sha(css+extraCss)});
      const html=common+'<!--R3-POLICY--><style>'+css+extraCss+frameStyle+'</style></head><body>'+body+'<!--R3-FRAME--></body></html>';
      const editable=common+'<meta http-equiv="Content-Security-Policy" content="default-src \'none\';style-src \'unsafe-inline\';img-src data:;form-action \'none\';base-uri \'none\'"><style>'+css+extraCss+'\nbody{max-width:'+width+'px}</style></head><body>'+body+'<script type="application/json" id="frame-meta">'+meta+'</script></body></html>';
      const result={release,version:'current',hash:artifactHash,html,editable,viewport:width,exportHash:await sha(editable),mount:supplement.mount,file:release+'_'+supplement.row.id.replaceAll('/','_')+'_'+width+'.html'};
      return json(!pinned||pinned===reviewHash||prior?await withQaReviewRuntime(result,supplement.row,prior):result);
    }
  }
  let r=catalog.find(f=>f.id===q.get('id')); const width=Number(q.get('width'));let version=q.get('version');
  if(!r||!approvedWidths.includes(width)||!['current','previous','prior-r3','recorded'].includes(version)||[...q.keys()].some(k=>!['id','width','version','artifactHash'].includes(k)))return json({error:'UNKNOWN_REVIEW_TARGET'},404);
  const requestedHash=q.get('artifactHash');
  const saved=['current','recorded'].includes(version)&&await pinnedSignature(r,width,requestedHash);
  if(saved)r={...r,hashes:saved.hashes,currentStyleHash:saved.currentStyleHash};
  const currentReviewHash=await qaReviewHash(r,await approvedHash(r,width,'current'));
  const prior=Boolean(requestedHash)&&['current','recorded'].includes(version)&&
    await priorReviewRuntime(r,await approvedHash(r,width,'current'),requestedHash);
  const useRuntime=(!requestedHash&&version==='current')||requestedHash===currentReviewHash||prior;
  const pinned=requestedHash===currentReviewHash||prior?await approvedHash(r,width,'current'):requestedHash;
  const history=[beforeLogoCorrection.archivedRows[r.id],beforeBrand.archivedRows[r.id],beforeInteraction.archivedRows[r.id],beforeMotion.publishedRows[r.id],archivedRows[r.id],beforeRework.archivedRows[r.id],beforeMotion.archivedRows[r.id],beforeMotion.stageRows[r.id]].filter(Boolean);
  let archived=null;
  if(version==='prior-r3'&&!pinned)archived=archivedRows[r.id]||null;
  if(pinned){
    if(!/^[0-9a-f]{64}$/.test(pinned))return json({error:'UNKNOWN_REVIEW_TARGET'},404);
    const requested=version;
    if(requested==='recorded'||requested==='current'||requested==='prior-r3'){
      if(requested!=='prior-r3' && pinned===await approvedHash(r,width,'current'))version='current';
      else {
        for(const row of history)if(pinned===await approvedHash(row,width,'current')){archived=row;break;}
        if(archived)version='prior-r3';
        else if(requested==='recorded')version='previous';
      }
    }
  }else if(version==='recorded')return json({error:'UNKNOWN_REVIEW_TARGET'},404);
  const sourceVersion=version==='previous'?'previous':'current';
  const bodyDigest=archived?.body??r[sourceVersion];
  const artifactHash=await approvedHash(archived||r,width,sourceVersion);
  if(pinned&&pinned!==artifactHash)return json({error:'UNKNOWN_REVIEW_TARGET'},404);
  // Old interaction/logo/brand bodies remain in the reviewed epoch fragment pack when the
  // current/previous catalogue no longer references them. Their original
  // archive modules are unchanged and need not be duplicated in this bundle.
  const packed=frames[bodyDigest]||archivedBodies[bodyDigest]||beforeRework.archivedBodies[bodyDigest];
  const body=packed?await inflate(packed):await resolveR3HistoricalBody(bodyDigest);
  const interactionArchive=archived&&archived===beforeInteraction.archivedRows[r.id];
  const brandArchive=archived&&archived===beforeBrand.archivedRows[r.id];
  const logoCorrectionArchive=archived&&archived===beforeLogoCorrection.archivedRows[r.id];
  const archivedCssHash=logoCorrectionArchive?beforeLogoCorrection.cssHash:brandArchive?beforeBrand.cssHash:interactionArchive?beforeInteraction.cssHash:beforeMotion.cssHash;
  // Four frozen epochs have exactly the same CSS. Keep a single copy in
  // the Worker bundle. The archive test checks all four compressed sources.
  if(archived&&archivedCssHash!==beforeMotion.cssHash)throw Error('ARCHIVED_STYLE_MISMATCH');
  const css=archived&&cssHash!==archivedCssHash?await inflate(beforeMotion.cssGzip):await styles(sourceVersion);
  const libraryPad=!archived&&sourceVersion==='current'&&r.id==='common/default/email'&&body.includes('data-library-signature-slot');
  const {page,editable}=authoredFrameDocuments({r,width,release,artifactHash,version,bodyDigest,styleDigest:version==='previous'?previousCssHash:archived?archivedCssHash:libraryPad?r.currentStyleHash:cssHash,body,css:libraryPad?css+(saved?.css??signatureLibraryCss):css});
  const candidates={login:'account',signup:'account',otp:'account',password:'account',terms:'account',business:'business',proof:'business',signature:'business',onboarding:'member', 'quote-wait':'member'};
  const family=r.runtimeFamily || candidates[r.screen];
  let mount=sourceVersion==='current' && Object.hasOwn(runtimes,family) ? runtimes[family] : null;
  if(libraryPad)mount=(mount||'')+'\n'+(saved?.runtime??signatureLibraryRuntime);
  if(archived){
    mount=null;
    if(archived.script){
      if(!cached.has(archived.script))cached.set(archived.script,inflate(beforeLogoCorrection.archivedScripts[archived.script]||beforeBrand.archivedScripts[archived.script]||beforeInteraction.archivedScripts[archived.script]||archivedScripts[archived.script]||beforeRework.archivedScripts[archived.script]||beforeMotion.archivedScripts[archived.script]));
      mount=await cached.get(archived.script);
    }
  }
  let replayFrame=beforeMotion.replayFrame;
  if(archived&&archived===beforeMotion.stageRows[r.id])replayFrame=beforeMotion.stageFrame;
  if(archived&&archived===beforeMotion.publishedRows[r.id])replayFrame=await (publishedBootstrap??=inflate(beforeMotion.publishedFrameGzip));
  if(interactionArchive)replayFrame=await (interactionBootstrap??=inflate(beforeInteraction.replayFrameGzip));
  if(brandArchive)replayFrame=await (brandBootstrap??=inflate(beforeBrand.replayFrameGzip));
  if(logoCorrectionArchive)replayFrame=await (logoCorrectionBootstrap??=inflate(beforeLogoCorrection.replayFrameGzip));
  const result={release,version,hash:artifactHash,html:page,editable,viewport:width,exportHash:await sha(editable),mount,...(archived||sourceVersion==='previous'?{replayFrame}:{}),file:release+'_'+r.id.replaceAll('/','_')+'_'+width+'.html'};
  return json(useRuntime&&!archived&&sourceVersion==='current'?await withQaReviewRuntime(result,r,prior):result);
}
export {renderR3Qa} from './r3-qa-shell.mjs';
