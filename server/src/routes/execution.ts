import { Router } from 'express';
import { db, nowLocal, addLog } from '../db.js';
import { authRequired } from '../middleware/auth.js';
import { runExecution } from '../services/executor.js';

export const executionRouter = Router();
executionRouter.use(authRequired);

function toExecution(row: any & { [k: string]: unknown }) {
  return {
    id: row.id,
    taskId: row.task_id,
    env: row.env,
    mode: row.mode,
    status: row.status,
    log: row.log,
    createdAt: row.created_at,
    endedAt: row.ended_at,
  };
}

executionRouter.get('/', (_req, res) => {
  const rows = db.prepare('SELECT * FROM executions ORDER BY id DESC').all() as Array<any>;
  res.json({ executions: rows.map(toExecution) });
});

executionRouter.get('/:id', (req, res) => {
  const row = db.prepare('SELECT * FROM executions WHERE id = ?').get(Number(req.params.id)) as
    | any
    | undefined;
  if (!row) return res.status(404).json({ message: '任务不存在' });
  res.json({ execution: toExecution(row) });
});

executionRouter.post('/', (req, res) => {
  const { env, mode } = (req.body || {}) as { env?: string; mode?: string };
  const envName = env || '测试环境';
  const modeName = mode || '沿用每条用例自身配置';
  if (envName.includes('生产')) {
    return res.status(403).json({ message: '生产环境禁止Agent自动化执行' });
  }

  const d = new Date();
  const p = (n: number) => String(n).padStart(2, '0');
  const dateStr = `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}`;
  const count = (db.prepare('SELECT COUNT(*) AS c FROM executions').get() as { c: number }).c;
  const taskId = `T-${dateStr}-${String(count + 1).padStart(2, '0')}`;

  db.prepare('INSERT INTO executions(task_id, env, mode, status, log) VALUES (?,?,?,?,?)').run(
    taskId,
    envName,
    modeName,
    'running',
    `[Agent] 任务 ${taskId} 已创建，准备执行...`,
  );
  addLog('Agent执行日志', `创建自动化执行任务 ${taskId}，环境：${envName}，模式：${modeName}`);

  const row = db.prepare('SELECT * FROM executions WHERE task_id = ?').get(taskId) as any;

  // 后台异步执行（前端轮询日志）
  runExecution(taskId, envName, modeName).catch((err) => {
    db.prepare('UPDATE executions SET log = log || ?, status = ?, ended_at = ? WHERE task_id = ?').run(
      `\n[Agent] 执行异常：${err?.message || err}`,
      'done',
      nowLocal(),
      taskId,
    );
  });

  res.json({ execution: toExecution(row) });
});
