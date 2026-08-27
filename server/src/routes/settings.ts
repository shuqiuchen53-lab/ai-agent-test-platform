import { Router } from 'express';
import { getSetting, setSetting, addLog } from '../db.js';
import { authRequired } from '../middleware/auth.js';

export const settingsRouter = Router();
settingsRouter.use(authRequired);

function readJson<T>(key: string, fallback: T): T {
  try {
    return JSON.parse(getSetting(key, '[]')) as T;
  } catch {
    return fallback;
  }
}

// 汇总返回：仓库配置 + 环境变量配置 + Agent 全局约束
settingsRouter.get('/', (_req, res) => {
  res.json({
    repos: readJson<unknown[]>('repos', []),
    envConfig: readJson<unknown>('env_config', {}),
    agentConstraints: getSetting('agent_constraints', ''),
  });
});

settingsRouter.put('/repos', (req, res) => {
  const { repos } = (req.body || {}) as { repos?: unknown };
  if (!Array.isArray(repos)) return res.status(400).json({ message: 'repos 必须是数组' });
  setSetting('repos', JSON.stringify(repos));
  addLog('多平台配置日志', '更新前端 Git 仓库配置');
  res.json({ repos: readJson<unknown[]>('repos', []) });
});

settingsRouter.put('/env', (req, res) => {
  const { envConfig } = (req.body || {}) as { envConfig?: unknown };
  if (!envConfig || typeof envConfig !== 'object') return res.status(400).json({ message: 'envConfig 非法' });
  setSetting('env_config', JSON.stringify(envConfig));
  addLog('多平台配置日志', '更新多环境凭证与变量配置');
  res.json({ envConfig: readJson<unknown>('env_config', {}) });
});

settingsRouter.put('/agent-constraints', (req, res) => {
  const { content } = (req.body || {}) as { content?: string };
  if (typeof content !== 'string') return res.status(400).json({ message: 'content 非法' });
  setSetting('agent_constraints', content);
  addLog('提示词配置日志', '更新 Agent 全局约束规则');
  res.json({ agentConstraints: content });
});

// 批量校验多环境连通性（模拟）
settingsRouter.post('/check', (req, res) => {
  const envConfig = readJson<{ environments?: { name: string; platforms?: { name: string; url?: string }[] }[] }>('env_config', {});
  const results: { env: string; platform: string; ok: boolean; message: string }[] = [];
  for (const env of envConfig.environments || []) {
    for (const p of env.platforms || []) {
      const ok = !!(p.url && p.url.startsWith('http'));
      results.push({
        env: env.name,
        platform: p.name,
        ok,
        message: ok ? '连通正常' : '缺少有效 URL',
      });
    }
  }
  addLog('多平台配置日志', `批量校验 ${results.length} 个端点连通性`);
  res.json({ results });
});
