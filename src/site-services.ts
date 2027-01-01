type Analytics = { scriptUrl: string; domain: string };
type Comments = { repo: string; repoId: string; category: string; categoryId: string };

export const services: { analytics: Analytics | null; comments: Comments | null } = {
  analytics: null,
  comments: null,
};

// Pages 在构建时提供公开仓库名，静态网页里不需要令牌。
const slug = process.env.GITHUB_REPOSITORY || '';
export const repository = /^[A-Za-z0-9-]+\/[A-Za-z0-9_.-]+$/.test(slug) ? slug : '';
export const counterEnabled = process.env.YG_VIEWS !== 'off';

// 双击版与本机工作台独立，正式构建只接受公开的 HTTPS 基础地址。
const local = process.env.YG_LOCAL_MODE === '1' && /^http:\/\/127\.0\.0\.1:\d+$/.test(process.env.BLOG_SITE || '');
export const localMode = local;
function serviceURL(key: string, value = '') {
  if (!value.trim()) return '';
  if (local && value === process.env.BLOG_SITE) return value;
  let url: URL;
  try { url = new URL(value.trim()); }
  catch { throw new Error(key + ' 需要填写服务的 HTTPS 首页地址。'); }
  if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash || url.pathname !== '/') {
    throw new Error(key + ' 只填写 HTTPS 域名，不带路径、账号或参数。');
  }
  return url.origin;
}

export const walineServer = serviceURL('YG_WALINE_SERVER_URL',process.env.YG_WALINE_SERVER_URL);
export const statsServer = counterEnabled ? serviceURL('YG_STATS_URL',process.env.YG_STATS_URL) : '';
