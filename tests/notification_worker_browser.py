"""Exercise the shipped worker through Chromium's local push protocol, without a subscription."""
import json
from tempfile import TemporaryDirectory

INBOX = '/ia?view=product-r3&screen=profile&state=notification'
MESSAGE = {'version': 1, 'id': 'a' * 32, 'title': '오더 · 새 알림',
           'body': '새 알림이 있어요. 오더에서 확인해 주세요.', 'url': INBOX}

# Observe the actual native event lifetime. Both the original promise and the
# receiver are passed through to Chromium unchanged, including any rejection.
OBSERVE_EVENTS = """() => {
  const events = new Map(), waitUntil = ExtendableEvent.prototype.waitUntil;
  const observations = []; self.qaPushObservations = observations;
  ExtendableEvent.prototype.waitUntil = function(promise) {
    if (this.type === 'push') {
      const state = {outcome: 'pending'}; events.set(this, state);
      Promise.resolve(promise).then(() => state.outcome = 'fulfilled', error => {
        state.outcome = 'rejected'; state.reason = error.name;
      });
    }
    return Reflect.apply(waitUntil, this, [promise]);
  };
  addEventListener('push', event => {
    const result = events.get(event) || {outcome: 'ignored'};
    result.trusted = event.isTrusted; observations.push(result); events.delete(event);
  });
}"""


def check_notification_worker(chromium, binary, origin):
    """Only the disposable local site is granted test permission; no OS consent is requested."""
    with TemporaryDirectory(prefix='order-native-notifications-') as profile:
        context = chromium.launch_persistent_context(profile, executable_path=binary, headless=True,
                                                      args=['--disable-background-networking'])
        try:
            context.grant_permissions(['notifications'], origin=origin)
            page = context.new_page()
            page.goto(origin + '/native')
            cdp = context.new_cdp_session(page)
            registrations = []
            cdp.on('ServiceWorker.workerRegistrationUpdated',
                   lambda event: registrations.extend(event['registrations']))
            cdp.send('ServiceWorker.enable')
            with context.expect_event('serviceworker') as ready:
                scope = page.evaluate("""async () => {
                    await navigator.serviceWorker.register('/order-notifications-sw.js');
                    return (await navigator.serviceWorker.ready).scope;
                }""")
            assert scope == origin + '/'
            worker = ready.value
            worker.evaluate(OBSERVE_EVENTS)
            registration = next(item['registrationId'] for item in registrations
                                if item['scopeURL'] == scope and not item['isDeleted'])

            def deliver(data, index):
                cdp.send('ServiceWorker.deliverPushMessage',
                         {'origin': origin, 'registrationId': registration, 'data': json.dumps(data, ensure_ascii=False)})
                result = worker.evaluate("""async index => {
                    const end = performance.now() + 8000;
                    while (performance.now() < end) {
                      const row = self.qaPushObservations[index];
                      if (row && row.outcome !== 'pending') return row;
                      await new Promise(resolve => setTimeout(resolve, 20));
                    }
                    throw Error('Native push event did not settle');
                }""", index)
                assert result['trusted'] is True
                return result

            def native_state():
                return worker.evaluate("""async () => ({
                    receipts: (await (await caches.open('order-push-receipts-v1')).keys()).length,
                    notifications: (await registration.getNotifications()).map(n => ({
                      title:n.title, body:n.body, tag:n.tag, url:n.data?.url
                    }))
                })""")

            permission = page.evaluate('Notification.permission')
            first = deliver(MESSAGE, 0)
            state = native_state()
            displayed = first['outcome'] == 'fulfilled'
            if displayed:
                expected = {'title': MESSAGE['title'], 'body': MESSAGE['body'], 'tag': MESSAGE['id'], 'url': INBOX}
                assert state == {'receipts': 1, 'notifications': [expected]}
                worker.evaluate('async () => (await registration.getNotifications())[0].close()')
                assert deliver(MESSAGE, 1)['outcome'] == 'fulfilled'
                assert native_state() == {'receipts': 1, 'notifications': []}, 'a dismissed duplicate reappeared'
            else:
                # Some headless shells deny OS notifications even when the
                # browser context grants permission. Preserve this distinct
                # result instead of claiming a successful device display.
                assert permission == 'denied' and first['outcome'] == 'rejected', (permission, first)
                assert state == {'receipts': 0, 'notifications': []}
                assert deliver(MESSAGE, 1)['outcome'] == 'rejected', 'denial must leave the same delivery retryable'
            assert deliver({**MESSAGE, 'id': 'b' * 32, 'url': '/other'}, 2)['outcome'] == 'ignored'
            assert native_state() == {'receipts': int(displayed), 'notifications': []}
            return {'source': 'local Chromium push event', 'permission': permission, 'trustedEvents': 3,
                    'nativeNotificationRecorded': displayed, 'firstOutcome': first['outcome'],
                    'providerContacted': False, 'productionDevice': False}
        finally:
            context.close()
