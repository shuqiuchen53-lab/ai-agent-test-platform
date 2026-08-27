import type { GeneratedCase, ParsedPRD } from '../../types.js';
import type { AIProvider, GenerateInput, ParseInput } from './types.js';

/**
 * 内置降级模拟 Provider：
 * - parsePrd：基于启发式规则解析 PRD 文本（无内容时回退到请假管理示例）
 * - generateCases：基于结构化需求确定性生成全套用例（正常/边界/异常/越权），
 *   保证「每轮整体重生成」的产品语义，且不依赖外部大模型即可跑通全流程。
 */
export class MockAIProvider implements AIProvider {
  name = 'mock';

  async parsePrd(input: ParseInput): Promise<ParsedPRD> {
    const features: ParsedPRD['features'] = [];
    const constraints: string[] = [];
    const boundaries: string[] = [];
    const exceptions: string[] = [];
    const dependencies: string[] = [];

    let currentFeature: ParsedPRD['features'][number] | null = null;

    for (const raw of input.content.split(/\r?\n/)) {
      const line = raw.trim();
      if (!line) continue;

      // 功能标题：支持 "【功能x】"、"## x"、"# x"
      const featureMatch = line.match(/^【功能[^】]*】\s*(.*)$/) || line.match(/^#+\s*(.+)$/);
      if (featureMatch && !/^(业务模块|约束|边界|异常|前置依赖)/.test(featureMatch[1])) {
        currentFeature = { name: featureMatch[1].trim(), points: [] };
        features.push(currentFeature);
        continue;
      }

      if (/^【约束】/.test(line)) {
        constraints.push(line.replace(/^【约束】/, '').trim());
        continue;
      }
      if (/^【边界】/.test(line)) {
        boundaries.push(line.replace(/^【边界】/, '').trim());
        continue;
      }
      if (/^【异常】/.test(line)) {
        exceptions.push(line.replace(/^【异常】/, '').trim());
        continue;
      }
      if (/^【前置依赖】/.test(line)) {
        dependencies.push(line.replace(/^【前置依赖】/, '').trim());
        continue;
      }

      // 列表要点：1. / 2. / - / *
      const pointMatch = line.match(/^(?:\d+[\.、)]|[-*])\s*(.*)$/);
      if (pointMatch) {
        if (currentFeature) {
          currentFeature.points.push(pointMatch[1].trim());
        } else {
          // 归属到最近业务模块级别的要点
          currentFeature = { name: input.businessModule || '需求功能', points: [pointMatch[1].trim()] };
          features.push(currentFeature);
        }
      }
    }

    // 回退：无结构化内容时使用通用示例结构
    if (features.length === 0) {
      features.push({
        name: input.businessModule || '核心业务流程',
        points: ['用户发起业务申请', '提交后进入审批/处理流程', '支持状态查询与撤回'],
      });
      if (constraints.length === 0) constraints.push('操作需满足业务约束规则');
      if (boundaries.length === 0) boundaries.push('数量/天数/金额存在最小与上限边界');
      if (exceptions.length === 0) exceptions.push('超过额度/权限不足时拦截并提示');
      if (dependencies.length === 0) dependencies.push('前置依赖数据与角色配置完成');
    }

    return {
      businessModule: input.businessModule || features[0]?.name || '业务模块',
      features,
      constraints,
      boundaries,
      exceptions,
      dependencies,
    };
  }

  async generateCases(input: GenerateInput): Promise<GeneratedCase[]> {
    const { parsed, platform } = input;
    const cases: GeneratedCase[] = [];
    const base = parsed.businessModule;
    const plat = platform || 'H5用户端';
    let seq = 0;
    const nextId = () => `TC-I-${String(++seq).padStart(3, '0')}`;

    // 1. 每个功能一条正常主流程用例
    parsed.features.forEach((f) => {
      const points = f.points.length ? f.points : [f.name];
      cases.push({
        caseId: nextId(),
        name: `正常发起「${f.name}」`,
        module: base,
        platform: plat,
        precondition: `测试账号已登录${plat}，具备对应权限，${parsed.dependencies.join('、') || '前置依赖已配置'}`,
        steps: [
          `登录${plat}`,
          `进入「${base}」页面，选择「${f.name}」`,
          ...points.map((p, i) => `步骤${i + 1}：按规则执行 ${p}`),
          '提交/确认操作',
        ],
        assertion: '操作成功，状态进入待处理，与PRD一致',
      });
    });

    // 2. 边界场景
    parsed.boundaries.forEach((b) => {
      cases.push({
        caseId: nextId(),
        name: `边界场景：${b}`,
        module: base,
        platform: plat,
        precondition: '前置数据与角色配置完成',
        steps: [`登录${plat}`, `进入「${base}」`, `输入/选择边界值：${b}`, '提交'],
        assertion: '边界值处理正确，符合PRD临界规则',
      });
    });
    if (parsed.boundaries.length === 0) {
      cases.push({
        caseId: nextId(),
        name: '边界场景：最小值输入',
        module: base,
        platform: plat,
        precondition: '前置数据与角色配置完成',
        steps: [`登录${plat}`, `进入「${base}」`, '输入最小合法值', '提交'],
        assertion: '提交成功或按PRD规则拦截',
      });
    }

    // 3. 异常/反向场景
    const exceptions = parsed.exceptions.length ? parsed.exceptions : ['非法参数输入'];
    exceptions.forEach((e) => {
      cases.push({
        caseId: nextId(),
        name: `异常场景：${e}`,
        module: base,
        platform: plat,
        precondition: '前置数据与角色配置完成',
        steps: [`登录${plat}`, `进入「${base}」`, `构造异常输入：${e}`, '执行操作'],
        assertion: '页面/接口正确拦截并给出明确提示',
      });
    });

    // 4. 越权/权限用例
    cases.push({
      caseId: nextId(),
      name: '角色越权操作校验',
      module: base,
      platform: plat,
      precondition: '使用无权限的低权限账号',
      steps: [`以低权限账号登录${plat}`, `尝试访问「${base}」受限操作`, '提交越权请求'],
      assertion: '越权操作被拒绝，提示无权限',
    });

    // 5. 撤回/状态回退用例（若存在约束提到撤回/审批）
    const hasWithdraw = parsed.constraints.some((c) => /撤回|审批/.test(c)) || /撤回|审批/.test(JSON.stringify(parsed.features));
    if (hasWithdraw) {
      cases.push({
        caseId: nextId(),
        name: '审批未完成可撤回',
        module: base,
        platform: plat,
        precondition: '存在待审批单据',
        steps: [`登录${plat}`, `进入「${base}」记录`, '点击撤回', '确认'],
        assertion: '撤回成功，单据状态更新为已撤回',
      });
      cases.push({
        caseId: nextId(),
        name: '审批已通过不可撤回',
        module: base,
        platform: plat,
        precondition: '单据审批已完成',
        steps: [`登录${plat}`, `进入「${base}」记录`, '查看撤回按钮状态/点击'],
        assertion: '撤回不可用，与PRD一致',
      });
    }

    return cases;
  }

  async chat(_system: string, user: string): Promise<string> {
    return `【技术小丁·模拟回答】当前运行在降级模拟模式（未连接真实大模型）。已收到你的问题：${user.slice(0, 200)}。接入真实大模型后即可返回智能回答。`;
  }
}
