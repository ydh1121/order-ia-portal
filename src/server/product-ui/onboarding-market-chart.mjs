import {marketPriceIcon} from './market-price-icon.mjs';

// Keep the notification label and unread count on the original button.
const passIcon = '<svg class="ob-notice-icon" data-order-pass-icon aria-hidden="true" focusable="false" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4.5 4.5h15A2.5 2.5 0 0 1 22 7v2.5a2.5 2.5 0 0 0 0 5V17a2.5 2.5 0 0 1-2.5 2.5h-15A2.5 2.5 0 0 1 2 17v-2.5a2.5 2.5 0 0 0 0-5V7a2.5 2.5 0 0 1 2.5-2.5Z"/><path d="M16 5v2m0 4v2m0 4v2M12.5 13c0 4.2-6 4.2-6 0 0-2 1.45-5 3-5s3 3 3 5Z"/></svg>';
const deliveryIcon = '<svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 17H2V5h12v12H8M14 9h4l4 5v3h-2m-6 0h2"/><circle cx="6" cy="17" r="2.2"/><circle cx="18" cy="17" r="2.2"/></svg>';

export function onboardingMarketChartSource(source,{keepBell=false}={}) {
  const notices = /const noticeIcon = '<svg[^\n]*?<\/svg>';/;
  const pass = "{id:'order-pass',label:'오더 패스',icon:icon('deck',22),";
  const start='if(brandMenu)quickMenu=w.ORDER_ADMIN_MOTION?.mountGooey?.(root,[';
  const end='],{trigger:quick,container:quick.parentElement,signal:ctl.signal,reduced:api.reduced});';
  if(source.split(start).length!==2||source.split(end).length!==2)throw Error('ONBOARDING_QUICK_MENU_LIFETIME_CHANGED');
  if(!notices.test(source)||source.split(pass).length!==2||source.split('let quickMenu=null;').length!==2)throw Error('ONBOARDING_QUICK_MENU_SOURCE_CHANGED');
  // The authored trigger is a notification bell in both the prerendered
  // document and the slide renderer. Only the released ticket variant
  // replaces it. Its output stays byte-identical until separate promotion.
  if(!keepBell)source=source.replace(notices,()=> 'const noticeIcon = '+JSON.stringify(passIcon)+';')
    .replace('let quickMenu=null;', `let quickMenu=null;
    // The first view can be an already rendered projection of the original scene.
    const quickIcon=quick?.querySelector('.ob-notice-icon:not([data-order-pass-icon])');
    if(quickIcon)quickIcon.outerHTML=noticeIcon;`);
  const ticket=keepBell?JSON.stringify(passIcon):'noticeIcon';
  source=source.replace(start,`let deliveryRole;
      function syncQuick(){
        // Retained member slides can change the review persona without remounting.
        const delivery=['supplier','campaign'].includes(api.adapter?.context?.persona);
        if(deliveryRole===delivery)return;
        quickMenu?.destroy();deliveryRole=delivery;
        ${start}`)
    .replace(end,`${end}
      }
      syncQuick();on(root,'r3-onboarding-state',syncQuick);`)
    .replace(pass,`deliveryRole?{id:'delivery-request',label:'배송 요청',icon:${JSON.stringify(deliveryIcon)},run:()=>api.select('delivery-request','ready')}:{id:'order-pass',label:'오더 패스',icon:${ticket},`);
  const icon = /const marketNoticeIcon = '<svg[^\n]*?<\/svg>';/;
  const previous = "{id:'market-price',label:'시세 알림',icon:marketNoticeIcon,run:()=>brandMenu.open('notifications')}";
  if (!icon.test(source) || source.split(previous).length !== 2) throw Error('ONBOARDING_MARKET_CHART_SOURCE_CHANGED');
  const current = `{id:'market-price',label:'계란 시세',icon:marketNoticeIcon,run:()=>w.ORDER_OPEN_EGG_MARKET({
          root,trigger:quick,readChart:api.readMarketChart,signal:ctl.signal,onNotifications:()=>brandMenu.open('notifications')
        })},
        deliveryRole?null:{id:'pass-order',label:'주문',icon:'<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2.5 4h3l2.2 11.2h10.6l2.2-8H6.2"/><circle cx="9" cy="19.5" r="1"/><circle cx="17.2" cy="19.5" r="1"/></svg>',run:()=>w.ORDER_OPEN_PASS_ORDER({root,trigger:quick,adapter:api.adapter,signal:ctl.signal,onPasses:()=>brandMenu.open('manage.quotes')})}`;
  return source.replace(icon,()=> 'const marketNoticeIcon = '+JSON.stringify(marketPriceIcon)+';').replace(previous,()=>current);
}
