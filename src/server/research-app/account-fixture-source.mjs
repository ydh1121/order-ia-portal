import {browserFunction} from '../browser-source.mjs';
import {accountSignIn} from '../account-sign-in.mjs';

// Keep archived adapters byte-for-byte intact. Preserve the existing fixture
// member, request replay, revision and cancellation checks for this command.
export function researchAccountFixtureSource(source) {
  function replaceOnce(pattern, text) {
    if (source.match(pattern)?.length !== 1) throw Error('RESEARCH_ACCOUNT_FIXTURE_SOURCE_CHANGED');
    source = source.replace(pattern, () => text);
  }
  replaceOnce(/\bconst\s+account\s*=/g,
    `const accountMethods=command=>{
      const profile=data.account.profile;
      const hasLogin=profile.emailLogin===true||!profile.connections?.length;
      return (${browserFunction(accountSignIn)})(profile,hasLogin?profile.email:null,command);
    };const account=`);
  replaceOnce(/\baccountSwitch\s*:\s*(?:false|!1)/g,
    'accountSwitch:false,...accountMethods()');
  replaceOnce(/\belse\s+if\s*\(\s*body\.action\s*===\s*["']withdraw["']\s*\)\s*\{/g,
    `else if(body.action==='disconnect'){
      const result=accountMethods(body);
      if(result.error)fail(result.error,409);
      data.account.profile=result.profile;
    }else if(body.action==='withdraw'){
      if(!account().capabilities.emailLogin)fail('EMAIL_LOGIN_REQUIRED',403);`);
  return source;
}
