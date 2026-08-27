import { Router } from 'express';
import jwt from 'jsonwebtoken';
import { db } from '../db.js';
import { config } from '../config.js';
import { verifyPassword } from '../util/password.js';
import { authRequired, type AuthRequest } from '../middleware/auth.js';

export const authRouter = Router();

authRouter.post('/login', (req, res) => {
  const { username, password } = (req.body || {}) as { username?: string; password?: string };
  if (!username || !password) return res.status(400).json({ message: '请输入用户名和密码' });
  const row = db.prepare('SELECT * FROM users WHERE username = ?').get(username) as
    | { id: number; username: string; password_hash: string; realname: string; role: string; status: string }
    | undefined;
  if (!row || row.status === 'disable' || !verifyPassword(password, row.password_hash)) {
    return res.status(401).json({ message: '用户名或密码错误，或账号已禁用' });
  }
  const token = jwt.sign({ id: row.id, username: row.username, role: row.role }, config.jwtSecret, {
    expiresIn: config.tokenExpires as any,
  });
  res.json({
    token,
    user: { id: row.id, username: row.username, realname: row.realname, role: row.role },
  });
});

authRouter.get('/me', authRequired, (req: AuthRequest, res) => {
  const row = db
    .prepare('SELECT id, username, realname, role, status, created_at FROM users WHERE id = ?')
    .get(req.user!.id) as
    | { id: number; username: string; realname: string; role: string; status: string; created_at: string }
    | undefined;
  if (!row) return res.status(404).json({ message: '用户不存在' });
  res.json({
    user: {
      id: row.id,
      username: row.username,
      realname: row.realname,
      role: row.role,
      status: row.status,
      createdAt: row.created_at,
    },
  });
});
