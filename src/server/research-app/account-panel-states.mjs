export const accountPanelStates=Object.freeze({
  'profile-menu':['profile','프로필'], account:['profile.account','계정'],
  personal:['profile.personal','개인정보'], connections:['profile.connections','연결된 계정'],
  notification:['notifications','알림'], 'notification-detail':['notifications.detail','알림 상세'],
  device:['notifications.device','이 기기 알림'], manage:['manage','관리'],
  'delivery-summary':['manage.delivery','납품일정'], 'payment-summary':['manage.payments','결제 및 정산']
});
// Keep the published profile links, but let the page own the PIN flow.
// No preview may substitute an account result on the live adapter.
export const researchAccountPanelStates=Object.freeze({
  ...accountPanelStates,
  'recovery-register-entry':[null,'간편 비밀번호 입력','entry'],
  'recovery-register-confirm':[null,'간편 비밀번호 재입력','confirm'],
  'recovery-register-mismatch':[null,'간편 비밀번호 불일치','mismatch'],
  'recovery-register-change':[null,'간편 비밀번호 변경','change'],
  'recovery-register-delete':[null,'간편 비밀번호 삭제','delete'],
  'recovery-register-ready':[null,'간편 비밀번호 설정','ready'],
  'recovery-register-pending':[null,'버튼 처리 중','pending'],
  'recovery-register-registered':[null,'간편 비밀번호 등록 완료','registered'],
  'recovery-register-failed':[null,'간편 비밀번호 확인 실패','failed'],
  'recovery-register-unavailable':[null,'간편 비밀번호 재시도','unavailable']
});
export function accountRecoveryReview(route){
  if(route?.screen==='profile'&&Object.hasOwn(researchAccountPanelStates,route.state))return researchAccountPanelStates[route.state][2];
}
export function accountPanelState(id){return Object.keys(accountPanelStates).find(state=>accountPanelStates[state][0]===id);}
