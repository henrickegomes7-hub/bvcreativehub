// Browsers choose these delivery services. Never use an arbitrary client URL as
// the destination of a server-side request, including for older subscriptions.
export function allowedPushEndpoint(value: unknown): boolean {
  if (typeof value !== 'string' || value.length > 4096) return false;
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' || url.username || url.password || url.port || url.hash) return false;
    const host = url.hostname;
    return host === 'fcm.googleapis.com' || host === 'updates.push.services.mozilla.com'
      || host === 'web.push.apple.com' || host.endsWith('.push.apple.com')
      || host.endsWith('.notify.windows.com');
  } catch {
    return false;
  }
}
