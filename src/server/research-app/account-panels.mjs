import {mountProfilePanel} from '../order-engine/browser/account-panels.mjs';
import {mountResearchNotifications} from './notifications.mjs';
import {mountNotificationPush} from './notification-push-ui.mjs';
import {mountManagementPanel} from './management.mjs';

export const researchAccountPanelIds = Object.freeze(['profile.personal', 'profile.account', 'profile.connections', 'notifications','notifications.detail','notifications.device','manage.delivery','manage.payments']);
const selectedNotifications=new WeakMap();
export function openAccountNotification(adapter,id,openPanel){
  if(typeof id!=='string'||!id||typeof openPanel!=='function')return false;
  selectedNotifications.set(adapter,id);
  return openPanel('notifications.detail','알림 상세');
}

/** A product panel, shared by the research app and its QA frame. The adapter
 * selects real or fixture transport; this module never manufactures success. */
export function mountResearchAccountPanel({id, container, signal, push, adapter, services, onNavigate, onLogout, setUnread, bindToolbarMenu, beforeSwitch, presentation} = {}) {
  if (id==='profile.sessions'&&presentation)return presentation.sessions({container,signal,adapter});
  if (!researchAccountPanelIds.includes(id)) throw TypeError('RESEARCH_ACCOUNT_PANEL_UNSUPPORTED');
  if (!container?.ownerDocument || typeof adapter?.request !== 'function' || (!services && id.startsWith('profile.'))) throw TypeError('RESEARCH_ACCOUNT_PANEL_CONTEXT');
  if(id==='notifications.device')return mountNotificationPush({container,adapter,signal,standalone:true});
  if(id==='notifications'||id==='notifications.detail'){
    return mountResearchNotifications({container,adapter,signal,setUnread,bindToolbarMenu,showPreferences:id==='notifications',
      detailOnly:id==='notifications.detail',selectedId:id==='notifications.detail'?selectedNotifications.get(adapter):undefined,sampleDetail:id==='notifications.detail'&&Boolean(adapter.fixture),
      onRequestDetail:push?item=>openAccountNotification(adapter,item.id,push):undefined,
      ...(presentation?.notificationPreview(adapter,onNavigate)||{}),
      onOpenAll:typeof onNavigate==='function'?()=>onNavigate({screen:'notifications',state:'list'}):undefined});
  }
  if(id==='manage.delivery'||id==='manage.payments'){
    return mountManagementPanel({id,container,adapter,signal,onNavigate,preview:presentation?.preview??null});
  }
  return mountProfilePanel({id,container,signal,push,adapter,services,onNavigate,onLogout,beforeSwitch,presentation,
    register(actions,button,controller){
      const window=container.ownerDocument.defaultView;
      // Only a trusted click on the current QA registration control may start enrollment.
      // A live member always gets the server-owned registration status.
      const registration={adapter,signal:controller.signal};
      if(adapter.fixture||adapter.context?.mode==='lab'){
        registration.reviewState='ready';
        if(onNavigate)actions.append(button('간편 비밀번호 설정','research-open-pin',
          ()=>onNavigate({screen:'profile',state:'recovery-register-ready'})));
      }
      window.ORDER_REGISTER_RECOVERY_PASSKEY?.(actions,registration);
    }
  });
}
