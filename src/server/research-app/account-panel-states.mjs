export const accountPanelStates=Object.freeze({
  'profile-menu':['profile','프로필'], account:['profile.account','계정'],
  personal:['profile.personal','개인정보'], connections:['profile.connections','연결된 계정'],
  notification:['notifications','알림'], 'notification-detail':['notifications.detail','알림 상세'],
  device:['notifications.device','이 기기 알림'], manage:['manage','관리'],
  'delivery-summary':['manage.delivery','납품일정'], 'payment-summary':['manage.payments','결제 및 정산']
});
export function accountPanelState(id){return Object.keys(accountPanelStates).find(state=>accountPanelStates[state][0]===id);}
