'use strict';

(() => {
  const endpoint = 'https://www.bubbleapp.cn/mail/api';
  const keyPrefix = 'bubbleapp-contact-click-v1:';
  const cooldown = 60 * 1000;

  document.addEventListener('click', event => {
    if (!event.isTrusted || !(event.target instanceof Element)) return;
    const source = event.target.closest('[data-support-click]')?.dataset.supportClick;
    if (!source) return;
    const key = keyPrefix + source;
    try {
      const now = Date.now();
      if (now - Number(sessionStorage.getItem(key)) < cooldown) return;
      sessionStorage.setItem(key, String(now));
    } catch {}
    const body = JSON.stringify({ action: 'bubble_support_click', source });
    fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
      body,
      credentials: 'omit',
      keepalive: true
    }).then(response => {
      if (response.ok || response.status === 429) return;
      try { sessionStorage.removeItem(key); } catch {}
    }).catch(() => {
      try { sessionStorage.removeItem(key); } catch {}
    });
  }, { capture: true });
})();
