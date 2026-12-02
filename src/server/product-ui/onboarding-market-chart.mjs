import {marketPriceIcon} from './market-price-icon.mjs';

export function onboardingMarketChartSource(source) {
  const icon = /const marketNoticeIcon = '<svg[^\n]*?<\/svg>';/;
  const previous = "{id:'market-price',label:'시세 알림',icon:marketNoticeIcon,run:()=>brandMenu.open('notifications')}";
  if (!icon.test(source) || source.split(previous).length !== 2) throw Error('ONBOARDING_MARKET_CHART_SOURCE_CHANGED');
  const current = `{id:'market-price',label:'계란 시세',icon:marketNoticeIcon,run:()=>w.ORDER_OPEN_EGG_MARKET({
          root,trigger:quick,readChart:api.readMarketChart,signal:ctl.signal,onNotifications:()=>brandMenu.open('notifications')
        })},
        {id:'pass-order',label:'주문',icon:'<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2.5 4h3l2.2 11.2h10.6l2.2-8H6.2"/><circle cx="9" cy="19.5" r="1"/><circle cx="17.2" cy="19.5" r="1"/></svg>',run:()=>w.ORDER_OPEN_PASS_ORDER({root,trigger:quick,adapter:api.adapter,signal:ctl.signal,onPasses:()=>brandMenu.open('manage.quotes')})}`;
  return source.replace(icon,()=> 'const marketNoticeIcon = '+JSON.stringify(marketPriceIcon)+';').replace(previous,()=>current);
}
