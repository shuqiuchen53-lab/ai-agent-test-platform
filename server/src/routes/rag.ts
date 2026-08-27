import { Router } from 'express';
import { db, nowLocal } from '../db.js';
import { authRequired } from '../middleware/auth.js';
import { asyncHandler } from '../util/http.js';
import { extractKeywords, embedText, listRagDocs, vectorRecall } from '../services/rag.js';
import type { RagDoc } from '../types.js';

export const ragRouter = Router();
ragRouter.use(authRequired);

/** 对外序列化：剥离内部向量字段 */
function toDoc(d: RagDoc) {
  const { vector: _v, ...rest } = d;
  return rest;
}

ragRouter.get('/docs', (_req, res) => {
  res.json({ docs: listRagDocs().map(toDoc) });
});

// 检索调试：向量召回（余弦相似度 Top-K）
ragRouter.post(
  '/search',
  asyncHandler(async (req, res) => {
    const { query } = (req.body || {}) as { query?: string };
    res.json(await vectorRecall(query || ''));
  }),
);

// 重新向量化：重算关键词 + 重嵌入向量
ragRouter.post(
  '/docs/:id/revectorize',
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    const doc = listRagDocs().find((d) => d.id === id);
    if (!doc) return res.status(404).json({ message: '知识库文档不存在' });
    const prd = db.prepare('SELECT * FROM prds WHERE prd_id = ?').get(doc.prdId) as
      | { content: string; business_module: string; platform: string }
      | undefined;
    if (prd) {
      const keywords = extractKeywords(`${prd.content} ${prd.business_module}`).join(',');
      const vector = await embedText(`${prd.content} ${prd.business_module} ${prd.platform}`);
      db.prepare('UPDATE rag_docs SET keywords = ?, vector = ?, vectorized_at = ? WHERE id = ?').run(
        keywords,
        JSON.stringify(vector),
        nowLocal(),
        id,
      );
    }
    const updated = listRagDocs().find((d) => d.id === id)!;
    res.json({ doc: toDoc(updated) });
  }),
);

ragRouter.post('/docs/:id/toggle', (req, res) => {
  const id = Number(req.params.id);
  const doc = listRagDocs().find((d) => d.id === id);
  if (!doc) return res.status(404).json({ message: '知识库文档不存在' });
  const next = doc.status === 'enable' ? 'disable' : 'enable';
  db.prepare('UPDATE rag_docs SET status = ? WHERE id = ?').run(next, id);
  const updated = listRagDocs().find((d) => d.id === id)!;
  res.json({ doc: toDoc(updated) });
});
