import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export const config = {
  port: Number(process.env.PORT || 4000),
  jwtSecret: process.env.JWT_SECRET || 'ai-agent-test-platform-dev-secret',
  tokenExpires: '12h',
  dbFile: process.env.DB_FILE || path.resolve(__dirname, '../data/platform.db'),
  ai: {
    // 'auto'：配置了 baseUrl+apiKey 则走真实大模型，否则降级到内置模拟生成
    provider: (process.env.AI_PROVIDER || 'auto') as 'auto' | 'mock' | 'openai',
    baseUrl: process.env.AI_BASE_URL || '',
    apiKey: process.env.AI_API_KEY || '',
    model: process.env.AI_MODEL || 'deepseek-chat',
  },
  embedding: {
    // 'local'：本地降级向量（离线）；'openai'：真实语义向量；'auto'：配置了则 openai，否则 local
    provider: (process.env.EMBEDDING_PROVIDER || 'local') as 'auto' | 'local' | 'openai',
    baseUrl: process.env.EMBEDDING_BASE_URL || process.env.AI_BASE_URL || '',
    apiKey: process.env.EMBEDDING_API_KEY || process.env.AI_API_KEY || '',
    model: process.env.EMBEDDING_MODEL || 'text-embedding-3-small',
  },
};
