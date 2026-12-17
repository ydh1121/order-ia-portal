import {createAddressSearchHandler} from './regular-address-handler.mjs';
import {readSession, sameOrigin} from '../owner-session.mjs';

export const researchAddressOrigin = Object.freeze({repository: 'ydh1121/order',
  commit: 'fd2ecddf71bf0548099bcc728219eac0d9d7da46', path: 'functions/api/address/search.js',
  gitBlob: '1a72713278dc87ebcc66d5d834d8bbcc5e6f3858',
  sha256: '88909d4d22418fe4317d283db7ae6b18792082abd5b6ea2338125f1276b83543'});
const privateHeaders = {'content-type': 'application/json; charset=utf-8', 'cache-control': 'private, no-store, max-age=0',
  'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer', 'cross-origin-resource-policy': 'same-origin',
  'content-security-policy': "default-src 'none'; frame-ancestors 'none'", vary: 'Cookie, Cf-Access-Jwt-Assertion'};
const denied = (reason, status = 403, extra = {}) => new Response(JSON.stringify({version: 2, status: 'UNAVAILABLE', reason, items: []}),
  {status, headers: {...privateHeaders, ...extra}});

// Only the production IA host can use the regular product's read-only search.
// The regular Pages Function owns Kakao credentials and resolves place IDs.
const orderSearch = 'https://order-ooo.pages.dev/api/address/search';
async function boundedJson(message, limit) {
  if (!message.body || Number(message.headers.get('content-length')) > limit) throw Error('BODY_LIMIT');
  const reader = message.body.getReader(), bytes = new Uint8Array(limit);
  let size = 0;
  try {
    for (;;) {
      const {done, value} = await reader.read();
      if (done) break;
      if (size + value.byteLength > limit) {await reader.cancel(); throw Error('BODY_LIMIT');}
      bytes.set(value, size); size += value.byteLength;
    }
    return JSON.parse(new TextDecoder('utf-8', {fatal: true}).decode(bytes.subarray(0, size)));
  } finally {reader.releaseLock();}
}

async function searchViaOrder(request, handle, {fetcher = globalThis.fetch, timeoutMs = 6000}) {
  let input;
  try {input = await boundedJson(request, 1024);}
  catch {return denied('INVALID_REQUEST', 400);}
  // With no local key the sealed handler returns NOT_CONFIGURED only after
  // validating the entire input, origin, method, path and page bounds.
  const checked = await handle({request: new Request(request.url, {method: 'POST', headers: request.headers,
    body: JSON.stringify(input), signal: request.signal}), env: {}});
  if (checked.status !== 503 || (await checked.json()).reason !== 'NOT_CONFIGURED') return checked;
  const {query, page = 1, action, placeId} = input;
  const payload = action === 'resolve' ? {action, query, page, placeId} : {query, page};
  const controller = new AbortController(), cancel = () => controller.abort();
  if (request.signal.aborted) return denied('CANCELLED', 499);
  request.signal.addEventListener('abort', cancel, {once: true});
  const timer = setTimeout(cancel, timeoutMs);
  try {
    // No cookie, CSRF token, referrer, or caller-supplied headers cross origins.
    const response = await fetcher(orderSearch, {method: 'POST', redirect: 'manual', credentials: 'omit',
      headers: {'content-type': 'application/json', accept: 'application/json'},
      body: JSON.stringify(payload), signal: controller.signal});
    if (response.status !== 200) return denied('PROVIDER_HTTP', 502);
    if (!/^application\/json(?:\s*;|$)/i.test(response.headers.get('content-type') || '')) return denied('BAD_RESPONSE', 502);
    const result = await boundedJson(response, 65536);
    // The sealed client also checks the full v3 candidate and paging contract.
    if (result?.version !== 3 || !(action === 'resolve'
      ? result.status === 'OK' && result.reason === 'RESOLVED' && result.placeId === placeId && result.item?.addressProvider === 'KAKAO'
      : ['OK','EMPTY'].includes(result.status) && result.page === page && Array.isArray(result.items) &&
        result.items.length <= 20 && result.items.every(item => item?.addressProvider === 'KAKAO'))) return denied('BAD_RESPONSE', 502);
    return new Response(JSON.stringify(result), {headers: privateHeaders});
  } catch {
    return request.signal.aborted ? denied('CANCELLED', 499) :
      controller.signal.aborted ? denied('TIMEOUT', 504) : denied('BAD_RESPONSE', 502);
  } finally {clearTimeout(timer); request.signal.removeEventListener('abort', cancel);}
}

/** Called after the router's authenticated actor gate. A readonly provider POST
 * still requires the existing private-session CSRF contract. The vendored
 * handler owns request validation, fixed upstreams and address normalization. */
export async function handleResearchAddress({request, env, actor}, dependencies = {}) {
  const url = new URL(request.url);
  if (url.pathname !== '/api/ia/research-address') return denied('NOT_FOUND', 404);
  if (actor?.role !== 'OWNER' || typeof actor.id !== 'string' || !actor.id) return denied('IA_PERMISSION_DENIED');
  if (request.method !== 'POST') return denied('METHOD_NOT_ALLOWED', 405, {allow: 'POST'});
  if (!sameOrigin(request, env)) return denied('ORIGIN_REJECTED');
  let session;
  try {session = await readSession(request, env, dependencies.now);}
  catch (error) {return denied(error?.message === 'SESSION_STORE_UNAVAILABLE' ? 'SESSION_STORE_UNAVAILABLE' : 'SESSION_DENIED', error?.message === 'SESSION_STORE_UNAVAILABLE' ? 503 : 403);}
  if (session.id !== actor.id || request.headers.get('X-IA-CSRF') !== session.csrf) return denied('CSRF_DENIED');
  // Keep the original body, headers, signal, origin and query. Only the route
  // name changes; the original handler still rejects queries and bad bodies.
  url.pathname = '/api/address/search';
  const regularRequest = new Request(url, request);
  const handle = createAddressSearchHandler({fetcher: dependencies.fetcher ?? globalThis.fetch,
    ...(dependencies.timeoutMs === undefined ? {} : {timeoutMs: dependencies.timeoutMs})});
  const useOrder = url.origin === 'https://order-ia-portal.pages.dev' && env.IA_PREVIEW_OWNER_ORIGIN === undefined &&
    env.KAKAO_REST_API_KEY === undefined;
  const response = useOrder ? await searchViaOrder(regularRequest, handle, dependencies) : await handle({request: regularRequest, env});
  const headers = new Headers(response.headers);
  for (const [name, value] of Object.entries(privateHeaders)) headers.set(name, value);
  return new Response(response.body, {status: response.status, statusText: response.statusText, headers});
}
