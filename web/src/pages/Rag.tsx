import { useEffect, useState } from 'react';
import { api } from '../api';
import type { RagDoc } from '../types';

export default function Rag() {
  const [docs, setDocs] = useState<RagDoc[]>([]);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<{ terms: string[]; results: (RagDoc & { score: number })[] } | null>(null);
  const [err, setErr] = useState('');

  function load() {
    api
      .get<{ docs: RagDoc[] }>('/rag/docs')
      .then((r) => setDocs(r.docs))
      .catch((e) => setErr(e.message));
  }
  useEffect(load, []);

  async function search() {
    const r = await api.post<{ terms: string[]; results: (RagDoc & { score: number })[] }>('/rag/search', { query });
    setResults(r);
  }

  async function revectorize(id: number) {
    await api.post(`/rag/docs/${id}/revectorize`);
    load();
  }

  async function toggle(id: number) {
    await api.post(`/rag/docs/${id}/toggle`);
    load();
  }

  return (
    <>
      <div className="panel">
        <h3>RAG历史知识库 · 检索调试面板</h3>
        <div className="input-item">
          <label>输入问题模拟检索，查看召回文档</label>
          <textarea rows={3} value={query} onChange={(e) => setQuery(e.target.value)} placeholder="输入业务问题，例如：请假规则历史变更" />
        </div>
        <button className="btn btn-blue" onClick={search}>
          执行检索调试
        </button>
        {results && (
          <div className="panel" style={{ marginTop: 12, marginBottom: 0 }}>
            <h3>
              召回结果
              <span className="muted">分词关键词：{results.terms.join('、') || '（无）'}</span>
            </h3>
            {results.results.length === 0 ? (
              <div className="empty">无匹配的历史文档</div>
            ) : (
              <table>
                <thead>
                  <tr>
                    <th>需求ID</th>
                    <th>业务模块</th>
                    <th>归属端</th>
                    <th>版本</th>
                    <th>匹配度</th>
                  </tr>
                </thead>
                <tbody>
                  {results.results.map((r) => (
                    <tr key={r.id}>
                      <td>{r.prdId}</td>
                      <td>{r.module}</td>
                      <td>{r.platform}</td>
                      <td>{r.version}</td>
                      <td>
                        <span className="tag tag-cyan">{(r.score * 100).toFixed(1)}%</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}
      </div>

      <div className="panel">
        <h3>知识库文档列表</h3>
        {err && <div className="alert alert-err">{err}</div>}
        <table>
          <thead>
            <tr>
              <th>需求ID</th>
              <th>业务模块</th>
              <th>归属端</th>
              <th>版本</th>
              <th>AI生成关键词</th>
              <th>状态</th>
              <th>操作</th>
            </tr>
          </thead>
          <tbody>
            {docs.length === 0 ? (
              <tr>
                <td colSpan={7} className="empty">
                  暂无入库文档
                </td>
              </tr>
            ) : (
              docs.map((d) => (
                <tr key={d.id}>
                  <td>{d.prdId}</td>
                  <td>{d.module}</td>
                  <td>{d.platform}</td>
                  <td>{d.version}</td>
                  <td>
                    {d.keywords.split(/[,，]/).filter(Boolean).map((k, i) => (
                      <span key={i} className="tag">
                        {k}
                      </span>
                    ))}
                  </td>
                  <td>{d.status === 'enable' ? '正常启用' : '已禁用'}</td>
                  <td>
                    <button className="btn btn-gray btn-sm" onClick={() => revectorize(d.id)}>
                      重新向量化
                    </button>{' '}
                    <button className="btn btn-warn btn-sm" onClick={() => toggle(d.id)}>
                      {d.status === 'enable' ? '临时禁用' : '恢复启用'}
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </>
  );
}
