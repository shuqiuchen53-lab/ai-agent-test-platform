import { Router } from 'express';
import { randomBytes } from 'node:crypto';
import { db, addLog } from '../db.js';
import { hashPassword } from '../util/password.js';
import { authRequired, adminRequired } from '../middleware/auth.js';

export const usersRouter = Router();
usersRouter.use(authRequired);

function toUser(row: any & { [k: string]: unknown }) {
  return {
    id: row.id,
    username: row.username,
    realname: row.realname,
    role: row.role,
    status: row.status,
    createdAt: row.created_at,
  };
}

usersRouter.get('/', (_req, res) => {
  const rows = db.prepare('SELECT * FROM users ORDER BY id').all() as Array<any>;
  res.json({ users: rows.map(toUser) });
});

usersRouter.post('/', adminRequired, (req, res) => {
  const { username, realname, role, status, password } = (req.body || {}) as Record<string, string>;
  if (!username || !password) return res.status(400).json({ message: '用户名和初始密码必填' });
  const exists = db.prepare('SELECT id FROM users WHERE username = ?').get(username);
  if (exists) return res.status(409).json({ message: '用户名已存在' });
  const result = db
    .prepare('INSERT INTO users(username, password_hash, realname, role, status) VALUES (?,?,?,?,?)')
    .run(username, hashPassword(password), realname || '', role || 'tester', status || 'enable');
  addLog('账号操作日志', `新增账号 ${username}`);
  const row = db.prepare('SELECT * FROM users WHERE id = ?').get(Number(result.lastInsertRowid)) as any;
  res.json({ user: toUser(row) });
});

usersRouter.put('/:id', adminRequired, (req, res) => {
  const id = Number(req.params.id);
  const row = db.prepare('SELECT * FROM users WHERE id = ?').get(id) as any | undefined;
  if (!row) return res.status(404).json({ message: '账号不存在' });
  const { realname, role, status } = (req.body || {}) as Record<string, string>;
  db.prepare('UPDATE users SET realname = ?, role = ?, status = ? WHERE id = ?').run(
    realname ?? row.realname,
    role ?? row.role,
    status ?? row.status,
    id,
  );
  addLog('账号操作日志', `编辑账号 ${row.username}`);
  const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(id) as any;
  res.json({ user: toUser(updated) });
});

usersRouter.post('/:id/reset-password', adminRequired, (req, res) => {
  const id = Number(req.params.id);
  const row = db.prepare('SELECT * FROM users WHERE id = ?').get(id) as any | undefined;
  if (!row) return res.status(404).json({ message: '账号不存在' });
  const newPwd = randomBytes(5).toString('hex'); // 10 位随机密码
  db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(hashPassword(newPwd), id);
  addLog('账号操作日志', `重置账号 ${row.username} 密码`);
  res.json({ message: '密码已重置', tempPassword: newPwd });
});

usersRouter.delete('/:id', adminRequired, (req, res) => {
  const id = Number(req.params.id);
  const row = db.prepare('SELECT * FROM users WHERE id = ?').get(id) as any | undefined;
  if (!row) return res.status(404).json({ message: '账号不存在' });
  if (row.username === 'admin') return res.status(400).json({ message: '内置管理员不可删除' });
  db.prepare('DELETE FROM users WHERE id = ?').run(id);
  addLog('账号操作日志', `删除账号 ${row.username}`);
  res.json({ ok: true });
});
