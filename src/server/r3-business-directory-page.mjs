import {managementCss} from './research-app/management.mjs';
import {businessDirectorySource,businessDirectoryPanelMarkup,prepareBusinessBody} from './product-ui/business-directory.mjs';
export {bootBusinessDirectory,businessDirectorySource,businessDirectoryPanelMarkup} from './product-ui/business-directory.mjs';
import {workspaceSharedCss} from './r3-workspace-theme.mjs';
import {browserFunction} from './browser-source.mjs';
import {installQaSession} from './qa-session-client.mjs';

function mountRegularBusinessBody(boot,prepare,installSession,regions){
 const root=document.querySelector('[data-business-body]');
 let runtime;
 const presentation=prepare(root,()=>runtime?.cancelEdit());
 runtime=boot(installSession,regions,{root,...presentation});
 const life=new AbortController();
 const role=window.ORDER_APP_CONTEXT?.endpoints?.role||'/api/ia/r3-role';
 fetch(role+'/account',{credentials:'same-origin',cache:'no-store',signal:life.signal}).then(async response=>{
   if(!response.ok)return;
   const data=await response.json();
   if(life.signal.aborted||!data.members?.length)return;
   const tools=presentation.section.querySelector('.business-tools'),button=document.createElement('button');
   button.type='button';button.className='btn secondary';button.textContent='구성원과 권한';button.setAttribute('aria-expanded','false');
   const members=document.createElement('section');members.hidden=true;
   const title=document.createElement('h2');title.textContent='구성원과 권한';members.append(title);
   for(const item of data.members){const line=document.createElement('p');const name=data.sites?.find(s=>s.org_id===item.org_id&&s.site_id===item.site_id)?.info?.businessName || item.site_id || item.org_id;line.textContent=[name,item.self?'내 계정':item.actor_id,({BUYER:'구매자',SUPPLIER:'공급자',OPERATOR:'관리자'})[item.role]].filter(Boolean).join(' · ');members.append(line);}
   button.onclick=()=>{members.hidden=!members.hidden;button.setAttribute('aria-expanded',String(!members.hidden));};
   tools.append(button);presentation.section.append(members);
 }).catch(()=>{});
 window.addEventListener('pagehide',()=>{life.abort();runtime.dispose();},{once:true});
}
export function renderBusinessDirectory(nonce){
 return `<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>사업장 관리 · 오더</title><style>${workspaceSharedCss}
 body{background:var(--workspace-faint)}.business-page-header{display:flex;align-items:center;justify-content:space-between;gap:20px;padding:20px clamp(16px,4vw,48px);background:var(--paper);border-bottom:1px solid var(--line);min-width:0}.business-page-header a{color:var(--muted);text-decoration:none;min-height:44px;display:flex;align-items:center}.business-layout{display:grid;grid-template-columns:minmax(220px,320px) minmax(0,720px);gap:24px;max-width:1120px;margin:32px auto;padding:0 20px;min-width:0}.business-layout h1,.business-layout h2{margin:0 0 20px;font-size:20px;letter-spacing:-.035em;line-height:1.4}.business-layout h1 small{font-size:13px;color:var(--muted);font-weight:500}.business-tools{display:flex;gap:10px;flex-wrap:wrap;margin:20px 0}.business-tools .btn{font-size:13px;min-height:44px;padding:10px 14px}.business-card.btn{display:grid;gap:8px;justify-content:stretch;text-align:left;width:100%;margin:8px 0;overflow-wrap:anywhere;white-space:normal}.business-card span{font-size:13px;color:var(--muted);font-weight:400}.business-card strong{font-size:14px}.business-layout .regions{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}.business-layout .note{font-size:13px;color:var(--muted);line-height:1.65;margin:0 0 20px}.business-layout [role=status]{font-size:13px;line-height:1.6;overflow-wrap:anywhere;margin:0}.business-layout [role=status]:empty{display:none}.business-layout .field{min-width:0}.business-layout .input-shell input{max-width:100%}.business-layout .input-shell:has(input:invalid:not(:placeholder-shown)){box-shadow:none}@media(max-width:700px){.business-layout{grid-template-columns:minmax(0,1fr);margin:20px auto;padding:0 12px;gap:16px}.business-layout>.ops-panel{padding:20px}.business-page-header{padding:16px}.business-layout .regions{grid-template-columns:minmax(0,1fr)}}
 ${managementCss}
 </style></head><body class="ds"><header class="business-page-header"><a href="/ia?view=product-r3&amp;screen=onboarding&amp;state=member-4" aria-label="오더로 돌아가기">‹ &nbsp; Order</a></header><div class="product-panel-body mgmt-business" data-business-body>${businessDirectoryPanelMarkup()}</div><script nonce="${nonce}" type="module">import '/ia/r3-product/web/common-ui.mjs';import * as regions from '/ia/r3-product/web/region-reference.mjs';(${browserFunction(mountRegularBusinessBody)})(${businessDirectorySource()},${browserFunction(prepareBusinessBody)},${browserFunction(installQaSession)},regions);</script></body></html>`;
}
