import { Router } from 'express';
import { db } from '../db.js';
import { authRequired } from '../middleware/auth.js';
import type { ReportCase } from '../types.js';

export const reportsRouter = Router();
reportsRouter.use(authRequired);

function toReport(row: any & { [k: string]: unknown }) {
  return {
    id: row.id,
    taskId: row.task_id,
    env: row.env,
    execTime: row.exec_time,
    startTime: row.start_time,
    endTime: row.end_time,
    total: row.total,
    pass: row.pass,
    fail: row.fail,
    skip: row.skip,
    rate: row.rate,
    failLog: row.fail_log,
    cases: JSON.parse((row.cases_json as string) || '[]'),
    createdAt: row.created_at,
  };
}

function findReport(id: number) {
  return db.prepare('SELECT * FROM reports WHERE id = ?').get(id) as
    | (any & { [k: string]: unknown })
    | undefined;
}

reportsRouter.get('/', (_req, res) => {
  const rows = db.prepare('SELECT * FROM reports ORDER BY id DESC').all() as Array<any>;
  res.json({ reports: rows.map(toReport) });
});

reportsRouter.get('/:id', (req, res) => {
  const row = findReport(Number(req.params.id));
  if (!row) return res.status(404).json({ message: '报告不存在' });
  res.json({ report: toReport(row) });
});

reportsRouter.get('/:id/export', (req, res) => {
  const row = findReport(Number(req.params.id));
  if (!row) return res.status(404).json({ message: '报告不存在' });
  const r = toReport(row);
  const cases = r.cases as ReportCase[];

  const rows = cases
    .map((c) => {
      const cls = c.result === 'pass' ? 'pass' : c.result === 'fail' ? 'fail' : 'skip';
      const txt = c.result === 'pass' ? '通过' : c.result === 'fail' ? '失败' : '跳过';
      return `<tr><td>${c.caseId}</td><td>${c.name}</td><td>${c.platform}</td><td class="${cls}">${txt}</td><td>${c.log}</td></tr>`;
    })
    .join('');

  const html = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8"><title>测试报告-${r.taskId}</title>
<style>
*{font-family:"Microsoft Yahei",sans-serif;}body{background:#0F172A;color:#fff;padding:24px;}
table{width:100%;border-collapse:collapse;margin:12px 0;}th,td{border:1px solid #445577;padding:8px;font-size:13px;text-align:left;}
th{background:#273B68;}.pass{color:#2ecc71;}.fail{color:#ef4444;}.skip{color:#f39c12;}
pre{background:#111827;padding:12px;white-space:pre-wrap;}
.stat{display:inline-block;padding:8px 14px;background:#1E2E52;border-radius:6px;margin:4px;}
</style>
</head>
<body>
<h2>自动化测试报告 ${r.taskId}</h2>
<p>执行环境：${r.env}　执行时间：${r.startTime} ~ ${r.endTime}</p>
<div>
<span class="stat">用例总数：${r.total}</span><span class="stat">✅通过：${r.pass}</span>
<span class="stat">❌失败：${r.fail}</span><span class="stat">⚠️跳过：${r.skip}</span>
<span class="stat">通过率：${r.rate}</span>
</div>
<h3>用例执行明细</h3>
<table><tr><th>用例ID</th><th>用例名称</th><th>归属端</th><th>结果</th><th>日志</th></tr>${rows}</table>
<h3>失败用例日志</h3>
<pre>${r.failLog}</pre>
</body></html>`;

  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${r.taskId}_测试报告.html"`);
  res.send(html);
});
