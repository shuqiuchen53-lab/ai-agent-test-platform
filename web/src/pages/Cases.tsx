import { useEffect, useState } from 'react';
import Modal from '../components/Modal';
import { api, PLATFORMS } from '../api';
import type { GeneratedCase, TestCase } from '../types';

interface EditState {
  name: string;
  module: string;
  platform: string;
  execMode: string;
  precondition: string;
  steps: string;
  assertion: string;
}

export default function Cases() {
  const [cases, setCases] = useState<TestCase[]>([]);
  const [filter, setFilter] = useState('');
  const [detail, setDetail] = useState<TestCase | null>(null);
  const [editing, setEditing] = useState<TestCase | null>(null);
  const [edit, setEdit] = useState<EditState>({ name: '', module: '', platform: 'H5用户端', execMode: '接口生成前置数据', precondition: '', steps: '', assertion: '' });
  const [err, setErr] = useState('');

  function load() {
    const q = filter ? `?status=${filter}` : '';
    api
      .get<{ cases: TestCase[] }>(`/cases${q}`)
      .then((r) => setCases(r.cases))
      .catch((e) => setErr(e.message));
  }
  useEffect(load, [filter]);

  function openEdit(c: TestCase) {
    setEditing(c);
    setEdit({
      name: c.content.name || '',
      module: c.module,
      platform: c.platform,
      execMode: c.execMode,
      precondition: c.content.precondition || '',
      steps: (c.content.steps || []).join('\n'),
      assertion: c.content.assertion || '',
    });
  }

  async function saveEdit() {
    const content: GeneratedCase = {
      caseId: editing!.content.caseId || editing!.caseId,
      name: edit.name,
      module: edit.module,
      platform: edit.platform,
      precondition: edit.precondition,
      steps: edit.steps.split('\n').filter((s) => s.trim()),
      assertion: edit.assertion,
    };
    await api.put(`/cases/${editing!.id}`, { content, execMode: edit.execMode });
    setEditing(null);
    load();
  }

  async function review(c: TestCase, status: 'approved' | 'pending') {
    await api.post(`/cases/${c.id}/review`, { status });
    load();
  }

  async function del(c: TestCase) {
    if (!window.confirm(`确认删除用例 ${c.caseId}？`)) return;
    await api.del(`/cases/${c.id}`);
    load();
  }

  return (
    <div className="panel">
      <h3>
        测试用例列表
        <span style={{ display: 'flex', gap: 8 }}>
          <select value={filter} onChange={(e) => setFilter(e.target.value)} style={{ width: 140 }}>
            <option value="">全部状态</option>
            <option value="approved">已审核通过</option>
            <option value="pending">AI待审核</option>
          </select>
          <button className="btn btn-blue" onClick={load}>
            刷新
          </button>
        </span>
      </h3>
      {err && <div className="alert alert-err">{err}</div>}
      <table>
        <thead>
          <tr>
            <th>用例ID</th>
            <th>用例名称</th>
            <th>归属需求</th>
            <th>归属端</th>
            <th>执行模式</th>
            <th>状态</th>
            <th>操作</th>
          </tr>
        </thead>
        <tbody>
          {cases.length === 0 ? (
            <tr>
              <td colSpan={7} className="empty">
                暂无用例
              </td>
            </tr>
          ) : (
            cases.map((c) => (
              <tr key={c.id}>
                <td>{c.caseId}</td>
                <td>{c.content.name || '-'}</td>
                <td>{c.prdId}</td>
                <td>{c.platform}</td>
                <td>{c.execMode}</td>
                <td>{c.status === 'approved' ? <span className="tag tag-pass">✅已审核通过</span> : <span className="tag tag-skip">AI待审核</span>}</td>
                <td>
                  <button className="btn btn-blue btn-sm" onClick={() => openEdit(c)}>
                    编辑
                  </button>{' '}
                  <button className="btn btn-gray btn-sm" onClick={() => setDetail(c)}>
                    查看详情
                  </button>{' '}
                  {c.status === 'pending' ? (
                    <button className="btn btn-cyan btn-sm" onClick={() => review(c, 'approved')}>
                      审核通过
                    </button>
                  ) : (
                    <button className="btn btn-warn btn-sm" onClick={() => review(c, 'pending')}>
                      驳回
                    </button>
                  )}{' '}
                  <button className="btn btn-danger btn-sm" onClick={() => del(c)}>
                    删除
                  </button>
                </td>
              </tr>
            ))
          )}
        </tbody>
      </table>

      {detail && (
        <Modal
          title={`用例详情 - ${detail.caseId}`}
          onClose={() => setDetail(null)}
          size="lg"
          footer={
            <button className="btn btn-gray" onClick={() => setDetail(null)}>
              关闭
            </button>
          }
        >
          <div className="case-preview-box" style={{ maxHeight: 420 }}>
            {`【${detail.content.caseId || detail.caseId}】${detail.content.name}\n归属需求：${detail.prdId}｜归属端：${detail.platform}｜执行模式：${detail.execMode}\n\n前置条件：${detail.content.precondition}\n\n操作步骤：\n${(detail.content.steps || [])
              .map((s, i) => `${i + 1}.${s}`)
              .join('\n')}\n\n预期断言：${detail.content.assertion}`}
          </div>
        </Modal>
      )}

      {editing && (
        <Modal
          title={`编辑用例 - ${editing.caseId}`}
          onClose={() => setEditing(null)}
          size="lg"
          footer={
            <>
              <button className="btn btn-gray" onClick={() => setEditing(null)}>
                取消
              </button>
              <button className="btn btn-cyan" onClick={saveEdit}>
                保存
              </button>
            </>
          }
        >
          <div className="input-item">
            <label>用例名称</label>
            <input value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} />
          </div>
          <div className="row">
            <div className="input-item">
              <label>归属端</label>
              <select value={edit.platform} onChange={(e) => setEdit({ ...edit, platform: e.target.value })}>
                {PLATFORMS.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>
            <div className="input-item">
              <label>执行模式</label>
              <select value={edit.execMode} onChange={(e) => setEdit({ ...edit, execMode: e.target.value })}>
                <option>接口生成前置数据</option>
                <option>UI前端代码识别</option>
              </select>
            </div>
          </div>
          <div className="input-item">
            <label>前置条件</label>
            <textarea rows={2} value={edit.precondition} onChange={(e) => setEdit({ ...edit, precondition: e.target.value })} />
          </div>
          <div className="input-item">
            <label>操作步骤（每行一步）</label>
            <textarea rows={5} value={edit.steps} onChange={(e) => setEdit({ ...edit, steps: e.target.value })} />
          </div>
          <div className="input-item">
            <label>预期断言</label>
            <textarea rows={2} value={edit.assertion} onChange={(e) => setEdit({ ...edit, assertion: e.target.value })} />
          </div>
        </Modal>
      )}
    </div>
  );
}
