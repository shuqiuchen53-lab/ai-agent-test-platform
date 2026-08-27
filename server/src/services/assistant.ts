import { getAIProvider, getAIProviderName } from './ai/provider.js';
import { vectorRecall } from './rag.js';
import type { RagDoc } from '../types.js';

export interface AssistantReply {
  answer: string;
  sources: { prdId: string; module: string }[];
}

/** 技术小丁助手：向量召回 + AI 对话 */
export async function assistantChat(question: string): Promise<AssistantReply> {
  const { results } = await vectorRecall(question);
  const sources = results.slice(0, 5).map((r) => ({ prdId: r.prdId, module: r.module }));

  // 降级模拟：直接基于召回结果构造回答，保证可运行
  if (getAIProviderName() === 'mock') {
    return { answer: composeMockAnswer(question, results), sources };
  }

  const provider = getAIProvider();
  const context =
    results.map((r) => `[${r.prdId}] ${r.module}(${r.version})：${r.keywords}`).join('\n') || '（无）';
  const system =
    '你是「技术小丁」，AI+Agent 自动化测试平台的智能助手。请基于 RAG 知识库召回的历史需求文档回答用户问题，回答简洁、专业、面向软件测试场景，并引用相关文档编号。';
  const user = `RAG 召回上下文：\n${context}\n\n用户问题：${question}`;
  const answer = await provider.chat(system, user);
  return { answer, sources };
}

function composeMockAnswer(question: string, results: Array<RagDoc & { score: number }>): string {
  if (!results.length) {
    return `未在知识库中检索到与「${question}」相关的历史需求文档。建议先上传并解析对应 PRD，或调整检索关键词。`;
  }
  const top = results
    .slice(0, 3)
    .map((r) => `《${r.prdId} ${r.module}(${r.version})》相似度 ${(r.score * 100).toFixed(1)}%`)
    .join('、');
  return `根据向量检索，与你的问题相关的历史需求文档共 ${results.length} 份，最相关的是：${top}。\n\n这些文档沉淀了相关历史业务规则，可在生成/审核测试用例时作为参考，确保新旧版本业务逻辑一致。如需查看详细内容，可前往「历史知识库(RAG)」页面进行检索调试。`;
}
