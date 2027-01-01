'use strict';

(() => {
  const query = document.querySelector('#query');
  const normalize = (value) => value.normalize('NFKC').toLocaleLowerCase();
  // 省略号等字符在规范化后长度会变化，标记时按原文位置截取。
  function matchRanges(value, term) {
    if (!term) return [];
    let normalized = '';
    const positions = [];
    let index = 0;
    for (const char of value) {
      const unit = normalize(char);
      normalized += unit;
      for (let i = 0; i < unit.length; i++) positions.push(index);
      index += char.length;
    }
    positions.push(value.length);
    const ranges = [];
    for (let at = normalized.indexOf(term); at >= 0;) {
      let end = at + term.length;
      while (end < normalized.length && positions[end] === positions[end - 1]) end++;
      ranges.push([positions[at], positions[end]]);
      at = normalized.indexOf(term, end);
    }
    return ranges;
  }
  function highlight(container, value, term) {
    let start = 0;
    for (const [from, to] of matchRanges(value, term)) {
      const mark = document.createElement('mark');
      mark.textContent = value.slice(from, to);
      container.append(value.slice(start, from), mark);
      start = to;
    }
    container.append(value.slice(start));
  }

  if (!query) {
    // 粘贴另一处位置或切换历史记录时，浏览器可能直接沿用当前文档。
    let closeCurrent;
    const update = () => {
      closeCurrent?.();
      if (!location.hash.startsWith('#find/')) {
        document.dispatchEvent(new Event('yg-find-end'));
        return;
      }
      document.dispatchEvent(new Event('yg-find-start'));
      closeCurrent = findInArticle();
    };
    window.addEventListener('hashchange', update);
    update();
    return;
  }
  const entries = JSON.parse(document.querySelector('#search-index').textContent);
  const results = document.querySelector('#results');
  const status = document.querySelector('#search-status');
  const choices = [...document.querySelectorAll('[data-filter]')];
  const covers = document.querySelector('#search-covers').content.querySelectorAll('img');
  const noResults = document.querySelector('#no-results');
  let scope = history.state?.category || '';
  if (!choices.some(choice => choice.dataset.filter === scope)) scope = '';
  const searchable = entries.map(entry => normalize([entry.title, entry.category, entry.body].join('\n')));
  function renderSearch() {
    const term = normalize(query.value.trim());
    const matches = entries.filter(entry =>
      (!scope || entry.category === scope) && searchable[entry.index].includes(term)
    );
    for (const choice of choices) choice.setAttribute('aria-pressed', String(scope === choice.dataset.filter));
    status.textContent = '共 ' + matches.length + ' 篇';
    noResults.hidden = !!matches.length;
    const rows = document.createDocumentFragment();
    for (const entry of matches) {
      const result = document.createElement('article');
      result.className = 'searchResult';
      const anchor = document.createElement('a');
      anchor.href = entry.url;
      const copy = document.createElement('div');
      const heading = document.createElement('h2');
      highlight(heading, entry.title, term);
      copy.append(heading);
      let locate;
      if (term) {
        const text = document.createElement('p');
        // 与浏览器中正文段落的排列一致。只传递位置，链接中不附搜索词。
        const body = (entry.body || '').trim().split(/\n\s*\n/).join('\n');
        const occurrences = matchRanges(body, term);
        const match = occurrences[0];
        if (match && match[1] - match[0] <= 180) {
          locate = document.createElement('a');
          locate.className = 'locate-text';
          locate.href = entry.url + '#find/' + [body.length, match[0], match[1] - match[0]].join('/');
          locate.textContent = '定位 ' + occurrences.length + ' 处';
          locate.setAttribute('aria-label', '定位 ' + occurrences.length + ' 处，查看《' + entry.title + '》中的匹配文字');
        }
        const snippet = !match ? entry.excerpt : (match[0] > 22 ? '…' : '') +
          body.slice(Math.max(0, match[0] - 22), match[1] + 32) +
          (match[1] + 32 < body.length ? '…' : '');
        highlight(text, snippet, term);
        copy.append(text);
      }
      const meta = document.createElement('span');
      meta.className = 'quiet';
      highlight(meta, entry.category, term);
      if (entry.date) meta.append((locate ? ' · ' : '　·　') + entry.date.replaceAll('-', '.'));
      anchor.append(covers[entry.index].cloneNode(), copy);
      result.append(anchor);
      if (locate) {
        const details = document.createElement('div');
        details.className = 'result-detail';
        details.append(meta, locate);
        result.append(details);
      } else copy.append(meta);
      rows.append(result);
    }
    results.replaceChildren(rows);
  }

  function changeSearch() {
    try {
      history.replaceState({...history.state, category:scope, keyword:query.value, offset:0}, '');
    } catch {}
    renderSearch();
  }
  choices.forEach(button => button.addEventListener('click', () => {
    scope = button.dataset.filter;
    changeSearch();
  }));
  noResults.querySelector('button').addEventListener('click', () => {
    lastValue = query.value = '';
    scope = '';
    changeSearch();
    query.focus();
  });
  query.value = history.state?.keyword || '';
  renderSearch();
  // 中文输入法选字过程中保留上一组结果，结束后再更新一次。
  let composing = false;
  let lastValue = query.value;
  function changed() {
    if (query.value === lastValue) return;
    lastValue = query.value;
    changeSearch();
  }
  query.addEventListener('compositionstart', () => { composing = true; });
  query.addEventListener('compositionend', () => { composing = false; changed(); });
  query.addEventListener('input', event => { if (!event.isComposing && !composing) changed(); });
  query.addEventListener('keydown', event => {
    if (event.key === 'Enter' && !event.isComposing) query.blur();
  });

  // 搜索页面和从“定位”打开的文章共用相同的匹配规则。
  function findInArticle() {
    const prose = document.querySelector('.prose');
    const panel = document.getElementById('phrase-bar');
    const opened = location.hash;
    const spec = opened.match(/^#find\/(\d{1,8})\/(\d{1,8})\/(\d{1,3})$/);
    const done = () => document.dispatchEvent(new Event('yg-find-end'));
    const forget = () => {
      if (location.hash !== opened) return;
      try { history.replaceState(history.state, '', location.href.split('#')[0]); } catch {}
    };
    function unavailable() {
      forget();
      done();
      notify('原文位置已变化，可以重新搜索');
    }
    if (!spec || !prose || !panel) return unavailable();
    const [length, start, size] = spec.slice(1).map(Number);
    const paras = [...prose.querySelectorAll('p')];
    const body = paras.map(row=>row.textContent).join('\n');
    if (!size || size > 180 || body.length !== length || start + size > length) return unavailable();
    const phrase = body.slice(start, start + size);
    if (!phrase.trim() || phrase.includes('\n')) return unavailable();
    const word = normalize(phrase);
    const hits = [];
    for (const para of paras) {
      // 跳过含有复杂标记的段落，避免拆开正文链接或改变原文结构。
      if (para.childNodes.length !== 1 || para.firstChild.nodeType !== Node.TEXT_NODE) continue;
      const value = para.textContent;
      if (!normalize(value).includes(word)) continue;
      const fragment = document.createDocumentFragment();
      highlight(fragment, value, word);
      const marks = fragment.querySelectorAll('mark');
      if (!marks.length) continue;
      hits.push(...marks);
      para.replaceChildren(fragment);
    }
    if (!hits.length) return unavailable();
    const session = new AbortController();
    const {signal} = session;
    const label = panel.querySelector('.phrase-label');
    const count = panel.querySelector('.phrase-position');
    const prev = panel.querySelector('[data-prev]');
    const next = panel.querySelector('[data-next]');
    const dismiss = panel.querySelector('[data-dismiss]');
    label.textContent = phrase;
    prev.hidden = next.hidden = hits.length===1;
    panel.hidden = false;
    let current = 0;
    function select(index) {
      hits[current].removeAttribute('aria-current');
      current = (index + hits.length) % hits.length;
      const hit = hits[current];
      hit.setAttribute('aria-current','true');
      count.textContent = (current + 1) + ' / ' + hits.length;
      const rect = hit.getBoundingClientRect();
      const offset = Math.max(80, (innerHeight - panel.offsetHeight) * .38);
      scrollBy({top:rect.top - offset, behavior:'instant'});
    }
    function close() {
      if (signal.aborted) return;
      session.abort();
      const focused = panel.contains(document.activeElement);
      const last = hits[current].parentElement;
      panel.hidden = true;
      for (const hit of hits) hit.replaceWith(hit.textContent);
      for (const para of paras) para.normalize();
      if (focused) {
        last.tabIndex = -1;
        last.focus({preventScroll:true});
        last.addEventListener('blur',()=>last.removeAttribute('tabindex'),{once:true});
      }
      forget();
      done();
    }
    prev.addEventListener('click',()=>select(current-1),{signal});
    next.addEventListener('click',()=>select(current+1),{signal});
    dismiss.addEventListener('click',close,{signal});
    document.addEventListener('keydown',event=>{
      if (panel.hidden || event.defaultPrevented || event.isComposing) return;
      if (event.key==='Escape' && !document.querySelector('dialog[open], #season-options:not([hidden])')) close();
    },{signal});
    document.querySelector('.jump-to-letters')?.addEventListener('click',close,{signal});
    document.addEventListener('focusin',e=>{
      if (e.target.closest('.guestbook, .share-post, .turn')) close();
    },{signal});
    document.fonts.ready.then(()=>{ if (!signal.aborted) select(0); });
    return close;
  }
})();
