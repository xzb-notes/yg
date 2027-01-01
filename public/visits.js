(() => {
  const note = document.querySelector('.view-note[data-online="yes"]');
  const canonical = document.querySelector('link[rel="canonical"]');
  if (!note || !canonical) return;
  const endpoint = note.dataset.endpoint;
  const local = endpoint && location.hostname === '127.0.0.1' && new URL(endpoint).origin === location.origin;
  if (!local && location.protocol !== 'https:') return;

  const page = new URL(canonical.href);
  if (page.origin !== location.origin) return;
  const preference = 'yg-views-disabled';
  const summary = note.querySelector('[data-view-status]');
  const toggle = note.querySelector('#toggle-views');
  const counters = document.querySelectorAll('[data-stat]');

  function showStatus(message) {
    summary.textContent = message;
    summary.hidden = !message;
    for (const counter of counters) counter.hidden = true;
  }

  // No cookies, visit identifiers, query strings or fragments are sent.
  let disabled = false;
  try {
    disabled = localStorage.getItem(preference) === 'yes';
  } catch {
    // Counts can still load when the browser does not allow local storage.
  }

  if (navigator.globalPrivacyControl || navigator.doNotTrack === '1') {
    showStatus('浏览器已停用统计');
    return;
  }

  function updateToggle() {
    toggle.textContent = disabled ? '恢复此浏览器的统计' : '在此浏览器停用统计';
  }

  const controller = new AbortController();
  toggle.hidden = false;
  updateToggle();
  toggle.addEventListener('click', () => {
    disabled = !disabled;
    if (disabled) controller.abort('opt-out');
    updateToggle();
    try {
      localStorage.setItem(preference, disabled ? 'yes' : 'no');
      showStatus(disabled ? '此浏览器已停用统计' : '下次打开页面时恢复统计');
    } catch {
      showStatus(disabled ? '本页已停用，浏览器无法保存设置' : '浏览器无法保存设置');
    }
  });

  window.addEventListener('storage', event => {
    if (event.key !== preference) return;
    disabled = event.newValue === 'yes';
    if (disabled) controller.abort('opt-out');
    updateToggle();
    showStatus(disabled ? '此浏览器已停用统计' : '下次打开页面时恢复统计');
  });

  async function countView() {
    if (disabled) {
      showStatus('此浏览器已停用统计');
      return;
    }

    const timeout = setTimeout(() => controller.abort(), 6500);
    try {
      const request = endpoint
        ? {headers:{'Content-Type':'application/json'}, body:JSON.stringify({path:page.pathname})}
        : {headers:{'x-bsz-referer':page.origin + page.pathname}};
      const response = await fetch(endpoint || 'https://busuanzi.9420.ltd/api', {
        method: 'POST', ...request,
        credentials: 'omit',
        referrerPolicy: 'no-referrer',
        signal: controller.signal,
      });
      if (!response.ok) throw new Error('Counter unavailable');
      const payload = await response.json();
      if (disabled || controller.signal.aborted) return;
      if (payload.success !== true || !payload.data) throw new Error('Invalid count');

      let shown = false;
      for (const counter of counters) {
        const value = payload.data[counter.dataset.stat];
        if (!Number.isSafeInteger(value) || value < 0) continue;
        const label = counter.dataset.label;
        counter.querySelector('[data-value]').textContent = label + ' ' + value.toLocaleString('zh-CN') + ' 次';
        counter.hidden = false;
        shown = true;
      }
      if (shown) summary.hidden = true;
      else showStatus('统计暂不可用');
    } catch {
      if (controller.signal.reason !== 'opt-out') showStatus('统计暂不可用');
    } finally {
      clearTimeout(timeout);
    }
  }

  if (document.prerendering) document.addEventListener('prerenderingchange', countView, { once: true });
  else countView();
})();
