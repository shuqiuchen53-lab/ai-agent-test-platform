import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import cors from 'cors';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { config } from './config.js';
import { getAIProviderName } from './services/ai/provider.js';
import { getEmbeddingProviderName } from './services/embedding/provider.js';
import { authRouter } from './routes/auth.js';
import { usersRouter } from './routes/users.js';
import { prdRouter } from './routes/prd.js';
import { promptTemplatesRouter } from './routes/promptTemplates.js';
import { ragRouter } from './routes/rag.js';
import { casesRouter } from './routes/cases.js';
import { executionRouter } from './routes/execution.js';
import { reportsRouter } from './routes/reports.js';
import { dashboardRouter } from './routes/dashboard.js';
import { settingsRouter } from './routes/settings.js';
import { logsRouter } from './routes/logs.js';
import { assistantRouter } from './routes/assistant.js';

const app = express();
app.use(cors());
app.use(express.json({ limit: '20mb' }));

app.get('/api/health', (_req, res) =>
  res.json({ ok: true, aiProvider: getAIProviderName(), embeddingProvider: getEmbeddingProviderName() }),
);

app.use('/api/auth', authRouter);
app.use('/api/users', usersRouter);
app.use('/api/prds', prdRouter);
app.use('/api/prompt-templates', promptTemplatesRouter);
app.use('/api/rag', ragRouter);
app.use('/api/cases', casesRouter);
app.use('/api/executions', executionRouter);
app.use('/api/reports', reportsRouter);
app.use('/api/dashboard', dashboardRouter);
app.use('/api/settings', settingsRouter);
app.use('/api/logs', logsRouter);
app.use('/api/assistant', assistantRouter);

// 若已构建前端，则托管静态资源（生产模式）
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const webDist = path.resolve(__dirname, '../../web/dist');
if (fs.existsSync(webDist)) {
  app.use(express.static(webDist));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api/')) return next();
    res.sendFile(path.join(webDist, 'index.html'));
  });
}

app.use('/api', (_req, res) => res.status(404).json({ message: '接口不存在' }));

// 统一错误处理
app.use((err: { status?: number; message?: string }, _req: Request, res: Response, _next: NextFunction) => {
  console.error('[server] error:', err);
  res.status(err.status || 500).json({ message: err.message || '服务器内部错误' });
});

app.listen(config.port, () => {
  console.log(`[server] AI+Agent 自动化测试平台后端已启动: http://localhost:${config.port}`);
  console.log(`[server] AI Provider: ${getAIProviderName()}`);
});
