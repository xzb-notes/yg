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
    return true;
  } catch { return false; }
}

const themeButton = document.querySelector('#theme');
const root = document.documentElement;
const systemTheme = matchMedia('(prefers-color-scheme: dark)');
function showTheme(dark) {
  root.classList.toggle('night', dark);
  themeButton.setAttribute('aria-pressed', String(dark));
  themeButton.title = dark ? '切换到浅色模式' : '切换到深色模式';
}
function restoreTheme() {
  let theme;
  try { theme = localStorage.getItem('yg-theme'); } catch {}
  showTheme(theme === 'night' || (theme !== 'day' && systemTheme.matches));
}
systemTheme.addEventListener('change', restoreTheme);
restoreTheme();
themeButton.addEventListener('click', () => {
  const dark = !root.classList.contains('night');
  showTheme(dark);
  try {
    localStorage.setItem('yg-theme', dark ? 'night' : 'day');
  } catch {}
});

let noticeTimer;
function notify(message, undo) {
  const banner = document.querySelector('#notice');
  banner.textContent = message;
  clearTimeout(noticeTimer);
  if (undo) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = '撤销';
    button.addEventListener('click', undo, {once:true});
    banner.append(button);
  }
  noticeTimer = setTimeout(() => { banner.textContent = ''; }, undo ? 5200 : 1900);
}

const randomPost = document.querySelector('#random-post');
if (randomPost) {
  const choices = [...document.querySelectorAll('#feed .story > a')];
  randomPost.hidden = false;
  randomPost.addEventListener('click', () => {
    location.href = choices[Math.floor(Math.random() * choices.length)].href;
  });
}

// 只在卡片接近视口时加载插画。无脚本时仍可阅读并通过 noscript 查看图片。
const waitingArt = document.querySelectorAll('.illustration > template');
if (waitingArt.length) {
  function showArt(frame) {
    const template = frame.querySelector('template');
    if (template) template.replaceWith(document.importNode(template.content, true));
  }
  const observer = 'IntersectionObserver' in window ? new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      observer.unobserve(entry.target);
      showArt(entry.target);
    }
  }, {rootMargin:'250px 0px'}) : null;
  for (const template of waitingArt) {
    const frame = template.parentElement;
    if (observer) observer.observe(frame);
    else showArt(frame);
  }
  window.addEventListener('beforeprint', () => {
    observer?.disconnect();
    for (const template of waitingArt) if (template.isConnected) showArt(template.parentElement);
  }, {once:true});
}

const savedKeys = loadValue('yg-favorites', []);
const favorites = new Set(Array.isArray(savedKeys) ? savedKeys : []);
const saveButtons = document.querySelectorAll('[data-save]');
const savedList = document.querySelector('#saved-list');

function updateFavorites() {
  for (const button of saveButtons) {
    button.setAttribute('aria-pressed', favorites.has(button.dataset.save));
  }
  for (const item of document.querySelectorAll('[data-archive-id]')) {
    item.querySelector('.archive-saved').hidden = !favorites.has(item.dataset.archiveId);
  }
  if (savedList) {
    const grid = savedList.querySelector('.stories');
    const cards = [...grid.querySelectorAll('[data-post]')];
    const order = [...favorites].reverse();
    const sorted = order.map(id => cards.find(row => row.dataset.post === id)).filter(Boolean);
    sorted.forEach((row, i) => {
      if (row !== grid.children[i]) grid.insertBefore(row, grid.children[i]);
    });
    let visible = 0;
    for (const row of cards) {
      row.hidden = !favorites.has(row.dataset.post);
      if (!row.hidden) visible++;
    }
    document.querySelector('#saved-status').textContent = visible ? '本机收藏 · ' + visible + ' 篇' : '';
    document.querySelector('#empty-saved').hidden = visible > 0;
  }
}

function changeFavorite(id, add) {
  if (add) favorites.add(id);
  else favorites.delete(id);
  const stored = saveValue('yg-favorites', [...favorites]);
  updateFavorites();
  if (!stored) notify('浏览器无法保存，本次操作仅在本页有效');
  else if (add) notify('已加入收藏');
  else notify('已取消收藏', () => changeFavorite(id, true));
}
for (const button of saveButtons) {
  button.addEventListener('click', () => {
    const id = button.dataset.save;
    changeFavorite(id, !favorites.has(id));
  });
}
function reflectStorage() {
  const updated = loadValue('yg-favorites', []);
  favorites.clear();
  if (Array.isArray(updated)) updated.forEach(id => favorites.add(id));
  updateFavorites();
}
function showProgress() {
  const resume = document.querySelector('.resume-last');
  const latest = resume && loadValue('yg-latest-reading', null);
  if (resume) resume.hidden = true;
  for (const row of document.querySelectorAll('.story[data-post], [data-archive-id]')) {
    const id = row.dataset.post || row.dataset.archiveId;
    const saved = loadValue('yg-reading:' + id, 0);
    const label = row.querySelector('.reading-label, .archive-progress');
    label.hidden = !(Number.isFinite(saved) && saved > 0 && saved < 1);
    const percent = Math.round(saved * 100) + '%';
    label.textContent = label.hidden ? '' : '上次读到 ' + percent;
    if (resume && id === latest && !label.hidden) {
      resume.href = row.querySelector('a').href + '#resume';
      resume.querySelector('strong').textContent = row.querySelector('h2').textContent;
      resume.querySelector('.resume-percent').textContent = percent;
      resume.hidden = false;
    }
  }
}
updateFavorites();
showProgress();
window.addEventListener('storage', event => {
  if (!event.key || event.key === 'yg-favorites') reflectStorage();
  if (!event.key || event.key.startsWith('yg-reading:') || event.key === 'yg-latest-reading') showProgress();
  if (!event.key || event.key === 'yg-theme') restoreTheme();
});

const archiveStatus = document.querySelector('#archive-status');
if (archiveStatus) {
  const filters = [...document.querySelectorAll('[data-filter]')];
  function filterArchive(topic) {
    for (const filter of filters) filter.setAttribute('aria-pressed', String(topic === filter.dataset.filter));
    let total = 0;
    for (const month of document.querySelectorAll('.archive .month')) {
      let count = 0;
      for (const article of month.querySelectorAll('[data-archive-id]')) {
        article.hidden = Boolean(topic && article.dataset.topic !== topic);
        if (!article.hidden) count++;
      }
      month.hidden = !count;
      month.querySelector('small').textContent = count + ' 篇';
      total += count;
    }
    archiveStatus.textContent = '共 ' + total + ' 篇';
  }
  archiveStatus.closest('.search-scope').hidden = false;
  filters.forEach(button => button.addEventListener('click', () => {
    const topic = button.dataset.filter;
    filterArchive(topic);
    try { history.replaceState({...history.state, topic, offset:0}, ''); } catch {}
  }));
  const topic = history.state?.topic;
  filterArchive(filters.some(b => b.dataset.filter === topic) ? topic : '');
}

document.addEventListener('keydown', event => {
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
    if (event.target.closest('textarea, [contenteditable], input:not(#query)')) return;
    event.preventDefault();
    const query = document.querySelector('#query');
    if (query) query.focus();
    else location.href = document.querySelector('a[aria-label="搜索"]').href;
  }
});

// 每个历史记录单独保存，避免多个标签页或不同搜索相互覆盖。
const backVisit = performance.getEntriesByType('navigation')[0]?.type === 'back_forward';
function savePosition() {
  try { history.replaceState({ ...history.state, offset: window.scrollY }, ''); } catch {}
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
// WebKit 后退时可能已经切到了目标历史记录，离开页面时不再写入状态。
window.addEventListener('pageshow', event => {
  if (event.persisted) {
    reflectStorage();
    showProgress();
    const chosen = loadValue('yg-season', 'auto');
    const select = document.querySelector('#seasonSelect');
    if (chosen !== select.value && [...select.options].some(option => option.value === chosen)) {
      select.value = chosen;
      select.dispatchEvent(new Event('change'));
    }
    restoreTheme();
  }
  if ((event.persisted || backVisit) && Number.isFinite(history.state?.offset)) {
    const offset = history.state.offset;
    requestAnimationFrame(() => scrollTo({top: offset, behavior: 'instant'}));
  }
});


// 站点刚更新而缩略图还不可用时，可退回同一张原始插画。
function recoverThumbnail(image) {
  if (!(image instanceof HTMLImageElement) || image.dataset.retried ||
      !image.closest('.illustration, .postIllustration, .sectionArt, .collectionArt, #cover')) return;
  const original = image.getAttribute('src');
  if (!original || original.includes('yg-thumbs/') || image.currentSrc === image.src) return;
  image.dataset.retried = 'true';
  image.closest('picture')?.querySelectorAll('source').forEach(source => source.remove());
  image.removeAttribute('srcset');
  image.removeAttribute('sizes');
  image.src = original;
}
document.addEventListener('error', event => recoverThumbnail(event.target), true);
for (const image of document.images) {
  if (image.complete && !image.naturalWidth) recoverThumbnail(image);
}
