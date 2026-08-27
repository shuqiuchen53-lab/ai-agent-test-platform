import { useEffect, useRef, useState } from 'react';
import Modal from '../components/Modal';
import { api, downloadFile } from '../api';
import type { ChatMessage, GeneratedCase, IterationSession, PRD, ParsedPRD, PromptTemplate } from '../types';

interface Props {
  prd: PRD;
  onClose: () => void;
  onSaved?: () => void;
}

function renderCases(cases: GeneratedCase[]): string {
  if (!cases.length) return '（暂无用例，请先发送提示词迭代生成）';
  return cases
    .map((c) => {
      const steps = c.steps.map((s, i) => `${i + 1}.${s}`).join('\n');
      return `【${c.caseId}】${c.name}\n前置条件：${c.precondition}\n步骤：\n${steps}\n断言：${c.assertion}`;
    })
    .join('\n\n');
}

export default function PrdIterationModal({ prd, onClose, onSaved }: Props) {
  const [session, setSession] = useState<IterationSession | null>(null);
  const [parsed, setParsed] = useState<ParsedPRD | null>(null);
  const [templates, setTemplates] = useState<PromptTemplate[]>([]);
  const [prompt, setPrompt] = useState('');
  const [templateId, setTemplateId] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [notice, setNotice] = useState('');
  const chatRef = useRef<HTMLDivElement>(null);

  function load() {
    api
      .get<{ session: IterationSession }>(`/prds/${prd.id}/iteration`)
      .then((r) => setSession(r.session))
      .catch((e) => setErr(e.message));
    api
      .get<{ prd: PRD & { parsed: ParsedPRD | null } }>(`/prds/${prd.id}`)
      .then((r) => setParsed(r.prd.parsed || null))
      .catch(() => {});
  }

  useEffect(() => {
    load();
    api
      .get<{ templates: PromptTemplate[] }>('/prompt-templates')
      .then((r) => setTemplates(r.templates))
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [prd.id]);

  useEffect(() => {
    chatRef.current?.scrollTo(0, chatRef.current.scrollHeight);
  }, [session?.chatHistory]);

  async function send() {
    if (!prompt.trim()) return;
    setBusy(true);
    setErr('');
    setNotice('');
    try {
      const t = templates.find((x) => String(x.id) === templateId);
      const r = await api.post<{ cases: GeneratedCase[]; chatHistory: ChatMessage[] }>(
        `/prds/${prd.id}/iteration/chat`,
        { prompt, templateName: t?.name },
      );
      setSession((s) => (s ? { ...s, chatHistory: r.chatHistory, currentCases: r.cases } : s));
      setPrompt('');
      setTemplateId('');
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function reparse() {
    setBusy(true);
    setErr('');
    try {
      const r = await api.post<{ parsed: ParsedPRD }>(`/prds/${prd.id}/parse`);
      setParsed(r.parsed);
      setNotice('已重新解析PRD并更新RAG知识库');
      load();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function clearChat() {
    const r = await api.post<{ chatHistory: ChatMessage[]; currentCases: GeneratedCase[] }>(
      `/prds/${prd.id}/iteration/clear`,
    );
    setSession((s) => (s ? { ...s, chatHistory: r.chatHistory, currentCases: r.currentCases } : s));
  }

  async function save() {
    setBusy(true);
    setNotice('');
    setErr('');
    try {
      const r = await api.post<{ saved: number }>(`/prds/${prd.id}/iteration/save`);
      setNotice(`已保存 ${r.saved} 条用例到用例库，进入人工审核环节`);
      onSaved?.();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  function exportSnapshot() {
    downloadFile(`/prds/${prd.id}/iteration/snapshot`, `${prd.prdId}_迭代快照.txt`).catch((e) =>
      setErr((e as Error).message),
    );
  }

  return (
    <Modal
      title={`PRD解析预览｜多轮AI对话迭代用例 【${prd.prdId} ${prd.businessModule} ${prd.version} ${prd.platform}】`}
      onClose={onClose}
      size="lg"
    >
      {err && <div className="alert alert-err">{err}</div>}
      {notice && <div className="alert alert-info">{notice}</div>}

      <div className="prd-preview-wrap">
        <div className="prd-doc-panel">
          <h4 style={{ marginBottom: 8 }}>📄 PRD解析内容预览</h4>
          {parsed ? (
            <div style={{ fontSize: 12, lineHeight: 1.7 }}>
              <div>
                <b>【业务模块】</b>
                {parsed.businessModule}
              </div>
              {parsed.features.map((f, i) => (
                <div key={i}>
                  <div>
                    <b>【功能{i + 1}】</b>
                    {f.name}
                  </div>
                  {f.points.map((p, j) => (
                    <div key={j} style={{ paddingLeft: 12 }}>
                      {j + 1}. {p}
                    </div>
                  ))}
                </div>
              ))}
              {parsed.constraints.length > 0 && (
                <div>
                  <b>【约束】</b>
                  {parsed.constraints.join('；')}
                </div>
              )}
              {parsed.boundaries.length > 0 && (
                <div>
                  <b>【边界】</b>
                  {parsed.boundaries.join('；')}
                </div>
              )}
              {parsed.exceptions.length > 0 && (
                <div>
                  <b>【异常】</b>
                  {parsed.exceptions.join('；')}
                </div>
              )}
              {parsed.dependencies.length > 0 && (
                <div>
                  <b>【前置依赖】</b>
                  {parsed.dependencies.join('；')}
                </div>
              )}
            </div>
          ) : (
            <div className="muted">尚未解析，点击下方「重新解析PRD文档」生成结构化需求</div>
          )}
          <div className="action-bar">
            <button className="btn btn-gray btn-sm" onClick={reparse} disabled={busy}>
              重新解析PRD文档
            </button>
            <button className="btn btn-success btn-sm" onClick={exportSnapshot}>
              📥导出迭代版本快照
            </button>
          </div>
        </div>

        <div className="chat-iter-panel">
          <h4 style={{ marginBottom: 8 }}>🤖 AI多轮对话迭代</h4>
          <div className="input-item" style={{ margin: 0 }}>
            <label>快捷提示词模板</label>
            <div style={{ display: 'flex', gap: 6 }}>
              <select value={templateId} onChange={(e) => setTemplateId(e.target.value)}>
                <option value="">--选择模板--</option>
                {templates.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
              <button
                className="btn btn-gray btn-sm"
                onClick={() => {
                  const t = templates.find((x) => String(x.id) === templateId);
                  if (t) setPrompt(t.content);
                }}
              >
                填充
              </button>
            </div>
          </div>

          <div className="chat-message-area" ref={chatRef} style={{ marginTop: 8 }}>
            {(session?.chatHistory || []).map((m, i) => (
              <div key={i} className={m.role === 'user' ? 'chat-row-user' : 'chat-row-ai'}>
                {m.role === 'user' ? `用户：${m.content}` : m.content}
              </div>
            ))}
          </div>

          <div className="input-item" style={{ margin: '6px 0' }}>
            <textarea
              placeholder="在这里输入你的提示词..."
              rows={3}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
            />
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button className="btn btn-cyan" onClick={send} disabled={busy}>
              发送提示词，AI重新生成用例
            </button>
            <button className="btn btn-gray" onClick={clearChat}>
              清空本轮对话上下文
            </button>
          </div>
        </div>
      </div>

      <div className="panel" style={{ marginTop: 12, marginBottom: 0 }}>
        <h3>当前迭代生成的测试用例预览（{session?.currentCases?.length || 0} 条）</h3>
        <div className="case-preview-box">{renderCases(session?.currentCases || [])}</div>
        <div className="action-bar">
          <button className="btn btn-cyan" onClick={save} disabled={busy}>
            确认保存用例到用例库，进入人工审核
          </button>
          <button className="btn btn-warn" onClick={onClose}>
            放弃本次迭代
          </button>
        </div>
      </div>
    </Modal>
  );
}
