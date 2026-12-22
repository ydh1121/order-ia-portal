import {browserFunction} from './browser-source.mjs';
import {createRecoveryIdentityClient} from './research-app/recovery-identity-client.mjs';
import {recoveryDevice,mountAccountRecovery,mountRecoveryRegistration,accountRecoveryCss} from './product-ui/account-recovery.mjs';

export const recoveryBootstrap='window.ORDER_RECOVERY_DEVICE=()=>('+browserFunction(recoveryDevice)+')(window);window.ORDER_RECOVERY_IDENTITY='+browserFunction(createRecoveryIdentityClient)+';window.ORDER_ACCOUNT_LOOKUP='+browserFunction(mountAccountRecovery)+';window.ORDER_REGISTER_RECOVERY_PASSKEY='+browserFunction(mountRecoveryRegistration)+';';
export {accountRecoveryCss};
