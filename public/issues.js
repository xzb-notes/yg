(() => {
  const guestbook = document.querySelector('.guestbook[data-repository]');
  if (!guestbook) return;

  const { repository, prefix, subject } = guestbook.dataset;
  const button = guestbook.querySelector('[data-read-messages]');
  const status = guestbook.querySelector('[data-message-status]');
  const list = guestbook.querySelector('[data-messages]');
  const shown = new Set();
  let nextPage = 1;

  function messageCard(issue) {
    const entry = document.createElement('li');
    const byline = document.createElement('div');
    byline.className = 'message-byline';

    const author = document.createElement('strong');
    author.textContent = issue.user?.login ? '@' + issue.user.login : 'GitHub 读者';
    byline.append(author);
    if (issue.created_at) {
      const date = document.createElement('time');
      date.dateTime = issue.created_at;
      date.textContent = issue.created_at.slice(0, 10);
      byline.append(date);
    }
    entry.append(byline);

    if (!subject) {
      const topic = document.createElement('p');
      topic.className = 'message-topic';
      topic.textContent = issue.title.slice(prefix.length).trim() || '给 yG';
      entry.append(topic);
    }
    const body = document.createElement('p');
    body.className = 'message-text';
    const chars = Array.from((issue.body || '').trim());
    body.textContent = chars.slice(0, 420).join('') + (chars.length > 420 ? '…' : '');

    const link = document.createElement('a');
    link.href = 'https://github.com/' + repository + '/issues/' + issue.number;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.textContent = '在 GitHub 查看 ↗';
    entry.append(body, link);
    return entry;
  }

  button.hidden = false;
  button.addEventListener('click', async () => {
    button.disabled = true;
    status.textContent = '正在读取留言…';
    const page = nextPage || 1;
    const query = new URLSearchParams({ state: 'all', sort: 'created', direction: 'desc', per_page: '50', page: String(page) });
    const request = new AbortController();
    const timeout = setTimeout(() => request.abort(), 8500);
    try {
      const response = await fetch('https://api.github.com/repos/' + repository + '/issues?' + query, {
        headers: { Accept: 'application/vnd.github+json' },
        credentials: 'omit',
        referrerPolicy: 'no-referrer',
        signal: request.signal,
      });
      if (!response.ok) throw new Error('GitHub Issues unavailable');
      const issues = await response.json();
      if (!Array.isArray(issues)) throw new Error('Invalid issue list');

      if (page === 1) {
        shown.clear();
        list.replaceChildren();
      }
      const messages = issues.filter(issue => !issue.pull_request && Number.isSafeInteger(issue.number) &&
        typeof issue.title === 'string' && (subject ? issue.title === subject : issue.title.startsWith(prefix)));
      for (const message of messages) {
        if (shown.has(message.number)) continue;
        shown.add(message.number);
        list.append(messageCard(message));
      }

      nextPage = /rel="next"/.test(response.headers.get('Link') || '') ? page + 1 : 0;
      button.textContent = nextPage ? '查看更早的留言' : '刷新留言';
      if (shown.size) status.textContent = '已显示 ' + shown.size + ' 条留言';
      else status.textContent = nextPage ? '这一页没有留言，可以继续查看。' : '还没有留言。';
    } catch {
      status.textContent = '暂时读不到留言。可以稍后重试，或直接去 GitHub 查看。';
    } finally {
      clearTimeout(timeout);
      button.disabled = false;
    }
  });
})();
