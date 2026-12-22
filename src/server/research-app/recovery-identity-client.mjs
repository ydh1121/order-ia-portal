// Self-contained for the CSP-nonced product shell and the research bundle.
export function createRecoveryIdentityClient({window: win = globalThis.window, fetcher = win.fetch.bind(win)} = {}) {
  const path = '/api/ia/account-recovery/identity/';
  const encode = bytes => win.btoa(Array.from(new Uint8Array(bytes), c => String.fromCharCode(c)).join('')).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const decode = text => Uint8Array.from(win.atob(text.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - text.length % 4) % 4)), c => c.charCodeAt(0));
  let csrf = '';
  async function api(suffix, body, signed = false) {
    const headers = {Accept: 'application/json'};
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    if (signed) headers['X-IA-CSRF'] = csrf;
    const res = await fetcher(path + suffix, {method: body === undefined ? 'GET' : 'POST', headers, credentials:'same-origin', cache:'no-store', body: body === undefined ? undefined : JSON.stringify(body)});
    const result = await res.json().catch(() => ({}));
    if (!res.ok) throw Object.assign(new Error(result.error || 'RECOVERY_UNAVAILABLE'), {status:res.status, retryAfter:Number(res.headers.get('Retry-After')) || undefined});
    return result;
  }
  function options(data, registration) {
    const ctor = win.PublicKeyCredential;
    const parse = registration ? ctor?.parseCreationOptionsFromJSON : ctor?.parseRequestOptionsFromJSON;
    if (parse) return parse.call(ctor, data);
    const result = {...data, challenge:decode(data.challenge)};
    if (registration) result.user = {...data.user, id:decode(data.user.id)};
    for (const key of ['excludeCredentials','allowCredentials']) if (data[key]) result[key] = data[key].map(cred => ({...cred, id:decode(cred.id)}));
    return result;
  }
  function serialize(cred, registration) {
    if (!cred) throw Error('RECOVERY_NOT_VERIFIED');
    if (cred.toJSON) return cred.toJSON();
    const resp = cred.response;
    const response = {clientDataJSON:encode(resp.clientDataJSON)};
    if (registration) {
      response.attestationObject = encode(resp.attestationObject);
      if (resp.getTransports) response.transports = resp.getTransports();
    } else {
      response.authenticatorData = encode(resp.authenticatorData);
      response.signature = encode(resp.signature);
      response.userHandle = resp.userHandle ? encode(resp.userHandle) : null;
    }
    return {id:cred.id, rawId:encode(cred.rawId), type:cred.type, clientExtensionResults:cred.getClientExtensionResults(), response};
  }
  async function getStatus() {
    const result = await api('status');
    csrf = result.csrf || '';
    return {...result, passkey:Boolean(result.passkey && win.PublicKeyCredential && win.navigator?.credentials), canRegister:Boolean(result.canRegister && win.PublicKeyCredential && win.navigator?.credentials)};
  }
  async function ceremony(registration,signal) {
    signal?.throwIfAborted?.();
    if (!win.PublicKeyCredential || !win.navigator?.credentials) throw Error('PASSKEY_UNAVAILABLE');
    if (registration && !csrf) await getStatus();
    const prefix = registration ? 'passkey/register/' : 'passkey/recover/';
    const start = await api(prefix + 'options', {}, registration);
    signal?.throwIfAborted?.();
    const publicKey = options(start.options, registration);
    const credential = registration ? await win.navigator.credentials.create({publicKey,signal}) : await win.navigator.credentials.get({publicKey});
    signal?.throwIfAborted?.();
    return api(prefix + 'verify', {response:serialize(credential, registration)}, registration);
  }
  return {
    getStatus, registerPasskey:({signal}={}) => ceremony(true,signal), recoverPasskey:() => ceremony(false),
    async recoverWithSocial() {
      const data = await api('social/start', {});
      if (data.redirect !== path + 'social/return') throw Error('RECOVERY_UNAVAILABLE');
      win.location.assign(data.redirect);
    }
  };
}
