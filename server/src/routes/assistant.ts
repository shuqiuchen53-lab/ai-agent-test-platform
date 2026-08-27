import { Router } from 'express';
import { authRequired } from '../middleware/auth.js';
import { asyncHandler } from '../util/http.js';
import { assistantChat } from '../services/assistant.js';

export const assistantRouter = Router();
assistantRouter.use(authRequired);

assistantRouter.post(
  '/chat',
  asyncHandler(async (req, res) => {
    const { question } = (req.body || {}) as { question?: string };
    if (!question?.trim()) return res.status(400).json({ message: '请输入问题' });
    const reply = await assistantChat(question.trim());
    res.json(reply);
  }),
);
