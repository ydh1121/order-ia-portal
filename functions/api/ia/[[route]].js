// Existing Cloudflare Pages project only; this route is fail-closed unless OWNER configures
// Access verification + IA roles + least-privilege Google secrets independently.
// Do not return private data to anonymous users or serve src/internal as static assets.
import {handleIaRequest} from '../../../src/server/router.mjs';
import {qaDailyLimitResponse,qaSessionReadLimits} from '../../../src/server/d1-daily-limit.mjs';

export async function onRequest(context) {
  const {request,env}=context;
  const response=await handleIaRequest(request,env,{waitUntil:context.waitUntil?.bind(context)});
  if(qaSessionReadLimits.delete(request) && response.status===503 && new URL(request.url).pathname.startsWith('/api/ia/r3-qa/')){
    return qaDailyLimitResponse(Object.fromEntries(response.headers));
  }
  return response;
}
