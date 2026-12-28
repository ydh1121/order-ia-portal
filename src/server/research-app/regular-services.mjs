/** Research product services. QA may inject transports; it does not own rules.
 * Every validation verdict comes from the regular product's sealed modules. */
export const REGULAR_ASSET_PREFIX = '/ia/research-assets/';
const deniedAddress = () => Promise.resolve(new Response(JSON.stringify({
  version: 1, status: 'UNAVAILABLE', reason: 'NOT_CONFIGURED', items: []
}), {status: 503, headers: {'content-type': 'application/json'}}));
const noGrants = Object.freeze({ownershipVerified: false, mailboxVerified: false, orderApproved: false});

export async function createRegularServices(environment = {}) {
  const document = environment.document ?? globalThis.document;
  if (!document) throw TypeError('REGULAR_SERVICES_DOCUMENT_REQUIRED');
  const origin = environment.origin ?? document.defaultView?.location.origin ?? globalThis.location?.origin;
  const load = environment.loadModule ?? (path => import(REGULAR_ASSET_PREFIX + path));
  const [contactModule, address, addressSearch, addressUI, emailCore, phoneCore] = await Promise.all([
    load('bridge/contact-ui.mjs'),
    load('web/address-contract.mjs'), load('web/address-service.mjs'), load('web/address-ui.mjs'),
    load('src/engine/validation/email.mjs'), load('src/engine/validation/phone.mjs')
  ]);
  const contact = contactModule.createRegularContactAdapters({...environment, document, origin});
  // Merely mounting a form must not invent a working address provider. A
  // product/lab adapter explicitly supplies this transport and its credentials.
  const addressConnected = typeof environment.address?.fetcher === 'function' && environment.address.configured !== false;
  const searchService = addressSearch.createAddressSearchService({...environment.address,
    origin, now: environment.now ?? Date.now, fetcher: addressConnected ? environment.address.fetcher : deniedAddress});
  const fields = new Set(), releases = new Set(), globalOwners = new WeakMap(), formOwners = new WeakMap();
  let closed = false;
  const assertOpen = () => { if (closed) throw Error('REGULAR_SERVICES_CLOSED'); };
  const fieldControls = addressUI.createFieldControls({document, contact, searchService, addressConnected,
    fields, prefix: 'research', errorClass: 'research-field-error'});
  const {mountEmail, mountPhone, mountAddress} = fieldControls;

  function mountForm(root, options = {}) {
    assertOpen(); if (formOwners.has(root)) return formOwners.get(root);
    const controls = new Map(), own = new Set();
    const register = (key, control) => {controls.set(key, control); own.add(control);};
    for (const input of root.querySelectorAll(options.emailSelector ?? 'input[type="email"],input[autocomplete="email"],input[data-regular-email]'))
      register(input.name || input.id || 'email', mountEmail(input, options.email));
    for (const input of root.querySelectorAll(options.phoneSelector ?? 'input[type="tel"],input[data-regular-phone]')) {
      const shell = input.closest('.ui-phone-shell');
      if (shell && shell.dataset.phoneFor !== input.id) continue;
      register(input.name || input.id || 'phone', mountPhone(input, options.phone));
    }
    if (options.address) register(options.addressName ?? 'address', mountAddress(options.address, options.addressOptions));
    const api = Object.freeze({controls,
      read: () => Object.fromEntries([...controls].map(([name, control]) => [name, control.read()])),
      get: () => Object.fromEntries([...controls].map(([name, control]) => [name, control.get()])),
      snapshot: () => Object.fromEntries([...controls].map(([name, control]) => [name, control.snapshot()])),
      restore(values = {}) {for (const [name, control] of controls) if (Object.hasOwn(values, name)) control.restore(values[name]);},
      async validate(settings) {const results = Object.fromEntries(await Promise.all([...controls].map(async ([name, control]) => [name, await control.validate(settings)]))); return {valid: Object.values(results).every(result => result.valid), results};},
      async commit(settings) {const results = Object.fromEntries(await Promise.all([...controls].map(async ([name, control]) => [name, await control.commit(settings)]))); return {ok: Object.values(results).every(result => result.ok), values: Object.fromEntries(Object.entries(results).map(([key, result]) => [key, result.value])), results, ...noGrants};},
      cancel() {for (const control of own) control.cancel();},
      dispose() {for (const control of own) control.dispose(); own.clear(); formOwners.delete(root);}
    });
    formOwners.set(root, api); return api;
  }
  function installRegularGlobals(target = document.defaultView ?? globalThis) {
    assertOpen();
    if (globalOwners.has(target)) {
      const owner = globalOwners.get(target);
      for (const [key, value] of Object.entries(owner.values)) target[key] = value;
      return owner.release;
    }
    const next = {OrderPhone: contact.phone, OrderEmail: contact.email, OrderEmailDomain: contact.domain,
      OrderEmailUI: Object.freeze({mount: input => contact.mountEmail(input), instance: input => contact.emailInstance(input)})};
    const previous = Object.fromEntries(Object.keys(next).map(key => [key, {own: Object.hasOwn(target, key), value: target[key]}]));
    for (const [key, value] of Object.entries(next)) target[key] = value;
    let released = false;
    const release = () => {if (released) return; released = true; for (const [key, value] of Object.entries(next)) if (target[key] === value) {
      if (previous[key].own) target[key] = previous[key].value; else delete target[key];
    } releases.delete(release); globalOwners.delete(target);};
    releases.add(release); globalOwners.set(target, {release, values: next}); return release;
  }
  const hasRegularGlobals = (target = document.defaultView ?? globalThis) => {
    const owner = globalOwners.get(target);
    return !closed && !!owner && Object.entries(owner.values).every(([key, value]) => target[key] === value);
  };
  function releaseWithin(root) {
    let released = 0;
    for (const field of [...fields]) if (root === field.input || root.contains(field.input)) {field.dispose(); released++;}
    return released + contact.releaseWithin(root);
  }
  return Object.freeze({mountEmail, mountPhone, mountAddress, mountForm, installRegularGlobals, hasRegularGlobals, releaseWithin, addressService: searchService,
    core: Object.freeze({email: emailCore, phone: phoneCore, address}),
    createAddressEditor: options => addressUI.createAddressEditor({...options, service: searchService}),
    provenance: contactModule.REGULAR_SOURCE_PROVENANCE,
    providers: Object.freeze({emailDomain: 'REGULAR_DNS_IANA', address: addressConnected ? 'INJECTED_TRANSPORT' : 'NOT_CONFIGURED', authentication: 'NOT_CONNECTED'}),
    inspect: () => ({closed, mountedFields: fields.size, contact: contact.inspect(), address: searchService.inspect(), providers: {address: addressConnected}}),
    dispose() {if (closed) return; closed = true; fieldControls.dispose(); searchService.close(); contact.dispose(); for (const release of [...releases]) release();}
  });
}
