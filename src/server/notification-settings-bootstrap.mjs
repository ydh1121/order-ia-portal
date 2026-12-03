import {notificationReaderScript,notificationToolbarCss} from './product-notification-reader.gen.mjs';
import {researchNotificationsCss} from './research-app/notifications-style.mjs';

export const notificationSettingsCss = researchNotificationsCss + notificationToolbarCss;
export function notificationSettingsBootstrap() {
  return notificationReaderScript;
}
