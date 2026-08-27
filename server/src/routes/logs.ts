import { Router } from 'express';
import { db } from '../db.js';
import { authRequired } from '../middleware/auth.js';

export const logsRouter = Router();
logsRouter.use(authRequired);

logsRouter.get('/', (req, res) => {
  const { type } = req.query as { type?: string };
  let sql = 'SELECT * FROM logs';
  const cond: string[] = [];
  const params: string[] = [];
  if (type) {
    cond.push('type = ?');
    params.push(type);
  }
  if (cond.length) sql += ' WHERE ' + cond.join(' AND ');
  sql += ' ORDER BY id DESC LIMIT 200';
  const rows = db.prepare(sql).all(...params) as Array<{ id: number; type: string; time: string; description: string }>;
  res.json({ logs: rows });
});
