import { Router } from 'express';
import { db, addLog } from '../db.js';
import { authRequired } from '../middleware/auth.js';

export const casesRouter = Router();
casesRouter.use(authRequired);

function toCase(row: any & { [k: string]: unknown }) {
  return {
    id: row.id,
    caseId: row.case_id,
    prdRef: row.prd_ref,
    prdId: row.prd_id,
    module: row.module,
    platform: row.platform,
    execMode: row.exec_mode,
    status: row.status,
    content: JSON.parse((row.content as string) || '{}'),
    createdAt: row.created_at,
  };
}

casesRouter.get('/', (req, res) => {
  const { prdId, status } = req.query as { prdId?: string; status?: string };
  let sql = 'SELECT * FROM cases';
  const cond: string[] = [];
  const params: any[] = [];
  if (prdId) {
    cond.push('prd_id = ?');
    params.push(prdId);
  }
  if (status) {
    cond.push('status = ?');
    params.push(status);
  }
  if (cond.length) sql += ' WHERE ' + cond.join(' AND ');
  sql += ' ORDER BY id DESC';
  const rows = db.prepare(sql).all(...params) as Array<any>;
  res.json({ cases: rows.map(toCase) });
});

casesRouter.get('/:id', (req, res) => {
  const row = db.prepare('SELECT * FROM cases WHERE id = ?').get(Number(req.params.id)) as
    | any
    | undefined;
  if (!row) return res.status(404).json({ message: '用例不存在' });
  res.json({ case: toCase(row) });
});

casesRouter.put('/:id', (req, res) => {
  const id = Number(req.params.id);
  const row = db.prepare('SELECT * FROM cases WHERE id = ?').get(id) as any | undefined;
  if (!row) return res.status(404).json({ message: '用例不存在' });
  const { content, execMode, status } = (req.body || {}) as {
    content?: unknown;
    execMode?: string;
    status?: string;
  };
  db.prepare('UPDATE cases SET content = ?, exec_mode = ?, status = ? WHERE id = ?').run(
    content ? JSON.stringify(content) : row.content,
    execMode ?? row.exec_mode,
    status ?? row.status,
    id,
  );
  res.json({ case: toCase(db.prepare('SELECT * FROM cases WHERE id = ?').get(id) as any) });
});

casesRouter.post('/:id/review', (req, res) => {
  const id = Number(req.params.id);
  const row = db.prepare('SELECT * FROM cases WHERE id = ?').get(id) as any | undefined;
  if (!row) return res.status(404).json({ message: '用例不存在' });
  const { status } = (req.body || {}) as { status?: string };
  const next = status === 'approved' ? 'approved' : 'pending';
  db.prepare('UPDATE cases SET status = ? WHERE id = ?').run(next, id);
  addLog('用例审核日志', `用例 ${row.case_id} 审核状态更新为 ${next === 'approved' ? '已通过' : '待审核'}`);
  res.json({ case: toCase(db.prepare('SELECT * FROM cases WHERE id = ?').get(id) as any) });
});

casesRouter.delete('/:id', (req, res) => {
  const id = Number(req.params.id);
  db.prepare('DELETE FROM cases WHERE id = ?').run(id);
  res.json({ ok: true });
});
