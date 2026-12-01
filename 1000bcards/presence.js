(() => {
  'use strict';

  const gameHosts = ['bubbleapp.cn', 'www.bubbleapp.cn'];
  if (!gameHosts.includes(location.hostname) || navigator.globalPrivacyControl) return;

  const endpoint = 'https://www.bubbleapp.cn/stats/api/track';
  const sessionKey = '1000bcards-activity-session';
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  let sessionId = 'cards-' + Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
  try {
    const previous = sessionStorage.getItem(sessionKey);
    if (/^cards-[0-9a-f]{32}$/.test(previous ?? '')) sessionId = previous;
    sessionStorage.setItem(sessionKey, sessionId);
  } catch {
    // An in-memory session is enough when browser storage is unavailable.
  }

  let lastSent = -Infinity;
  function markActive() {
    if (document.visibilityState !== 'visible') return;
    const elapsed = performance.now();
    if (elapsed - lastSent < 60_000) return;
    lastSent = elapsed;
    fetch(endpoint, {
      method: 'POST',
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      keepalive: true,
      body: JSON.stringify({
        openid: sessionId,
        page: 'https://bubbleapp.cn/1000bcards/',
        event: 'cards_presence',
        timestamp: Date.now(),
      }),
    }).catch(() => {});
  }

  document.addEventListener('visibilitychange', markActive);
  window.addEventListener('pageshow', markActive);
  window.addEventListener('pointerdown', event => {
    if (event.isTrusted) markActive();
  }, {capture: true, passive: true});
  window.addEventListener('keydown', event => {
    if (event.isTrusted && !event.repeat) markActive();
  }, {capture: true, passive: true});
  markActive();
})();
