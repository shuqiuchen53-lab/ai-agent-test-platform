import type { GeneratedCase, ParsedPRD } from '../types.js';
import { getAIProvider } from './ai/provider.js';

/** 结合结构化需求 + 用户提示词 + RAG 上下文，生成整套测试用例 */
export async function generateCases(input: {
  parsed: ParsedPRD;
  platform: string;
  prompt: string;
  ragContext: string[];
  templateName?: string;
}): Promise<GeneratedCase[]> {
  return getAIProvider().generateCases(input);
}
