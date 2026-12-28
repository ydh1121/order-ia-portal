import {mountNotifications} from '../order-engine/browser/notifications.mjs';
import {mountNotificationPush} from './notification-push-ui.mjs';
import {mountToolbarSelect} from './toolbar-select.mjs';
import {createCommonControlPaint} from '../r3-common-motion.mjs';

export {formatNotificationTime,notificationCategory} from '../order-engine/browser/notifications.mjs';
export function mountResearchNotifications(options){
  return mountNotifications({...options,createCommonControlPaint,mountToolbarSelect,mountNotificationPush});
}
