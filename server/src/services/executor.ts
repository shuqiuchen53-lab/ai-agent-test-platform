import { db, nowLocal, addLog, getSetting } from '../db.js';
import type { GeneratedCase, ReportCase } from '../types.js';

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

function appendLog(taskId: string, line: string): void {
  db.prepare('UPDATE executions SET log = log || ? WHERE task_id = ?').run('\n' + line, taskId);
}

function deterministicResult(index: number): 'pass' | 'fail' | 'skip' {
  if (index === 0) return 'pass';
  if (index % 5 === 3) return 'fail';
  if (index % 5 === 4) return 'skip';
  return 'pass';
}

/**
 * 模拟 Agent 自动化执行器：
 * 读取「已审核通过」的用例，逐步输出执行日志（供前端轮询），
 * 最后计算通过率并生成测试报告。
 */
export async function runExecution(taskId: string, env: string, mode: string): Promise<void> {
  const approved = db
    .prepare('SELECT * FROM cases WHERE status = ? ORDER BY id')
    .all('approved') as Array<{ id: number; case_id: string; platform: string; content: string }>;

  const startTime = nowLocal();
  appendLog(taskId, `[Agent] 选中执行环境：${env}`);
  appendLog(taskId, `[Agent] 执行模式：${mode}`);
  const constraints = getSetting('agent_constraints', '');
  if (constraints) {
    appendLog(taskId, '[Agent] 已加载全局约束规则：仅执行已审核用例 / 仅测试&预发布环境 / 完成后清理脏数据');
  }
  appendLog(taskId, `[Agent] 加载多平台前端代码缓存：超管端、商户端、H5用户端`);
  await sleep(350);

  if (approved.length === 0) {
    appendLog(taskId, '[Agent] 提示：当前无已审核通过的用例，任务结束');
    finalize(taskId, env, startTime, []);
    return;
  }

  appendLog(taskId, `[Agent] 本次将执行 ${approved.length} 条已审核通过的用例`);
  const reportCases: ReportCase[] = [];

  for (let i = 0; i < approved.length; i++) {
    const c = approved[i];
    const content = JSON.parse(c.content || '{}') as GeneratedCase;
    const result = deterministicResult(i);
    await sleep(220 + Math.round(Math.random() * 320));

    appendLog(taskId, `[Agent] 开始执行用例 ${c.case_id}（${content.name || '未命名'}），归属端：${c.platform}`);
    if (result === 'skip') {
      appendLog(taskId, `[Agent] 用例 ${c.case_id} 前置数据准备失败，跳过执行`);
      reportCases.push({
        caseId: c.case_id,
        name: content.name,
        platform: c.platform,
        result,
        log: '前置测试数据准备失败，跳过执行',
      });
    } else if (result === 'fail') {
      const log = `断言未通过：${content.assertion || '预期结果'}；实际页面/接口响应与预期不一致`;
      appendLog(taskId, `[Agent] 用例 ${c.case_id} 执行失败：${content.assertion || ''}`);
      reportCases.push({ caseId: c.case_id, name: content.name, platform: c.platform, result, log });
    } else {
      appendLog(taskId, `[Agent] 用例 ${c.case_id} 执行通过`);
      reportCases.push({
        caseId: c.case_id,
        name: content.name,
        platform: c.platform,
        result,
        log: '执行正常，断言全部通过',
      });
    }
  }

  appendLog(taskId, '[Agent] 全部用例执行完成，正在调用脏数据清理脚本...');
  await sleep(350);
  appendLog(taskId, '[Agent] 脏数据清理完成，正在生成测试报告...');
  await sleep(250);
  finalize(taskId, env, startTime, reportCases);
}

function finalize(taskId: string, env: string, startTime: string, reportCases: ReportCase[]): void {
  const total = reportCases.length;
  const pass = reportCases.filter((c) => c.result === 'pass').length;
  const fail = reportCases.filter((c) => c.result === 'fail').length;
  const skip = reportCases.filter((c) => c.result === 'skip').length;
  const rate = total === 0 ? '0%' : `${Math.round((pass / total) * 100)}%`;
  const endTime = nowLocal();
  const failLog =
    reportCases
      .filter((c) => c.result === 'fail')
      .map((c) => `[${c.caseId}] ${c.name}\n  ${c.log}`)
      .join('\n\n') || '无失败用例';

  db.prepare(
    'INSERT INTO reports(task_id, env, exec_time, start_time, end_time, total, pass, fail, skip, rate, fail_log, cases_json) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)',
  ).run(taskId, env, nowLocal(), startTime, endTime, total, pass, fail, skip, rate, failLog, JSON.stringify(reportCases));

  db.prepare('UPDATE executions SET status = ?, ended_at = ? WHERE task_id = ?').run('done', endTime, taskId);
  addLog('Agent执行日志', `任务${taskId}执行结束；环境：${env}；通过${pass}、失败${fail}、跳过${skip}`);
}
