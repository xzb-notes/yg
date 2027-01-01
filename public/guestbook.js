(() => {
  'use strict';
  const book = document.querySelector('.guestbook');
  if (!book) return;
  const find = selector => book.querySelector(selector);
  const {server, path} = book.dataset;
  const preview = book.hasAttribute('data-preview');
  const localMail = book.dataset.localMail === 'yes';
  const issue = find('[data-issue-draft]');

  // 留言和行内回复分别编辑。草稿只存在当前页面内，不写入浏览器存储。
  function editor(form) {
    const body = form.querySelector('textarea');
    const counter = form.querySelector('.letter-count');
    const result = form.querySelector('.send-result');
    const nick = form.querySelector('[type=text]');
    const mail = form.querySelector('[type=email]');
    const website = form.querySelector('[type=url]');
    const fields = form.querySelector('.optional-fields');
    const toggle = form.querySelector('.optional');
    form.hidden = false;

    function size() {
      if (!body.clientWidth) return;
      const line = parseFloat(getComputedStyle(body).lineHeight);
      const offset = body.scrollTop;
      body.style.height = '';
      const rows = Math.min(9, Math.max(body.rows, Math.ceil(body.scrollHeight / line)));
      body.style.height = line * rows + 'px';
      body.scrollTop = offset;
      counter.textContent = body.value ? body.value.length + ' / ' + body.maxLength : '';
    }
    function reveal(open) {
      fields.hidden = !open;
      toggle.setAttribute('aria-expanded', String(open));
    }
    toggle?.addEventListener('click', () => reveal(fields.hidden));
    fields?.addEventListener('invalid', () => reveal(true), true);
    form.addEventListener('input', event => {
      event.target.setCustomValidity('');
      result.textContent = '';
      if (event.target === body) size();
    });
    function validate() {
      if (!body.value.trim()) body.setCustomValidity('请先写几句话。');
      if (nick && !nick.value.trim()) nick.setCustomValidity('请留下昵称。');
      if (website?.value && !publicWebsite(website.value)) website.setCustomValidity('请使用 http 或 https 开头的网址。');
      return form.reportValidity();
    }
    size();
    return {form, body, result, nick, mail, website, validate, size};
  }

  const main = editor(find('.letter-form'));
  if (issue) {
    // 仅限未配置 Waline 的 Pages 站点，由读者在 GitHub 确认发布。
    main.form.addEventListener('submit', event => {
      event.preventDefault();
      if (!main.validate()) return;
      const target = new URL(issue.href);
      target.searchParams.set('body', main.body.value.trim());
      issue.href = target.href;
      issue.click();
      main.result.textContent = '请在 GitHub 确认发布，并保留原来的标题。';
    });
    return;
  }

  const threads = find('[data-thread-pane]');
  const list = find('[data-messages]');
  const status = find('[data-message-status]');
  const empty = find('.inbox-empty');
  const total = find('.letter-total');
  const more = find('[data-more]');
  const recent = find('[data-recent-pane]');
  const refresh = find('.refresh-letters');
  const recentButton = find('[data-recent]');
  const threadButton = find('[data-threads]');
  const samples = JSON.parse(find('#sample-letters')?.textContent || '{"messages":[],"recent":[]}');
  const roots = new Map();
  const drafts = new Map();
  let active = null;
  let count = 0;
  let nextPage = 1;
  let busy = false;
  let reading = false;
  let readingRecent = false;
  let serial = 0;
  refresh.hidden = preview;

  function controls() {
    refresh.disabled = busy || (recent && !recent.hidden ? readingRecent : reading || !!active);
    more.disabled = reading || busy;
    for (const button of [recentButton, threadButton]) {
      if (button) button.disabled = busy;
    }
  }

  const element = (tag, className, text) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    return node;
  };
  function publicWebsite(value) {
    if (!value) return '';
    try {
      const url = new URL(value.trim());
      if (['http:', 'https:'].includes(url.protocol) && !url.username && !url.password) return url.href;
    } catch {}
    return '';
  }
  // 仅提取 Waline 返回的文本，不加载留言中的图片、脚本或嵌入内容。
  function asText(message) {
    if (preview) return message.comment;
    const template = document.createElement('template');
    template.innerHTML = String(message.comment || '');
    const content = template.content;
    content.querySelectorAll('script,style,iframe,object').forEach(node => node.remove());
    content.querySelectorAll('img').forEach(img => img.replaceWith(img.alt || '〔图片〕'));
    content.querySelectorAll('br').forEach(br => {
      if (!br.nextSibling?.textContent.startsWith('\n')) br.replaceWith('\n');
    });
    content.querySelectorAll('p,li,blockquote').forEach(block => block.after('\n'));
    return content.textContent.replace(/\n{3,}/g, '\n\n').trim() || '〔暂无文字〕';
  }

  function closeReply(sent = false) {
    if (!active) return;
    const {message, box, button} = active;
    if (!sent && box.body.value) drafts.set(message.objectId, box.body.value);
    else drafts.delete(message.objectId);
    box.form.remove();
    button.setAttribute('aria-expanded', 'false');
    button.textContent = drafts.has(message.objectId) ? '继续回复' : '回复';
    button.focus({preventScroll:true});
    active = null;
    controls();
  }
  function openReply(entry, button, message, root) {
    if (busy || reading) return;
    const same = active?.button === button;
    closeReply();
    if (same) return;
    const form = find('#reply-editor').content.firstElementChild.cloneNode(true);
    entry.insertBefore(form, entry.querySelector(':scope > .replies'));
    entry.querySelector(':scope > .letter-copy > .reply-sent')?.remove();
    const box = editor(form);
    const name = message.nick || '读者';
    form.querySelector('.reply-target b').textContent = name;
    box.body.setAttribute('aria-label', '回复 ' + name + ' 的内容');
    box.nick.value = main.nick.value;
    box.body.value = drafts.get(message.objectId) || '';
    box.size();
    button.setAttribute('aria-expanded', 'true');
    button.textContent = '收起';
    const context = {message, root, entry, button, box};
    active = context;
    form.querySelector('[data-cancel]').addEventListener('click', () => closeReply());
    form.addEventListener('keydown', event => {
      if (!busy && !event.isComposing && event.key === 'Escape') closeReply();
    });
    form.addEventListener('submit', event => {
      event.preventDefault();
      submit(box, context);
    });
    box.body.focus({preventScroll:true});
    form.scrollIntoView({block:'nearest'});
    controls();
  }

  function messageRow(message, root, sourceLink) {
    const entry = element('li', 'letter-entry');
    const by = element('div', 'message-byline');
    const name = String(message.nick || '读者');
    const admin = message.type === 'administrator';
    const icon = element('span', 'letter-avatar', admin ? 'yG' : Array.from(name)[0]);
    icon.setAttribute('aria-hidden', 'true');
    if (admin) icon.classList.add('author-avatar');
    else icon.dataset.tint = String(name.codePointAt(0) % 4);
    const link = publicWebsite(message.link);
    const who = element(link ? 'a' : 'strong', 'letter-author', name);
    if (link) {
      who.href = link;
      who.target = '_blank';
      who.rel = 'ugc nofollow noopener noreferrer';
    }
    by.append(who);
    if (admin) by.append(element('span', 'author-seal', '站长'));
    if (!sourceLink && message.reply_user?.nick && String(message.pid) !== String(root.objectId)) {
      by.append(element('span', 'replying-to', '回复 ' + message.reply_user.nick));
    }
    const date = new Date(message.time);
    if (Number.isFinite(date.getTime())) {
      const time = element('time', '', date.toLocaleDateString('zh-CN', {month:'long',day:'numeric',
        year: date.getFullYear() === new Date().getFullYear() ? undefined : 'numeric'}));
      time.dateTime = date.toISOString();
      time.title = date.toLocaleString('zh-CN');
      by.append(time);
    } else if (preview) by.append(element('span', 'example-mark', '示例'));

    const copy = element('div', 'letter-copy');
    if (!sourceLink) {
      entry.dataset.letter = String(message.objectId);
      const button = element('button', 'reply-letter', drafts.has(message.objectId) ? '继续回复' : '回复');
      button.type = 'button';
      button.setAttribute('aria-label', '回复 ' + name);
      button.setAttribute('aria-expanded', 'false');
      button.addEventListener('click', () => openReply(entry, button, message, root));
      by.append(button);
    }
    copy.append(by, element('p', 'message-text', asText(message)));
    if (sourceLink) {
      const source = sourceLink.cloneNode(true);
      source.className = 'to-article';
      source.textContent = '《' + source.textContent + '》 →';
      const target = preview ? '#letters' : '#note/' + encodeURIComponent(message.rid || message.objectId)
        + '/' + encodeURIComponent(message.objectId);
      source.setAttribute('href', sourceLink.getAttribute('href') + target);
      copy.append(source);
    }
    entry.append(icon, copy);
    return entry;
  }

  function appendReply(root, reply) {
    const entry = roots.get(String(root.objectId));
    let children = entry.querySelector(':scope > .replies');
    if (!children) {
      children = element('ol', 'replies');
      entry.append(children);
    }
    const row = messageRow(reply, root);
    children.append(row);
    return row;
  }
  function addThread(root, first = false) {
    const key = String(root.objectId);
    if (roots.has(key)) return roots.get(key);
    const entry = messageRow(root, root);
    roots.set(key, entry);
    if (first) list.prepend(entry);
    else list.append(entry);
    if (Array.isArray(root.children)) {
      for (const child of root.children) appendReply(root, child);
    }
    return entry;
  }
  function showCount(value) {
    count = Number.isSafeInteger(value) && value >= 0 ? value : 0;
    total.textContent = count ? String(count) : '';
    const jump = document.querySelector('.jump-to-letters span');
    if (jump) jump.textContent = count ? '留言 ' + count : '留言';
    empty.hidden = !!roots.size;
  }

  async function api(params, message) {
    const url = new URL('/api/comment', server);
    url.search = new URLSearchParams({lang: 'zh-CN', ...params});
    const abort = new AbortController();
    const timer = setTimeout(() => abort.abort(), 13000);
    try {
      const response = await fetch(url, {
        signal: abort.signal, credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-store',
        ...(message ? {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(message)} : {})
      });
      if (!response.ok) throw new Error('HTTP ' + response.status);
      const json = await response.json();
      if (json.errno !== 0 || !json.data) throw new Error(String(json.errmsg || 'invalid response'));
      return json.data;
    } finally {
      clearTimeout(timer);
    }
  }
  // 从近期留言进入文章时，旧话题可能已翻到下一页。按根留言补读该组对话。
  const destination = () => location.hash.match(/^#note\/([\w-]{1,90})\/([\w-]{1,90})$/);
  async function locate() {
    const match = destination();
    if (!match || preview) return;
    const [, rootId, childId] = match;
    if (!roots.has(rootId)) {
      try {
        const data = await api({path, ids:rootId});
        const root = data.data.find(item => String(item.objectId) === rootId);
        if (root) addThread(root, true);
      } catch { /* 旧版服务可能不支持按 ID 读取。 */ }
    }
    if (match[0] !== location.hash) return;
    const entry = roots.get(rootId);
    const row = entry && (rootId === childId ? entry : entry.querySelector('[data-letter="' + childId + '"]'));
    if (!row) status.textContent = '这条留言暂时找不到了。';
    (row || entry || book).scrollIntoView({block: 'center'});
    if (row) {
      row.classList.add('located');
      setTimeout(() => row.classList.remove('located'), 3500);
    }
  }

  let pendingRead;
  function read(page=1, followLink=false) {
    if (reading || busy) return pendingRead;
    pendingRead = fetchThreads(page,followLink);
    return pendingRead;
  }
  async function fetchThreads(page, followLink) {
    if (reading || busy) return;
    reading = true;
    controls();
    status.textContent = '正在读信…';
    empty.hidden = true;
    try {
      const data = preview ? {data:samples.messages, totalPages:1,
        count: samples.messages.reduce((n, m) => n + 1 + (m.children?.length || 0), 0)}
        : await api({path, page, pageSize:10, sortBy:'insertedAt_desc'});
      if (!Array.isArray(data.data) || !Number.isSafeInteger(data.totalPages)) throw new Error('Invalid list');
      if (page === 1) {
        list.replaceChildren();
        roots.clear();
      }
      for (const message of data.data) addThread(message);
      showCount(data.count);
      status.textContent = '';
      nextPage = page + 1;
      more.hidden = page >= data.totalPages;
      more.textContent = '加载更多';
      if (followLink) await locate();
    } catch {
      nextPage = page;
      status.textContent = '暂时读不到留言。';
      more.hidden = false;
      more.textContent = '重新读取';
      if (followLink && destination()) book.scrollIntoView();
    } finally {
      reading = false;
      controls();
    }
  }

  // 文章链接仅取自构建时生成的目录，不使用服务返回的未知跳转地址。
  async function readRecent() {
    if (readingRecent) return;
    readingRecent = true;
    controls();
    const retry = recent.querySelector('button');
    const note = recent.querySelector('p[role=status]');
    const output = recent.querySelector('ol');
    const posts = [...find('#letter-posts').content.querySelectorAll('a')];
    retry.hidden = true;
    note.textContent = '正在读信…';
    try {
      const data = preview ? samples.recent : await api({type:'recent', count:50});
      const entries = [];
      for (const message of data) {
        const source = posts.find(anchor => anchor.dataset.path === message.url ||
          (preview && anchor.getAttribute('href') === message.url));
        if (source) entries.push(messageRow(message, message, source));
        if (entries.length === 8) break;
      }
      output.replaceChildren(...entries);
      note.textContent = entries.length ? '' : '最近还没有新的文章留言。';
    } catch {
      retry.hidden = false;
      note.textContent = '暂时读不到文章留言。';
    } finally {
      readingRecent = false;
      controls();
    }
  }
  function showRecent(open) {
    if (!recent) return;
    recent.hidden = !open;
    threads.hidden = open;
    threadButton.setAttribute('aria-pressed', String(!open));
    recentButton.setAttribute('aria-pressed', String(open));
    if (open && !recent.querySelector('li')) readRecent();
    if (!open) active?.box.size();
    controls();
  }
  threadButton?.addEventListener('click', () => showRecent(false));
  recentButton?.addEventListener('click', () => showRecent(true));
  recent?.querySelector('button').addEventListener('click', readRecent);
  more.addEventListener('click', () => read(nextPage));
  refresh.addEventListener('click', () => recent && !recent.hidden ? readRecent() : read());
  window.addEventListener('resize', () => {
    main.size();
    active?.box.size();
  });

  function showSaved(box, context, saved) {
    const visible = preview || saved.status === 'approved';
    const alreadyListed = visible && [...list.querySelectorAll('[data-letter]')].some(row =>
      row.dataset.letter === String(saved.objectId));
    const feedback = preview ? '已在本页预览，未发送。' : localMail ? '已存入本机，请到站长页面审核。' : saved.status === 'waiting'
      ? '已寄出，审核通过后会显示。' : visible ? '已寄出，谢谢你留下这段话。' : '已提交，稍后可刷新查看。';
    box.body.value = '';
    box.size();
    showRecent(false);
    if (context) {
      const {entry, message, root} = context;
      closeReply(true);
      const note = element('p', 'reply-sent');
      note.setAttribute('role','status');
      entry.querySelector(':scope > .letter-copy').append(note);
      note.textContent = feedback;
      if (visible && !alreadyListed) {
        saved.reply_user = {nick:message.nick};
        saved.pid = message.objectId;
        const row = appendReply(root, saved);
        row.scrollIntoView({block:'nearest'});
      }
    } else {
      box.result.textContent = feedback;
      if (visible) addThread(saved, true);
    }
    if (visible && !alreadyListed) showCount(count + 1);
  }

  async function submit(box, context = null) {
    if (busy || !box.validate()) return;
    start();
    const message = {url:path, nick:box.nick.value.trim(), comment:box.body.value.trim()};
    const homepage = publicWebsite(box.website.value);
    if (homepage) message.link = homepage;
    if (box.mail.value.trim() && !preview) message.mail = box.mail.value.trim();
    if (context) {
      message.pid = context.message.objectId;
      message.rid = context.root.objectId;
    }
    busy = true;
    controls();
    const inputs = [...book.querySelectorAll('form input,form textarea,form button,.reply-letter')];
    inputs.forEach(input => input.disabled = true);
    box.result.textContent = preview ? '' : '正在寄出…';
    let saved;
    try {
      saved = preview ? {...message, objectId: 'local-' + (++serial), time:Date.now()} : await api({}, message);
      if (!saved.objectId || saved.status === 'spam') throw new Error('not accepted');
      // 首次读取尚未结束时，避免迟到的列表覆盖刚写的留言。
      if (reading && pendingRead) await pendingRead;
    } catch (error) {
      box.result.textContent = /too fast|频繁|太快|429/i.test(error.message)
        ? '刚刚寄过一封，请稍等一会儿再试。'
        : /duplicate|重复/i.test(error.message) ? '相同的留言已经寄出过了。'
        : '没能确认寄出，文字已保留。请稍后查看或重试。';
      return;
    } finally {
      busy = false;
      inputs.forEach(input => input.disabled = false);
      controls();
    }
    showSaved(box, context, saved);
  }
  main.form.addEventListener('submit', event => {
    event.preventDefault();
    submit(main);
  });

  let initialLoad;
  function start() {
    initialLoad ||= read(1,true);
  }
  if (preview || destination() || !('IntersectionObserver' in window)) start();
  else {
    const observer = new IntersectionObserver(entries => {
      if (entries.some(e => e.isIntersecting)) {
        observer.disconnect();
        start();
      }
    }, {rootMargin:'350px'});
    observer.observe(book);
  }
  window.addEventListener('hashchange', () => {
    if (!destination()) return;
    if (!initialLoad) start();
    else locate();
  });
})();
