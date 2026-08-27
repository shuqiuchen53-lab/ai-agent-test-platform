import type { EmbeddingProvider } from './types.js';

/**
 * 真实语义 Embedding（OpenAI 兼容协议）：
 * 调用 {baseUrl}/embeddings，适配 text-embedding-3-small 等模型。
 * 通过环境变量 EMBEDDING_PROVIDER=openai + EMBEDDING_BASE_URL/EMBEDDING_API_KEY 启用。
 */
export class OpenAIEmbeddingProvider implements EmbeddingProvider {
  name = 'openai';
  dimension = 1536; // text-embedding-3-small 默认；实际以响应为准

  constructor(
    private baseUrl: string,
    private apiKey: string,
    private model: string,
  ) {}

  async embed(texts: string[]): Promise<number[][]> {
    const url = this.baseUrl.replace(/\/+$/, '') + '/embeddings';
    const resp = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${this.apiKey}`,
      },
      body: JSON.stringify({ model: this.model, input: texts }),
    });
    if (!resp.ok) {
      const body = await resp.text();
      throw new Error(`Embedding 接口调用失败(${resp.status})：${body.slice(0, 300)}`);
    }
    const data = (await resp.json()) as {
      data?: { index: number; embedding: number[] }[];
    };
    const items = data.data || [];
    if (!items.length) throw new Error('Embedding 接口返回为空');
    // 按 index 排序保证顺序与输入一致
    items.sort((a, b) => a.index - b.index);
    const dim = items[0].embedding.length;
    this.dimension = dim;
    return items.map((it) => it.embedding);
  }
}
