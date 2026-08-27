import { config } from '../../config.js';
import type { EmbeddingProvider } from './types.js';
import { LocalEmbeddingProvider } from './localProvider.js';
import { OpenAIEmbeddingProvider } from './openaiProvider.js';

let instance: EmbeddingProvider | null = null;

/**
 * Embedding Provider 工厂：
 * - local（默认）：本地降级向量，离线可用
 * - openai：真实语义向量（OpenAI 兼容 /embeddings）
 * - auto：配置了 baseUrl+apiKey 则用 openai，否则 local
 */
export function getEmbeddingProvider(): EmbeddingProvider {
  if (instance) return instance;
  const { provider, baseUrl, apiKey, model } = config.embedding;

  if (provider === 'openai') {
    if (!baseUrl || !apiKey) {
      throw new Error('已设置 EMBEDDING_PROVIDER=openai，但缺少 EMBEDDING_BASE_URL / EMBEDDING_API_KEY');
    }
    instance = new OpenAIEmbeddingProvider(baseUrl, apiKey, model);
  } else if (provider === 'auto' && baseUrl && apiKey) {
    instance = new OpenAIEmbeddingProvider(baseUrl, apiKey, model);
  } else {
    instance = new LocalEmbeddingProvider();
  }
  return instance;
}

export function getEmbeddingProviderName(): string {
  return getEmbeddingProvider().name;
}
