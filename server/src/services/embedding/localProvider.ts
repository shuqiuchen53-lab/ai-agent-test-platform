import type { EmbeddingProvider } from './types.js';

const DIM = 256;

/** 分词：中文取单字+双字 n-gram，英文/数字取整词（小写） */
function tokenize(text: string): string[] {
  const norm = text.toLowerCase();
  const tokens: string[] = [];
  const matches = norm.match(/[\u4e00-\u9fa5]+|[a-z0-9]+/g) || [];
  for (const w of matches) {
    if (/^[\u4e00-\u9fa5]+$/.test(w)) {
      for (let i = 0; i < w.length; i++) {
        tokens.push(w[i]);
        if (i + 1 < w.length) tokens.push(w.slice(i, i + 2));
      }
    } else {
      tokens.push(w);
    }
  }
  return tokens;
}

function hashIndex(s: string, dim: number): number {
  let h = 2166136261; // FNV-1a
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return ((h % dim) + dim) % dim;
}

function sign(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return h >= 0 ? 1 : -1;
}

/**
 * 本地降级 Embedding（离线可用，无需任何外部服务/模型）：
 * 基于「字符 n-gram + 签名哈希」生成定长向量并 L2 归一化。
 * 非语义向量，但能捕获字面重叠与子串相似，余弦相似度可比，优于纯关键词精确匹配。
 */
export class LocalEmbeddingProvider implements EmbeddingProvider {
  name = 'local';
  dimension = DIM;

  async embed(texts: string[]): Promise<number[][]> {
    return texts.map((t) => this.embedOne(t));
  }

  private embedOne(text: string): number[] {
    const vec = new Array<number>(DIM).fill(0);
    const tokens = tokenize(text);
    for (const tok of tokens) {
      vec[hashIndex(tok, DIM)] += sign(tok);
    }
    let norm = 0;
    for (const v of vec) norm += v * v;
    norm = Math.sqrt(norm) || 1;
    return vec.map((v) => v / norm);
  }
}
