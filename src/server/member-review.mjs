import {browserFunction} from './browser-source.mjs';
import {readVerifiedPart} from './private-review-part.mjs';
import {businessClassPath,businessChoices,readBusinessCatalogue} from './research-app/business-picker.mjs';
import {memberReview} from './r3-ui/member-review.gen.mjs';
import {installQaFixtureAdapter} from './r3-ui/qa-fixture-adapter.mjs';
import {readReviewPolicies} from './research-app/page.mjs';
import {reviewBuyerExamples} from './research-app/environment.mjs';
import {reviewFixtureLabels,reviewInboxes} from './research-app/notification-fixture-source.mjs';
import {defaultNotificationPreferences} from './research-app/notification-preferences-contract.mjs';

const type='ORDER_MEMBER_REVIEW_V1';

export function memberReviewRequest(request,env,url){
  const local=url.protocol==='http:'&&['localhost','127.0.0.1','[::1]'].includes(url.hostname);
  if(env.IA_MEMBER_REVIEW==='off'||url.pathname!=='/ia'||(!local&&url.origin!=='https://order-ia-portal.pages.dev'))return false;
  const params=url.searchParams;
  if(params.get('view')!=='member-review'||params.size!==new Set(params.keys()).size)return false;
  if(params.has('frame')){
    return request.headers.get('Sec-Fetch-Dest')==='iframe'&&params.get('frame')==='1'&&
      (params.size===2||params.size===3&&params.get('mode')==='simple');
  }
  return params.size===1||params.size===2&&['320','390','1440'].includes(params.get('width'));
}

// Reuse only the buyer projections behind the existing fixed review scenes.
// No account, authority, transport or storage object crosses the frame boundary.
function buyerExamples(){
  const now=Date.now();
  const orders=installQaFixtureAdapter(undefined,undefined,'buyer-purchases');
  const {purchases,cases}=reviewBuyerExamples({screen:'profile',state:'payment-summary'},now,orders);
  for(const order of purchases){
    order.target=reviewFixtureLabels(order.target);
    order.shipmentOrigin=reviewFixtureLabels(order.shipmentOrigin);
  }
  const {quotes}=reviewBuyerExamples({screen:'saved-quote',state:'list'},now);
  const businesses=reviewBuyerExamples({screen:'store-settings',state:'list'},now);
  const notifications=reviewInboxes(orders[0].createdAt).buyer;
  return {quotes,businesses,purchases,cases,notifications,preferences:defaultNotificationPreferences()};
}

// The owner session stays on the server. This tab remembers only synthetic
// sign-in time and read state for this exact product commit.
function runMemberReview(commit,protocol,examples,policies){
  const key='order.member-review.v1.'+commit,ttl=30*60*1000;
  const stage=document.querySelector('main'),status=document.getElementById('status');
  const fill=document.getElementById('fill'),hint=document.getElementById('hint');
  let frame,port,timer,member=null,ready=false,examplesSent=false;
  function valid(value){
    const now=Date.now();
    return Number.isSafeInteger(value?.at)&&value.at<=now&&now-value.at<ttl&&typeof value.unread==='boolean';
  }
  function save(){
    try{
      if(member)sessionStorage.setItem(key,JSON.stringify({at:member.at,unread:member.unread}));
      else sessionStorage.removeItem(key);
    }catch{/* Storage can be unavailable. Keep the state in this document only. */}
  }
  function render(){
    status.textContent=member?'구매 회원':'비회원';
    hint.hidden=!member;fill.hidden=!!member;fill.disabled=!ready||!!member;
    clearTimeout(timer);
    if(member)timer=setTimeout(()=>{if(!expire())render();},Math.max(0,member.at+ttl-Date.now()));
  }
  function dispose(){
    clearTimeout(timer);ready=false;examplesSent=false;
    port?.close();port=null;frame?.remove();frame=null;
  }
  function mount(mode){
    dispose();
    frame=document.createElement('iframe');
    frame.title='합성 계정으로 정규본 검수';
    frame.setAttribute('sandbox','allow-scripts');
    frame.src='/ia?view=member-review&frame=1'+(mode==='simple'?'&mode=simple':'')+(mode?'#/form':'');
    stage.append(frame);
    render();
  }
  function reset(){member=null;save();mount();}
  function expire(){
    if(member&&!valid(member)){reset();return true;}
    return false;
  }
  function restore(){
    try{member=JSON.parse(sessionStorage.getItem(key));}catch{/* Remain in memory. */}
    if(!valid(member)){member=null;save();}
    mount();
  }
  window.addEventListener('message',event=>{
    if(!frame||event.source!==frame.contentWindow||event.origin!=='null'||event.data!==protocol||event.ports.length!==1||expire())return;
    port?.close();ready=false;
    const channel=port=event.ports[0];
    channel.onmessage=({data})=>{
      if(port!==channel||expire())return;
      if(data==='signed-out'){reset();return;}
      if(data==='policies'){
        if(!member&&ready)channel.postMessage({policies});
        return;
      }
      if(data==='examples'){
        if(!member||examplesSent)return;
        examplesSent=true;
        channel.postMessage({examples:location.hash==='#saved-quote/empty/email'?{...examples,quotes:[]}:examples});
        return;
      }
      if(ready&&(data==='simple'||data==='detailed'&&member)){mount(data);return;}
      if(data==='ready')ready=true;
      else if(data==='signed-in'&&!member){member={at:Date.now(),unread:true};save();}
      else if(data==='read'&&member){member.unread=false;save();}
      else return;
      render();
    };
    render();
    channel.postMessage({active:!!member,unread:member?.unread===true});
  });
  fill.onclick=()=>{if(!expire()&&!member&&ready)port?.postMessage('fill');};
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)expire();});
  window.addEventListener('pagehide',dispose);
  window.addEventListener('pageshow',event=>{if(event.persisted)restore();});
  restore();
}

async function parentPage(nonce,width,assets,origin){
  const policies=(await readReviewPolicies()).replaceAll('<','\\u003c');
  // Use the same pinned local asset as the application. Only signed-in
  // examples receive ordered choices, never tax codes or a transport handle.
  const sample=buyerExamples();
  try {
    const request=new Request(new URL(businessClassPath,origin),{redirect:'manual',headers:{'Accept-Encoding':'identity'}});
    const data=await readBusinessCatalogue(await assets.fetch(request));
    sample.businessClasses=businessChoices(data).options;
  } catch { /* Registration permits manual input if the catalogue is unavailable. */ }
  const examples=JSON.stringify(sample).replaceAll('<','\\u003c');
  return `<!doctype html><html lang="ko"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>오더 · 합성 회원 검수</title>
<style>
*{box-sizing:border-box}body{margin:0;height:100vh;height:100dvh;display:grid;grid-template-rows:auto minmax(0,1fr);font:14px/1.4 Pretendard,system-ui,sans-serif;color:#191f28;background:#f2f4f6}
header{display:flex;align-items:center;justify-content:center;gap:16px;min-height:48px;padding:0 12px;background:#fff;border-bottom:1px solid #e5e8eb;word-break:keep-all}
strong,button,#hint{white-space:nowrap}span{color:#4e5968}
button{font:inherit;font-weight:600;min-height:40px;padding:4px 12px;border:0;border-radius:8px;background:#315de6;color:#fff;cursor:pointer}
button:disabled{background:#e5e8eb;color:#4e5968;cursor:default}
main{display:flex;min-width:0;overflow:auto}
iframe{flex:none;margin-inline:auto;border:0;width:${width?width+'px':'100%'};height:100%;background:#fff}
@media(max-width:480px){header{font-size:13px;gap:8px;padding-inline:8px}button{padding-inline:8px}span{text-align:center}}
</style>
<header><strong id="status" role="status">비회원</strong><span>합성 검수 · 실제 정보 입력 금지</span><button type="button" id="fill" disabled>테스트 계정 입력</button><span id="hint" hidden>프로필 → 로그아웃</span></header>
<main></main><script nonce="${nonce}">(${browserFunction(runMemberReview)})('${memberReview.commit}','${type}',${examples},${policies})</script></html>`;
}

export async function serveMemberReview(request,env,url,base,nonce){
  const frame=url.searchParams.has('frame');
  const policy="default-src 'none'; connect-src 'none'; form-action 'none'; base-uri 'none'; object-src 'none'; worker-src 'none'; style-src 'unsafe-inline'; ";
  const headers={...base,'Content-Type':'text/html; charset=utf-8',
    'X-Frame-Options':frame?'SAMEORIGIN':'DENY',
    'Content-Security-Policy':policy+(frame?
      `sandbox allow-scripts; frame-ancestors 'self'; script-src 'nonce-${nonce}' data:; img-src data:; font-src data:`:
      `frame-src 'self'; frame-ancestors 'none'; script-src 'nonce-${nonce}'`)};
  try{
    const {commit,digest}=memberReview;
    if(!/^[a-f0-9]{40}$/.test(commit)||!/^[a-f0-9]{64}$/.test(digest)||!env.ASSETS?.fetch)throw Error('Review unavailable');
    let html;
    if(frame){
      const pack=await readVerifiedPart(env.ASSETS,url.origin,'qa-shell',digest);
      if(pack.type!==type||pack.commit!==commit||typeof pack.html!=='string')throw Error('Invalid review');
      let count=0;
      html=pack.html.replace(/<script(?=>| type="(?:application\/json" id="qa-lab-identity|importmap|module)">)/g,()=>{
        count++;
        return '<script nonce="'+nonce+'"';
      });
      if(count!==4)throw Error('Unexpected review script set');
    }else html=await parentPage(nonce,url.searchParams.get('width'),env.ASSETS,url.origin);
    return new Response(request.method==='HEAD'?null:html,{headers});
  }catch{
    return new Response(request.method==='HEAD'?null:'합성 회원 검수 화면을 불러올 수 없습니다.',{status:503,headers:{...base,'Content-Type':'text/plain; charset=utf-8'}});
  }
}
