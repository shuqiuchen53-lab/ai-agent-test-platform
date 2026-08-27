import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import { config } from './config.js';
import { hashPassword } from './util/password.js';

fs.mkdirSync(path.dirname(config.dbFile), { recursive: true });

export const db = new DatabaseSync(config.dbFile);
db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');

db.exec(`
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  username TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  realname TEXT NOT NULL DEFAULT '',
  role TEXT NOT NULL DEFAULT 'tester',
  status TEXT NOT NULL DEFAULT 'enable',
  created_at TEXT NOT NULL DEFAULT (datetime('now','localtime'))
);

CREATE TABLE IF NOT EXISTS prds (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  prd_id TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL DEFAULT '',
  business_module TEXT NOT NULL DEFAULT '',
  platform TEXT NOT NULL DEFAULT 'H5用户端',
  version TEXT NOT NULL DEFAULT 'V1.0',
  content TEXT NOT NULL DEFAULT '',
  filename TEXT NOT NULL DEFAULT '',
  parsed_json TEXT,
  rag_status TEXT NOT NULL DEFAULT '未入库',
  created_at TEXT NOT NULL DEFAULT (datetime('now','localtime'))
);

CREATE TABLE IF NOT EXISTS iterations (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  prd_ref INTEGER NOT NULL UNIQUE REFERENCES prds(id) ON DELETE CASCADE,
  chat_history TEXT NOT NULL DEFAULT '[]',
  current_cases TEXT NOT NULL DEFAULT '[]',
  updated_at TEXT NOT NULL DEFAULT (datetime('now','localtime'))
);

CREATE TABLE IF NOT EXISTS rag_docs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  prd_id TEXT NOT NULL,
  module TEXT NOT NULL DEFAULT '',
  platform TEXT NOT NULL DEFAULT '',
  version TEXT NOT NULL DEFAULT '',
  keywords TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'enable',
  vectorized_at TEXT NOT NULL DEFAULT (datetime('now','localtime')),
  vector TEXT
);

CREATE TABLE IF NOT EXISTS cases (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  case_id TEXT NOT NULL UNIQUE,
  prd_ref INTEGER NOT NULL REFERENCES prds(id) ON DELETE CASCADE,
  prd_id TEXT NOT NULL DEFAULT '',
  module TEXT NOT NULL DEFAULT '',
  platform TEXT NOT NULL DEFAULT '',
  exec_mode TEXT NOT NULL DEFAULT '接口生成前置数据',
  status TEXT NOT NULL DEFAULT 'pending',
  content TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL DEFAULT (datetime('now','localtime'))
);

CREATE TABLE IF NOT EXISTS executions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  task_id TEXT NOT NULL UNIQUE,
  env TEXT NOT NULL DEFAULT '测试环境',
  mode TEXT NOT NULL DEFAULT '沿用每条用例自身配置',
  status TEXT NOT NULL DEFAULT 'running',
  log TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now','localtime')),
  ended_at TEXT
);

CREATE TABLE IF NOT EXISTS reports (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  task_id TEXT NOT NULL UNIQUE,
  env TEXT NOT NULL DEFAULT '',
  exec_time TEXT NOT NULL DEFAULT '',
  start_time TEXT NOT NULL DEFAULT '',
  end_time TEXT NOT NULL DEFAULT '',
  total INTEGER NOT NULL DEFAULT 0,
  pass INTEGER NOT NULL DEFAULT 0,
  fail INTEGER NOT NULL DEFAULT 0,
  skip INTEGER NOT NULL DEFAULT 0,
  rate TEXT NOT NULL DEFAULT '0%',
  fail_log TEXT NOT NULL DEFAULT '',
  cases_json TEXT NOT NULL DEFAULT '[]',
  created_at TEXT NOT NULL DEFAULT (datetime('now','localtime'))
);

CREATE TABLE IF NOT EXISTS prompt_templates (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  content TEXT NOT NULL,
  sort INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  type TEXT NOT NULL DEFAULT '',
  time TEXT NOT NULL DEFAULT (datetime('now','localtime')),
  description TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL DEFAULT ''
);
`);

// 迁移：为已有 rag_docs 表补充 vector 列
{
  const ragCols = db.prepare('PRAGMA table_info(rag_docs)').all() as Array<{ name: string }>;
  if (!ragCols.some((c) => c.name === 'vector')) {
    db.exec('ALTER TABLE rag_docs ADD COLUMN vector TEXT');
  }
}

// ---------- 工具函数 ----------
export function nowLocal(): string {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
}

export function addLog(type: string, description: string): void {
  db.prepare('INSERT INTO logs(type, time, description) VALUES (?, ?, ?)').run(
    type,
    nowLocal(),
    description,
  );
}

export function getSetting(key: string, fallback = ''): string {
  const row = db.prepare('SELECT value FROM settings WHERE key = ?').get(key) as
    | { value: string }
    | undefined;
  return row ? row.value : fallback;
}

export function setSetting(key: string, value: string): void {
  db.prepare(
    'INSERT INTO settings(key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
  ).run(key, value);
}

// ---------- 种子数据 ----------
function seed(): void {
  // 1. 默认管理员
  const userCount = (db.prepare('SELECT COUNT(*) AS c FROM users').get() as { c: number }).c;
  if (userCount === 0) {
    db.prepare(
      'INSERT INTO users(username, password_hash, realname, role, status) VALUES (?, ?, ?, ?, ?)',
    ).run('admin', hashPassword('admin123'), '系统管理员', 'admin', 'enable');
  }

  // 2. 内置快捷提示词模板（5 套）
  const tplCount = (db.prepare('SELECT COUNT(*) AS c FROM prompt_templates').get() as { c: number }).c;
  if (tplCount === 0) {
    const templates: [string, string][] = [
      ['补充边界&异常场景', '请补充全部边界场景，包含异常输入、临界值、非法参数，输出完整的前置条件、操作步骤、断言'],
      ['完善前置条件与测试数据', '请完善每个用例的前置条件，明确需要预先构造哪些测试数据、用户、角色、分组'],
      ['对齐PRD业务逻辑', '请检查用例，把业务逻辑和PRD做对齐，删除不符合需求的用例，缺失的场景补齐'],
      ['增加反向/越权测试用例', '请增加反向用例、非法操作、权限越权场景，输出完整测试步骤与断言'],
      ['标准化Agent可执行格式', '每个用例需要写清楚：前置条件、操作步骤、预期断言；步骤粒度适合Agent自动执行'],
    ];
    const ins = db.prepare('INSERT INTO prompt_templates(name, content, sort) VALUES (?, ?, ?)');
    templates.forEach(([name, content], i) => ins.run(name, content, i));
  }

  // 3. 示例 PRD（请假管理）+ 解析结果 + RAG + 迭代会话 + 2 条用例，便于首次进入即有数据
  const prdCount = (db.prepare('SELECT COUNT(*) AS c FROM prds').get() as { c: number }).c;
  if (prdCount === 0) {
    const content = [
      '【业务模块】请假管理 H5用户端',
      '【功能1】用户发起请假申请',
      '1.支持事假、病假、调休；',
      '2.请假最小0.5天；',
      '3.提交后进入审批流；',
      '【功能2】请假撤回',
      '审批未完成可以撤回；审批通过不可撤回',
      '【约束】请假天数不能超过年度剩余额度',
      '【前置依赖】用户已归属对应组织分组、审批流程配置完成',
    ].join('\n');

    const parsed = {
      businessModule: '请假管理',
      features: [
        { name: '用户发起请假申请', points: ['支持事假、病假、调休', '请假最小0.5天', '提交后进入审批流'] },
        { name: '请假撤回', points: ['审批未完成可以撤回', '审批通过不可撤回'] },
      ],
      constraints: ['请假天数不能超过年度剩余额度'],
      boundaries: ['请假最小0.5天'],
      exceptions: ['请假超过年度剩余额度时页面拦截并提示', '审批已通过不允许撤回'],
      dependencies: ['用户已归属对应组织分组、审批流程配置完成'],
    };

    const insPrd = db.prepare(
      'INSERT INTO prds(prd_id, title, business_module, platform, version, content, filename, parsed_json, rag_status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
    );
    const result = insPrd.run(
      'PRD-058',
      '请假管理',
      '请假管理',
      'H5用户端',
      'V1.2',
      content,
      'PRD-058-请假管理.md',
      JSON.stringify(parsed),
      '已入库',
    );
    const prdRef = Number(result.lastInsertRowid);

    db.prepare(
      'INSERT INTO rag_docs(prd_id, module, platform, version, keywords, status) VALUES (?, ?, ?, ?, ?, ?)',
    ).run('PRD-058', '请假管理', 'H5用户端', 'V1.2', '请假,请假撤回,天数限制,年度额度', 'enable');

    const initialCases = [
      {
        caseId: 'TC-I-001',
        name: '正常发起事假请假',
        module: '请假管理',
        platform: 'H5用户端',
        precondition: 'H5测试用户，已分配组织分组，年度假期额度充足，审批流程已配置',
        steps: ['登录H5用户端', '进入请假页面，选择事假', '选择开始结束日期，请假1天', '提交申请'],
        assertion: '申请成功，状态待审批',
      },
      {
        caseId: 'TC-I-002',
        name: '请假0.5天边界',
        module: '请假管理',
        platform: 'H5用户端',
        precondition: '同上',
        steps: ['登录H5用户端', '选择事假，选择半天', '提交'],
        assertion: '提交成功',
      },
    ];

    const initMsg = {
      role: 'ai',
      content:
        'AI：已解析PRD文档，已加载关联RAG历史需求，已生成初始版本测试用例，你可以输入提示词，补充约束、补充边界场景、修正前置条件，我会重新生成测试用例。',
      time: nowLocal(),
    };
    db.prepare(
      'INSERT INTO iterations(prd_ref, chat_history, current_cases) VALUES (?, ?, ?)',
    ).run(prdRef, JSON.stringify([initMsg]), JSON.stringify(initialCases));

    const insCase = db.prepare(
      'INSERT INTO cases(case_id, prd_ref, prd_id, module, platform, exec_mode, status, content) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
    );
    insCase.run(
      'TC001',
      prdRef,
      'PRD-058',
      '请假管理',
      'H5用户端',
      '接口生成前置数据',
      'approved',
      JSON.stringify(initialCases[0]),
    );
    insCase.run(
      'TC002',
      prdRef,
      'PRD-058',
      '请假管理',
      'H5用户端',
      'UI前端代码识别',
      'pending',
      JSON.stringify(initialCases[1]),
    );
  }

  // 4. 默认环境与仓库配置
  if (!getSetting('env_config')) {
    const envConfig = {
      environments: [
        {
          name: '测试环境',
          platforms: [
            { name: '超管端', url: 'https://test-admin.example.com', account: 'admin-test', password: '' },
            { name: '商户端', url: 'https://test-merchant.example.com', account: 'mer-001', password: '' },
            { name: '资金监管端', url: 'https://test-fund.example.com', account: 'fund-admin', password: '' },
            { name: '供应商端', url: 'https://test-supplier.example.com', account: 'sup-001', password: '' },
            { name: 'H5用户端', url: 'https://test-h5.example.com', account: 'user-001', password: '' },
          ],
        },
        {
          name: '预发布环境',
          platforms: [
            { name: '超管端', url: 'https://pre-admin.example.com', account: 'admin-pre', password: '' },
            { name: '商户端', url: 'https://pre-merchant.example.com', account: 'mer-pre', password: '' },
            { name: '资金监管端', url: 'https://pre-fund.example.com', account: 'fund-pre', password: '' },
            { name: '供应商端', url: 'https://pre-supplier.example.com', account: 'sup-pre', password: '' },
            { name: 'H5用户端', url: 'https://pre-h5.example.com', account: 'user-pre', password: '' },
          ],
        },
      ],
      globalVars: [{ key: 'base_timeout', value: '3000' }],
      envVars: [
        { key: 'h5_url', value: 'https://test-h5.example.com' },
        { key: 'admin_url', value: 'https://test-admin.example.com' },
      ],
    };
    setSetting('env_config', JSON.stringify(envConfig));
  }
  if (!getSetting('agent_constraints')) {
    setSetting(
      'agent_constraints',
      [
        '1.Agent只能执行人工审核通过的测试用例，禁止私自新增测试场景、修改参数。',
        '2.支持多子平台：超管端、商户端、资金监管端、供应商端、H5用户端；自动读取对应子平台环境配置。',
        '3.仅允许在测试环境执行，禁止访问生产环境。',
        '4.执行完成调用脏数据清理脚本，清除本次生成测试数据。',
      ].join('\n'),
    );
  }
  if (!getSetting('repos')) {
    setSetting(
      'repos',
      JSON.stringify([
        { name: '超管端', repo: 'https://git.xxx.com/frontend-admin.git', branch: 'feature/test-agent' },
        { name: '商户端', repo: 'https://git.xxx.com/frontend-merchant.git', branch: 'feature/test-agent' },
        { name: '资金监管端', repo: 'https://git.xxx.com/frontend-fund.git', branch: 'feature/test-agent' },
        { name: '供应商端', repo: 'https://git.xxx.com/frontend-supplier.git', branch: 'feature/test-agent' },
        { name: 'H5用户端', repo: 'https://git.xxx.com/frontend-h5.git', branch: 'feature/test-agent' },
      ]),
    );
  }
}

seed();
