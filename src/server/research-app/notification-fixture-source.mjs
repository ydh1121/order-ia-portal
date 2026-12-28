import {browserFunction} from '../browser-source.mjs';
import {defaultNotificationPreferences, validNotificationPreferenceCommand} from './notification-preferences-contract.mjs';

const once = (source, before, after) => {
  if ((source.match(before) || []).length !== 1) throw Error('RESEARCH_NOTIFICATION_FIXTURE_SOURCE_CHANGED');
  return source.replace(before, () => after);
};

// Keep demonstration inboxes as separate mutable lists, just like the
// actor-scoped product store. Explicit scenario overrides affect that actor only.
export function reviewInboxes(now) {
  const notice = (id, category, title, body, readAt = null) => ({id, category, title, body, createdAt: now, readAt, revision: 1});
  return {
    buyer: [
      notice('qa-notice-1', 'delivery', '배송 완료를 확인했어요', '특란 30구'),
      notice('qa-notice-2', 'quote', '새 견적이 발행됐어요', '오더 패스에서 확인해 주세요.', now)
    ],
    supplier: [
      notice('qa-supplier-order', 'order', '새 주문이 들어왔어요', '특란 30구'),
      notice('qa-supplier-receipt', 'delivery', '매장이 배송 완료를 확인했어요', '특란 30구', now)
    ],
    operator: [
      notice('qa-operator-payment', 'order', '주문 결제를 확인했어요', '특란 30구'),
      notice('qa-operator-delivery', 'delivery', '매장이 배송 완료를 확인했어요', '특란 30구', now)
    ],
    guest: []
  };
}

/** Extend only the research transport; historical fixture bytes remain sealed.
 * Existing scenario delays, actor checks, cancellation and replay are retained. */
export function researchNotificationFixtureSource(source) {
  // Function serialization happens after the Worker bundler has normalized
  // whitespace and quote characters. Match a unique syntax landmark in both
  // authored and bundled code, while still failing closed on structural drift.
  source = once(source, /\bconst\s+data\s*=\s*\{/g, `const inboxes=(${browserFunction(reviewInboxes)})(now);const data={notificationPreferences:{},`);
  source = once(source, /\bnotifications\s*:\s*\[\s*\{\s*id\s*:\s*['"]qa-notice-1['"][^\]]*\]/g,
    'get notifications(){return inboxes[controls.persona];},set notifications(value){inboxes[controls.persona]=value;}');
  source = once(source, /\bdata\.notifications\s*=\s*\[\s*\]/g, 'Object.values(inboxes).forEach(inbox=>inbox.length=0)');
  source = once(source, /\[\s*(['"])\/account\1\s*,\s*(['"])\/notifications\2\s*,\s*(['"])\/purchases\3/g, "['/account','/notifications','/notification-preferences','/purchases'");
  source = once(source, /\bconst\s+fingerprint\s*=\s*body\s*\?/g, "if(domain==='product'&&['/notifications','/notification-preferences'].includes(path))requireMember();\n   const fingerprint=body?");
  source = once(source, /\bif\s*\(\s*path\s*===\s*(['"])\/notifications\1\s*\)\s*\{/g, `if(path==='/notification-preferences'){
   const key=controls.persona,current=data.notificationPreferences[key]||{revision:0,preferences:(${browserFunction(defaultNotificationPreferences)})(),updatedAt:null,delivery:{webPush:false}};
   if(!body)return copy(current);
   if(!(${browserFunction(validNotificationPreferenceCommand)})(body))fail('INVALID_NOTIFICATION_PREFERENCES');
   revision(body,current.revision);
   const result={revision:current.revision+1,preferences:copy(body.preferences),updatedAt:now,delivery:{webPush:false}};
   data.notificationPreferences[key]=result;return copy(result);
  }
  if(path==='/notifications'){
   if(!body&&session.screen==='profile'&&session.state==='empty')return {items:[]};`);
  // The canonical consultation contract re-reads this same workspace on submit.
  // Supply both scoped quote IDs only while the review example owns the drawer.
  source = once(source, /\bif\s*\(\s*path\s*===\s*(['"])\/workspace\1\s*&&\s*!body\s*\)\s*return\b/g,
    "if(path==='/workspace'&&!body&&session.reviewConsultationWorkspace&&controls.scenario!=='empty'&&controls.persona==='buyer')return copy(session.reviewConsultationWorkspace);if(path==='/workspace'&&!body)return");
  return reviewFixtureLabels(source);
}

export function reviewFixtureLabels(source){
  // Labels only for newly seeded IA samples. Keep stored data, actor keys,
  // order IDs and the sealed regular renderer unchanged.
  return source.replaceAll('QA 검토용 계란 · 30구','계란 · 30구').replaceAll('QA 샘플 출고처','예시 농장')
    .replaceAll('QA 검토용 발급 견적','계란 납품 견적').replaceAll('QA 검토 회원','매장 담당자')
    .replaceAll('QA 샘플 사업장','예시 매장').replaceAll('QA 공동구매','공동구매')
    .replaceAll('QA 검토용 소재지','예시 소재지').replaceAll('QA 담당자','매장 담당자').replaceAll('검토용 입구','매장 입구');
}
