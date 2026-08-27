import { db } from '../db.js';
import type { RagDoc } from '../types.js';
import { getEmbeddingProvider } from './embedding/provider.js';
import { cosineSimilarity, parseVector } from './embedding/util.js';

const STOPWORDS = new Set([
  '的', '了', '和', '与', '或', '是', '在', '及', '请', '需', '需要', '支持', '完成',
  '进行', '一个', '等', '用户', '系统', '可以', '不能', '超过', '小于', '大于', '提交',
  '进入', '页面', '选择', '点击', '通过', '失败', '成功', '用于', '已经', '本次', '以及',
  '被', '把', '并', '而', '向', '对', '当', '该', '此', '其', '都', '也',
]);

/** 简单中文分词 + 词频，提取关键词（用于关键词展示与标签，检索已改用向量） */
export function extractKeywords(text: string, top = 6): string[] {
  const tokens = text.split(/[^\u4e00-\u9fa5A-Za-z0-9]+/);
  const freq = new Map<string, number>();
  for (const t of tokens) {
    if (t.length < 2) continue;
    if (STOPWORDS.has(t)) continue;
    freq.set(t, (freq.get(t) || 0) + 1);
  }
  return [...freq.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, top)
    .map((e) => e[0]);
}

export function listRagDocs(): RagDoc[] {
  const rows = db.prepare('SELECT * FROM rag_docs ORDER BY id DESC').all() as Array<Record<string, unknown>>;
  return rows.map((r) => ({
    id: r.id as number,
    prdId: r.prd_id as string,
    module: r.module as string,
    platform: r.platform as string,
    version: r.version as string,
    keywords: r.keywords as string,
    status: r.status as 'enable' | 'disable',
    vectorizedAt: r.vectorized_at as string,
    vector: (r.vector as string | null) ?? null,
  }));
}

/** 将文本向量化（走 Embedding Provider：本地降级 / OpenAI 兼容） */
export async function embedText(text: string): Promise<number[]> {
  const provider = getEmbeddingProvider();
  const [vec] = await provider.embed([text]);
  return vec;
}

/** 获取文档向量；缺失或维度不匹配（如切换了 embedding 模型）时按 PRD 全文重新嵌入并持久化 */
async function getDocVector(doc: RagDoc): Promise<number[]> {
  const provider = getEmbeddingProvider();
  const cached = parseVector(doc.vector);
  if (cached && cached.length === provider.dimension) return cached;

  const prd = db
    .prepare('SELECT content, business_module, platform FROM prds WHERE prd_id = ?')
    .get(doc.prdId) as { content?: string; business_module?: string; platform?: string } | undefined;
  const text = prd
    ? `${prd.content || ''} ${prd.business_module || ''} ${prd.platform || ''}`
    : `${doc.module} ${doc.keywords}`;

  const vec = (await provider.embed([text]))[0];
  db.prepare('UPDATE rag_docs SET vector = ? WHERE id = ?').run(JSON.stringify(vec), doc.id);
  return vec;
}

/** 向量召回：余弦相似度 Top-K（score 为相似度 0~1，不返回内部向量） */
export async function vectorRecall(query: string): Promise<{
  terms: string[];
  results: Array<Omit<RagDoc, 'vector'> & { score: number }>;
}> {
  const provider = getEmbeddingProvider();
  const qVec = (await provider.embed([query]))[0];
  const docs = listRagDocs().filter((d) => d.status === 'enable');

  const scored: Array<Omit<RagDoc, 'vector'> & { score: number }> = [];
  for (const d of docs) {
    const vec = await getDocVector(d);
    const score = cosineSimilarity(qVec, vec);
    const { vector: _v, ...rest } = d;
    scored.push({ ...rest, score: Math.round(score * 10000) / 10000 });
  }
  scored.sort((a, b) => b.score - a.score);

  const terms = extractKeywords(query, 8);
  const results = scored.filter((r) => r.score > 0.02);
  return { terms, results };
}

/** 获取用于 AI 迭代的 RAG 历史上下文（排除当前 PRD 自身） */
export function getRagContext(excludePrdId: string): string[] {
  const rows = db
    .prepare('SELECT prd_id, business_module, version, parsed_json FROM prds WHERE prd_id != ?')
    .all(excludePrdId) as { prd_id: string; business_module: string; version: string; parsed_json: string | null }[];
  return rows.slice(0, 6).map((r) => {
    try {
      const p = r.parsed_json ? JSON.parse(r.parsed_json) : null;
      const feats = p?.features?.map((f: { name: string }) => f.name).join('、') || '';
      return `[${r.prd_id}] ${r.business_module}(${r.version})：${feats}`;
    } catch {
      return `[${r.prd_id}] ${r.business_module}(${r.version})`;
    }
  });
}
