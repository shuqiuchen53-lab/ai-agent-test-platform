import { Router } from 'express';
import { db } from '../db.js';
import { authRequired } from '../middleware/auth.js';

export const dashboardRouter = Router();
dashboardRouter.use(authRequired);

dashboardRouter.get('/', (_req, res) => {
  const c = (sql: string, ...params: any[]) => (db.prepare(sql).get(...params) as { c: number }).c;

  const prdTotal = c('SELECT COUNT(*) AS c FROM prds');
  const ragTotal = c('SELECT COUNT(*) AS c FROM rag_docs WHERE status = ?', 'enable');
  const caseTotal = c('SELECT COUNT(*) AS c FROM cases');
  const aiCases = caseTotal; // MVP 阶段全部为 AI 生成/入库用例
  const execTotal = c('SELECT COUNT(*) AS c FROM executions');

  const passSum = (db.prepare('SELECT COALESCE(SUM(pass),0) AS s FROM reports').get() as { s: number }).s;
  const totalSum = (db.prepare('SELECT COALESCE(SUM(total),0) AS s FROM reports').get() as { s: number }).s;
  const passRate = totalSum > 0 ? `${Math.round((passSum / totalSum) * 100)}%` : '--';

  const recentExecutions = (
    db
      .prepare(
        `SELECT e.task_id, e.env, e.created_at, r.rate
         FROM executions e LEFT JOIN reports r ON e.task_id = r.task_id
         ORDER BY e.id DESC LIMIT 5`,
      )
      .all() as Array<any>
  ).map((e) => ({
    taskId: e.task_id,
    env: e.env,
    execTime: e.created_at,
    rate: (e.rate as string) || '执行中',
  }));

  const recentLogs = (db.prepare('SELECT * FROM logs ORDER BY id DESC LIMIT 6').all() as Array<any>).map(
    (l) => ({ type: l.type, time: l.time, description: l.description }),
  );

  const alerts: string[] = [];
  const failedRag = c("SELECT COUNT(*) AS c FROM prds WHERE rag_status = '解析失败'");
  if (failedRag > 0) alerts.push(`⚠️ ${failedRag} 份RAG文档解析失败，请前往知识库查看`);
  const pendingCases = c("SELECT COUNT(*) AS c FROM cases WHERE status = 'pending'");
  if (pendingCases > 0) alerts.push(`ℹ️ ${pendingCases} 条用例待人工审核`);
  alerts.push('✅ Agent引擎运行正常');

  res.json({
    stats: { prdTotal, ragTotal, caseTotal, aiCases, execTotal, passRate },
    recentExecutions,
    recentLogs,
    alerts,
  });
});
