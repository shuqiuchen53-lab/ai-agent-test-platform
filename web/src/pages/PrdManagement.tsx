import { useEffect, useState } from 'react';
import Modal from '../components/Modal';
import PrdIterationModal from './PrdIterationModal';
import { api, PLATFORMS } from '../api';
import type { PRD, ParsedPRD } from '../types';

const emptyForm = {
  prdId: '',
  title: '',
  businessModule: '',
  platform: 'H5用户端',
  version: 'V1.0',
  content: '',
  filename: '',
};

export default function PrdManagement() {
  const [prds, setPrds] = useState<PRD[]>([]);
  const [err, setErr] = useState('');
  const [showUpload, setShowUpload] = useState(false);
  const [preview, setPreview] = useState<(PRD & { parsed: ParsedPRD | null }) | null>(null);
  const [iterating, setIterating] = useState<PRD | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [busy, setBusy] = useState(false);

  function load() {
    api
      .get<{ prds: PRD[] }>('/prds')
      .then((r) => setPrds(r.prds))
      .catch((e) => setErr(e.message));
  }
  useEffect(load, []);

  function set<K extends keyof typeof emptyForm>(k: K, v: string) {
    setForm((f) => ({ ...f, [k]: v }));
  }

  async function upload() {
    if (!form.prdId.trim()) {
      setErr('需求ID必填');
      return;
    }
    setBusy(true);
    setErr('');
    try {
      await api.post('/prds', { ...form, title: form.title || form.businessModule });
      setShowUpload(false);
      setForm(emptyForm);
      load();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function parsePrd(p: PRD) {
    setBusy(true);
    setErr('');
    try {
      await api.post(`/prds/${p.id}/parse`);
      load();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function del(p: PRD) {
    if (!window.confirm(`确认删除PRD ${p.prdId}？关联用例与RAG文档将一并删除`)) return;
    await api.del(`/prds/${p.id}`);
    load();
  }

  function openPreview(p: PRD) {
    api
      .get<{ prd: PRD & { parsed: ParsedPRD | null } }>(`/prds/${p.id}`)
      .then((r) => setPreview(r.prd))
      .catch((e) => setErr(e.message));
  }

  return (
    <>
      <div className="panel">
        <h3>
          PRD文档管理
          <button className="btn btn-cyan" onClick={() => setShowUpload(true)}>
            上传PRD文档
          </button>
        </h3>
        {err && <div className="alert alert-err">{err}</div>}
        <table>
          <thead>
            <tr>
              <th>需求ID</th>
              <th>业务模块</th>
              <th>版本</th>
              <th>归属端</th>
              <th>是否入库RAG</th>
              <th>上传时间</th>
              <th>操作</th>
            </tr>
          </thead>
          <tbody>
            {prds.length === 0 ? (
              <tr>
                <td colSpan={7} className="empty">
                  暂无PRD，点击右上角上传
                </td>
              </tr>
            ) : (
              prds.map((p) => (
                <tr key={p.id}>
                  <td>{p.prdId}</td>
                  <td>{p.businessModule}</td>
                  <td>{p.version}</td>
                  <td>{p.platform}</td>
                  <td>{p.ragStatus === '已入库' ? '✅已入库' : '未入库'}</td>
                  <td>{p.createdAt}</td>
                  <td>
                    <button className="btn btn-blue btn-sm" onClick={() => openPreview(p)}>
                      预览
                    </button>{' '}
                    <button className="btn btn-gray btn-sm" onClick={() => parsePrd(p)} disabled={busy}>
                      解析入库
                    </button>{' '}
                    <button className="btn btn-cyan btn-sm" onClick={() => setIterating(p)}>
                      解析&多轮迭代生成用例
                    </button>{' '}
                    <button className="btn btn-danger btn-sm" onClick={() => del(p)}>
                      删除
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {showUpload && (
        <Modal
          title="上传PRD文档"
          onClose={() => setShowUpload(false)}
          footer={
            <>
              <button className="btn btn-gray" onClick={() => setShowUpload(false)}>
                取消
              </button>
              <button className="btn btn-cyan" onClick={upload} disabled={busy}>
                确认上传
              </button>
            </>
          }
        >
          <div className="input-item">
            <label>需求ID *</label>
            <input value={form.prdId} onChange={(e) => set('prdId', e.target.value)} placeholder="PRD-XXX" />
          </div>
          <div className="row">
            <div className="input-item">
              <label>业务模块</label>
              <input value={form.businessModule} onChange={(e) => set('businessModule', e.target.value)} placeholder="请假管理" />
            </div>
            <div className="input-item">
              <label>版本</label>
              <input value={form.version} onChange={(e) => set('version', e.target.value)} />
            </div>
          </div>
          <div className="input-item">
            <label>归属平台端</label>
            <select value={form.platform} onChange={(e) => set('platform', e.target.value)}>
              {PLATFORMS.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </div>
          <div className="input-item">
            <label>PRD内容（Markdown/文本，PDF/Word请直接粘贴正文）</label>
            <textarea rows={8} value={form.content} onChange={(e) => set('content', e.target.value)} placeholder="粘贴需求文档内容…" />
          </div>
          <div className="muted">上传后点击「解析入库」，AI 将自动结构化解析并向量化入库 RAG 历史知识库。</div>
        </Modal>
      )}

      {preview && (
        <Modal
          title={`PRD预览 - ${preview.prdId} ${preview.businessModule} ${preview.version}`}
          onClose={() => setPreview(null)}
          size="lg"
          footer={
            <button className="btn btn-gray" onClick={() => setPreview(null)}>
              关闭
            </button>
          }
        >
          <div className="row" style={{ marginBottom: 10 }}>
            <div className="input-item">
              <label>业务模块</label>
              <input value={preview.businessModule} readOnly />
            </div>
            <div className="input-item">
              <label>归属端</label>
              <input value={preview.platform} readOnly />
            </div>
          </div>
          <div className="input-item">
            <label>原始内容</label>
            <div className="case-preview-box" style={{ maxHeight: 180 }}>
              {preview.content || '（无内容）'}
            </div>
          </div>
          {preview.parsed && (
            <div className="input-item">
              <label>结构化解析结果</label>
              <div className="case-preview-box" style={{ maxHeight: 200 }}>
                {JSON.stringify(preview.parsed, null, 2)}
              </div>
            </div>
          )}
        </Modal>
      )}

      {iterating && <PrdIterationModal prd={iterating} onClose={() => setIterating(null)} />}
    </>
  );
}
