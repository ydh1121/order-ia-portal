import {mountNotificationPreferences as mount} from '../order-engine/browser/notification-preferences-ui.mjs';
import {createCommonControlPaint} from '../r3-common-motion.mjs';
import {mountNotificationPush} from './notification-push-ui.mjs';

export function mountNotificationPreferences(options){
  return mount({...options,createCommonControlPaint,mountNotificationPush});
}
