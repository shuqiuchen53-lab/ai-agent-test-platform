import type { GeneratedCase, ParsedPRD } from '../../types.js';

export interface ParseInput {
  content: string;
  businessModule: string;
  platform: string;
  version: string;
}

export interface GenerateInput {
  parsed: ParsedPRD;
  platform: string;
  /** 用户本轮输入的迭代提示词 */
  prompt: string;
  /** RAG 召回的历史需求文本 */
  ragContext: string[];
  /** 选中的快捷提示词模板名（可为空） */
  templateName?: string;
}

/**
 * AI 能力抽象接口：
 * 1. parsePrd —— 将 PRD 原始内容解析为结构化需求
 * 2. generateCases —— 结合结构化需求 + 用户提示词 + RAG 上下文，生成整套测试用例
 * 具体实现可替换为真实大模型（OpenAI 兼容）或内置降级模拟。
 */
export interface AIProvider {
  name: string;
  parsePrd(input: ParseInput): Promise<ParsedPRD>;
  generateCases(input: GenerateInput): Promise<GeneratedCase[]>;
  /** 通用对话（用于技术小丁助手等场景） */
  chat(system: string, user: string): Promise<string>;
}
