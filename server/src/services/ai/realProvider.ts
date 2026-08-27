import type { GeneratedCase, ParsedPRD } from '../../types.js';
import type { AIProvider, GenerateInput, ParseInput } from './types.js';

function extractJson<T>(text: string): T {
  // 去掉可能的 markdown 代码块包裹
  let t = text.trim();
  const fence = t.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fence) t = fence[1].trim();
  const objStart = t.search(/[[{]/);
  if (objStart >= 0) {
    t = t.slice(objStart);
    const arrEnd = t.lastIndexOf(']');
    const objEnd = t.lastIndexOf('}');
    const end = Math.max(arrEnd, objEnd);
    if (end >= 0) t = t.slice(0, end + 1);
  }
  return JSON.parse(t) as T;
}

/**
 * 真实大模型 Provider（OpenAI 兼容协议，默认适配 DeepSeek）：
 * 通过环境变量 AI_BASE_URL / AI_API_KEY / AI_MODEL 配置后启用。
 * 未配置时由 provider 工厂自动降级到 MockAIProvider。
 */
export class OpenAIProvider implements AIProvider {
  name = 'openai';

  constructor(
    private baseUrl: string,
    private apiKey: string,
    private model: string,
  ) {}

  async chat(system: string, user: string): Promise<string> {
    const url = this.baseUrl.replace(/\/+$/, '') + '/chat/completions';
    const resp = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${this.apiKey}`,
      },
      body: JSON.stringify({
        model: this.model,
        temperature: 0.3,
        messages: [
          { role: 'system', content: system },
          { role: 'user', content: user },
        ],
      }),
    });
    if (!resp.ok) {
      const body = await resp.text();
      throw new Error(`AI 接口调用失败(${resp.status})：${body.slice(0, 300)}`);
    }
    const data = (await resp.json()) as {
      choices?: { message?: { content?: string } }[];
    };
    const content = data.choices?.[0]?.message?.content;
    if (!content) throw new Error('AI 接口返回内容为空');
    return content;
  }

  async parsePrd(input: ParseInput): Promise<ParsedPRD> {
    const sys =
      '你是资深测试需求分析师。将输入的PRD内容解析为结构化JSON，字段：businessModule(string)、features([{name,points[]}])、constraints([])、boundaries([])、exceptions([])、dependencies([])。只输出JSON。';
    const user = `业务模块：${input.businessModule}\n归属端：${input.platform}\n版本：${input.version}\n\nPRD内容：\n${input.content}`;
    const text = await this.chat(sys, user);
    return extractJson<ParsedPRD>(text);
  }

  async generateCases(input: GenerateInput): Promise<GeneratedCase[]> {
    const sys =
      '你是资深自动化测试工程师。根据结构化需求、用户提示词与历史需求上下文，输出整套测试用例JSON数组，每项字段：caseId(string)、name、module、platform、precondition、steps(string[])、assertion。覆盖正常/边界/异常/越权场景。只输出JSON数组。';
    const user = [
      `结构化需求：${JSON.stringify(input.parsed)}`,
      `归属端：${input.platform}`,
      `本轮迭代提示词：${input.prompt || '（无）'}`,
      `模板：${input.templateName || '（无）'}`,
      `RAG历史需求：${input.ragContext.join('\n') || '（无）'}`,
    ].join('\n\n');
    const text = await this.chat(sys, user);
    const arr = extractJson<GeneratedCase[]>(text);
    if (!Array.isArray(arr)) throw new Error('AI 返回的用例不是数组');
    return arr.map((c, i) => ({
      caseId: c.caseId || `TC-I-${String(i + 1).padStart(3, '0')}`,
      name: c.name || '未命名用例',
      module: c.module || input.parsed.businessModule,
      platform: c.platform || input.platform,
      precondition: c.precondition || '',
      steps: Array.isArray(c.steps) ? c.steps : [],
      assertion: c.assertion || '',
    }));
  }
}
