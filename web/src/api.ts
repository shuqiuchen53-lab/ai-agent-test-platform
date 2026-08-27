const API_BASE = '/api';

let token: string | null = localStorage.getItem('token');

export function getToken(): string | null {
  return token;
}

export function setToken(t: string | null): void {
  token = t;
  if (t) localStorage.setItem('token', t);
  else localStorage.removeItem('token');
}

async function request<T>(path: string, options: { method?: string; body?: unknown } = {}): Promise<T> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const resp = await fetch(API_BASE + path, {
    method: options.method || 'GET',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });
  if (resp.status === 401) {
    setToken(null);
    if (!window.location.hash.includes('/login')) window.location.hash = '#/login';
    throw new Error('登录已过期，请重新登录');
  }
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) throw new Error((data as { message?: string }).message || '请求失败');
  return data as T;
}

export const api = {
  get: <T>(p: string) => request<T>(p),
  post: <T>(p: string, body?: unknown) => request<T>(p, { method: 'POST', body }),
  put: <T>(p: string, body?: unknown) => request<T>(p, { method: 'PUT', body }),
  del: <T>(p: string) => request<T>(p, { method: 'DELETE' }),
};

/** 下载文件（携带 token），如迭代快照 / HTML 报告 */
export async function downloadFile(path: string, filename: string): Promise<void> {
  const resp = await fetch(API_BASE + path, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (!resp.ok) throw new Error('下载失败');
  const blob = await resp.blob();
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  URL.revokeObjectURL(a.href);
}

export const PLATFORMS = ['超管端', '商户端', '资金监管端', '供应商端', 'H5用户端'];
export const ENVS = ['测试环境', '预发布环境'];
export const EXEC_MODES = ['沿用每条用例自身配置', '全局强制接口模式', '全局强制UI前端代码识别模式'];
export const ROLE_MAP: Record<string, string> = {
  admin: '超级管理员',
  tester: '测试工程师',
  product: '产品人员',
  viewer: '只读查看',
};
