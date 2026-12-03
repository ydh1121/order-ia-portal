import {browserFunction} from './browser-source.mjs';
import {createRecoveryIdentityClient} from './research-app/recovery-identity-client.mjs';
import {mountAccountRecovery,accountRecoveryCss} from './product-ui/account-recovery.mjs';

export const recoveryBootstrap='window.ORDER_RECOVERY_IDENTITY='+browserFunction(createRecoveryIdentityClient)+';window.ORDER_ACCOUNT_LOOKUP='+browserFunction(mountAccountRecovery)+';';
export {accountRecoveryCss};
