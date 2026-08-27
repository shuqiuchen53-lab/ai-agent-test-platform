import { config } from '../../config.js';
import type { AIProvider } from './types.js';
import { MockAIProvider } from './mockProvider.js';
import { OpenAIProvider } from './realProvider.js';

let instance: AIProvider | null = null;

/**
 * Provider 工厂：
 * - provider=mock：强制使用内置模拟
 * - provider=openai：强制使用真实大模型（需配置 AI_BASE_URL/AI_API_KEY）
 * - provider=auto（默认）：配置了 baseUrl+apiKey 则用真实，否则降级到模拟
 */
export function getAIProvider(): AIProvider {
  if (instance) return instance;
  const { provider, baseUrl, apiKey, model } = config.ai;

  if (provider === 'openai') {
    if (!baseUrl || !apiKey) {
      throw new Error('已设置 AI_PROVIDER=openai，但缺少 AI_BASE_URL / AI_API_KEY');
    }
    instance = new OpenAIProvider(baseUrl, apiKey, model);
  } else if (provider === 'auto' && baseUrl && apiKey) {
    instance = new OpenAIProvider(baseUrl, apiKey, model);
  } else {
    instance = new MockAIProvider();
  }
  return instance;
}

export function getAIProviderName(): string {
  return getAIProvider().name;
}
