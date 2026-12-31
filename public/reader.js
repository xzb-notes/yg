'use strict';

function loadValue(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback;
  } catch {
    return fallback;
  }
}

function saveValue(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {}
}

const themeButton = document.querySelector('#theme');
const root = document.documentElement;
themeButton.setAttribute('aria-pressed', root.classList.contains('night'));
themeButton.addEventListener('click', () => {
  const dark = root.classList.toggle('night');
  themeButton.setAttribute('aria-pressed', dark);
  try {
    localStorage.setItem('yg-theme', dark ? 'night' : 'day');
  } catch {}
});

let noticeTimer;
function notify(message) {
  const banner = document.querySelector('#notice');
  banner.textContent = message;
  clearTimeout(noticeTimer);
  noticeTimer = setTimeout(() => { banner.textContent = ''; }, 1600);
}

const randomPost = document.querySelector('#random-post');
if (randomPost) {
  const choices = [...document.querySelectorAll('#feed .row > a')];
  randomPost.hidden = false;
  randomPost.addEventListener('click', () => {
    location.href = choices[Math.floor(Math.random() * choices.length)].href;
  });
}

const savedKeys = loadValue('yg-favorites', []);
const favorites = new Set(Array.isArray(savedKeys) ? savedKeys : []);
const saveButtons = document.querySelectorAll('[data-save]');
const savedList = document.querySelector('#saved-list');

function updateFavorites() {
  for (const button of saveButtons) {
    button.setAttribute('aria-pressed', favorites.has(button.dataset.save));
  }
  if (savedList) {
    let visible = 0;
    for (const row of savedList.querySelectorAll('[data-post]')) {
      row.hidden = !favorites.has(row.dataset.post);
      if (!row.hidden) visible++;
    }
    document.querySelector('#saved-status').textContent = visible ? '本机收藏 · ' + visible + ' 篇' : '';
    document.querySelector('#empty-saved').hidden = visible > 0;
  }
}

for (const button of saveButtons) {
  button.addEventListener('click', () => {
    const id = button.dataset.save;
    if (favorites.has(id)) favorites.delete(id);
    else favorites.add(id);
    saveValue('yg-favorites', [...favorites]);
    notify(favorites.has(id) ? '已加入收藏' : '已取消收藏');
    updateFavorites();
  });
}
updateFavorites();

for (const button of document.querySelectorAll('[data-font]')) {
  button.addEventListener('click', () => {
    const current = parseFloat(getComputedStyle(document.querySelector('.prose')).fontSize);
    const size = Math.min(26, Math.max(16, current + Number(button.dataset.font)));
    root.style.setProperty('--fs', size + 'px');
    saveValue('yg-font', size);
    notify('字号 ' + size);
    window.dispatchEvent(new Event('resize'));
  });
}

const query = document.querySelector('#query');
if (query) {
  const entries = JSON.parse(document.querySelector('#search-index').textContent);
  const results = document.querySelector('#results');
  const status = document.querySelector('#search-status');
  const normalize = (value) => value.normalize('NFKC').toLocaleLowerCase();
  function highlight(container, value, term) {
    const normalized = normalize(value);
    if (normalized.length !== value.length) {
      container.textContent = value;
      return;
    }
    let start = 0;
    let match;
    while ((match = normalized.indexOf(term, start)) >= 0) {
      const mark = document.createElement('mark');
      mark.textContent = value.slice(match, match + term.length);
      container.append(value.slice(start, match), mark);
      start = match + term.length;
    }
    container.append(value.slice(start));
  }

  function renderSearch() {
    const term = normalize(query.value.trim());
    results.replaceChildren();
    if (!term) {
      status.textContent = '共 ' + entries.length + ' 篇文章';
      return;
    }
    const matches = entries.filter(entry =>
      normalize([entry.title, entry.category, entry.body].join('\n')).includes(term)
    );
    status.textContent = matches.length ? '找到 ' + matches.length + ' 篇文章' : '没有找到匹配的文章。';
    for (const entry of matches) {
      const result = document.createElement('article');
      result.className = 'searchResult';
      const heading = document.createElement('h2');
      const anchor = document.createElement('a');
      anchor.href = entry.url;
      highlight(anchor, entry.title, term);
      const text = document.createElement('p');
      const body = entry.body || '';
      const at = normalize(body).indexOf(term);
      const snippet = at < 0 ? entry.excerpt : (at > 24 ? '…' : '') +
        body.slice(Math.max(0, at - 24), at + term.length + 40) +
        (at + term.length + 40 < body.length ? '…' : '');
      const category = document.createElement('span');
      category.className = 'quiet';
      highlight(text, snippet, term);
      highlight(category, entry.category, term);
      heading.append(anchor);
      result.append(heading, text, category);
      results.append(result);
    }
  }
  query.value = history.state?.keyword || '';
  renderSearch();
  query.addEventListener('input', () => {
    history.replaceState({ ...history.state, keyword: query.value, offset: 0 }, '');
    renderSearch();
  });
}

document.addEventListener('keydown', event => {
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
    event.preventDefault();
    if (query) query.focus();
    else location.href = document.querySelector('a[aria-label="搜索"]').href;
  }
});

// 每个历史记录单独保存，避免多个标签页或不同搜索相互覆盖。
const backVisit = performance.getEntriesByType('navigation')[0]?.type === 'back_forward';
function savePosition() {
  history.replaceState({ ...history.state, offset: window.scrollY }, '');
}
document.addEventListener('click', event => {
  const link = event.target.closest('a[href]');
  if (!link || event.metaKey || event.ctrlKey || event.shiftKey || link.target) return;
  if (link.origin !== location.origin || link.pathname === location.pathname) return;
  savePosition();
  try {
    sessionStorage.setItem('yg-from', JSON.stringify({
      source: location.href, target: link.href, label: document.body.dataset.page
    }));
  } catch {}
});
window.addEventListener('pagehide', savePosition);
window.addEventListener('pageshow', event => {
  if (event.persisted) {
    const updated = loadValue('yg-favorites', []);
    favorites.clear();
    if (Array.isArray(updated)) updated.forEach(id => favorites.add(id));
    updateFavorites();
    const chosen = loadValue('yg-season', 'auto');
    const select = document.querySelector('#seasonSelect');
    if (chosen !== select.value && [...select.options].some(option => option.value === chosen)) {
      select.value = chosen;
      select.dispatchEvent(new Event('change'));
    }
    try {
      root.classList.toggle('night', localStorage.getItem('yg-theme') === 'night');
      themeButton.setAttribute('aria-pressed', root.classList.contains('night'));
    } catch {}
  }
  if ((event.persisted || backVisit) && Number.isFinite(history.state?.offset)) {
    const offset = history.state.offset;
    requestAnimationFrame(() => scrollTo({top: offset, behavior: 'instant'}));
  }
});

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
      if (event.metaKey || event.ctrlKey || event.shiftKey) return;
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
  function rememberReading() {
    if (!scrolled) return;
    const fraction = updateProgress();
    saveValue(key, fraction > 0.08 && fraction < 0.98 ? fraction : 0);
  }
  let timer;
  window.addEventListener('scroll', () => {
    scrolled = true;
    updateProgress();
    const y = Math.max(0, scrollY);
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
  if (!backVisit && previous > 0 && previous < 1 && range() > 0) {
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

// 选区仅在本机绘制，下载时只包含选中的文字和出处。
if (reader) {
  const clip = document.getElementById('clip-quote');
  const card = document.getElementById('quote-card');
  const prose = reader.querySelector('.prose');
  const title = reader.querySelector('h1').textContent;
  let quote = '';
  document.addEventListener('selectionchange', () => {
    const selection = getSelection();
    const inside = selection && prose.contains(selection.anchorNode) && prose.contains(selection.focusNode);
    quote = inside ? selection.toString().trim() : '';
    clip.hidden = !quote || card.open;
    if (quote) {
      const rect = selection.getRangeAt(0).getBoundingClientRect();
      clip.classList.toggle('above', rect.bottom > innerHeight - 100 && rect.top > 100);
    }
  });
  clip.addEventListener('pointerdown', event => event.preventDefault());
  clip.addEventListener('click', () => {
    if (!quote) return;
    if (Array.from(quote).length > 240) {
      notify('请选择 240 字以内的段落');
      return;
    }
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    const serif = getComputedStyle(prose).fontFamily;
    const style = getComputedStyle(root);
    const ink = style.getPropertyValue('--type');
    const accent = style.getPropertyValue('--rust');
    ctx.font = '46px ' + serif;
    const lines = [];
    for (const paragraph of quote.split(/\n+/)) {
      let line = '';
      for (const char of paragraph) {
        if (ctx.measureText(line + char).width > 852 && !'。，、：？！；”」'.includes(char)) {
          lines.push(line);
          line = '';
        }
        line += char;
      }
      if (line) lines.push(line);
    }
    if (lines.length > 34) {
      notify('请选择行数较少的段落');
      return;
    }
    canvas.width = 1080;
    canvas.height = Math.max(840, 530 + 82 * lines.length);
    ctx.fillStyle = style.getPropertyValue('--paper');
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = accent;
    ctx.font = '36px ' + serif;
    ctx.fillText('yG · 历程', 98, 120);
    ctx.fillRect(98, 170, 68, 4);
    ctx.fillStyle = ink;
    ctx.font = '46px ' + serif;
    const start = (canvas.height - 82 * (lines.length - 1)) / 2 + 14;
    lines.forEach((line, i) => ctx.fillText(line, 98, start + i * 82, 890));
    ctx.fillStyle = accent;
    ctx.font = '34px ' + serif;
    ctx.textAlign = 'right';
    ctx.fillText('——《' + title + '》', 982, canvas.height - 100, 882);
    const image = card.querySelector('img');
    image.alt = quote;
    image.src = canvas.toDataURL();
    card.querySelector('a').href = image.src;
    clip.hidden = true;
    card.showModal();
  });
  card.querySelector('button').addEventListener('click', () => card.close());
  card.addEventListener('close', () => getSelection()?.removeAllRanges());
}
