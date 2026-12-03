// D1 can wrap its provider error in a generic binding error. A numeric
// provider code alone does not distinguish daily reads from other failures.
export function isD1DailyReadLimit(error) {
  let cause = error;
  for (let depth = 0; cause && depth < 4; depth++, cause = cause.cause) {
    const message = typeof cause === 'string' ? cause : cause.message;
    if (typeof message === 'string' && /\bD1(?:'s|’s)?\s+(?:free tier\s+)?daily row read limit\b/i.test(message)) return true;
  }
  return false;
}

// The shared product router folds session store errors into its public 503.
// The Pages QA entry can report a known quota cause on this request only.
export const qaSessionReadLimits = new WeakSet();

export function qaDailyLimitHeaders(now = Date.now()) {
  const seconds = Math.floor(now / 1000);
  return {'Retry-After': String(86400 - seconds % 86400)};
}

export function qaDailyLimitResponse(headers, format = 'json', head = false) {
  const now = Date.now();
  const retry = qaDailyLimitHeaders(now);
  let body = JSON.stringify({error: 'QA_DAILY_READ_LIMIT'});
  let type = 'application/json; charset=utf-8';
  if (format === 'document') {
    const reset = new Date(now + Number(retry['Retry-After']) * 1000);
    const date = (reset.getUTCMonth() + 1) + '월 ' + reset.getUTCDate() + '일';
    body = '<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>QA랩 접속 대기</title><link rel="stylesheet" href="/login.css"><main class="login-card"><h1>QA랩을 잠시 열 수 없습니다</h1><p class="login-description">데이터베이스의 하루 읽기 한도에 도달했습니다. '+date+' 오전 9시(한국 시간)에 한도가 초기화됩니다.</p><p><a href="">다시 확인하기</a></p></main></html>';
    type = 'text/html; charset=utf-8';
  }
  return new Response(head ? null : body, {status: 503, headers: {...headers, ...retry,
    'Content-Type': type, 'Content-Security-Policy': "default-src 'none'; style-src 'self'; frame-ancestors 'none'; base-uri 'none'"}});
}
