// This exact policy runs against the server-owned account record and in the
// isolated review transport. A contact address on a provider is not a login.
export function accountSignIn(profile, loginEmail, command) {
  const providers = ['naver', 'kakao', 'google'];
  const links = Array.isArray(profile?.connections) ? profile.connections : [];
  const providerOf = link => typeof link === 'string' ? link : link?.provider;
  const active = links.filter(link => providers.includes(providerOf(link)) &&
    link?.active !== false && link?.verified !== false && !link?.disconnectedAt);
  const emailLogin = profile?.emailLogin !== false && typeof loginEmail === 'string' &&
    Boolean(loginEmail.trim()) && loginEmail === profile?.email;
  const detachable = providers.filter(provider => active.some(link => providerOf(link) === provider)
    && links.filter(link => providerOf(link) === provider).length === 1);
  const disconnect = emailLogin || detachable.length > 1 ? detachable : [];
  if (!command) return {emailLogin, disconnect, lastLogin: disconnect.length ? [] : detachable};
  const {provider} = command;
  if (!detachable.includes(provider) || Object.keys(command).some(key =>
    !['action','provider','expectedRevision','requestKey'].includes(key))) return {error: 'INVALID_LOGIN_PROVIDER'};
  if (!disconnect.includes(provider)) return {error: 'LAST_LOGIN_METHOD'};
  return {profile: {...profile, connections: links.filter(link => providerOf(link) !== provider)}};
}
