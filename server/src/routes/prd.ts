import { Router } from 'express';
import { db, nowLocal, addLog } from '../db.js';
import { authRequired } from '../middleware/auth.js';
import { asyncHandler } from '../util/http.js';
import { parsePrdContent } from '../services/prdParse.js';
import { generateCases } from '../services/caseGen.js';
import { extractKeywords, getRagContext, embedText } from '../services/rag.js';
import type { ChatMessage, GeneratedCase, ParsedPRD } from '../types.js';

export const prdRouter = Router();
prdRouter.use(authRequired);

function toPrd(row: any & { [k: string]: unknown }) {
  return {
    id: row.id,
    prdId: row.prd_id,
    title: row.title,
    businessModule: row.business_module,
    platform: row.platform,
    version: row.version,
    content: row.content,
    filename: row.filename,
    parsedJson: row.parsed_json,
    ragStatus: row.rag_status,
    createdAt: row.created_at,
  };
}

function findPrd(id: number) {
  return db.prepare('SELECT * FROM prds WHERE id = ?').get(id) as
    | (any & { [k: string]: unknown })
    | undefined;
}

prdRouter.get('/', (_req, res) => {
  const rows = db.prepare('SELECT * FROM prds ORDER BY id DESC').all() as Array<any>;
  res.json({ prds: rows.map(toPrd) });
});

prdRouter.get('/:id', (req, res) => {
  const row = findPrd(Number(req.params.id));
  if (!row) return res.status(404).json({ message: 'PRD不存在' });
  res.json({ prd: { ...toPrd(row), parsed: row.parsed_json ? JSON.parse(row.parsed_json as string) : null } });
});

prdRouter.post('/', (req, res) => {
  const { prdId, title, businessModule, platform, version, content, filename } = (req.body || {}) as Record<string, string>;
  if (!prdId) return res.status(400).json({ message: '需求ID必填' });
  if (db.prepare('SELECT id FROM prds WHERE prd_id = ?').get(prdId)) {
    return res.status(409).json({ message: '需求ID已存在' });
  }
  const result = db
    .prepare('INSERT INTO prds(prd_id, title, business_module, platform, version, content, filename) VALUES (?,?,?,?,?,?,?)')
    .run(prdId, title || businessModule || '', businessModule || '', platform || 'H5用户端', version || 'V1.0', content || '', filename || '');
  addLog('PRD管理日志', `上传PRD ${prdId}`);
  res.json({ prd: toPrd(findPrd(Number(result.lastInsertRowid))!) });
});

prdRouter.put('/:id', (req, res) => {
  const id = Number(req.params.id);
  const row = findPrd(id);
  if (!row) return res.status(404).json({ message: 'PRD不存在' });
  const { title, businessModule, platform, version, content, filename } = (req.body || {}) as Record<string, string>;
  db.prepare(
    'UPDATE prds SET title = ?, business_module = ?, platform = ?, version = ?, content = ?, filename = ? WHERE id = ?',
  ).run(
    title ?? row.title,
    businessModule ?? row.business_module,
    platform ?? row.platform,
    version ?? row.version,
    content ?? row.content,
    filename ?? row.filename,
    id,
  );
  res.json({ prd: toPrd(findPrd(id)!) });
});

prdRouter.delete('/:id', (req, res) => {
  const id = Number(req.params.id);
  const row = findPrd(id);
  if (!row) return res.status(404).json({ message: 'PRD不存在' });
  db.prepare('DELETE FROM prds WHERE id = ?').run(id);
  db.prepare('DELETE FROM rag_docs WHERE prd_id = ?').run(row.prd_id as string);
  addLog('PRD管理日志', `删除PRD ${row.prd_id}`);
  res.json({ ok: true });
});

// 解析并向量化入库
prdRouter.post(
  '/:id/parse',
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    const row = findPrd(id);
    if (!row) return res.status(404).json({ message: 'PRD不存在' });
    const parsed: ParsedPRD = await parsePrdContent({
      content: row.content as string,
      businessModule: row.business_module as string,
      platform: row.platform as string,
      version: row.version as string,
    });
    db.prepare('UPDATE prds SET parsed_json = ?, rag_status = ? WHERE id = ?').run(
      JSON.stringify(parsed),
      '已入库',
      id,
    );
    const keywords = extractKeywords(
      `${row.content} ${parsed.businessModule} ${parsed.features.map((f) => f.name).join(' ')}`,
    ).join(',');
    const vector = await embedText(
      `${row.content} ${parsed.businessModule} ${parsed.features.map((f) => f.name).join(' ')}`,
    );
    const existing = db.prepare('SELECT id FROM rag_docs WHERE prd_id = ?').get(row.prd_id as string);
    if (existing) {
      db.prepare(
        'UPDATE rag_docs SET module = ?, platform = ?, version = ?, keywords = ?, status = ?, vectorized_at = ?, vector = ? WHERE prd_id = ?',
      ).run(row.business_module, row.platform, row.version, keywords, 'enable', nowLocal(), JSON.stringify(vector), row.prd_id);
    } else {
      db.prepare(
        'INSERT INTO rag_docs(prd_id, module, platform, version, keywords, status, vector) VALUES (?,?,?,?,?,?,?)',
      ).run(row.prd_id, row.business_module, row.platform, row.version, keywords, 'enable', JSON.stringify(vector));
    }
    addLog('RAG解析日志', `${row.prd_id} 向量化入库完成`);
    res.json({ parsed });
  }),
);

// ---------- AI 多轮迭代会话 ----------

function getSession(prdRef: number, prd: any & { [k: string]: unknown }) {
  let s = db.prepare('SELECT * FROM iterations WHERE prd_ref = ?').get(prdRef) as
    | (any & { [k: string]: unknown })
    | undefined;
  if (!s) {
    const init: ChatMessage[] = [
      {
        role: 'ai',
        content:
          'AI：已解析PRD文档，已加载关联RAG历史需求，已生成初始版本测试用例，你可以输入提示词，补充约束、补充边界场景、修正前置条件，我会重新生成测试用例。',
        time: nowLocal(),
      },
    ];
    const initialCases: GeneratedCase[] = [];
    const parsed: ParsedPRD | null = prd.parsed_json ? JSON.parse(prd.parsed_json as string) : null;
    if (parsed && parsed.features.length) {
      initialCases.push({
        caseId: 'TC-I-001',
        name: `正常发起「${parsed.features[0].name}」`,
        module: parsed.businessModule,
        platform: prd.platform as string,
        precondition: (parsed.dependencies || []).join('、') || '前置依赖已配置',
        steps: [`登录${prd.platform}`, `进入「${parsed.businessModule}」`, `执行「${parsed.features[0].name}」`, '提交'],
        assertion: '操作成功，状态进入待处理',
      });
    }
    db.prepare('INSERT INTO iterations(prd_ref, chat_history, current_cases) VALUES (?,?,?)').run(
      prdRef,
      JSON.stringify(init),
      JSON.stringify(initialCases),
    );
    s = db.prepare('SELECT * FROM iterations WHERE prd_ref = ?').get(prdRef) as any;
  }
  return s;
}

prdRouter.get('/:id/iteration', (req, res) => {
  const row = findPrd(Number(req.params.id));
  if (!row) return res.status(404).json({ message: 'PRD不存在' });
  const s = getSession(row.id as number, row);
  res.json({
    session: {
      id: s.id,
      prdRef: s.prd_ref,
      chatHistory: JSON.parse(s.chat_history as string),
      currentCases: JSON.parse(s.current_cases as string),
      updatedAt: s.updated_at,
    },
  });
});

prdRouter.post(
  '/:id/iteration/chat',
  asyncHandler(async (req, res) => {
    const row = findPrd(Number(req.params.id));
    if (!row) return res.status(404).json({ message: 'PRD不存在' });
    const { prompt, templateName } = (req.body || {}) as { prompt?: string; templateName?: string };
    if (!prompt) return res.status(400).json({ message: '请输入迭代提示词' });

    let parsed: ParsedPRD = row.parsed_json ? JSON.parse(row.parsed_json as string) : null;
    if (!parsed) {
      parsed = await parsePrdContent({
        content: row.content as string,
        businessModule: row.business_module as string,
        platform: row.platform as string,
        version: row.version as string,
      });
      db.prepare('UPDATE prds SET parsed_json = ? WHERE id = ?').run(JSON.stringify(parsed), row.id);
    }

    const ragContext = getRagContext(row.prd_id as string);
    const cases = await generateCases({
      parsed,
      platform: row.platform as string,
      prompt,
      ragContext,
      templateName,
    });

    const s = getSession(row.id as number, row);
    const history = JSON.parse(s.chat_history as string) as ChatMessage[];
    history.push({ role: 'user', content: prompt, time: nowLocal() });
    const aiReply = `AI：收到你的调整要求，已结合PRD解析内容+RAG历史需求，重新生成全套测试用例（共 ${cases.length} 条），请查看下方预览。如不满足可继续输入提示词迭代。`;
    history.push({ role: 'ai', content: aiReply, time: nowLocal() });

    db.prepare('UPDATE iterations SET chat_history = ?, current_cases = ?, updated_at = ? WHERE prd_ref = ?').run(
      JSON.stringify(history),
      JSON.stringify(cases),
      nowLocal(),
      row.id,
    );
    res.json({ aiReply, cases, chatHistory: history });
  }),
);

prdRouter.post('/:id/iteration/clear', (req, res) => {
  const row = findPrd(Number(req.params.id));
  if (!row) return res.status(404).json({ message: 'PRD不存在' });
  const init: ChatMessage[] = [
    {
      role: 'ai',
      content: 'AI：已清空本轮对话上下文，你可以重新输入提示词开始迭代。',
      time: nowLocal(),
    },
  ];
  db.prepare('UPDATE iterations SET chat_history = ?, current_cases = ?, updated_at = ? WHERE prd_ref = ?').run(
    JSON.stringify(init),
    '[]',
    nowLocal(),
    row.id,
  );
  res.json({ chatHistory: init, currentCases: [] });
});

prdRouter.get('/:id/iteration/snapshot', (req, res) => {
  const row = findPrd(Number(req.params.id));
  if (!row) return res.status(404).json({ message: 'PRD不存在' });
  const s = getSession(row.id as number, row);
  const history = JSON.parse(s.chat_history as string) as ChatMessage[];
  const cases = JSON.parse(s.current_cases as string) as GeneratedCase[];

  let out = '==== AI自动化测试平台｜PRD迭代版本快照 ====\n';
  out += `PRD-ID：${row.prd_id}\n`;
  out += `导出时间：${nowLocal()}\n\n`;
  out += '-------- 对话历史记录 --------\n';
  history.forEach((m) => {
    out += `${m.role === 'user' ? '【用户】' : '【AI】'}${m.content}\n`;
  });
  out += '\n-------- 当前生成测试用例 --------\n';
  cases.forEach((c) => {
    out += `\n【${c.caseId}】${c.name}\n`;
    out += `前置条件：${c.precondition}\n`;
    out += '步骤：\n';
    c.steps.forEach((s, i) => (out += `${i + 1}.${s}\n`));
    out += `断言：${c.assertion}\n`;
  });

  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  res.setHeader(
    'Content-Disposition',
    `attachment; filename="${row.prd_id}_迭代快照_${Date.now()}.txt"`,
  );
  res.send(out);
});

// 保存当前迭代用例到用例库（进入人工审核环节）
prdRouter.post('/:id/iteration/save', (req, res) => {
  const row = findPrd(Number(req.params.id));
  if (!row) return res.status(404).json({ message: 'PRD不存在' });
  const s = getSession(row.id as number, row);
  const cases = JSON.parse(s.current_cases as string) as GeneratedCase[];
  if (!cases.length) return res.status(400).json({ message: '当前没有可保存的用例，请先迭代生成' });

  const seq = (db.prepare('SELECT COUNT(*) AS c FROM cases').get() as { c: number }).c;
  const ins = db.prepare(
    'INSERT INTO cases(case_id, prd_ref, prd_id, module, platform, exec_mode, status, content) VALUES (?,?,?,?,?,?,?,?)',
  );
  let saved = 0;
  cases.forEach((c, i) => {
    const caseId = `TC${String(seq + i + 1).padStart(3, '0')}`;
    const mode = c.steps.length ? '接口生成前置数据' : 'UI前端代码识别';
    ins.run(caseId, row.id, row.prd_id, c.module || row.business_module, c.platform || row.platform, mode, 'pending', JSON.stringify(c));
    saved++;
  });
  addLog('用例管理日志', `${row.prd_id} 保存 ${saved} 条用例入库，进入人工审核`);
  res.json({ ok: true, saved });
});
