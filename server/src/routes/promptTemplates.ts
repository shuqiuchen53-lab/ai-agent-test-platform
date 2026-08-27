import { Router } from 'express';
import { db } from '../db.js';
import { authRequired } from '../middleware/auth.js';

export const promptTemplatesRouter = Router();
promptTemplatesRouter.use(authRequired);

promptTemplatesRouter.get('/', (_req, res) => {
  res.json({ templates: db.prepare('SELECT * FROM prompt_templates ORDER BY sort, id').all() });
});

promptTemplatesRouter.post('/', (req, res) => {
  const { name, content } = (req.body || {}) as { name?: string; content?: string };
  if (!name || !content) return res.status(400).json({ message: '名称和内容必填' });
  const max = (db.prepare('SELECT MAX(sort) AS m FROM prompt_templates').get() as { m: number | null }).m ?? 0;
  const result = db
    .prepare('INSERT INTO prompt_templates(name, content, sort) VALUES (?,?,?)')
    .run(name, content, max + 1);
  res.json({ template: db.prepare('SELECT * FROM prompt_templates WHERE id = ?').get(Number(result.lastInsertRowid)) });
});

promptTemplatesRouter.put('/:id', (req, res) => {
  const id = Number(req.params.id);
  const row = db.prepare('SELECT * FROM prompt_templates WHERE id = ?').get(id);
  if (!row) return res.status(404).json({ message: '模板不存在' });
  const { name, content } = (req.body || {}) as { name?: string; content?: string };
  db.prepare('UPDATE prompt_templates SET name = ?, content = ? WHERE id = ?').run(
    name ?? (row as Record<string, string>).name,
    content ?? (row as Record<string, string>).content,
    id,
  );
  res.json({ template: db.prepare('SELECT * FROM prompt_templates WHERE id = ?').get(id) });
});

promptTemplatesRouter.delete('/:id', (req, res) => {
  const id = Number(req.params.id);
  db.prepare('DELETE FROM prompt_templates WHERE id = ?').run(id);
  res.json({ ok: true });
});
