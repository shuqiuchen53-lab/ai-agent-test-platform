import type { ParsedPRD } from '../types.js';
import { getAIProvider } from './ai/provider.js';

/** 解析 PRD 原始内容为结构化需求（走 AI Provider，自动降级） */
export async function parsePrdContent(input: {
  content: string;
  businessModule: string;
  platform: string;
  version: string;
}): Promise<ParsedPRD> {
  return getAIProvider().parsePrd(input);
}
