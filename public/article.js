'use strict';

for (const button of document.querySelectorAll('[data-font]')) {
  button.addEventListener('click', () => {
    const prose = document.querySelector('.prose');
    const current = parseFloat(getComputedStyle(prose).fontSize);
    const top = document.querySelector('.articleTop').offsetHeight + 12;
    // 保持当前段落在视窗里，避免放大后读者重新找行。
    const anchor = [...prose.children].find(el => el.getBoundingClientRect().bottom > top);
    const before = anchor?.getBoundingClientRect();
    const size = Math.min(26, Math.max(16, current + Number(button.dataset.font)));
    root.style.setProperty('--fs', size + 'px');
    saveValue('yg-font', size);
    if (before && prose.getBoundingClientRect().top < top) {
      const after = anchor.getBoundingClientRect();
      const portion = Math.max(0, (top - before.top) / Math.max(1, before.height));
      const shift = after.top - before.top + (after.height - before.height) * portion;
      window.scrollBy({top:shift, behavior:'instant'});
    }
    notify(size === current ? (size === 16 ? '已经是最小字号' : '已经是最大字号') : '字号 ' + size);
    window.dispatchEvent(new Event('resize'));
  });
}

const reader = document.querySelector('.reader');
if (reader) {
  const back = document.querySelector('#return-link');
  try {
    const last = JSON.parse(sessionStorage.getItem('yg-from'));
    if (!backVisit && last?.target === location.href && last.label !== '文章' &&
        (document.referrer === last.source.split('#')[0] || location.protocol === 'file:')) {
      history.replaceState({...history.state, from: last}, '');
    }
    sessionStorage.removeItem('yg-from');
  } catch {}
  if (history.state?.from && history.length > 1) {
    back.textContent = '← ' + history.state.from.label;
    back.href = history.state.from.source;
    back.addEventListener('click', event => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      history.back();
    });
  }

  const bar = document.querySelector('.articleTop');
  const progress = document.querySelector('#progress');
  const prose = reader.querySelector('.prose');
  const focusButton = document.querySelector('#focus-mode');
  const key = 'yg-reading:' + reader.dataset.id;
  const previous = loadValue(key, 0);
  const range = () => Math.max(0, prose.getBoundingClientRect().bottom + scrollY - innerHeight + 24);
  let lastY = scrollY;
  let scrolled = false;
  let hidden = false;
  function toggleBar(state) {
    hidden = state;
    bar.classList.toggle('away', state);
  }
  function updateProgress() {
    const end = range();
    const value = end ? Math.min(1, Math.max(0, scrollY / end)) : 0;
    progress.style.transform = 'scaleX(' + value + ')';
    return value;
  }
  // 跳转查找不改写上一次阅读。关闭工具条后，读者下一次滚动才重新记进度。
  const searchScript = new URL('search.js',document.currentScript.src).href;
  let finding = false;
  let requested = false;
  const beginFind = () => { finding = true; scrolled = false; };
  const endFind = () => { finding = false; scrolled = false; };
  document.addEventListener('yg-find-start',beginFind);
  document.addEventListener('yg-find-end',endFind);
  function prepareFind() {
    if (requested || !location.hash.startsWith('#find/')) return;
    requested = true;
    beginFind();
    const script = document.createElement('script');
    script.src = searchScript;
    script.addEventListener('error',()=>{
      requested = false;
      endFind();
      notify('暂时无法定位，仍可从篇头阅读');
    });
    document.head.append(script);
  }
  prepareFind();
  window.addEventListener('hashchange',prepareFind);
  // 从篇头或近期留言直接跳到页尾不代表读完，保留正文阅读位置。
  let jumped = /^#(letters$|note\/)/.test(location.hash);
  const jump = document.querySelector('.jump-to-letters');
  jump?.addEventListener('click', event => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const letters = document.getElementById('letters');
    if (!letters) return;
    event.preventDefault();
    jumped = true;
    letters.scrollIntoView({block:'start'});
    const heading = document.getElementById('guest-heading');
    heading.tabIndex = -1;
    heading.focus({preventScroll:true});
  });
  function rememberReading() {
    if (!scrolled || jumped || finding) return;
    const fraction = updateProgress();
    const value = fraction > 0.08 && fraction < 0.98 ? fraction : 0;
    if (loadValue(key, 0) !== value) saveValue(key, value);
    if (value && loadValue('yg-latest-reading', null) !== reader.dataset.id) {
      saveValue('yg-latest-reading', reader.dataset.id);
    }
  }
  let timer;
  window.addEventListener('scroll', () => {
    scrolled = true;
    updateProgress();
    const y = Math.max(0, scrollY);
    if (jumped && y < range() && prose.getBoundingClientRect().top < innerHeight * .82) jumped = false;
    if (y < 120) toggleBar(false);
    else if (Math.abs(y - lastY) > 14) {
      if (focusButton.getAttribute('aria-pressed') !== 'true' || y > lastY) toggleBar(y > lastY);
      lastY = y;
    }
    clearTimeout(timer);
    timer = setTimeout(rememberReading, 300);
  }, {passive: true});
  window.addEventListener('resize', updateProgress);
  window.addEventListener('pagehide', rememberReading);
  bar.addEventListener('focusin', () => toggleBar(false));
  focusButton.addEventListener('click', () => {
    const on = focusButton.getAttribute('aria-pressed') !== 'true';
    focusButton.setAttribute('aria-pressed', String(on));
    if (on) {
      if (scrollY < reader.offsetTop) scrollTo({top: reader.offsetTop - 4, behavior:'instant'});
      toggleBar(true);
      notify('轻点正文可显示工具栏');
    } else {
      toggleBar(false);
    }
  });
  prose.addEventListener('click', event => {
    if (!event.target.closest('a,button') && !getSelection()?.toString() && scrollY > 120) {
      toggleBar(!hidden);
    }
  });
  if (!backVisit && previous > 0 && previous < 1 && range() > 0 && location.hash === '#resume') {
    // 只在明确点击首页的「继续读」时自动定位。正常打开文章仍从篇头开始。
    document.fonts.ready.then(() => {
      if (!scrolled) scrollTo({top:previous * range(), behavior:'instant'});
      try { history.replaceState(history.state, '', location.href.split('#')[0]); } catch {}
    });
  } else if (!backVisit && previous > 0 && previous < 1 && range() > 0) {
    const resume = document.createElement('button');
    resume.className = 'continue-reading';
    resume.textContent = '继续上次阅读 · ' + Math.round(previous * 100) + '%';
    resume.onclick = () => {
      resume.remove();
      scrollTo({top: previous * range(), behavior:'instant'});
    };
    reader.querySelector('.readerTitle').append(resume);
  }
  updateProgress();
}

// 打开时才加载画卡功能。保留手动选中原文和按段选择两个入口。
if (reader) {
  const clip = document.getElementById('clip-quote');
  const choose = document.getElementById('choose-quote');
  const card = document.getElementById('quote-card');
  const prose = reader.querySelector('.prose');
  const src = new URL('quote-card.js',document.currentScript.src).href;
  let quote = '', loading, opening = false;
  choose.hidden = !prose.querySelector('p');
  document.addEventListener('selectionchange', () => {
    const selection = getSelection();
    const inside = selection?.rangeCount && prose.contains(selection.anchorNode) && prose.contains(selection.focusNode);
    quote = inside ? selection.toString().trim() : '';
    clip.hidden = !quote || card.open || opening;
    if (quote) {
      const rect = selection.getRangeAt(0).getBoundingClientRect();
      clip.classList.toggle('above', rect.bottom > innerHeight - 100 && rect.top > 100);
    }
  });
  async function openQuote(text) {
    if (opening || card.open) return;
    if (Array.from(text).length > 240) return notify('请选择 240 字以内的段落');
    opening = true;
    choose.setAttribute('aria-busy','true');
    try {
      loading ||= new Promise((resolve,reject) => {
        const script = document.createElement('script');
        script.src = src;
        script.onload = resolve;
        script.onerror = reject;
        document.head.append(script);
      });
      await loading;
      await window.ygQuotePreview(text);
      if (card.open) {
        // 在打开时清理本次选区，异步 close 事件不会清掉读者随即选中的下一段。
        if (text) getSelection()?.removeAllRanges();
        clip.hidden = true;
      }
    } catch {
      if (!window.ygQuotePreview) loading = null;
      notify('暂时无法制作摘抄卡，请稍后再试');
    } finally {
      opening = false;
      choose.removeAttribute('aria-busy');
    }
  }
  clip.addEventListener('pointerdown', event => event.preventDefault());
  clip.addEventListener('click', () => { if (quote) openQuote(quote); });
  choose.addEventListener('click', () => openQuote(''));
  card.querySelector('.dlgHead button').addEventListener('click', () => card.close());
}

// 只复制文章公开地址，不包含浏览器里的定位信息。
const copyLink = document.querySelector('#copy-article');
const publicURL = document.querySelector('link[rel=canonical]')?.href;
if (copyLink && publicURL) {
  copyLink.hidden = false;
  copyLink.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(publicURL);
      notify('文章链接已复制');
    } catch {
      let field = document.getElementById('manual-link');
      if (!field) {
        field = document.createElement('input');
        field.type = 'url';
        field.readOnly = true;
        field.value = publicURL;
        field.id = 'manual-link';
        field.setAttribute('aria-label','文章链接，选中后复制');
        copyLink.parentElement.after(field);
      }
      field.focus();
      field.select();
      notify('请手动复制选中的文章链接');
    }
  });
}
